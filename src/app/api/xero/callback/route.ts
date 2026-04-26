import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/privy";
import { fetchXeroAccounts } from "@/lib/xero";

// Round 3 will replace this stub with the full xero-node SDK flow.
// Today: we exchange the code for tokens, fetch the tenant, and persist.
export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

  if (!user) {
    return NextResponse.redirect(new URL("/", appUrl));
  }

  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const error = url.searchParams.get("error");

  if (error) {
    return NextResponse.redirect(
      new URL(`/settings?xero_error=${encodeURIComponent(error)}`, appUrl)
    );
  }

  if (!code) {
    return NextResponse.redirect(
      new URL("/settings?xero_error=missing_code", appUrl)
    );
  }

  // CSRF check
  const cookieState = req.cookies.get("xero-oauth-state")?.value;
  if (!cookieState || cookieState !== state) {
    return NextResponse.redirect(
      new URL("/settings?xero_error=state_mismatch", appUrl)
    );
  }

  const clientId = process.env.XERO_CLIENT_ID;
  const clientSecret = process.env.XERO_CLIENT_SECRET;
  const redirectUri = process.env.XERO_REDIRECT_URI;

  if (!clientId || !clientSecret || !redirectUri) {
    return NextResponse.redirect(
      new URL("/settings?xero_error=server_misconfigured", appUrl)
    );
  }

  try {
    // Exchange code for tokens
    const tokenRes = await fetch("https://identity.xero.com/connect/token", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Authorization:
          "Basic " +
          Buffer.from(`${clientId}:${clientSecret}`).toString("base64"),
      },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: redirectUri,
      }),
    });

    if (!tokenRes.ok) {
      const errBody = await tokenRes.text();
      console.error("[xero callback] token exchange failed", errBody);
      return NextResponse.redirect(
        new URL("/settings?xero_error=token_exchange_failed", appUrl)
      );
    }

    const tokens = (await tokenRes.json()) as {
      access_token: string;
      refresh_token: string;
      expires_in: number;
    };

    // Fetch the connected tenants
    const tenantsRes = await fetch("https://api.xero.com/connections", {
      headers: {
        Authorization: `Bearer ${tokens.access_token}`,
        Accept: "application/json",
      },
    });

    if (!tenantsRes.ok) {
      console.error("[xero callback] tenants fetch failed");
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

    // For the hackathon: just take the first tenant. Real product would let user choose.
    const tenant = tenants[0];

    const expiresAt = new Date(Date.now() + tokens.expires_in * 1000);

    await db.xeroConnection.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
        tenantId: tenant.tenantId,
        tenantName: tenant.tenantName,
        accessToken: tokens.access_token,
        refreshToken: tokens.refresh_token,
        expiresAt,
      },
      update: {
        tenantId: tenant.tenantId,
        tenantName: tenant.tenantName,
        accessToken: tokens.access_token,
        refreshToken: tokens.refresh_token,
        expiresAt,
      },
    });

    // Auto-sync chart of accounts in the background (non-fatal)
    try {
      const accounts = await fetchXeroAccounts({
        accessToken: tokens.access_token,
        tenantId: tenant.tenantId,
      });
      await Promise.all(
        accounts.map((acc) =>
          db.xeroAccount.upsert({
            where: { userId_xeroAccountId: { userId: user.id, xeroAccountId: acc.xeroAccountId } },
            create: { userId: user.id, ...acc },
            update: { code: acc.code, name: acc.name, type: acc.type, status: acc.status },
          })
        )
      );
      console.log(`[xero callback] synced ${accounts.length} accounts`);
    } catch (err) {
      console.error("[xero callback] account sync failed (non-fatal):", err);
    }

    const response = NextResponse.redirect(
      new URL("/settings?xero=connected", appUrl)
    );
    // Clear CSRF cookie
    response.cookies.set("xero-oauth-state", "", { maxAge: 0, path: "/" });
    return response;
  } catch (err) {
    console.error("[xero callback] unexpected error", err);
    return NextResponse.redirect(
      new URL("/settings?xero_error=unexpected", appUrl)
    );
  }
}
