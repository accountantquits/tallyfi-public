import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

// Public endpoint — no auth required. Customers hit this from the email link.
export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const invoice = await db.invoice.findUnique({
    where: { id: params.id },
    include: {
      issuer: {
        include: { company: true },
      },
    },
  });

  if (!invoice) {
    return NextResponse.json({ invoice: null }, { status: 404 });
  }

  return NextResponse.json({
    invoice: {
      id: invoice.id,
      internalRef: invoice.internalRef,
      xeroInvoiceNumber: invoice.xeroInvoiceNumber,
      status: invoice.status,
      description: invoice.description,
      amount: invoice.amount.toString(),
      currency: invoice.currency,
      dueDate: invoice.dueDate?.toISOString() ?? null,
      createdAt: invoice.createdAt.toISOString(),
      customerName: invoice.customerName,
      customerEmail: invoice.customerEmail,
      issuerName: invoice.issuer.displayName,
      issuerCompany: invoice.issuer.company?.name ?? null,
      receivingWallet: invoice.receivingWallet,
      paymentTxHash: invoice.paymentTxHash,
      paidAt: invoice.paidAt?.toISOString() ?? null,
    },
  });
}
