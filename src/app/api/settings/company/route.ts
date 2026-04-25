import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/privy";

const Schema = z.object({
  name: z.string().min(1).max(200),
  companyType: z.string().max(50).nullable().optional(),
  country: z.string().max(100).nullable().optional(),
  state: z.string().max(100).nullable().optional(),
  city: z.string().max(100).nullable().optional(),
  postalCode: z.string().max(30).nullable().optional(),
  addressLine1: z.string().max(200).nullable().optional(),
  addressLine2: z.string().max(200).nullable().optional(),
  taxNumber: z.string().max(50).nullable().optional(),
  registrationNumber: z.string().max(50).nullable().optional(),
});

export async function PUT(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = Schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid input", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  // Normalize empty strings to null for optional fields
  const normalize = (v: string | null | undefined) =>
    v && v.length > 0 ? v : null;

  const data = {
    name: parsed.data.name,
    companyType: normalize(parsed.data.companyType ?? null),
    country: normalize(parsed.data.country ?? null),
    state: normalize(parsed.data.state ?? null),
    city: normalize(parsed.data.city ?? null),
    postalCode: normalize(parsed.data.postalCode ?? null),
    addressLine1: normalize(parsed.data.addressLine1 ?? null),
    addressLine2: normalize(parsed.data.addressLine2 ?? null),
    taxNumber: normalize(parsed.data.taxNumber ?? null),
    registrationNumber: normalize(parsed.data.registrationNumber ?? null),
  };

  const company = await db.company.upsert({
    where: { userId: user.id },
    create: { ...data, userId: user.id },
    update: data,
  });

  return NextResponse.json(company);
}
