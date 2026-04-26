"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";

export interface XeroAcct { id: string; code: string; name: string; type: string }

export const EMPTY_CONTACT_FORM = {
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

export type ContactFormValues = typeof EMPTY_CONTACT_FORM;

export function ContactForm({
  form,
  setForm,
  revenueAccounts,
  emailReadonly,
}: {
  form: ContactFormValues;
  setForm: (f: ContactFormValues) => void;
  revenueAccounts: XeroAcct[];
  emailReadonly?: boolean;
}) {
  const set = (k: keyof ContactFormValues, v: string) =>
    setForm({ ...form, [k]: v });

  return (
    <div className="space-y-4">
      {/* Email */}
      <div>
        <Input
          type="email"
          placeholder="Client Email (required)"
          value={form.email}
          onChange={(e) => set("email", e.target.value)}
          readOnly={emailReadonly}
          required
          className="border-foreground/30 focus:border-primary"
        />
        {!form.email && (
          <p className="mt-1 text-xs text-destructive">Email is required</p>
        )}
        <p className="mt-1.5 flex items-center gap-1.5 rounded-md bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
          <span className="text-blue-500">ℹ</span>
          Invoices for this client will be sent to this email address.
        </p>
      </div>

      {/* Company + type */}
      <div className="grid gap-3 sm:grid-cols-2">
        <Input
          placeholder="Client's Company Name"
          value={form.companyName}
          onChange={(e) => set("companyName", e.target.value)}
        />
        <Select
          value={form.companyType}
          onChange={(e) => set("companyType", e.target.value)}
        >
          <option value="">Company Type</option>
          <option value="SoleProprietorship">Sole Proprietorship</option>
          <option value="LLC">LLC</option>
          <option value="Corporation">Corporation</option>
          <option value="Partnership">Partnership</option>
          <option value="Other">Other</option>
        </Select>
      </div>

      {/* Name */}
      <div className="grid gap-3 sm:grid-cols-2">
        <Input
          placeholder="First Name"
          value={form.firstName}
          onChange={(e) => set("firstName", e.target.value)}
        />
        <Input
          placeholder="Last Name"
          value={form.lastName}
          onChange={(e) => set("lastName", e.target.value)}
        />
      </div>

      {/* Address */}
      <div className="grid gap-3 sm:grid-cols-3">
        <Input
          placeholder="Country"
          value={form.country}
          onChange={(e) => set("country", e.target.value)}
        />
        <Input
          placeholder="Region / State"
          value={form.state}
          onChange={(e) => set("state", e.target.value)}
        />
        <Input
          placeholder="City"
          value={form.city}
          onChange={(e) => set("city", e.target.value)}
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Input
          placeholder="Postal Code"
          value={form.postalCode}
          onChange={(e) => set("postalCode", e.target.value)}
        />
        <Input
          placeholder="Address Line 1"
          value={form.addressLine1}
          onChange={(e) => set("addressLine1", e.target.value)}
        />
        <Input
          placeholder="Address Line 2"
          value={form.addressLine2}
          onChange={(e) => set("addressLine2", e.target.value)}
        />
      </div>

      {/* Tax / Registration */}
      <div className="grid gap-3 sm:grid-cols-2">
        <Input
          placeholder="Tax Number"
          value={form.taxNumber}
          onChange={(e) => set("taxNumber", e.target.value)}
        />
        <Input
          placeholder="Company Registration Number"
          value={form.registrationNumber}
          onChange={(e) => set("registrationNumber", e.target.value)}
        />
      </div>

      {/* Default revenue account */}
      {revenueAccounts.length > 0 && (
        <div className="space-y-1.5">
          <Label className="text-xs">Default sales account</Label>
          <Select
            value={form.defaultRevenueAccountCode}
            onChange={(e) => set("defaultRevenueAccountCode", e.target.value)}
          >
            <option value="">Use invoice default</option>
            {revenueAccounts.map((a) => (
              <option key={a.id} value={a.code}>
                {a.code} — {a.name}
              </option>
            ))}
          </Select>
          <p className="text-xs text-muted-foreground">
            Overrides the default revenue account when invoicing this client.
          </p>
        </div>
      )}
    </div>
  );
}
