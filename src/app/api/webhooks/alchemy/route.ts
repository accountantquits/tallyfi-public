import { createHmac } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getValidXeroToken, clearXeroInvoice } from "@/lib/xero";
import { sendPaymentConfirmedToIssuer, sendPaymentReceiptToCustomer } from "@/lib/sendgrid";
import { formatCurrency, txExplorerUrl } from "@/lib/utils";

const USDC_CONTRACT = "0x1c7d4b196cb0c7b01d743fbc6116a902379c7238";

// ── Signature verification ────────────────────────────────────────────────────

function verifySignature(rawBody: string, signature: string, signingKey: string): boolean {
  const hmac = createHmac("sha256", signingKey);
  hmac.update(rawBody, "utf8");
  return hmac.digest("hex") === signature;
}

// ── Coingecko price fetch ─────────────────────────────────────────────────────

async function fetchUsdcPrice(): Promise<number> {
  try {
    const res = await fetch(
      "https://api.coingecko.com/api/v3/simple/price?ids=usd-coin&vs_currencies=usd",
      { next: { revalidate: 0 } }
    );
    if (!res.ok) return 1.0;
    const data = (await res.json()) as { "usd-coin": { usd: number } };
    return data["usd-coin"]?.usd ?? 1.0;
  } catch {
    return 1.0; // assume peg if Coingecko is down
  }
}

// ── Alchemy payload types ─────────────────────────────────────────────────────

interface AlchemyActivity {
  fromAddress: string;
  toAddress: string;
  blockNum: string;
  hash: string;
  value: number;       // human-readable token amount (e.g. 1.5 for 1.5 USDC)
  asset: string;       // "USDC"
  category: string;   // "token"
  rawContract: {
    rawValue: string;
    address: string;  // ERC-20 contract address
    decimals: number;
  };
}

interface AlchemyPayload {
  webhookId: string;
  id: string;
  createdAt: string;
  type: string;
  event: {
    network: string;
    activity: AlchemyActivity[];
  };
}

// ── Main handler ─────────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  // Read raw body first — needed for signature verification
  const rawBody = await req.text();

  // Verify Alchemy HMAC signature
  const signingKey = process.env.ALCHEMY_WEBHOOK_SIGNING_KEY;
  if (signingKey) {
    const signature = req.headers.get("x-alchemy-signature") ?? "";
    if (!verifySignature(rawBody, signature, signingKey)) {
      console.warn("[webhook] invalid Alchemy signature — rejected");
      return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
    }
  } else {
    console.warn("[webhook] ALCHEMY_WEBHOOK_SIGNING_KEY not set — skipping verification");
  }

  let payload: AlchemyPayload;
  try {
    payload = JSON.parse(rawBody) as AlchemyPayload;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const eventId = payload.id ?? payload.webhookId ?? `unknown-${Date.now()}`;

  // Idempotency — skip if we've already processed this event
  const existing = await db.webhookEvent.findUnique({ where: { eventId } });
  if (existing?.processedAt) {
    return NextResponse.json({ ok: true, deduped: true });
  }

  // Upsert the event log (mark as received, not yet processed)
  await db.webhookEvent.upsert({
    where: { eventId },
    create: { source: "alchemy", eventId, payload: payload as object },
    update: {},
  });

  const activity = payload.event?.activity ?? [];

  for (const act of activity) {
    // Only care about USDC token transfers
    if (
      act.category !== "token" ||
      act.rawContract?.address?.toLowerCase() !== USDC_CONTRACT
    ) {
      continue;
    }

    const toAddress = act.toAddress?.toLowerCase();
    const usdcReceived = act.value; // already human-readable (6-decimal adjusted)

    if (!toAddress || !usdcReceived || usdcReceived <= 0) continue;

    // ── Invoice matching ─────────────────────────────────────────────────────
    // Tier 1 (exact): pendingPayerWallet set by pay page before tx fires.
    //   The pay page calls PATCH /api/invoices/[id] with the payer's wallet
    //   right before writeContract, giving us a direct invoiceId → wallet link.
    // Tier 2 (fallback): receivingWallet + amount, newest-first.
    //   Covers direct/manual payments where the pay page wasn't used.

    const fromAddress = act.fromAddress?.toLowerCase();

    let invoice = null;

    // Tier 1 — pendingPayerWallet match (exact invoice → wallet link)
    if (fromAddress) {
      const tier1 = await db.invoice.findFirst({
        where: {
          pendingPayerWallet: { equals: fromAddress, mode: "insensitive" },
          receivingWallet: { equals: toAddress, mode: "insensitive" },
          status: "AWAITING_PAYMENT",
        },
        include: { issuer: { include: { xeroConnection: true, company: true } } },
        orderBy: { createdAt: "desc" },
      });

      if (tier1 && Math.abs(parseFloat(tier1.amount.toString()) - usdcReceived) < 0.01) {
        invoice = tier1;
        console.log(`[webhook] Tier 1 match (pendingPayerWallet) — invoice=${invoice.id}`);
      }
    }

    // Tier 2 — fallback: receivingWallet + amount, newest first
    if (!invoice) {
      const tier2Candidates = await db.invoice.findMany({
        where: {
          receivingWallet: { equals: toAddress, mode: "insensitive" },
          status: "AWAITING_PAYMENT",
        },
        include: { issuer: { include: { xeroConnection: true, company: true } } },
        orderBy: { createdAt: "desc" }, // newest first
      });
      invoice = tier2Candidates.find(
        (inv) => Math.abs(parseFloat(inv.amount.toString()) - usdcReceived) < 0.01
      ) ?? null;

      if (invoice) {
        console.log(`[webhook] Tier 2 match (fallback, newest-first) — invoice=${invoice.id}`);
      }
    }

    if (!invoice) {
      console.log(
        `[webhook] no matching invoice for toAddress=${toAddress} amount=${usdcReceived}`
      );
      continue;
    }

    // Already paid (race condition guard)
    if (invoice.status === "PAID") continue;

    const usdcPrice = await fetchUsdcPrice();
    const invoiceAmount = parseFloat(invoice.amount.toString());
    const usdEquivalent = parseFloat((usdcReceived * usdcPrice).toFixed(4));
    const fxAdjustment = parseFloat((invoiceAmount - usdEquivalent).toFixed(4));
    const today = new Date().toISOString().split("T")[0];

    // Determine Xero clear amount based on sync mode
    const clearAmount =
      invoice.xeroSyncMode === "ACTUAL_RECEIVED" ? usdEquivalent : invoiceAmount;

    // ── 1. Mark invoice as PAID in DB ────────────────────────────────────────
    await db.invoice.update({
      where: { id: invoice.id },
      data: {
        status: "PAID",
        paidAt: new Date(),
        paymentTxHash: act.hash,
        paymentAmount: usdcReceived.toString(),
        paymentFromWallet: act.fromAddress?.toLowerCase(),
        usdcPriceAtPayment: usdcPrice.toString(),
        usdEquivalentAtPayment: usdEquivalent.toString(),
        fxAdjustment: fxAdjustment.toString(),
      },
    });

    console.log(
      `[webhook] invoice ${invoice.id} marked PAID — tx=${act.hash} usdc=${usdcReceived} price=${usdcPrice}`
    );

    // ── 2. Clear in Xero ─────────────────────────────────────────────────────
    const xeroConn = invoice.issuer.xeroConnection;
    if (invoice.xeroInvoiceId && xeroConn) {
      try {
        const token = await getValidXeroToken(invoice.issuerId);
        if (token) {
          // Use per-invoice asset account if set, else fall back to connection default
          const effectiveAssetCode = invoice.assetAccountCode ?? xeroConn.usdcAccountCode;
          const { xeroPaymentId } = await clearXeroInvoice({
            accessToken: token.accessToken,
            tenantId: token.tenantId,
            xeroInvoiceId: invoice.xeroInvoiceId,
            usdcAccountCode: effectiveAssetCode,
            amount: clearAmount,
            date: today,
            txHash: act.hash,
          });

          await db.invoice.update({
            where: { id: invoice.id },
            data: { xeroPaymentId },
          });

          console.log(
            `[webhook] Xero payment posted — paymentId=${xeroPaymentId} amount=${clearAmount}`
          );
        }
      } catch (err) {
        // Don't fail the webhook — invoice is already marked PAID locally
        console.error("[webhook] Xero payment sync failed:", err);
      }
    } else {
      console.log(
        `[webhook] skipping Xero clear — xeroInvoiceId=${invoice.xeroInvoiceId} xeroConn=${!!xeroConn}`
      );
    }

    // ── 3. Send payment emails ────────────────────────────────────────────────
    try {
      const displayNumber = invoice.xeroInvoiceNumber ?? `#${invoice.internalRef}`;
      const amountFormatted = formatCurrency(invoiceAmount, invoice.currency);
      const paidAtLabel = new Date().toLocaleDateString("en-US", {
        month: "long", day: "numeric", year: "numeric",
      });
      const issuerLabel =
        invoice.issuer.company?.name ?? invoice.issuer.displayName ?? invoice.issuer.email ?? "TallyFi";
      const customerLabel =
        invoice.customerCompany ?? invoice.customerName ?? invoice.customerEmail;
      const explorerUrl = txExplorerUrl(act.hash);

      // Email issuer
      if (invoice.issuer.email) {
        await sendPaymentConfirmedToIssuer({
          issuerEmail: invoice.issuer.email,
          issuerName: invoice.issuer.displayName,
          customerLabel,
          invoiceNumber: displayNumber,
          amount: amountFormatted,
          currency: invoice.currency,
          paidAt: paidAtLabel,
          txHash: act.hash,
          txExplorerUrl: explorerUrl,
          invoiceId: invoice.id,
        });
      }

      // Email customer
      await sendPaymentReceiptToCustomer({
        customerEmail: invoice.customerEmail,
        customerName: invoice.customerName,
        issuerLabel,
        invoiceNumber: displayNumber,
        amount: amountFormatted,
        currency: invoice.currency,
        paidAt: paidAtLabel,
        txHash: act.hash,
        txExplorerUrl: explorerUrl,
        invoiceId: invoice.id,
      });

      console.log(`[webhook] payment emails sent for invoice ${invoice.id}`);
    } catch (err) {
      // Non-fatal — invoice is already marked PAID
      console.error("[webhook] sendgrid failed:", err instanceof Error ? err.message : err);
    }
  }

  // Mark event as fully processed
  await db.webhookEvent.update({
    where: { eventId },
    data: { processedAt: new Date() },
  });

  return NextResponse.json({ ok: true });
}

// Alchemy sends a HEAD request to verify the URL during webhook setup
export async function HEAD() {
  return new Response(null, { status: 200 });
}
