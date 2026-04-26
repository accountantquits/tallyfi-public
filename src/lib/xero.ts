import { db } from "./db";

// ── Token management ──────────────────────────────────────────────────────────
// Custom connection uses client credentials — no refresh token.
// Re-authenticate when the stored token is within 5 min of expiry.

export async function getValidXeroToken(
  userId: string
): Promise<{ accessToken: string; tenantId: string } | null> {
  const conn = await db.xeroConnection.findUnique({ where: { userId } });
  if (!conn) return null;

  const fiveMinFromNow = new Date(Date.now() + 5 * 60 * 1000);
  if (conn.expiresAt > fiveMinFromNow) {
    return { accessToken: conn.accessToken, tenantId: conn.tenantId };
  }

  // Token expired — get a fresh one via client credentials
  const clientId = process.env.XERO_CLIENT_ID;
  const clientSecret = process.env.XERO_CLIENT_SECRET;
  const scopes = process.env.XERO_SCOPES;

  if (!clientId || !clientSecret || !scopes) return null;

  const tokenRes = await fetch("https://identity.xero.com/connect/token", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization:
        "Basic " + Buffer.from(`${clientId}:${clientSecret}`).toString("base64"),
    },
    body: new URLSearchParams({ grant_type: "client_credentials", scope: scopes }),
  });

  if (!tokenRes.ok) {
    console.error("[xero] token refresh failed", await tokenRes.text());
    return null;
  }

  const token = (await tokenRes.json()) as {
    access_token: string;
    expires_in: number;
  };

  const expiresAt = new Date(Date.now() + token.expires_in * 1000);

  await db.xeroConnection.update({
    where: { userId },
    data: { accessToken: token.access_token, expiresAt },
  });

  return { accessToken: token.access_token, tenantId: conn.tenantId };
}

// ── Account lookup ────────────────────────────────────────────────────────────
// Find the first active REVENUE account in the connected org.
// Called once at invoice-sync time; the code is stored in XeroConnection after.

export async function findRevenueAccountCode(
  accessToken: string,
  tenantId: string
): Promise<string | null> {
  const res = await fetch(
    "https://api.xero.com/api.xro/2.0/Accounts?type=REVENUE&status=ACTIVE",
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Xero-tenant-id": tenantId,
        Accept: "application/json",
      },
    }
  );
  if (!res.ok) return null;
  const data = (await res.json()) as {
    Accounts: Array<{ Code: string; Name: string; Type: string }>;
  };
  return data.Accounts?.[0]?.Code ?? null;
}

// ── Invoice creation ──────────────────────────────────────────────────────────
// Posts an ACCREC invoice to Xero.
// Journal: Dr Accounts Receivable (610) / Cr Revenue (200)
// Xero creates this entry automatically for ACCREC invoices in AUTHORISED status.

export async function createXeroInvoice(params: {
  accessToken: string;
  tenantId: string;
  revenueAccountCode: string;
  customerName: string;
  customerEmail: string;
  customerCompany?: string | null;
  // Address fields
  addressLine1?: string | null;
  addressLine2?: string | null;
  city?: string | null;
  state?: string | null;
  postalCode?: string | null;
  country?: string | null;
  description: string;
  amount: number;         // total in USD
  issueDate: string;      // YYYY-MM-DD
  dueDate?: string;       // YYYY-MM-DD
}): Promise<{ xeroInvoiceId: string; xeroInvoiceNumber: string }> {
  // Xero contact name: prefer company name, fall back to person name
  const contactName = params.customerCompany || params.customerName;

  // Build address block only if we have at least one field
  const hasAddress = params.addressLine1 || params.city || params.postalCode || params.country;
  const addresses = hasAddress
    ? [
        {
          AddressType: "STREET",
          AddressLine1: params.addressLine1 ?? "",
          AddressLine2: params.addressLine2 ?? "",
          City: params.city ?? "",
          Region: params.state ?? "",
          PostalCode: params.postalCode ?? "",
          Country: params.country ?? "",
        },
      ]
    : undefined;

  const body = {
    Invoices: [
      {
        Type: "ACCREC",
        Contact: {
          Name: contactName,
          EmailAddress: params.customerEmail,
          FirstName: params.customerCompany ? undefined : params.customerName.split(" ")[0],
          ...(addresses && { Addresses: addresses }),
        },
        LineItems: [
          {
            Description: params.description,
            Quantity: 1.0,
            UnitAmount: params.amount,
            AccountCode: params.revenueAccountCode,
            TaxType: "NONE",
          },
        ],
        Date: params.issueDate,
        DueDate:
          params.dueDate ??
          new Date(Date.now() + 30 * 86400000).toISOString().split("T")[0],
        Status: "AUTHORISED",
        CurrencyCode: "USD",
      },
    ],
  };

  const res = await fetch("https://api.xero.com/api.xro/2.0/Invoices", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${params.accessToken}`,
      "Xero-tenant-id": params.tenantId,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Xero API ${res.status}: ${errText}`);
  }

  const data = (await res.json()) as {
    Invoices: Array<{ InvoiceID: string; InvoiceNumber: string }>;
  };

  const inv = data.Invoices?.[0];
  if (!inv?.InvoiceID) {
    throw new Error("Xero returned no invoice in response");
  }

  return { xeroInvoiceId: inv.InvoiceID, xeroInvoiceNumber: inv.InvoiceNumber };
}

// ── Payment clearing ──────────────────────────────────────────────────────────
// Posts a Payment against an ACCREC invoice.
// Journal (auto-created by Xero): Dr USDC Wallet (185) / Cr Accounts Receivable (120)

export async function clearXeroInvoice(params: {
  accessToken: string;
  tenantId: string;
  xeroInvoiceId: string;
  usdcAccountCode: string; // "185"
  amount: number;           // amount to clear in USD
  date: string;             // YYYY-MM-DD
  txHash?: string;          // on-chain payment tx hash — stored as Reference in Xero
}): Promise<{ xeroPaymentId: string }> {
  const reference = params.txHash ? `tallyfi_${params.txHash}` : undefined;

  const res = await fetch("https://api.xero.com/api.xro/2.0/Payments", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${params.accessToken}`,
      "Xero-tenant-id": params.tenantId,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      Invoice: { InvoiceID: params.xeroInvoiceId },
      Account: { Code: params.usdcAccountCode },
      Date: params.date,
      Amount: params.amount,
      ...(reference && { Reference: reference }),
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Xero Payment API ${res.status}: ${errText}`);
  }

  const data = (await res.json()) as {
    Payments: Array<{ PaymentID: string }>;
  };
  const payment = data.Payments?.[0];
  if (!payment?.PaymentID) {
    throw new Error("Xero returned no payment in response");
  }

  return { xeroPaymentId: payment.PaymentID };
}

// ── Chart of Accounts sync ────────────────────────────────────────────────────

export interface XeroAccountRaw {
  xeroAccountId: string;
  code: string;
  name: string;
  type: string;   // "BANK" | "CURRENT" | "REVENUE" | "OTHERINCOME" | "SALES" ...
  status: string; // "ACTIVE" | "ARCHIVED"
}

export async function fetchXeroAccounts(params: {
  accessToken: string;
  tenantId: string;
}): Promise<XeroAccountRaw[]> {
  const res = await fetch(
    "https://api.xero.com/api.xro/2.0/Accounts?where=Status%3D%3D%22ACTIVE%22",
    {
      headers: {
        Authorization: `Bearer ${params.accessToken}`,
        "Xero-tenant-id": params.tenantId,
        Accept: "application/json",
      },
    }
  );

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Xero Accounts API ${res.status}: ${err}`);
  }

  const data = (await res.json()) as {
    Accounts: Array<{
      AccountID: string;
      Code: string;
      Name: string;
      Type: string;
      Status: string;
    }>;
  };

  return (data.Accounts ?? []).map((a) => ({
    xeroAccountId: a.AccountID,
    code: a.Code ?? "",
    name: a.Name,
    type: a.Type,
    status: a.Status,
  }));
}
