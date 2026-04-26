"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { usePrivy } from "@privy-io/react-auth";
import { toast } from "sonner";
import { Loader2, Plus, Pencil, Trash2, X, Building2, User } from "lucide-react";
import { TopNav } from "@/components/top-nav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ContactForm, EMPTY_CONTACT_FORM, type ContactFormValues, type XeroAcct } from "@/components/contact-form";

interface Contact {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  companyName: string | null;
  companyType: string | null;
  country: string | null;
  state: string | null;
  city: string | null;
  postalCode: string | null;
  addressLine1: string | null;
  addressLine2: string | null;
  taxNumber: string | null;
  registrationNumber: string | null;
  defaultRevenueAccountCode: string | null;
}

const EMPTY_FORM = EMPTY_CONTACT_FORM;

export default function ContactsPage() {
  const router = useRouter();
  const { ready, authenticated } = usePrivy();
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [revenueAccounts, setRevenueAccounts] = useState<XeroAcct[]>([]); // XeroAcct imported from contact-form
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  // Modal state
  const [modal, setModal] = useState<"closed" | "create" | "edit">("closed");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);

  useEffect(() => {
    if (ready && !authenticated) router.push("/");
  }, [ready, authenticated, router]);

  useEffect(() => {
    if (!ready || !authenticated) return;
    Promise.all([
      fetch("/api/contacts").then((r) => r.json()),
      fetch("/api/xero/accounts").then((r) => r.json()).catch(() => ({ revenueAccounts: [] })),
    ]).then(([c, xa]) => {
      setContacts(c as Contact[]);
      setRevenueAccounts((xa as { revenueAccounts: XeroAcct[] }).revenueAccounts ?? []);
      setLoading(false);
    }).catch(() => {
      toast.error("Failed to load contacts");
      setLoading(false);
    });
  }, [ready, authenticated]);

  const openCreate = () => {
    setForm(EMPTY_FORM);
    setEditingId(null);
    setModal("create");
  };

  const openEdit = (c: Contact) => {
    setForm({
      email: c.email,
      firstName: c.firstName ?? "",
      lastName: c.lastName ?? "",
      companyName: c.companyName ?? "",
      companyType: c.companyType ?? "",
      country: c.country ?? "",
      state: c.state ?? "",
      city: c.city ?? "",
      postalCode: c.postalCode ?? "",
      addressLine1: c.addressLine1 ?? "",
      addressLine2: c.addressLine2 ?? "",
      taxNumber: c.taxNumber ?? "",
      registrationNumber: c.registrationNumber ?? "",
      defaultRevenueAccountCode: c.defaultRevenueAccountCode ?? "",
    });
    setEditingId(c.id);
    setModal("edit");
  };

  const closeModal = () => {
    setModal("closed");
    setEditingId(null);
  };

  const save = async () => {
    if (!form.email) { toast.error("Email is required"); return; }
    setSaving(true);
    try {
      if (modal === "create") {
        const res = await fetch("/api/contacts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(form),
        });
        const created = await res.json() as Contact;
        if (!res.ok) throw new Error((created as { error?: string }).error ?? "Failed");
        setContacts((prev) => [...prev, created].sort((a, b) =>
          (a.companyName ?? a.email).localeCompare(b.companyName ?? b.email)
        ));
        toast.success("Contact created");
      } else {
        const res = await fetch(`/api/contacts/${editingId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(form),
        });
        const updated = await res.json() as Contact;
        if (!res.ok) throw new Error((updated as { error?: string }).error ?? "Failed");
        setContacts((prev) => prev.map((c) => c.id === editingId ? updated : c));
        toast.success("Contact updated");
      }
      closeModal();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setSaving(false);
    }
  };

  const deleteContact = async (id: string) => {
    if (!confirm("Delete this contact? This won't affect existing invoices.")) return;
    setDeleting(id);
    try {
      await fetch(`/api/contacts/${id}`, { method: "DELETE" });
      setContacts((prev) => prev.filter((c) => c.id !== id));
      toast.success("Contact deleted");
    } catch {
      toast.error("Couldn't delete");
    } finally {
      setDeleting(null);
    }
  };

  const filtered = contacts.filter((c) => {
    const q = search.toLowerCase();
    return (
      c.email.includes(q) ||
      (c.companyName ?? "").toLowerCase().includes(q) ||
      (c.firstName ?? "").toLowerCase().includes(q) ||
      (c.lastName ?? "").toLowerCase().includes(q)
    );
  });

  if (!ready || !authenticated || loading) {
    return (
      <div className="min-h-screen">
        <TopNav />
        <div className="container py-24 text-center">
          <p className="text-muted-foreground">Loading…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <TopNav />

      <main className="container max-w-4xl py-8">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="font-bold text-4xl tracking-tight">Contacts</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Manage your clients and their default billing settings.
            </p>
          </div>
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Add contact
          </Button>
        </div>

        {/* Search */}
        <div className="mb-4">
          <Input
            placeholder="Search by name, company or email…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {/* List */}
        {filtered.length === 0 ? (
          <div className="rounded-xl border bg-card py-16 text-center">
            <p className="text-muted-foreground">
              {contacts.length === 0
                ? "No contacts yet. Add your first client."
                : "No contacts match your search."}
            </p>
          </div>
        ) : (
          <div className="divide-y rounded-xl border bg-card">
            {filtered.map((c) => {
              const displayName = c.companyName
                ? c.companyName
                : [c.firstName, c.lastName].filter(Boolean).join(" ") || c.email;
              const sub = c.companyName
                ? [c.firstName, c.lastName].filter(Boolean).join(" ") || c.email
                : c.email;
              const acct = revenueAccounts.find(
                (a) => a.code === c.defaultRevenueAccountCode
              );

              return (
                <div
                  key={c.id}
                  className="flex items-center justify-between px-5 py-4"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted">
                      {c.companyName ? (
                        <Building2 className="h-4 w-4 text-muted-foreground" />
                      ) : (
                        <User className="h-4 w-4 text-muted-foreground" />
                      )}
                    </div>
                    <div>
                      <p className="text-sm font-semibold">{displayName}</p>
                      <p className="text-xs text-muted-foreground">{sub}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    {acct && (
                      <span className="hidden text-xs text-muted-foreground md:block">
                        Revenue: {acct.code} — {acct.name}
                      </span>
                    )}
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => openEdit(c)}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => deleteContact(c.id)}
                        disabled={deleting === c.id}
                        className="text-muted-foreground hover:text-destructive"
                      >
                        {deleting === c.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Trash2 className="h-4 w-4" />
                        )}
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Modal */}
      {modal !== "closed" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-2xl rounded-2xl bg-background shadow-xl">
            <div className="flex items-center justify-between border-b px-6 py-4">
              <h2 className="font-bold text-xl">
                {modal === "create" ? "Who is your client?" : "Edit contact"}
              </h2>
              <button onClick={closeModal} className="rounded-md p-1 hover:bg-muted">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="max-h-[75vh] overflow-y-auto px-6 py-5">
              <ContactForm
                form={form}
                setForm={setForm}
                revenueAccounts={revenueAccounts}
              />
            </div>

            <div className="flex justify-end gap-3 border-t px-6 py-4">
              <Button variant="outline" onClick={closeModal}>Cancel</Button>
              <Button onClick={save} disabled={saving || !form.email}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                {modal === "create" ? "Create Contact" : "Save changes"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

