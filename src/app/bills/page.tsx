"use client";

import { useEffect, useState } from "react";
import { usePrivy } from "@privy-io/react-auth";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowUpRight, CheckCircle2, Clock, FileText } from "lucide-react";
import { TopNav } from "@/components/top-nav";
import { StatusBadge } from "@/components/status-badge";
import { formatCurrency, formatInvoiceDate, shortenTxHash, txExplorerUrl } from "@/lib/utils";

interface Bill {
  id: string;
  internalRef: number;
  xeroInvoiceNumber: string | null;
  status: "AWAITING_PAYMENT" | "PAID" | "DRAFT" | "VOIDED";
  description: string;
  amount: string;
  currency: string;
  dueDate: string | null;
  createdAt: string;
  paidAt: string | null;
  paymentTxHash: string | null;
  issuerName: string | null;
  issuerCompany: string | null;
  issuerEmail: string | null;
}

export default function BillsPage() {
  const { ready, authenticated } = usePrivy();
  const router = useRouter();
  const [bills, setBills] = useState<Bill[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (ready && !authenticated) router.push("/");
  }, [ready, authenticated, router]);

  useEffect(() => {
    if (!authenticated) return;
    fetch("/api/bills")
      .then((r) => r.json())
      .then((data) => {
        setBills(data.bills ?? []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [authenticated]);

  const paid = bills.filter((b) => b.status === "PAID");
  const pending = bills.filter((b) => b.status === "AWAITING_PAYMENT");

  return (
    <div className="min-h-screen">
      <TopNav />

      <main className="container max-w-4xl py-8">
        <div className="mb-6">
          <h1 className="font-display text-3xl italic tracking-tight">Bills</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Invoices sent to you from other businesses.
          </p>
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-20 animate-pulse rounded-xl border bg-muted/30" />
            ))}
          </div>
        ) : bills.length === 0 ? (
          <div className="rounded-xl border bg-card py-20 text-center shadow-sm">
            <FileText className="mx-auto h-8 w-8 text-muted-foreground/40" />
            <p className="mt-3 text-sm text-muted-foreground">
              No bills yet. Bills appear here when someone invoices you.
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Pending */}
            {pending.length > 0 && (
              <section>
                <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  <Clock className="h-3.5 w-3.5" />
                  Awaiting payment ({pending.length})
                </div>
                <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
                  {pending.map((bill, i) => (
                    <BillRow key={bill.id} bill={bill} last={i === pending.length - 1} />
                  ))}
                </div>
              </section>
            )}

            {/* Paid */}
            {paid.length > 0 && (
              <section>
                <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Paid ({paid.length})
                </div>
                <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
                  {paid.map((bill, i) => (
                    <BillRow key={bill.id} bill={bill} last={i === paid.length - 1} />
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

function BillRow({ bill, last }: { bill: Bill; last: boolean }) {
  const displayNumber = bill.xeroInvoiceNumber ?? `#${bill.internalRef}`;
  const issuerLabel = bill.issuerCompany ?? bill.issuerName ?? bill.issuerEmail ?? "Unknown";

  return (
    <div className={`flex items-center justify-between gap-4 px-5 py-4 ${!last ? "border-b" : ""}`}>
      {/* Left — invoice info */}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="font-mono text-sm text-muted-foreground">{displayNumber}</span>
          <span className="text-muted-foreground">·</span>
          <span className="truncate text-sm font-medium">{issuerLabel}</span>
        </div>
        <p className="mt-0.5 truncate text-xs text-muted-foreground">{bill.description}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {formatInvoiceDate(bill.createdAt)}
          {bill.paidAt && (
            <> · Paid {formatInvoiceDate(bill.paidAt)}</>
          )}
        </p>
      </div>

      {/* Right — amount, status, tx link */}
      <div className="flex shrink-0 items-center gap-4">
        <span className={`font-mono text-sm tabular-nums font-medium ${bill.status === "PAID" ? "text-success" : ""}`}>
          {bill.status === "PAID" ? "+" : ""}{formatCurrency(bill.amount, bill.currency)}
        </span>
        <StatusBadge status={bill.status} />
        {bill.status === "AWAITING_PAYMENT" && (
          <Link
            href={`/pay/${bill.id}`}
            className="rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90"
          >
            Pay now
          </Link>
        )}
        {bill.paymentTxHash && (
          <a
            href={txExplorerUrl(bill.paymentTxHash)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
          >
            {shortenTxHash(bill.paymentTxHash)}
            <ArrowUpRight className="h-3 w-3" />
          </a>
        )}
      </div>
    </div>
  );
}
