import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/privy";

// Called by the pay page right before sending the USDC tx.
// Locks this invoice to the payer's wallet so the webhook can match by wallet → invoiceId.
// No auth required — the pay page is public (customer may not be a TallyFi user).
export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const body = await req.json().catch(() => ({}));
  const parsed = z.object({ pendingPayerWallet: z.string().min(1) }).safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "pendingPayerWallet is required" }, { status: 400 });
  }

  const invoice = await db.invoice.findUnique({
    where: { id: params.id },
    select: { id: true, status: true },
  });

  if (!invoice) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  if (invoice.status !== "AWAITING_PAYMENT") {
    return NextResponse.json({ error: "Invoice is not awaiting payment" }, { status: 409 });
  }

  await db.invoice.update({
    where: { id: params.id },
    data: { pendingPayerWallet: parsed.data.pendingPayerWallet.toLowerCase() },
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const invoice = await db.invoice.findUnique({
    where: { id: params.id },
    select: { id: true, issuerId: true, status: true },
  });

  if (!invoice) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (invoice.issuerId !== user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (invoice.status === "PAID") {
    return NextResponse.json(
      { error: "Cannot delete a paid invoice" },
      { status: 409 }
    );
  }

  await db.invoice.delete({ where: { id: params.id } });

  return NextResponse.json({ ok: true });
}
