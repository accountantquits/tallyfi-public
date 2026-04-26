import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/privy";

const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

// Custom connection uses client credentials — no browser OAuth redirect needed.
// We call Xero's token endpoint directly and store the result.
export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.redirect(new URL("/", appUrl));
  }

  const clientId = process.env.XERO_CLIENT_ID;
  const clientSecret = process.env.XERO_CLIENT_SECRET;
  const scopes = process.env.XERO_SCOPES;

  if (!clientId || !clientSecret || !scopes) {
    return NextResponse.redirect(
      new URL("/settings?xero_error=server_misconfigured", appUrl)
    );
  }

  try {
    // Step 1: get access token via client credentials
    const tokenRes = await fetch("https://identity.xero.com/connect/token", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Authorization:
          "Basic " + Buffer.from(`${clientId}:${clientSecret}`).toString("base64"),
      },
      body: new URLSearchParams({
        grant_type: "client_credentials",
        scope: scopes,
      }),
    });

    if (!tokenRes.ok) {
      const err = await tokenRes.text();
      console.error("[xero connect] token error:", err);
      return NextResponse.redirect(
        new URL("/settings?xero_error=token_failed", appUrl)
      );
    }

    const token = (await tokenRes.json()) as {
      access_token: string;
      expires_in: number;
      token_type: string;
    };

    // Step 2: fetch the connected tenant
    const tenantsRes = await fetch("https://api.xero.com/connections", {
      headers: {
        Authorization: `Bearer ${token.access_token}`,
        Accept: "application/json",
      },
    });

    if (!tenantsRes.ok) {
      console.error("[xero connect] tenants fetch failed");
      return NextResponse.redirect(
        new URL("/settings?xero_error=no_tenants", appUrl)
      );
    }

    const tenants = (await tenantsRes.json()) as Array<{
      tenantId: string;
      tenantName: string;
      tenantType: string;
    }>;

    if (tenants.length === 0) {
      return NextResponse.redirect(
        new URL("/settings?xero_error=no_tenants", appUrl)
      );
    }

    const tenant = tenants[0];
    const expiresAt = new Date(Date.now() + token.expires_in * 1000);

    // Step 3: persist — store a placeholder refresh token (client credentials don't issue one)
    await db.xeroConnection.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
        tenantId: tenant.tenantId,
        tenantName: tenant.tenantName,
        accessToken: token.access_token,
        refreshToken: "client_credentials",
        expiresAt,
        usdcAccountCode: "185",
        revenueAccountCode: "400",
        arAccountCode: "120",
        fxLossAccountCode: "820",
      },
      update: {
        tenantId: tenant.tenantId,
        tenantName: tenant.tenantName,
        accessToken: token.access_token,
        refreshToken: "client_credentials",
        expiresAt,
        usdcAccountCode: "185",
        revenueAccountCode: "400",
        arAccountCode: "120",
        fxLossAccountCode: "820",
      },
    });

    return NextResponse.redirect(new URL("/settings?xero=connected", appUrl));
  } catch (err) {
    console.error("[xero connect] unexpected error", err);
    return NextResponse.redirect(
      new URL("/settings?xero_error=unexpected", appUrl)
    );
  }
}
