import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/privy";

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const contact = await db.contact.findFirst({
    where: { id: params.id, userId: user.id },
  });
  if (!contact) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json(contact);
}

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const contact = await db.contact.findFirst({
    where: { id: params.id, userId: user.id },
  });
  if (!contact) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json() as {
    email?: string;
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

  const updated = await db.contact.update({
    where: { id: params.id },
    data: {
      ...(body.email !== undefined       && { email: body.email.toLowerCase() }),
      ...(body.firstName !== undefined   && { firstName: body.firstName || null }),
      ...(body.lastName !== undefined    && { lastName: body.lastName || null }),
      ...(body.companyName !== undefined && { companyName: body.companyName || null }),
      ...(body.companyType !== undefined && { companyType: body.companyType || null }),
      ...(body.country !== undefined     && { country: body.country || null }),
      ...(body.state !== undefined       && { state: body.state || null }),
      ...(body.city !== undefined        && { city: body.city || null }),
      ...(body.postalCode !== undefined  && { postalCode: body.postalCode || null }),
      ...(body.addressLine1 !== undefined && { addressLine1: body.addressLine1 || null }),
      ...(body.addressLine2 !== undefined && { addressLine2: body.addressLine2 || null }),
      ...(body.taxNumber !== undefined   && { taxNumber: body.taxNumber || null }),
      ...(body.registrationNumber !== undefined && { registrationNumber: body.registrationNumber || null }),
      ...(body.defaultRevenueAccountCode !== undefined && { defaultRevenueAccountCode: body.defaultRevenueAccountCode || null }),
    },
  });

  return NextResponse.json(updated);
}

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const contact = await db.contact.findFirst({
    where: { id: params.id, userId: user.id },
  });
  if (!contact) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await db.contact.delete({ where: { id: params.id } });
  return NextResponse.json({ ok: true });
}
