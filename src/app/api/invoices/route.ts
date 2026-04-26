import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/privy";
import { getValidXeroToken, createXeroInvoice } from "@/lib/xero";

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

  const { customerName, customerEmail, customerCompany, description, amount, currency, dueDate } =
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
        const result = await createXeroInvoice({
          accessToken: token.accessToken,
          tenantId: token.tenantId,
          revenueAccountCode: xeroConn.revenueAccountCode,
          customerName: customerName,
          customerEmail: customerEmail,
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

  // TODO (Round 4): send email to customer via SendGrid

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
