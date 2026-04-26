import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/privy";

// Asset account types — where crypto receipts land
const ASSET_TYPES = ["BANK", "CURRENT"];
// Revenue account types — where sales post
const REVENUE_TYPES = ["REVENUE", "OTHERINCOME", "SALES"];

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [accounts, xeroConn] = await Promise.all([
    db.xeroAccount.findMany({
      where: { userId: user.id, status: "ACTIVE" },
      orderBy: [{ type: "asc" }, { code: "asc" }],
    }),
    db.xeroConnection.findUnique({
      where: { userId: user.id },
      select: { usdcAccountCode: true, revenueAccountCode: true },
    }),
  ]);

  return NextResponse.json({
    assetAccounts: accounts.filter((a) => ASSET_TYPES.includes(a.type)),
    revenueAccounts: accounts.filter((a) => REVENUE_TYPES.includes(a.type)),
    defaults: {
      assetAccountCode: xeroConn?.usdcAccountCode ?? "185",
      revenueAccountCode: xeroConn?.revenueAccountCode ?? "200",
    },
    totalSynced: accounts.length,
  });
}

// Update default account codes saved in XeroConnection
export async function PATCH(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json() as { assetAccountCode?: string; revenueAccountCode?: string };

  await db.xeroConnection.update({
    where: { userId: user.id },
    data: {
      ...(body.assetAccountCode && { usdcAccountCode: body.assetAccountCode }),
      ...(body.revenueAccountCode && { revenueAccountCode: body.revenueAccountCode }),
    },
  });

  return NextResponse.json({ ok: true });
}
