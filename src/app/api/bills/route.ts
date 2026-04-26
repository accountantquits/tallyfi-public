import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/privy";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Match invoices where this user is the customer:
  // - by wallet (paymentFromWallet) — set when they paid on-chain
  // - by email — covers pending/awaiting bills sent to their email
  const conditions = [];

  if (user.walletAddress) {
    conditions.push({ paymentFromWallet: { equals: user.walletAddress, mode: "insensitive" as const } });
  }
  if (user.email) {
    conditions.push({ customerEmail: { equals: user.email, mode: "insensitive" as const } });
  }

  if (conditions.length === 0) {
    return NextResponse.json({ bills: [] });
  }

  const bills = await db.invoice.findMany({
    where: { OR: conditions },
    include: {
      issuer: { include: { company: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 200,
  });

  return NextResponse.json({
    bills: bills.map((inv) => ({
      id: inv.id,
      internalRef: inv.internalRef,
      xeroInvoiceNumber: inv.xeroInvoiceNumber,
      status: inv.status,
      description: inv.description,
      amount: inv.amount.toString(),
      currency: inv.currency,
      dueDate: inv.dueDate?.toISOString() ?? null,
      createdAt: inv.createdAt.toISOString(),
      paidAt: inv.paidAt?.toISOString() ?? null,
      paymentTxHash: inv.paymentTxHash,
      issuerName: inv.issuer.displayName,
      issuerCompany: inv.issuer.company?.name ?? null,
      issuerEmail: inv.issuer.email,
    })),
  });
}
