"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useEffect, useRef } from "react";
import { usePrivy } from "@privy-io/react-auth";
import { ArrowLeft, ChevronDown, Loader2, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { TopNav } from "@/components/top-nav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { UsdcIcon } from "@/components/usdc-icon";
import { shortenAddress } from "@/lib/utils";
import { ContactForm } from "@/app/contacts/page";

interface LineItem {
  id: number;
  description: string;
  qty: number;
  unitPrice: string;
  taxPct: number;
}

interface Settings {
  user: { email: string | null; walletAddress: string | null };
  company: {
    name: string;
    addressLine1?: string | null;
    city?: string | null;
    state?: string | null;
    postalCode?: string | null;
    country?: string | null;
    taxNumber?: string | null;
  } | null;
}

interface Contact {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  companyName: string | null;
  defaultRevenueAccountCode: string | null;
}

interface XeroAcct { id: string; code: string; name: string; type: string }
interface XeroAccountsData {
  assetAccounts: XeroAcct[];
  revenueAccounts: XeroAcct[];
  defaults: { assetAccountCode: string; revenueAccountCode: string };
  totalSynced: number;
}

const TODAY = new Date().toISOString().split("T")[0];
const DUE_DEFAULT = new Date(Date.now() + 30 * 86400000).toISOString().split("T")[0];

const EMPTY_CONTACT_FORM = {
  email: "",
  firstName: "",
  lastName: "",
  companyName: "",
  companyType: "",
  country: "",
  state: "",
  city: "",
  postalCode: "",
  addressLine1: "",
  addressLine2: "",
  taxNumber: "",
  registrationNumber: "",
  defaultRevenueAccountCode: "",
};

let nextId = 2;

export default function NewInvoicePage() {
  const router = useRouter();
  const { ready, authenticated } = usePrivy();
  const [submitting, setSubmitting] = useState(false);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [xeroAccounts, setXeroAccounts] = useState<XeroAccountsData | null>(null);
  const [assetAccountCode, setAssetAccountCode] = useState("");
  const [revenueAccountCode, setRevenueAccountCode] = useState("");

  // Contacts
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [selectedContact, setSelectedContact] = useState<Contact | null>(null);

  // Client picker dropdown
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerSearch, setPickerSearch] = useState("");
  const pickerRef = useRef<HTMLDivElement>(null);

  // New client modal
  const [newClientModal, setNewClientModal] = useState(false);
  const [newClientForm, setNewClientForm] = useState(EMPTY_CONTACT_FORM);
  const [savingClient, setSavingClient] = useState(false);

  // Dates
  const [issueDate] = useState(TODAY);
  const [dueDate, setDueDate] = useState(DUE_DEFAULT);

  // Line items
  const [items, setItems] = useState<LineItem[]>([
    { id: 1, description: "", qty: 1, unitPrice: "", taxPct: 0 },
  ]);

  useEffect(() => {
    if (ready && !authenticated) router.push("/");
  }, [ready, authenticated, router]);

  useEffect(() => {
    fetch("/api/settings").then((r) => r.json()).then(setSettings).catch(() => {});
    fetch("/api/contacts").then((r) => r.json()).then(setContacts).catch(() => {});
    fetch("/api/xero/accounts")
      .then((r) => r.json())
      .then((d: XeroAccountsData) => {
        if (d.totalSynced > 0) {
          setXeroAccounts(d);
          setAssetAccountCode(d.defaults.assetAccountCode);
          setRevenueAccountCode(d.defaults.revenueAccountCode);
        }
      })
      .catch(() => {});
  }, []);

  // Close picker on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setPickerOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const selectContact = (c: Contact) => {
    setSelectedContact(c);
    // If contact has a default revenue account, apply it
    if (c.defaultRevenueAccountCode) {
      setRevenueAccountCode(c.defaultRevenueAccountCode);
    }
    setPickerOpen(false);
    setPickerSearch("");
  };

  const clearContact = () => {
    setSelectedContact(null);
    // Reset revenue to default
    if (xeroAccounts) setRevenueAccountCode(xeroAccounts.defaults.revenueAccountCode);
  };

  const saveNewClient = async () => {
    if (!newClientForm.email) { toast.error("Email is required"); return; }
    setSavingClient(true);
    try {
      const res = await fetch("/api/contacts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newClientForm),
      });
      const created = await res.json() as Contact;
      if (!res.ok) throw new Error((created as { error?: string }).error ?? "Failed");
      setContacts((prev) => [...prev, created]);
      selectContact(created);
      setNewClientModal(false);
      setNewClientForm(EMPTY_CONTACT_FORM);
      toast.success("Client saved");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setSavingClient(false);
    }
  };

  // ── Computed totals ──────────────────────────────────────────
  const lineAmounts = items.map((item) => {
    const base = (parseFloat(item.unitPrice) || 0) * item.qty;
    const tax = base * (item.taxPct / 100);
    return { base, tax, total: base + tax };
  });
  const subtotal = lineAmounts.reduce((s, l) => s + l.base, 0);
  const totalTax = lineAmounts.reduce((s, l) => s + l.tax, 0);
  const grandTotal = subtotal + totalTax;

  const addItem = () => {
    setItems((prev) => [
      ...prev,
      { id: nextId++, description: "", qty: 1, unitPrice: "", taxPct: 0 },
    ]);
  };

  const removeItem = (id: number) =>
    setItems((prev) => prev.filter((i) => i.id !== id));

  const updateItem = (id: number, patch: Partial<LineItem>) =>
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, ...patch } : i)));

  // ── Submit ───────────────────────────────────────────────────
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedContact) { toast.error("Please select a client"); return; }
    if (grandTotal <= 0) { toast.error("Total must be greater than $0.00"); return; }

    setSubmitting(true);

    const description = items
      .filter((i) => i.description.trim())
      .map((i) => (i.qty !== 1 ? `${i.description} (×${i.qty})` : i.description))
      .join("; ");

    const customerName =
      [selectedContact.firstName, selectedContact.lastName].filter(Boolean).join(" ") ||
      selectedContact.companyName ||
      "";

    try {
      const res = await fetch("/api/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName,
          customerEmail: selectedContact.email,
          customerCompany: selectedContact.companyName || null,
          description: description || "Services rendered",
          amount: grandTotal.toFixed(2),
          currency: "USD",
          dueDate: dueDate || null,
          assetAccountCode: assetAccountCode || null,
          revenueAccountCode: revenueAccountCode || null,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to create invoice");

      toast.success(
        data.xeroInvoiceNumber
          ? `Invoice ${data.xeroInvoiceNumber} created and synced to Xero`
          : "Invoice created."
      );
      router.push("/dashboard");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong");
      setSubmitting(false);
    }
  };

  const company = settings?.company;
  const receivingWallet = settings?.user?.walletAddress;

  // Filtered contacts for picker
  const filteredContacts = contacts.filter((c) => {
    const q = pickerSearch.toLowerCase();
    return (
      c.email.includes(q) ||
      (c.companyName ?? "").toLowerCase().includes(q) ||
      (c.firstName ?? "").toLowerCase().includes(q) ||
      (c.lastName ?? "").toLowerCase().includes(q)
    );
  });

  const contactLabel = (c: Contact) => {
    const name = c.companyName ||
      [c.firstName, c.lastName].filter(Boolean).join(" ");
    return name ? `${name} (${c.email})` : c.email;
  };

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

        <form onSubmit={handleSubmit}>
          <div className="rounded-2xl border bg-card shadow-sm">

            {/* Header row */}
            <div className="flex flex-wrap items-start justify-between gap-4 border-b px-6 py-5">
              <div>
                <h1 className="font-bold text-3xl tracking-tight">New Invoice</h1>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  Number assigned on creation
                </p>
              </div>
              <div className="flex flex-col items-end gap-1 text-sm">
                <span className="text-muted-foreground">
                  Issued on{" "}
                  <span className="font-medium text-foreground">
                    {new Date(issueDate).toLocaleDateString("en-US", {
                      month: "long", day: "numeric", year: "numeric",
                    })}
                  </span>
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-muted-foreground">Due</span>
                  <Input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="h-7 w-36 text-xs"
                  />
                </div>
              </div>
            </div>

            {/* From / To */}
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
                          .filter(Boolean).join(", ")}
                      </p>
                    )}
                    {company.country && <p>{company.country}</p>}
                    {company.taxNumber && (
                      <p className="text-muted-foreground">Tax: {company.taxNumber}</p>
                    )}
                    {settings?.user?.email && (
                      <p className="text-muted-foreground">{settings.user.email}</p>
                    )}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Add your company info in{" "}
                    <Link href="/settings" className="underline">
                      Settings → Company
                    </Link>
                  </p>
                )}
              </div>

              {/* Bill To — client picker */}
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Your client information
                </p>

                {selectedContact ? (
                  /* Selected state */
                  <div className="rounded-lg border bg-muted/30 px-4 py-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-sm">
                        <p className="font-semibold">
                          {selectedContact.companyName ||
                            [selectedContact.firstName, selectedContact.lastName]
                              .filter(Boolean).join(" ") ||
                            selectedContact.email}
                        </p>
                        {selectedContact.companyName && (
                          <p className="text-muted-foreground">
                            {[selectedContact.firstName, selectedContact.lastName]
                              .filter(Boolean).join(" ")}
                          </p>
                        )}
                        <p className="text-muted-foreground">{selectedContact.email}</p>
                      </div>
                      <button
                        type="button"
                        onClick={clearContact}
                        className="mt-0.5 rounded p-0.5 hover:bg-muted"
                      >
                        <X className="h-4 w-4 text-muted-foreground" />
                      </button>
                    </div>
                  </div>
                ) : (
                  /* Picker */
                  <div ref={pickerRef} className="relative">
                    <button
                      type="button"
                      onClick={() => setPickerOpen((v) => !v)}
                      className="flex w-full items-center justify-between rounded-lg border bg-background px-3 py-2.5 text-sm text-muted-foreground transition-colors hover:border-foreground/40"
                    >
                      Find or add new client
                      <ChevronDown className="h-4 w-4 shrink-0" />
                    </button>

                    {pickerOpen && (
                      <div className="absolute left-0 right-0 top-full z-20 mt-1 rounded-lg border bg-background shadow-lg">
                        {/* Search */}
                        <div className="border-b p-2">
                          <Input
                            autoFocus
                            placeholder="Start typing to search"
                            value={pickerSearch}
                            onChange={(e) => setPickerSearch(e.target.value)}
                            className="h-8 text-sm"
                          />
                        </div>

                        <div className="max-h-64 overflow-y-auto py-1">
                          {/* Add new */}
                          <button
                            type="button"
                            onClick={() => {
                              setPickerOpen(false);
                              setNewClientForm({
                                ...EMPTY_CONTACT_FORM,
                                email: pickerSearch.includes("@") ? pickerSearch : "",
                              });
                              setNewClientModal(true);
                            }}
                            className="flex w-full items-center gap-2 px-3 py-2 text-sm text-primary hover:bg-muted"
                          >
                            <Plus className="h-4 w-4" />
                            Add a new client
                          </button>

                          {/* Existing contacts */}
                          {filteredContacts.length > 0 && (
                            <>
                              <p className="px-3 py-1.5 text-xs font-semibold text-muted-foreground">
                                Your existing clients
                              </p>
                              {filteredContacts.map((c) => (
                                <button
                                  key={c.id}
                                  type="button"
                                  onClick={() => selectContact(c)}
                                  className="w-full px-3 py-2 text-left text-sm hover:bg-muted"
                                >
                                  {contactLabel(c)}
                                </button>
                              ))}
                            </>
                          )}

                          {filteredContacts.length === 0 && pickerSearch && (
                            <p className="px-3 py-3 text-center text-xs text-muted-foreground">
                              No matches — add as new client above
                            </p>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Payment method */}
            <div className="border-b px-6 py-4">
              <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Payment method
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2 rounded-lg border bg-muted/40 px-3 py-2">
                  <UsdcIcon className="h-5 w-5" />
                  <span className="text-sm font-medium">USDC</span>
                  <span className="text-xs text-muted-foreground">·</span>
                  <span className="text-xs text-muted-foreground">Sepolia</span>
                </div>
                {receivingWallet && (
                  <div className="flex items-center gap-2 rounded-lg border bg-muted/40 px-3 py-2">
                    <span className="text-xs text-muted-foreground">Receiving wallet</span>
                    <span className="font-mono text-xs font-medium">
                      {shortenAddress(receivingWallet, 6)}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Line items */}
            <div className="px-6 py-5">
              <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Line items
              </p>

              <div className="mb-2 grid grid-cols-[1fr_60px_110px_80px_90px_32px] gap-2 text-xs font-medium text-muted-foreground">
                <span>Description</span>
                <span className="text-center">Qty</span>
                <span className="text-right">Unit price</span>
                <span className="text-right">Tax %</span>
                <span className="text-right">Amount</span>
                <span />
              </div>

              <div className="space-y-2">
                {items.map((item, idx) => (
                  <div
                    key={item.id}
                    className="grid grid-cols-[1fr_60px_110px_80px_90px_32px] items-center gap-2"
                  >
                    <Input
                      value={item.description}
                      onChange={(e) => updateItem(item.id, { description: e.target.value })}
                      placeholder="Service description"
                      required={idx === 0}
                      className="text-sm"
                    />
                    <Input
                      type="number"
                      min="1"
                      value={item.qty}
                      onChange={(e) =>
                        updateItem(item.id, { qty: Math.max(1, parseInt(e.target.value) || 1) })
                      }
                      className="text-center text-sm tabular-nums"
                    />
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">$</span>
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        value={item.unitPrice}
                        onChange={(e) => updateItem(item.id, { unitPrice: e.target.value })}
                        placeholder="0.00"
                        className="pl-6 text-right text-sm tabular-nums"
                        required={idx === 0}
                      />
                    </div>
                    <div className="relative">
                      <Input
                        type="number"
                        min="0"
                        max="100"
                        step="0.1"
                        value={item.taxPct === 0 ? "" : item.taxPct}
                        onChange={(e) =>
                          updateItem(item.id, { taxPct: parseFloat(e.target.value) || 0 })
                        }
                        placeholder="0"
                        className="pr-6 text-right text-sm tabular-nums"
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">%</span>
                    </div>
                    <div className="text-right font-mono text-sm tabular-nums">
                      ${lineAmounts[idx].total.toFixed(2)}
                    </div>
                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      disabled={items.length === 1}
                      className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-destructive disabled:pointer-events-none disabled:opacity-30"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={addItem}
                className="mt-3 flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
              >
                <Plus className="h-4 w-4" />
                Add line item
              </button>
            </div>

            {/* Totals */}
            <div className="border-t bg-muted/30 px-6 py-4">
              <div className="ml-auto max-w-xs space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span className="tabular-nums">${subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Tax</span>
                  <span className="tabular-nums">${totalTax.toFixed(2)}</span>
                </div>
                <div className="flex justify-between border-t pt-2 font-semibold">
                  <span>Total (USD)</span>
                  <span className="tabular-nums">${grandTotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Customer pays</span>
                  <span className="tabular-nums">{grandTotal.toFixed(2)} USDC</span>
                </div>
              </div>
            </div>

            {/* Chart of accounts */}
            {xeroAccounts && xeroAccounts.totalSynced > 0 && (
              <div className="border-t px-6 py-4">
                <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Chart of accounts
                </p>
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="assetAccount" className="text-xs">Asset account</Label>
                    <Select
                      id="assetAccount"
                      value={assetAccountCode}
                      onChange={(e) => setAssetAccountCode(e.target.value)}
                    >
                      {xeroAccounts.assetAccounts.map((a) => (
                        <option key={a.id} value={a.code}>{a.code} — {a.name}</option>
                      ))}
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="revenueAccount" className="text-xs">Revenue account</Label>
                    <Select
                      id="revenueAccount"
                      value={revenueAccountCode}
                      onChange={(e) => setRevenueAccountCode(e.target.value)}
                    >
                      {xeroAccounts.revenueAccounts.map((a) => (
                        <option key={a.id} value={a.code}>{a.code} — {a.name}</option>
                      ))}
                    </Select>
                  </div>
                </div>
              </div>
            )}

            {/* Actions */}
            <div className="flex items-center justify-end gap-3 border-t px-6 py-4">
              <Button type="button" variant="outline" asChild>
                <Link href="/dashboard">Cancel</Link>
              </Button>
              <Button type="submit" disabled={submitting || !selectedContact}>
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Creating…
                  </>
                ) : (
                  "Create invoice"
                )}
              </Button>
            </div>
          </div>
        </form>
      </main>

      {/* New client modal */}
      {newClientModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-2xl rounded-2xl bg-background shadow-xl">
            <div className="flex items-center justify-between border-b px-6 py-4">
              <h2 className="font-bold text-xl">Who is your client?</h2>
              <button
                type="button"
                onClick={() => setNewClientModal(false)}
                className="rounded-md p-1 hover:bg-muted"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="max-h-[70vh] overflow-y-auto px-6 py-5">
              <ContactForm
                form={newClientForm}
                setForm={setNewClientForm}
                revenueAccounts={xeroAccounts?.revenueAccounts ?? []}
              />
            </div>

            <div className="flex justify-end gap-3 border-t px-6 py-4">
              <Button variant="outline" onClick={() => setNewClientModal(false)}>
                Cancel
              </Button>
              <Button
                onClick={saveNewClient}
                disabled={savingClient || !newClientForm.email}
              >
                {savingClient && <Loader2 className="h-4 w-4 animate-spin" />}
                Create Client
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
