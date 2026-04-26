import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/privy";
import { TopNav } from "@/components/top-nav";
import { StatusBadge } from "@/components/status-badge";
import { UsdcIcon } from "@/components/usdc-icon";
import { formatCurrency, shortenTxHash, txExplorerUrl } from "@/lib/utils";

interface Props {
  params: { id: string };
}

export default async function InvoiceDetailPage({ params }: Props) {
  const user = await getCurrentUser();
  if (!user) redirect("/");

  const invoice = await db.invoice.findUnique({
    where: { id: params.id },
    include: {
      issuer: {
        include: { company: true },
      },
    },
  });

  if (!invoice || invoice.issuerId !== user.id) notFound();

  const company = invoice.issuer.company;
  const displayNumber =
    invoice.xeroInvoiceNumber ?? `#${invoice.internalRef}`;
  const chainLabel =
    invoice.payableChain === "sepolia" ? "Sepolia" : invoice.payableChain;
  const amount = parseFloat(invoice.amount.toString());

  const issuedLabel = invoice.createdAt.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
  const dueLabel = invoice.dueDate
    ? invoice.dueDate.toLocaleDateString("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric",
      })
    : null;
  const paidLabel = invoice.paidAt
    ? invoice.paidAt.toLocaleDateString("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric",
      })
    : null;

  return (
    <div className="min-h-screen">
      <TopNav />

      <main className="container max-w-3xl py-8">
        <Link
          href="/dashboard"
          className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to invoices
        </Link>

        {/* Invoice card */}
        <div className="rounded-2xl border bg-card shadow-sm">

          {/* Header row */}
          <div className="flex flex-wrap items-start justify-between gap-4 border-b px-6 py-5">
            <div>
              <h1 className="font-display text-3xl italic tracking-tight">
                {displayNumber}
              </h1>
              <p className="mt-0.5 text-sm text-muted-foreground">
                Issued on{" "}
                <span className="font-medium text-foreground">{issuedLabel}</span>
              </p>
              {dueLabel && (
                <p className="text-sm text-muted-foreground">
                  Payment due by{" "}
                  <span className="font-medium text-foreground">{dueLabel}</span>
                </p>
              )}
              {paidLabel && (
                <p className="text-sm text-muted-foreground">
                  Paid on{" "}
                  <span className="font-medium text-foreground">{paidLabel}</span>
                </p>
              )}
            </div>
            <div className="pt-1">
              <StatusBadge status={invoice.status} />
            </div>
          </div>

          {/* From / Bill to */}
          <div className="grid gap-6 border-b px-6 py-5 md:grid-cols-2">
            {/* From */}
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                From
              </p>
              {company ? (
                <div className="space-y-0.5 text-sm">
                  <p className="font-semibold">{company.name}</p>
                  {company.addressLine1 && <p>{company.addressLine1}</p>}
                  {(company.city || company.state || company.postalCode) && (
                    <p>
                      {[company.city, company.state, company.postalCode]
                        .filter(Boolean)
                        .join(", ")}
                    </p>
                  )}
                  {company.country && <p>{company.country}</p>}
                  {company.taxNumber && (
                    <p className="text-muted-foreground">
                      Tax: {company.taxNumber}
                    </p>
                  )}
                  {invoice.issuer.email && (
                    <p className="text-muted-foreground">{invoice.issuer.email}</p>
                  )}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  {invoice.issuer.email ?? "—"}
                </p>
              )}
            </div>

            {/* Bill to */}
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Billed to
              </p>
              <div className="space-y-0.5 text-sm">
                {invoice.customerName && (
                  <p className="font-semibold">{invoice.customerName}</p>
                )}
                {invoice.customerCompany && (
                  <p>{invoice.customerCompany}</p>
                )}
                <p className="text-muted-foreground">{invoice.customerEmail}</p>
              </div>
            </div>
          </div>

          {/* Payment method */}
          <div className="border-b px-6 py-4">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Expected payment method
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2 rounded-lg border bg-muted/40 px-3 py-2">
                <UsdcIcon className="h-5 w-5" />
                <span className="text-sm font-medium">{invoice.payableToken}</span>
                <span className="text-xs text-muted-foreground">·</span>
                <span className="text-xs text-muted-foreground">{chainLabel}</span>
              </div>
            </div>
            <div className="mt-3">
              <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Payment address
              </p>
              <div className="flex items-center gap-2">
                <span className="font-mono text-sm text-muted-foreground break-all">
                  {invoice.receivingWallet}
                </span>
              </div>
            </div>
          </div>

          {/* Line items */}
          <div className="px-6 py-5">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Line items
            </p>

            {/* Table header */}
            <div className="mb-2 grid grid-cols-[1fr_60px_110px_80px_90px] gap-2 text-xs font-medium text-muted-foreground">
              <span>Description</span>
              <span className="text-center">Qty</span>
              <span className="text-right">Unit price</span>
              <span className="text-right">Tax</span>
              <span className="text-right">Amount</span>
            </div>

            {/* Single line item from description */}
            {invoice.description.split("; ").map((line, i) => (
              <div
                key={i}
                className="grid grid-cols-[1fr_60px_110px_80px_90px] items-center gap-2 py-1"
              >
                <span className="text-sm">{line}</span>
                <span className="text-center font-mono text-sm tabular-nums">1</span>
                <span className="text-right font-mono text-sm tabular-nums">
                  {i === 0 ? formatCurrency(amount, invoice.currency) : "—"}
                </span>
                <span className="text-right text-sm text-muted-foreground">/</span>
                <span className="text-right font-mono text-sm tabular-nums">
                  {i === 0 ? formatCurrency(amount, invoice.currency) : "—"}
                </span>
              </div>
            ))}
          </div>

          {/* Totals */}
          <div className="border-t bg-muted/30 px-6 py-4">
            <div className="ml-auto max-w-xs space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Amount without tax</span>
                <span className="tabular-nums">{formatCurrency(amount, invoice.currency)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Total Tax amount</span>
                <span className="tabular-nums">{formatCurrency(0, invoice.currency)}</span>
              </div>
              <div className="flex justify-between border-t pt-2 font-semibold">
                <span>Total amount</span>
                <span className="tabular-nums">{formatCurrency(amount, invoice.currency)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Due</span>
                <span className="tabular-nums font-semibold">
                  {formatCurrency(amount, invoice.currency)}
                </span>
              </div>
            </div>
          </div>

          {/* Payment confirmation */}
          {invoice.status === "PAID" && invoice.paymentTxHash && (
            <div className="border-t px-6 py-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Payment confirmed
              </p>
              <a
                href={txExplorerUrl(invoice.paymentTxHash)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-mono text-xs text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
              >
                {shortenTxHash(invoice.paymentTxHash)}
                <ArrowUpRight className="h-3 w-3" />
                View on Etherscan
              </a>
            </div>
          )}

          {/* Xero ref footer */}
          {invoice.xeroInvoiceNumber && (
            <div className="border-t px-6 py-3 text-xs text-muted-foreground">
              Synced to Xero as{" "}
              <span className="font-mono font-medium text-foreground">
                {invoice.xeroInvoiceNumber}
              </span>
            </div>
          )}
          {!invoice.xeroInvoiceNumber && invoice.xeroSyncError && (
            <div className="border-t bg-destructive/5 px-6 py-3 text-xs text-destructive">
              Xero sync failed — {invoice.xeroSyncError}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
