"use client";

import { useRouter } from "next/navigation";
import { usePrivy } from "@privy-io/react-auth";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ChevronRight, Info, Loader2, RefreshCw, Unlink, Link2 } from "lucide-react";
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
import Image from "next/image";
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
  { id: "erp", label: "ERP" },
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
            {active === "erp" && <ErpSection xero={data.xero} />}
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

// ─── ERP ──────────────────────────────────────────────────────

interface XeroAcct { id: string; code: string; name: string; type: string }
interface XeroAccountsData {
  allAccounts: XeroAcct[];
  assetAccounts: XeroAcct[];
  revenueAccounts: XeroAcct[];
  defaults: { assetAccountCode: string; revenueAccountCode: string };
  defaultRules: { arAccountCode: string; apAccountCode: string; fxGainAccountCode: string; fxLossAccountCode: string };
  totalSynced: number;
}

function ErpSection({ xero }: { xero: SettingsData["xero"] }) {
  const [showConfig, setShowConfig] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [accountsData, setAccountsData] = useState<XeroAccountsData | null>(null);
  const [arCode, setArCode] = useState("");
  const [apCode, setApCode] = useState("");
  const [fxGainCode, setFxGainCode] = useState("");
  const [fxLossCode, setFxLossCode] = useState("");

  const loadAccounts = () => {
    fetch("/api/xero/accounts")
      .then((r) => r.json())
      .then((d: XeroAccountsData) => {
        setAccountsData(d);
        setArCode(d.defaultRules.arAccountCode);
        setApCode(d.defaultRules.apAccountCode);
        setFxGainCode(d.defaultRules.fxGainAccountCode);
        setFxLossCode(d.defaultRules.fxLossAccountCode);
      })
      .catch(() => {});
  };

  useEffect(() => {
    if (xero.connected && showConfig) loadAccounts();
  }, [xero.connected, showConfig]);

  const sync = async () => {
    setSyncing(true);
    try {
      const res = await fetch("/api/xero/sync-accounts", { method: "POST" });
      const d = await res.json() as { synced: number };
      toast.success(`Synced ${d.synced} accounts from Xero`);
      loadAccounts();
    } catch {
      toast.error("Sync failed");
    } finally {
      setSyncing(false);
    }
  };

  const saveRules = async () => {
    setSaving(true);
    try {
      await fetch("/api/xero/accounts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ arAccountCode: arCode, apAccountCode: apCode, fxGainAccountCode: fxGainCode, fxLossAccountCode: fxLossCode }),
      });
      toast.success("Default rules saved");
    } catch {
      toast.error("Couldn't save");
    } finally {
      setSaving(false);
    }
  };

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

  const allAccounts = accountsData?.allAccounts ?? [];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-bold text-xl">ERP Integrations</CardTitle>
        <CardDescription>
          Connect your accounting software to sync invoices and payments automatically.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Xero integration row */}
        <div className="rounded-lg border">
          <div className="flex items-center justify-between p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg overflow-hidden bg-white border">
                <Image src="/xero-logo.png" alt="Xero" width={28} height={28} className="object-contain" />
              </div>
              <div>
                <p className="text-sm font-semibold">Xero</p>
                {xero.connected ? (
                  <p className="text-xs text-muted-foreground">
                    Connected · <span className="text-foreground">{xero.tenantName}</span>
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground">Not connected</p>
                )}
              </div>
            </div>
            {xero.connected ? (
              <Button variant="outline" size="sm" onClick={() => setShowConfig((v) => !v)}>
                {showConfig ? "Hide" : "View Configuration"}
                <ChevronRight className={cn("h-4 w-4 transition-transform", showConfig && "rotate-90")} />
              </Button>
            ) : (
              <Button size="sm" onClick={() => { window.location.href = "/api/xero/connect"; }}>
                <Link2 className="h-4 w-4" />
                Connect
              </Button>
            )}
          </div>

          {/* Configuration panel — nested inside Xero card */}
          {xero.connected && showConfig && (
            <div className="space-y-6 border-t bg-muted/20 p-5">
            {/* Sync */}
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold">Chart of accounts</p>
                <p className="text-xs text-muted-foreground">
                  {accountsData
                    ? `${accountsData.totalSynced} accounts synced from Xero`
                    : "Sync to load your accounts"}
                </p>
              </div>
              <Button variant="outline" size="sm" onClick={sync} disabled={syncing}>
                {syncing ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                {syncing ? "Syncing…" : "Sync accounts"}
              </Button>
            </div>

            {/* Default rules */}
            {accountsData && accountsData.totalSynced > 0 && (
              <div className="border-t pt-5">
                <p className="mb-1 text-sm font-semibold">Default rules</p>
                <p className="mb-4 text-xs text-muted-foreground">
                  Fixed GL accounts used on every transaction. These do not change per invoice.
                </p>
                <div className="space-y-3">
                  {[
                    { label: "Accounts Receivable", value: arCode, set: setArCode },
                    { label: "Accounts Payable",    value: apCode, set: setApCode },
                    { label: "Realized Currency Gains", value: fxGainCode, set: setFxGainCode },
                    { label: "Realized Currency Loss",  value: fxLossCode, set: setFxLossCode },
                  ].map(({ label, value, set }) => (
                    <div key={label} className="space-y-1.5">
                      <Label className="text-xs">{label}</Label>
                      <Select value={value} onChange={(e) => set(e.target.value)}>
                        {allAccounts.map((a) => (
                          <option key={a.id} value={a.code}>{a.code} — {a.name}</option>
                        ))}
                      </Select>
                    </div>
                  ))}
                </div>
                <div className="mt-4 flex justify-end">
                  <Button onClick={saveRules} disabled={saving}>
                    {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                    Save
                  </Button>
                </div>
              </div>
            )}

            {/* Disconnect */}
            <div className="flex justify-end border-t pt-4">
              <Button variant="outline" size="sm" onClick={disconnect} disabled={disconnecting}>
                <Unlink className="h-4 w-4" />
                {disconnecting ? "Disconnecting…" : "Disconnect Xero"}
              </Button>
            </div>
          </div>
          )}
        </div>
        {/* end Xero card */}

        {/* QuickBooks — coming soon */}
        <div className="flex items-center justify-between rounded-lg border p-4 opacity-70">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg overflow-hidden bg-white border">
              <Image src="/quickbooks-logo.png" alt="QuickBooks" width={28} height={28} className="object-contain" />
            </div>
            <div>
              <p className="text-sm font-semibold">QuickBooks</p>
              <p className="text-xs text-muted-foreground">Not available yet</p>
            </div>
          </div>
          <Button size="sm" variant="outline" disabled>
            Coming Soon
          </Button>
        </div>

        {/* Rillet — coming soon */}
        <div className="flex items-center justify-between rounded-lg border p-4 opacity-70">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg overflow-hidden bg-white border">
              <Image src="/rillet-logo.png" alt="Rillet" width={28} height={28} className="object-contain" />
            </div>
            <div>
              <p className="text-sm font-semibold">Rillet</p>
              <p className="text-xs text-muted-foreground">Not available yet</p>
            </div>
          </div>
          <Button size="sm" variant="outline" disabled>
            Coming Soon
          </Button>
        </div>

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
