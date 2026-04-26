import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/privy";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const contacts = await db.contact.findMany({
    where: { userId: user.id },
    orderBy: [{ companyName: "asc" }, { email: "asc" }],
  });

  return NextResponse.json(contacts);
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json() as {
    email: string;
    firstName?: string;
    lastName?: string;
    companyName?: string;
    companyType?: string;
    country?: string;
    state?: string;
    city?: string;
    postalCode?: string;
    addressLine1?: string;
    addressLine2?: string;
    taxNumber?: string;
    registrationNumber?: string;
    defaultRevenueAccountCode?: string;
  };

  if (!body.email) {
    return NextResponse.json({ error: "Email is required" }, { status: 400 });
  }

  // Upsert — if this email already exists for the user, update it
  const contact = await db.contact.upsert({
    where: { userId_email: { userId: user.id, email: body.email.toLowerCase() } },
    create: {
      userId: user.id,
      email: body.email.toLowerCase(),
      firstName: body.firstName || null,
      lastName: body.lastName || null,
      companyName: body.companyName || null,
      companyType: body.companyType || null,
      country: body.country || null,
      state: body.state || null,
      city: body.city || null,
      postalCode: body.postalCode || null,
      addressLine1: body.addressLine1 || null,
      addressLine2: body.addressLine2 || null,
      taxNumber: body.taxNumber || null,
      registrationNumber: body.registrationNumber || null,
      defaultRevenueAccountCode: body.defaultRevenueAccountCode || null,
    },
    update: {
      firstName: body.firstName || null,
      lastName: body.lastName || null,
      companyName: body.companyName || null,
      companyType: body.companyType || null,
      country: body.country || null,
      state: body.state || null,
      city: body.city || null,
      postalCode: body.postalCode || null,
      addressLine1: body.addressLine1 || null,
      addressLine2: body.addressLine2 || null,
      taxNumber: body.taxNumber || null,
      registrationNumber: body.registrationNumber || null,
      defaultRevenueAccountCode: body.defaultRevenueAccountCode || null,
    },
  });

  return NextResponse.json(contact, { status: 201 });
}
