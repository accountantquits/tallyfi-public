import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/privy";
import { getValidXeroToken, createXeroInvoice } from "@/lib/xero";
import { sendInvoiceCreatedToIssuer, sendInvoiceToCustomer } from "@/lib/sendgrid";
import { formatCurrency } from "@/lib/utils";

const CreateInvoiceSchema = z.object({
  customerName: z.string().min(1),
  customerEmail: z.string().email(),
  customerCompany: z.string().optional().nullable(),
  description: z.string().min(1),
  amount: z
    .string()
    .or(z.number())
    .transform((v) => String(v)),
  currency: z.string().default("USD"),
  dueDate: z.string().optional().nullable(),
  assetAccountCode: z.string().optional().nullable(),
  revenueAccountCode: z.string().optional().nullable(),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const invoices = await db.invoice.findMany({
    where: { issuerId: user.id },
    orderBy: { createdAt: "desc" },
    take: 200,
  });

  return NextResponse.json({
    invoices: invoices.map(serializeInvoice),
  });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Fetch company for email branding (getCurrentUser doesn't include relations)
  const userWithCompany = await db.user.findUnique({
    where: { id: user.id },
    include: { company: true },
  });

  const body = await req.json();
  const parsed = CreateInvoiceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid input", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const receivingWallet = process.env.ISSUER_WALLET_ADDRESS;
  if (!receivingWallet) {
    return NextResponse.json(
      { error: "Receiving wallet not configured on server" },
      { status: 500 }
    );
  }

  const { customerName, customerEmail, customerCompany, description, amount, currency, dueDate, assetAccountCode, revenueAccountCode } =
    parsed.data;

  // Create the invoice record
  const invoice = await db.invoice.create({
    data: {
      issuerId: user.id,
      customerName,
      customerEmail,
      customerCompany: customerCompany ?? null,
      description,
      amount,
      currency,
      dueDate: dueDate ? new Date(dueDate) : null,
      receivingWallet,
      status: "AWAITING_PAYMENT",
      assetAccountCode: assetAccountCode ?? null,
      revenueAccountCode: revenueAccountCode ?? null,
    },
  });

  // Sync to Xero
  let xeroInvoiceNumber: string | null = null;
  try {
    const xeroConn = await db.xeroConnection.findUnique({
      where: { userId: user.id },
    });

    if (xeroConn) {
      const token = await getValidXeroToken(user.id);
      if (token) {
        const today = new Date().toISOString().split("T")[0];
        // Use per-invoice revenue account if chosen, else fall back to connection default
        const effectiveRevenueCode = revenueAccountCode ?? xeroConn.revenueAccountCode;

        // Look up contact record for address details
        const contact = await db.contact.findFirst({
          where: { userId: user.id, email: customerEmail.toLowerCase() },
        });

        const result = await createXeroInvoice({
          accessToken: token.accessToken,
          tenantId: token.tenantId,
          revenueAccountCode: effectiveRevenueCode,
          customerName: customerName,
          customerEmail: customerEmail,
          customerCompany: customerCompany ?? contact?.companyName ?? null,
          addressLine1: contact?.addressLine1 ?? null,
          addressLine2: contact?.addressLine2 ?? null,
          city: contact?.city ?? null,
          state: contact?.state ?? null,
          postalCode: contact?.postalCode ?? null,
          country: contact?.country ?? null,
          description,
          amount: parseFloat(amount),
          issueDate: today,
          dueDate: dueDate ? new Date(dueDate).toISOString().split("T")[0] : undefined,
        });

        await db.invoice.update({
          where: { id: invoice.id },
          data: {
            xeroInvoiceId: result.xeroInvoiceId,
            xeroInvoiceNumber: result.xeroInvoiceNumber,
          },
        });

        xeroInvoiceNumber = result.xeroInvoiceNumber;
      }
    }
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    console.error("[invoices] xero sync failed:", errMsg);
    await db.invoice.update({
      where: { id: invoice.id },
      data: { xeroSyncError: errMsg },
    });
    // Surface the error in dev so we can debug without checking terminal
    if (process.env.NODE_ENV === "development") {
      return NextResponse.json(
        { id: invoice.id, internalRef: invoice.internalRef, xeroInvoiceNumber: null, xeroSyncError: errMsg },
        { status: 207 }
      );
    }
  }

  // Send emails
  try {
    const issuerLabel =
      userWithCompany?.company?.name ?? user.displayName ?? user.email ?? "Your vendor";
    const displayNumber = xeroInvoiceNumber ?? `#${invoice.internalRef}`;
    const dueDateLabel = invoice.dueDate
      ? invoice.dueDate.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })
      : null;
    const amountFormatted = formatCurrency(amount, currency);

    // Issuer confirmation
    if (user.email) {
      await sendInvoiceCreatedToIssuer({
        issuerEmail: user.email,
        customerName: customerName ?? null,
        customerEmail,
        invoiceNumber: displayNumber,
        amount: amountFormatted,
        currency,
        dueDate: dueDateLabel,
        invoiceId: invoice.id,
      });
    }

    // Customer notification
    await sendInvoiceToCustomer({
      customerEmail,
      customerName: customerName ?? null,
      issuerLabel,
      invoiceNumber: displayNumber,
      amount: amountFormatted,
      currency,
      dueDate: dueDateLabel,
      invoiceId: invoice.id,
    });
  } catch (err) {
    console.error("[invoices] sendgrid failed:", err instanceof Error ? err.message : err);
    // Non-fatal — invoice is created, just log and continue
  }

  return NextResponse.json({
    id: invoice.id,
    internalRef: invoice.internalRef,
    xeroInvoiceNumber,
  });
}

function serializeInvoice(inv: Awaited<ReturnType<typeof db.invoice.findFirst>>) {
  if (!inv) return null;
  return {
    id: inv.id,
    internalRef: inv.internalRef,
    xeroInvoiceNumber: inv.xeroInvoiceNumber,
    customerName: inv.customerName,
    customerCompany: inv.customerCompany,
    customerEmail: inv.customerEmail,
    amount: inv.amount.toString(),
    currency: inv.currency,
    status: inv.status,
    payableChain: inv.payableChain,
    payableToken: inv.payableToken,
    paymentTxHash: inv.paymentTxHash,
    createdAt: inv.createdAt.toISOString(),
  };
}
