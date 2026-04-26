"use client";

import Link from "next/link";
import { ArrowUpDown, ChevronLeft, ChevronRight, Search, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/status-badge";
import { UsdcIcon } from "@/components/usdc-icon";
import {
  cn,
  formatCurrency,
  formatInvoiceDate,
} from "@/lib/utils";
import type { InvoiceStatus } from "@prisma/client";

export interface InvoiceRow {
  id: string;
  internalRef: number;
  xeroInvoiceNumber: string | null;
  customerName: string | null;
  customerCompany: string | null;
  customerEmail: string;
  amount: string; // serialized Decimal
  currency: string;
  status: InvoiceStatus;
  payableChain: string;
  payableToken: string;
  paymentTxHash: string | null;
  createdAt: string;
}

export function InvoiceTable({
  invoices: initialInvoices,
}: {
  invoices: InvoiceRow[];
}) {
  const [invoices, setInvoices] = useState(initialInvoices);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const handleDelete = async (id: string) => {
    try {
      const res = await fetch(`/api/invoices/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error ?? "Failed to delete");
      }
      setInvoices((prev) => prev.filter((inv) => inv.id !== id));
      toast.success("Invoice deleted");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed");
    }
  };

  const filtered = useMemo(() => {
    if (!search) return invoices;
    const q = search.toLowerCase();
    return invoices.filter(
      (inv) =>
        inv.customerCompany?.toLowerCase().includes(q) ||
        inv.customerName?.toLowerCase().includes(q) ||
        inv.customerEmail.toLowerCase().includes(q) ||
        inv.xeroInvoiceNumber?.toLowerCase().includes(q) ||
        inv.paymentTxHash?.toLowerCase().includes(q) ||
        String(inv.internalRef).includes(q)
    );
  }, [invoices, search]);

  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const from = filtered.length === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, filtered.length);

  return (
    <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
      {/* Search + pagination row */}
      <div className="flex items-center justify-between gap-4 border-b px-4 py-2">
        <div className="flex flex-1 items-center gap-2">
          <Search className="h-4 w-4 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search (company name, email address, invoice #, transaction hash)"
            className="flex-1 bg-transparent text-sm placeholder:text-muted-foreground focus:outline-none"
          />
        </div>
        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          <span>
            <span className="underline">
              {from}-{to}
            </span>{" "}
            of {filtered.length}
          </span>
          <Button
            size="icon"
            variant="ghost"
            className="h-7 w-7"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            className="h-7 w-7"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <Table>
        <TableHeader>
          <TableRow className="bg-muted/40 hover:bg-muted/40">
            <TableHead className="w-10" />
            <TableHead>
              <SortLabel>Creation Date</SortLabel>
            </TableHead>
            <TableHead>
              <SortLabel>Invoice #</SortLabel>
            </TableHead>
            <TableHead>
              <SortLabel>Name</SortLabel>
            </TableHead>
            <TableHead>
              <SortLabel>Amount</SortLabel>
            </TableHead>
            <TableHead>Payment Method</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="w-10" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {paginated.length === 0 ? (
            <TableRow>
              <TableCell colSpan={8} className="py-16 text-center">
                <div className="mx-auto max-w-sm text-sm text-muted-foreground">
                  {search ? (
                    <>No invoices match "{search}".</>
                  ) : (
                    <>
                      No invoices yet. Click{" "}
                      <span className="font-medium">New Invoice</span> to
                      create your first one.
                    </>
                  )}
                </div>
              </TableCell>
            </TableRow>
          ) : (
            paginated.map((invoice) => (
              <InvoiceRowDisplay
                key={invoice.id}
                invoice={invoice}
                onDelete={handleDelete}
              />
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
}

function InvoiceRowDisplay({
  invoice,
  onDelete,
}: {
  invoice: InvoiceRow;
  onDelete: (id: string) => void;
}) {
  const [deleting, setDeleting] = useState(false);
  const displayNumber =
    invoice.xeroInvoiceNumber ?? `#${invoice.internalRef} (syncing…)`;
  const chainLabel = invoice.payableChain === "sepolia" ? "Sepolia" : invoice.payableChain;
  const canDelete = invoice.status !== "PAID";

  const handleDelete = async () => {
    if (!confirm(`Delete invoice ${displayNumber}? This cannot be undone.`)) return;
    setDeleting(true);
    await onDelete(invoice.id);
    setDeleting(false);
  };

  return (
    <TableRow className="group">
      <TableCell>
        <input
          type="checkbox"
          className="h-4 w-4 rounded border-muted-foreground/30"
        />
      </TableCell>
      <TableCell className="text-sm">
        <Link
          href={`/invoices/${invoice.id}`}
          className="hover:underline"
        >
          {formatInvoiceDate(invoice.createdAt)}
        </Link>
      </TableCell>
      <TableCell className="text-sm font-mono text-muted-foreground">
        {displayNumber}
      </TableCell>
      <TableCell className="text-sm">
        {invoice.customerCompany ?? invoice.customerName ?? invoice.customerEmail.split("@")[0]}
      </TableCell>
      <TableCell
        className={cn(
          "text-sm font-mono tabular-nums",
          invoice.status === "PAID" ? "text-success" : "text-foreground"
        )}
      >
        {invoice.status === "PAID" ? "+" : ""}
        {formatCurrency(invoice.amount, invoice.currency)}
      </TableCell>
      <TableCell>
        <div className="flex items-center gap-2 text-sm">
          <UsdcIcon className="h-5 w-5" />
          <span>
            {invoice.payableToken} ({chainLabel})
          </span>
        </div>
      </TableCell>
      <TableCell>
        <StatusBadge status={invoice.status} />
      </TableCell>
      <TableCell>
        {canDelete && (
          <button
            onClick={handleDelete}
            disabled={deleting}
            className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 hover:bg-muted hover:text-destructive disabled:pointer-events-none disabled:opacity-40"
            title="Delete invoice"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        )}
      </TableCell>
    </TableRow>
  );
}

function SortLabel({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 text-foreground">
      {children}
      <ArrowUpDown className="h-3 w-3 opacity-40" />
    </span>
  );
}
