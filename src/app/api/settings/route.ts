import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/privy";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Pull everything the settings page needs in one round-trip
  const [fullUser, xero] = await Promise.all([
    db.user.findUnique({
      where: { id: user.id },
      include: { company: true },
    }),
    db.xeroConnection.findUnique({
      where: { userId: user.id },
      select: { tenantName: true, createdAt: true },
    }),
  ]);

  if (!fullUser) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  return NextResponse.json({
    user: {
      displayName: fullUser.displayName,
      email: fullUser.email,
      walletAddress: fullUser.walletAddress,
      notifyOnInvoiceCreated: fullUser.notifyOnInvoiceCreated,
      notifyOnInvoicePaid: fullUser.notifyOnInvoicePaid,
      notifyOnInvoiceReceived: fullUser.notifyOnInvoiceReceived,
      notifyOnPaymentMade: fullUser.notifyOnPaymentMade,
    },
    company: fullUser.company
      ? {
          name: fullUser.company.name,
          companyType: fullUser.company.companyType,
          country: fullUser.company.country,
          state: fullUser.company.state,
          city: fullUser.company.city,
          postalCode: fullUser.company.postalCode,
          addressLine1: fullUser.company.addressLine1,
          addressLine2: fullUser.company.addressLine2,
          taxNumber: fullUser.company.taxNumber,
          registrationNumber: fullUser.company.registrationNumber,
        }
      : null,
    xero: {
      connected: !!xero,
      tenantName: xero?.tenantName ?? null,
      connectedAt: xero?.createdAt?.toISOString() ?? null,
    },
  });
}
