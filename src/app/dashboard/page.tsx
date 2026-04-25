"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { usePrivy } from "@privy-io/react-auth";
import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { TopNav } from "@/components/top-nav";
import { Button } from "@/components/ui/button";
import { InvoiceTable, type InvoiceRow } from "@/components/invoice-table";
import { ConnectXeroButton } from "@/components/connect-xero-button";

interface XeroStatus {
  connected: boolean;
  tenantName: string | null;
}

export default function DashboardPage() {
  const { ready, authenticated, login } = usePrivy();
  const router = useRouter();
  const [invoices, setInvoices] = useState<InvoiceRow[] | null>(null);
  const [xeroStatus, setXeroStatus] = useState<XeroStatus | null>(null);

  // Redirect unauth'd users to landing
  useEffect(() => {
    if (ready && !authenticated) {
      router.push("/");
    }
  }, [ready, authenticated, router]);

  // Load data once authenticated
  useEffect(() => {
    if (!ready || !authenticated) return;

    fetch("/api/invoices")
      .then((r) => r.json())
      .then((data) => setInvoices(data.invoices ?? []))
      .catch(() => setInvoices([]));

    fetch("/api/xero/status")
      .then((r) => r.json())
      .then(setXeroStatus)
      .catch(() =>
        setXeroStatus({ connected: false, tenantName: null })
      );
  }, [ready, authenticated]);

  if (!ready || !authenticated) {
    return (
      <div className="min-h-screen">
        <TopNav />
        <div className="container py-24 text-center">
          <p className="text-muted-foreground">Loading…</p>
        </div>
      </div>
    );
  }

  const xeroConnected = xeroStatus?.connected ?? false;

  return (
    <div className="min-h-screen">
      <TopNav />

      <main className="container py-8">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-4xl italic tracking-tight">
              Invoices
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Track receivables across fiat and crypto in one place.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <ConnectXeroButton
              connected={xeroConnected}
              tenantName={xeroStatus?.tenantName}
              variant="outline"
            />
            <Button asChild disabled={!xeroConnected}>
              <Link
                href={xeroConnected ? "/invoices/new" : "#"}
                aria-disabled={!xeroConnected}
              >
                <Plus className="h-4 w-4" />
                New Invoice
              </Link>
            </Button>
          </div>
        </div>

        {!xeroConnected && (
          <div className="mb-6 rounded-xl border border-warning/30 bg-warning-muted/60 p-5">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 h-2 w-2 animate-pulse rounded-full bg-warning" />
              <div className="flex-1">
                <h3 className="font-medium">Connect your Xero account to get started</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  TallyFi posts invoices and payments directly to your Xero
                  general ledger. Use the Demo Company for testing.
                </p>
              </div>
              <ConnectXeroButton connected={false} />
            </div>
          </div>
        )}

        {invoices === null ? (
          <TableSkeleton />
        ) : (
          <InvoiceTable invoices={invoices} />
        )}
      </main>
    </div>
  );
}

function TableSkeleton() {
  return (
    <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
      <div className="animate-pulse">
        <div className="border-b px-4 py-3">
          <div className="h-5 w-1/3 rounded bg-muted" />
        </div>
        {Array.from({ length: 5 }).map((_, i) => (
          <div
            key={i}
            className="flex items-center gap-4 border-b px-4 py-4 last:border-0"
          >
            <div className="h-4 w-4 rounded bg-muted" />
            <div className="h-4 flex-1 rounded bg-muted" />
            <div className="h-4 w-24 rounded bg-muted" />
            <div className="h-6 w-20 rounded-full bg-muted" />
          </div>
        ))}
      </div>
    </div>
  );
}
