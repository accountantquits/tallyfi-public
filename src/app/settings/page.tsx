"use client";

import { useRouter } from "next/navigation";
import { usePrivy } from "@privy-io/react-auth";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Info, Loader2, Unlink, Link2 } from "lucide-react";
import { TopNav } from "@/components/top-nav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface SettingsData {
  user: {
    displayName: string | null;
    email: string | null;
    walletAddress: string | null;
    notifyOnInvoiceCreated: boolean;
    notifyOnInvoicePaid: boolean;
    notifyOnInvoiceReceived: boolean;
    notifyOnPaymentMade: boolean;
  };
  company: {
    name: string;
    companyType: string | null;
    country: string | null;
    state: string | null;
    city: string | null;
    postalCode: string | null;
    addressLine1: string | null;
    addressLine2: string | null;
    taxNumber: string | null;
    registrationNumber: string | null;
  } | null;
  xero: {
    connected: boolean;
    tenantName: string | null;
    connectedAt: string | null;
  };
}

const SECTIONS = [
  { id: "personal", label: "Personal" },
  { id: "company", label: "Company" },
  { id: "notifications", label: "Notifications" },
  { id: "xero", label: "Xero" },
  { id: "xero-accounts", label: "Xero Accounts" },
];

export default function SettingsPage() {
  const router = useRouter();
  const { ready, authenticated } = usePrivy();
  const [active, setActive] = useState("personal");
  const [data, setData] = useState<SettingsData | null>(null);

  useEffect(() => {
    if (ready && !authenticated) router.push("/");
  }, [ready, authenticated, router]);

  useEffect(() => {
    if (!ready || !authenticated) return;
    fetch("/api/settings")
      .then((r) => r.json())
      .then(setData)
      .catch(() => toast.error("Failed to load settings"));
  }, [ready, authenticated]);

  if (!ready || !authenticated || !data) {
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

      <main className="container max-w-5xl py-8">
        <div className="mb-8">
          <h1 className="font-bold text-4xl tracking-tight">
            Settings
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage your profile, organization, and integrations.
          </p>
        </div>

        <div className="grid gap-8 md:grid-cols-[200px_1fr]">
          {/* Side nav */}
          <nav className="space-y-1">
            {SECTIONS.map((s) => (
              <button
                key={s.id}
                onClick={() => setActive(s.id)}
                className={cn(
                  "block w-full rounded-md px-3 py-2 text-left text-sm transition-colors",
                  active === s.id
                    ? "bg-secondary font-medium text-foreground"
                    : "text-muted-foreground hover:bg-secondary/50"
                )}
              >
                {s.label}
              </button>
            ))}
          </nav>

          <div className="space-y-6">
            {active === "personal" && (
              <PersonalSection
                user={data.user}
                onUpdate={(u) =>
                  setData({ ...data, user: { ...data.user, ...u } })
                }
              />
            )}
            {active === "company" && (
              <CompanySection
                company={data.company}
                onUpdate={(c) => setData({ ...data, company: c })}
              />
            )}
            {active === "notifications" && (
              <NotificationsSection
                user={data.user}
                onUpdate={(u) =>
                  setData({ ...data, user: { ...data.user, ...u } })
                }
              />
            )}
            {active === "xero" && <XeroSection xero={data.xero} />}
            {active === "xero-accounts" && (
              <XeroAccountsSection connected={data.xero.connected} />
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

// ─── Personal ─────────────────────────────────────────────────

function PersonalSection({
  user,
  onUpdate,
}: {
  user: SettingsData["user"];
  onUpdate: (u: Partial<SettingsData["user"]>) => void;
}) {
  const [displayName, setDisplayName] = useState(user.displayName ?? "");
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/settings/personal", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName }),
      });
      if (!res.ok) throw new Error();
      onUpdate({ displayName });
      toast.success("Personal details updated");
    } catch {
      toast.error("Couldn't save");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-bold text-xl">
          Personal details
        </CardTitle>
        <CardDescription>
          How you appear on invoices and in customer emails.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <InfoBanner>
          Your name is shown on invoices you issue. Customers see emails from
          "{displayName || "Your name"} via TallyFi".
        </InfoBanner>

        <div className="space-y-2">
          <Label htmlFor="displayName">Display name</Label>
          <Input
            id="displayName"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Jane Doe"
          />
        </div>
        <div className="space-y-2">
          <Label>Email</Label>
          <Input value={user.email ?? ""} disabled />
          <p className="text-xs text-muted-foreground">
            Linked via Privy. To change, contact support.
          </p>
        </div>

        <div className="flex justify-end">
          <Button onClick={save} disabled={saving}>
            {saving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Saving…
              </>
            ) : (
              "Save changes"
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Company ──────────────────────────────────────────────────

function CompanySection({
  company,
  onUpdate,
}: {
  company: SettingsData["company"];
  onUpdate: (c: SettingsData["company"]) => void;
}) {
  const [form, setForm] = useState({
    name: company?.name ?? "",
    companyType: company?.companyType ?? "",
    country: company?.country ?? "United States",
    state: company?.state ?? "",
    city: company?.city ?? "",
    postalCode: company?.postalCode ?? "",
    addressLine1: company?.addressLine1 ?? "",
    addressLine2: company?.addressLine2 ?? "",
    taxNumber: company?.taxNumber ?? "",
    registrationNumber: company?.registrationNumber ?? "",
  });
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/settings/company", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!res.ok) throw new Error();
      onUpdate(form);
      toast.success("Company details updated");
    } catch {
      toast.error("Couldn't save");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-bold text-xl">
          Company details
        </CardTitle>
        <CardDescription>
          Used on all future invoices and customer-facing emails.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <InfoBanner>
          Changes here affect every new invoice. Existing invoices keep the
          details they were issued with.
        </InfoBanner>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="name">Company name *</Label>
            <Input
              id="name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Build On Story LLC"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="companyType">Company type</Label>
            <Select
              id="companyType"
              value={form.companyType}
              onChange={(e) =>
                setForm({ ...form, companyType: e.target.value })
              }
            >
              <option value="">Select…</option>
              <option value="LLC">Limited Liability Company</option>
              <option value="Corporation">Corporation</option>
              <option value="SoleTrader">Sole Trader</option>
              <option value="Partnership">Partnership</option>
              <option value="Other">Other</option>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="country">Country</Label>
            <Input
              id="country"
              value={form.country}
              onChange={(e) => setForm({ ...form, country: e.target.value })}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="state">State / Region</Label>
            <Input
              id="state"
              value={form.state}
              onChange={(e) => setForm({ ...form, state: e.target.value })}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="city">City</Label>
            <Input
              id="city"
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="postalCode">Postal code</Label>
            <Input
              id="postalCode"
              value={form.postalCode}
              onChange={(e) =>
                setForm({ ...form, postalCode: e.target.value })
              }
            />
          </div>
          <div className="space-y-2 md:col-span-2">
            <Label htmlFor="addressLine1">Address line 1</Label>
            <Input
              id="addressLine1"
              value={form.addressLine1}
              onChange={(e) =>
                setForm({ ...form, addressLine1: e.target.value })
              }
            />
          </div>
          <div className="space-y-2 md:col-span-2">
            <Label htmlFor="addressLine2">Address line 2</Label>
            <Input
              id="addressLine2"
              value={form.addressLine2}
              onChange={(e) =>
                setForm({ ...form, addressLine2: e.target.value })
              }
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="taxNumber">Tax number</Label>
            <Input
              id="taxNumber"
              value={form.taxNumber}
              onChange={(e) =>
                setForm({ ...form, taxNumber: e.target.value })
              }
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="registrationNumber">Registration number</Label>
            <Input
              id="registrationNumber"
              value={form.registrationNumber}
              onChange={(e) =>
                setForm({ ...form, registrationNumber: e.target.value })
              }
            />
          </div>
        </div>

        <div className="flex justify-end">
          <Button onClick={save} disabled={saving || !form.name}>
            {saving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Saving…
              </>
            ) : (
              "Save changes"
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Notifications ────────────────────────────────────────────

function NotificationsSection({
  user,
  onUpdate,
}: {
  user: SettingsData["user"];
  onUpdate: (u: Partial<SettingsData["user"]>) => void;
}) {
  const toggle = async (key: string, value: boolean) => {
    onUpdate({ [key]: value });
    try {
      await fetch("/api/settings/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [key]: value }),
      });
    } catch {
      toast.error("Couldn't update preference");
      onUpdate({ [key]: !value });
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-bold text-xl">
          Notifications
        </CardTitle>
        <CardDescription>
          Which email alerts you'd like to receive.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <ToggleGroup
          heading="As an issuer"
          items={[
            {
              key: "notifyOnInvoiceCreated",
              label: "When I create & send a new invoice",
              value: user.notifyOnInvoiceCreated,
            },
            {
              key: "notifyOnInvoicePaid",
              label: "When an invoice I sent has been paid",
              value: user.notifyOnInvoicePaid,
            },
          ]}
          onToggle={toggle}
        />
        <div className="border-t" />
        <ToggleGroup
          heading="As a payer"
          items={[
            {
              key: "notifyOnInvoiceReceived",
              label: "When I receive a new invoice",
              value: user.notifyOnInvoiceReceived,
            },
            {
              key: "notifyOnPaymentMade",
              label: "When I make a payment",
              value: user.notifyOnPaymentMade,
            },
          ]}
          onToggle={toggle}
        />
      </CardContent>
    </Card>
  );
}

function ToggleGroup({
  heading,
  items,
  onToggle,
}: {
  heading: string;
  items: { key: string; label: string; value: boolean }[];
  onToggle: (key: string, value: boolean) => void;
}) {
  return (
    <div className="grid gap-4 md:grid-cols-[140px_1fr]">
      <div className="text-sm font-semibold">{heading}</div>
      <div className="space-y-3">
        {items.map((item) => (
          <div
            key={item.key}
            className="flex items-center justify-between gap-4"
          >
            <Label htmlFor={item.key} className="cursor-pointer font-normal">
              {item.label}
            </Label>
            <Switch
              id={item.key}
              checked={item.value}
              onCheckedChange={(checked) => onToggle(item.key, checked)}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Xero ─────────────────────────────────────────────────────

function XeroSection({ xero }: { xero: SettingsData["xero"] }) {
  const [disconnecting, setDisconnecting] = useState(false);

  const disconnect = async () => {
    if (!confirm("Disconnect Xero? Future invoices won't sync.")) return;
    setDisconnecting(true);
    try {
      await fetch("/api/xero/disconnect", { method: "POST" });
      toast.success("Xero disconnected");
      window.location.reload();
    } catch {
      toast.error("Couldn't disconnect");
      setDisconnecting(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-bold text-xl">
          Xero connection
        </CardTitle>
        <CardDescription>
          Invoices and payments sync automatically to your Xero general
          ledger.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {xero.connected ? (
          <>
            <div className="flex items-start justify-between gap-4 rounded-lg border bg-success-muted/60 p-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-success" />
                  <span className="text-sm font-medium">Connected</span>
                </div>
                <div className="mt-1 text-sm text-muted-foreground">
                  Linked to{" "}
                  <span className="font-medium text-foreground">
                    {xero.tenantName}
                  </span>
                </div>
              </div>
            </div>

            <div className="rounded-lg border p-4">
              <h4 className="text-sm font-semibold">Chart of accounts</h4>
              <p className="mt-1 text-xs text-muted-foreground">
                These GL accounts are used for automatic journal posting. Codes
                match Xero's Demo Company defaults.
              </p>
              <dl className="mt-3 space-y-1.5 text-sm">
                <AcctRow code="185" name="USDC Wallet (Current Asset)" />
                <AcctRow code="200" name="Sales (Revenue)" />
                <AcctRow code="610" name="Accounts Receivable" />
                <AcctRow code="497" name="Realised Currency Gains/Losses" />
              </dl>
            </div>

            <div className="flex justify-end">
              <Button
                variant="outline"
                onClick={disconnect}
                disabled={disconnecting}
              >
                <Unlink className="h-4 w-4" />
                Disconnect
              </Button>
            </div>
          </>
        ) : (
          <div className="rounded-lg border border-dashed p-8 text-center">
            <p className="text-sm text-muted-foreground">
              Connect your Xero organization to start syncing invoices.
            </p>
            <Button
              className="mt-4"
              onClick={() => {
                window.location.href = "/api/xero/connect";
              }}
            >
              <Link2 className="h-4 w-4" />
              Connect Xero
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function AcctRow({ code, name }: { code: string; name: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="inline-flex w-10 justify-center rounded bg-muted px-2 py-0.5 font-mono text-xs">
        {code}
      </span>
      <span className="text-sm">{name}</span>
    </div>
  );
}

// ─── Xero Accounts ────────────────────────────────────────────

interface XeroAcct { id: string; code: string; name: string; type: string }
interface XeroAccountsData {
  assetAccounts: XeroAcct[];
  revenueAccounts: XeroAcct[];
  defaults: { assetAccountCode: string; revenueAccountCode: string };
  totalSynced: number;
}

function XeroAccountsSection({ connected }: { connected: boolean }) {
  const [data, setData] = useState<XeroAccountsData | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [assetCode, setAssetCode] = useState("");
  const [revenueCode, setRevenueCode] = useState("");

  const load = () => {
    fetch("/api/xero/accounts")
      .then((r) => r.json())
      .then((d: XeroAccountsData) => {
        setData(d);
        setAssetCode(d.defaults.assetAccountCode);
        setRevenueCode(d.defaults.revenueAccountCode);
      })
      .catch(() => {});
  };

  useEffect(() => { if (connected) load(); }, [connected]);

  const sync = async () => {
    setSyncing(true);
    try {
      const res = await fetch("/api/xero/sync-accounts", { method: "POST" });
      const d = await res.json() as { synced: number };
      toast.success(`Synced ${d.synced} accounts from Xero`);
      load();
    } catch {
      toast.error("Sync failed");
    } finally {
      setSyncing(false);
    }
  };

  const saveDefaults = async () => {
    setSaving(true);
    try {
      await fetch("/api/xero/accounts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assetAccountCode: assetCode, revenueAccountCode: revenueCode }),
      });
      toast.success("Default accounts saved");
    } catch {
      toast.error("Couldn't save");
    } finally {
      setSaving(false);
    }
  };

  if (!connected) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="font-bold text-xl">Xero Accounts</CardTitle>
          <CardDescription>Connect Xero first to manage chart of accounts.</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="font-bold text-xl">Xero Accounts</CardTitle>
            <CardDescription>
              Choose which Xero accounts to use by default when creating invoices.
              {data && <span className="ml-1 text-xs">({data.totalSynced} accounts synced)</span>}
            </CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={sync} disabled={syncing}>
            {syncing ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {syncing ? "Syncing…" : "Refresh from Xero"}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {!data || data.totalSynced === 0 ? (
          <div className="rounded-lg border border-dashed p-6 text-center">
            <p className="text-sm text-muted-foreground">No accounts synced yet.</p>
            <Button className="mt-3" size="sm" onClick={sync} disabled={syncing}>
              {syncing ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Sync from Xero
            </Button>
          </div>
        ) : (
          <>
            <InfoBanner>
              These are the <strong>default</strong> accounts used when creating invoices.
              You can override them per invoice. AR and FX Gains/Losses accounts are fixed
              and set in your Xero connection.
            </InfoBanner>

            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Default asset account <span className="text-xs text-muted-foreground">(where USDC receipt posts)</span></Label>
                <Select value={assetCode} onChange={(e) => setAssetCode(e.target.value)}>
                  {data.assetAccounts.map((a) => (
                    <option key={a.id} value={a.code}>{a.code} — {a.name}</option>
                  ))}
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Default revenue account <span className="text-xs text-muted-foreground">(where sales post)</span></Label>
                <Select value={revenueCode} onChange={(e) => setRevenueCode(e.target.value)}>
                  {data.revenueAccounts.map((a) => (
                    <option key={a.id} value={a.code}>{a.code} — {a.name}</option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="flex justify-end">
              <Button onClick={saveDefaults} disabled={saving}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Save defaults
              </Button>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

// ─── Shared ───────────────────────────────────────────────────

function InfoBanner({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 rounded-lg border border-accent/20 bg-accent/5 p-3 text-sm">
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
      <div>{children}</div>
    </div>
  );
}
