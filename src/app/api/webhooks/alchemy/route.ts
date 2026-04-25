import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

/**
 * Alchemy webhook — fires on USDC ERC-20 transfers to the issuer wallet.
 *
 * Round 4 will:
 *   1. Verify the X-Alchemy-Signature header against ALCHEMY_WEBHOOK_SIGNING_KEY
 *   2. Match the transfer to an open invoice by toAddress + amount
 *   3. Fetch USDC/USD rate from Coingecko at block.timestamp
 *   4. Persist payment details (tx, fromWallet, usdcPrice, usdEquivalent, fxAdjustment)
 *   5. Push a Xero Payment using the user's connection
 *   6. Fire SendGrid notifications based on user prefs
 *
 * This stub logs the event and stores it for idempotency tracking, so
 * end-to-end plumbing works today even before the real handler ships.
 */
export async function POST(req: NextRequest) {
  const payload = await req.json().catch(() => null);
  if (!payload) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const eventId =
    (payload.id as string) ??
    (payload.webhookId as string) ??
    `unknown-${Date.now()}`;

  // Idempotency: if we've seen this event id before, ack and skip
  const existing = await db.webhookEvent.findUnique({
    where: { eventId },
  });
  if (existing) {
    return NextResponse.json({ ok: true, deduped: true });
  }

  await db.webhookEvent.create({
    data: {
      source: "alchemy",
      eventId,
      payload,
    },
  });

  // TODO Round 4: full payment matching + Xero sync
  console.log("[webhook] received Alchemy event", eventId);

  return NextResponse.json({ ok: true, queued: true });
}

// Alchemy sends a HEAD request to verify the URL during webhook setup
export async function HEAD() {
  return new Response(null, { status: 200 });
}
