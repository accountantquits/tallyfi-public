"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { usePrivy } from "@privy-io/react-auth";
import { useEffect } from "react";
import { ArrowLeft, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { TopNav } from "@/components/top-nav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { UsdcIcon } from "@/components/usdc-icon";

export default function NewInvoicePage() {
  const router = useRouter();
  const { ready, authenticated } = usePrivy();
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (ready && !authenticated) {
      router.push("/");
    }
  }, [ready, authenticated, router]);

  const [form, setForm] = useState({
    customerName: "",
    customerEmail: "",
    customerCompany: "",
    description: "",
    amount: "",
    currency: "USD",
    dueDate: "",
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      const res = await fetch("/api/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error ?? "Failed to create invoice");
      }

      toast.success(
        data.xeroInvoiceNumber
          ? `Invoice ${data.xeroInvoiceNumber} created and synced to Xero`
          : "Invoice created. Xero sync in progress."
      );
      router.push("/dashboard");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong");
      setSubmitting(false);
    }
  };

  const amount = parseFloat(form.amount) || 0;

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

        <div className="mb-8">
          <h1 className="font-display text-4xl italic tracking-tight">
            New invoice
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Invoice posts to Xero immediately. Customer receives a pay link by
            email.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="font-display text-xl italic">
                Customer
              </CardTitle>
              <CardDescription>
                Who are you billing? They'll receive an email with the invoice.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="customerName">Full name</Label>
                  <Input
                    id="customerName"
                    value={form.customerName}
                    onChange={(e) =>
                      setForm({ ...form, customerName: e.target.value })
                    }
                    placeholder="Patrick"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="customerEmail">Email</Label>
                  <Input
                    id="customerEmail"
                    type="email"
                    value={form.customerEmail}
                    onChange={(e) =>
                      setForm({ ...form, customerEmail: e.target.value })
                    }
                    placeholder="patrick@acme.com"
                    required
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="customerCompany">Company (optional)</Label>
                <Input
                  id="customerCompany"
                  value={form.customerCompany}
                  onChange={(e) =>
                    setForm({ ...form, customerCompany: e.target.value })
                  }
                  placeholder="Acme Corporation"
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="font-display text-xl italic">
                Invoice
              </CardTitle>
              <CardDescription>
                Denominate in USD. Customer pays the equivalent in USDC.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                  placeholder="Web design services — March 2026"
                  rows={3}
                  required
                />
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="amount">Amount (USD)</Label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
                      $
                    </span>
                    <Input
                      id="amount"
                      type="number"
                      step="0.01"
                      min="0.01"
                      value={form.amount}
                      onChange={(e) =>
                        setForm({ ...form, amount: e.target.value })
                      }
                      placeholder="500.00"
                      className="pl-7 font-mono tabular-nums"
                      required
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="dueDate">Due date (optional)</Label>
                  <Input
                    id="dueDate"
                    type="date"
                    value={form.dueDate}
                    onChange={(e) =>
                      setForm({ ...form, dueDate: e.target.value })
                    }
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="font-display text-xl italic">
                Payment
              </CardTitle>
              <CardDescription>
                For this hackathon build, all invoices settle in USDC on Polygon
                Amoy.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between rounded-lg border bg-muted/40 px-4 py-3">
                <div className="flex items-center gap-3">
                  <UsdcIcon className="h-8 w-8" />
                  <div>
                    <div className="font-medium">USDC</div>
                    <div className="text-xs text-muted-foreground">
                      Polygon Amoy testnet · 1:1 peg
                    </div>
                  </div>
                </div>
                <div className="text-right font-mono text-sm tabular-nums">
                  <div className="text-muted-foreground">They'll pay</div>
                  <div className="text-lg font-semibold">
                    {amount > 0 ? amount.toFixed(2) : "0.00"} USDC
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="flex items-center justify-end gap-3">
            <Button type="button" variant="outline" asChild>
              <Link href="/dashboard">Cancel</Link>
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Creating & syncing…
                </>
              ) : (
                "Create invoice"
              )}
            </Button>
          </div>
        </form>
      </main>
    </div>
  );
}
