import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/privy";

const Schema = z
  .object({
    notifyOnInvoiceCreated: z.boolean().optional(),
    notifyOnInvoicePaid: z.boolean().optional(),
    notifyOnInvoiceReceived: z.boolean().optional(),
    notifyOnPaymentMade: z.boolean().optional(),
  })
  // At least one preference must be present
  .refine((d) => Object.keys(d).length > 0, {
    message: "No preferences provided",
  });

export async function PATCH(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = Schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }

  const updated = await db.user.update({
    where: { id: user.id },
    data: parsed.data,
    select: {
      notifyOnInvoiceCreated: true,
      notifyOnInvoicePaid: true,
      notifyOnInvoiceReceived: true,
      notifyOnPaymentMade: true,
    },
  });

  return NextResponse.json(updated);
}
