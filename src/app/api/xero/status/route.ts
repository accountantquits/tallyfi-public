import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/privy";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ connected: false, tenantName: null });
  }

  const connection = await db.xeroConnection.findUnique({
    where: { userId: user.id },
    select: { tenantName: true, createdAt: true },
  });

  return NextResponse.json({
    connected: !!connection,
    tenantName: connection?.tenantName ?? null,
    connectedAt: connection?.createdAt?.toISOString() ?? null,
  });
}
