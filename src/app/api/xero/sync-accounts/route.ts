import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/privy";
import { getValidXeroToken, fetchXeroAccounts } from "@/lib/xero";

export async function POST() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const token = await getValidXeroToken(user.id);
  if (!token) {
    return NextResponse.json({ error: "Xero not connected" }, { status: 400 });
  }

  const accounts = await fetchXeroAccounts({
    accessToken: token.accessToken,
    tenantId: token.tenantId,
  });

  // Upsert all active accounts into local cache
  await Promise.all(
    accounts.map((acc) =>
      db.xeroAccount.upsert({
        where: { userId_xeroAccountId: { userId: user.id, xeroAccountId: acc.xeroAccountId } },
        create: { userId: user.id, ...acc },
        update: { code: acc.code, name: acc.name, type: acc.type, status: acc.status },
      })
    )
  );

  return NextResponse.json({ synced: accounts.length });
}
