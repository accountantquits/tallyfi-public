"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { usePrivy } from "@privy-io/react-auth";
import {
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { UsdcIcon } from "@/components/usdc-icon";
import {
  cn,
  formatCurrency,
  formatInvoiceDate,
  shortenAddress,
  shortenTxHash,
  txExplorerUrl,
} from "@/lib/utils";

interface PublicInvoice {
  id: string;
  internalRef: number;
  xeroInvoiceNumber: string | null;
  status: "AWAITING_PAYMENT" | "PAID" | "DRAFT" | "VOIDED";
  description: string;
  amount: string;
  currency: string;
  dueDate: string | null;
  createdAt: string;
  customerName: string | null;
  customerEmail: string;
  issuerName: string | null;
  issuerCompany: string | null;
  receivingWallet: string;
  paymentTxHash: string | null;
  paidAt: string | null;
}

export default function PayInvoicePage() {
  const params = useParams();
  const id = params?.id as string;
  const { ready, authenticated, login, user } = usePrivy();

  const [invoice, setInvoice] = useState<PublicInvoice | null>(null);
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState(false);

  useEffect(() => {
    if (!id) return;
    fetch(`/api/invoices/${id}/public`)
      .then((r) => r.json())
      .then((data) => {
        setInvoice(data.invoice ?? null);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [id]);

  // Poll for status updates while awaiting payment
  useEffect(() => {
    if (!invoice || invoice.status !== "AWAITING_PAYMENT") return;
    const interval = setInterval(() => {
      fetch(`/api/invoices/${id}/public`)
        .then((r) => r.json())
        .then((data) => setInvoice(data.invoice ?? null))
        .catch(() => {});
    }, 5000);
    return () => clearInterval(interval);
  }, [id, invoice]);

  const handlePay = async () => {
    if (!authenticated) {
      login();
      return;
    }
    setPaying(true);
    toast.info("Wallet payment flow wires up in Round 4 — this button will send USDC");
    setTimeout(() => setPaying(false), 2000);
  };

  if (loading) {
    return <LoadingShell />;
  }

  if (!invoice) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background paper-grain">
        <div className="text-center">
          <h1 className="font-display text-3xl italic">Invoice not found</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            This payment link may have expired or been revoked.
          </p>
        </div>
      </div>
    );
  }

  const isPaid = invoice.status === "PAID";
  const issuerLabel =
    invoice.issuerCompany || invoice.issuerName || "The issuer";

  return (
    <div className="min-h-screen bg-background paper-grain">
      {/* Minimal top bar — this page is public, no full nav */}
      <header className="border-b">
        <div className="container flex h-16 items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded bg-primary">
              <span className="font-display text-sm italic text-primary-foreground">
                T
              </span>
            </div>
            <span className="font-display text-xl italic tracking-tight">
              TallyFi
            </span>
          </div>
          {!authenticated && (
            <Button variant="ghost" size="sm" onClick={login}>
              Sign in
            </Button>
          )}
        </div>
      </header>

      <main className="container max-w-2xl py-12 md:py-20">
        {/* Status pill */}
        <div className="mb-8 flex items-center justify-center">
          {isPaid ? (
            <div className="inline-flex items-center gap-2 rounded-full bg-success-muted px-4 py-1.5 text-sm text-success">
              <CheckCircle2 className="h-4 w-4" />
              Paid
            </div>
          ) : (
            <div className="inline-flex items-center gap-2 rounded-full bg-warning-muted px-4 py-1.5 text-sm text-warning">
              <Clock className="h-4 w-4" />
              Awaiting your payment
            </div>
          )}
        </div>

        {/* Invoice card */}
        <div className="overflow-hidden rounded-2xl border bg-card shadow-sm">
          {/* Header */}
          <div className="border-b px-8 py-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Invoice from
                </div>
                <div className="mt-1 font-display text-2xl italic">
                  {issuerLabel}
                </div>
              </div>
              <div className="text-right">
                <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {invoice.xeroInvoiceNumber ? "Invoice" : "Reference"}
                </div>
                <div className="mt-1 font-mono text-sm">
                  {invoice.xeroInvoiceNumber ?? `#${invoice.internalRef}`}
                </div>
              </div>
            </div>
          </div>

          {/* Amount hero */}
          <div className="px-8 py-10 text-center">
            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Total due
            </div>
            <div className="mt-3 font-mono text-5xl font-light tabular-nums tracking-tight md:text-6xl">
              {formatCurrency(invoice.amount, invoice.currency)}
            </div>
            <div className="mt-3 flex items-center justify-center gap-2 text-sm text-muted-foreground">
              <span>payable in</span>
              <UsdcIcon className="h-4 w-4" />
              <span className="font-medium">
                {parseFloat(invoice.amount).toFixed(2)} USDC
              </span>
              <span>on Polygon</span>
            </div>
          </div>

          {/* Details */}
          <div className="border-t px-8 py-6">
            <dl className="grid grid-cols-1 gap-4 text-sm md:grid-cols-2">
              <Detail label="Description" value={invoice.description} />
              <Detail
                label="Issued"
                value={formatInvoiceDate(invoice.createdAt)}
              />
              {invoice.dueDate && (
                <Detail
                  label="Due"
                  value={formatInvoiceDate(invoice.dueDate)}
                />
              )}
              <Detail
                label="Billed to"
                value={invoice.customerName ?? invoice.customerEmail}
              />
              <Detail
                label="Payable to"
                value={shortenAddress(invoice.receivingWallet, 6)}
                mono
              />
              {isPaid && invoice.paymentTxHash && (
                <Detail
                  label="Transaction"
                  mono
                  value={
                    <a
                      href={txExplorerUrl(invoice.paymentTxHash)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-accent hover:underline"
                    >
                      {shortenTxHash(invoice.paymentTxHash)}
                      <ArrowUpRight className="h-3 w-3" />
                    </a>
                  }
                />
              )}
            </dl>
          </div>

          {/* CTA */}
          {!isPaid && (
            <div className="border-t bg-muted/40 px-8 py-6">
              {!ready ? (
                <Button className="w-full" size="lg" disabled>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Loading…
                </Button>
              ) : !authenticated ? (
                <Button className="w-full" size="lg" onClick={login}>
                  Sign in to pay
                </Button>
              ) : (
                <Button
                  className="w-full"
                  size="lg"
                  onClick={handlePay}
                  disabled={paying}
                >
                  {paying ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Sending payment…
                    </>
                  ) : (
                    <>
                      Pay {parseFloat(invoice.amount).toFixed(2)} USDC
                    </>
                  )}
                </Button>
              )}
              <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                <ShieldCheck className="h-3 w-3" />
                Secured by Privy · You'll confirm in your wallet
              </p>
            </div>
          )}
        </div>

        {/* Footer note */}
        <p className="mt-6 text-center text-xs text-muted-foreground">
          Questions about this invoice? Reply to the email from{" "}
          <span className="font-medium text-foreground">{issuerLabel}</span>.
        </p>
      </main>
    </div>
  );
}

function Detail({
  label,
  value,
  mono,
}: {
  label: string;
  value: React.ReactNode;
  mono?: boolean;
}) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </dt>
      <dd
        className={cn(
          "mt-1 text-foreground",
          mono && "font-mono text-xs"
        )}
      >
        {value}
      </dd>
    </div>
  );
}

function LoadingShell() {
  return (
    <div className="min-h-screen bg-background paper-grain">
      <div className="container py-24">
        <div className="mx-auto max-w-2xl animate-pulse space-y-6">
          <div className="h-8 w-32 rounded-full bg-muted" />
          <div className="h-96 rounded-2xl border bg-card" />
        </div>
      </div>
    </div>
  );
}
