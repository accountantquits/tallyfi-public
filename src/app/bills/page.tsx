"use client";

import { useEffect, useState } from "react";
import { usePrivy } from "@privy-io/react-auth";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Search, ChevronLeft, ChevronRight } from "lucide-react";
import { useMemo } from "react";
import { TopNav } from "@/components/top-nav";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { formatCurrency, formatInvoiceDate } from "@/lib/utils";
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from "@/components/ui/table";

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
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 20;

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

  const filtered = useMemo(() => {
    if (!search) return bills;
    const q = search.toLowerCase();
    return bills.filter(
      (b) =>
        b.issuerCompany?.toLowerCase().includes(q) ||
        b.issuerName?.toLowerCase().includes(q) ||
        b.issuerEmail?.toLowerCase().includes(q) ||
        b.xeroInvoiceNumber?.toLowerCase().includes(q) ||
        b.description.toLowerCase().includes(q) ||
        b.paymentTxHash?.toLowerCase().includes(q) ||
        String(b.internalRef).includes(q)
    );
  }, [bills, search]);

  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const from = filtered.length === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, filtered.length);

  return (
    <div className="min-h-screen">
      <TopNav />

      <main className="container max-w-6xl py-8">
        <div className="mb-6">
          <h1 className="font-display text-3xl italic tracking-tight">Bills</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Invoices sent to you from other businesses.
          </p>
        </div>

        <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
          {/* Search + pagination */}
          <div className="flex items-center justify-between gap-4 border-b px-4 py-2">
            <div className="flex flex-1 items-center gap-2">
              <Search className="h-4 w-4 text-muted-foreground" />
              <input
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                placeholder="Search (company name, invoice #, description, transaction hash)"
                className="flex-1 bg-transparent text-sm placeholder:text-muted-foreground focus:outline-none"
              />
            </div>
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              <span>
                <span className="underline">{from}-{to}</span> of {filtered.length}
              </span>
              <Button size="icon" variant="ghost" className="h-7 w-7"
                disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button size="icon" variant="ghost" className="h-7 w-7"
                disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40 hover:bg-muted/40">
                <TableHead>Date</TableHead>
                <TableHead>Invoice #</TableHead>
                <TableHead>From</TableHead>
                <TableHead>Description</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-16 text-center text-sm text-muted-foreground">
                    Loading…
                  </TableCell>
                </TableRow>
              ) : paginated.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-16 text-center">
                    <div className="mx-auto max-w-sm text-sm text-muted-foreground">
                      {search ? (
                        <>No bills match "{search}".</>
                      ) : (
                        <>No bills yet. They appear here when someone invoices you.</>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                paginated.map((bill) => {
                  const displayNumber = bill.xeroInvoiceNumber ?? `#${bill.internalRef}`;
                  const issuerLabel = bill.issuerCompany ?? bill.issuerName ?? bill.issuerEmail ?? "—";
                  return (
                    <TableRow key={bill.id} className="cursor-pointer hover:bg-muted/40">
                      <TableCell className="text-sm">
                        <Link href={`/bills/${bill.id}`} className="hover:underline">
                          {formatInvoiceDate(bill.createdAt)}
                        </Link>
                      </TableCell>
                      <TableCell className="font-mono text-sm text-muted-foreground">
                        {displayNumber}
                      </TableCell>
                      <TableCell className="text-sm font-medium">
                        <Link href={`/bills/${bill.id}`} className="hover:underline">
                          {issuerLabel}
                        </Link>
                      </TableCell>
                      <TableCell className="max-w-xs truncate text-sm text-muted-foreground">
                        {bill.description}
                      </TableCell>
                      <TableCell className={`font-mono text-sm tabular-nums ${bill.status === "PAID" ? "text-success" : ""}`}>
                        {bill.status === "PAID" ? "+" : ""}{formatCurrency(bill.amount, bill.currency)}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={bill.status} />
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      </main>
    </div>
  );
}
