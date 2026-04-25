import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/privy";

// Round 3 will implement the full Xero OAuth flow.
// This stub redirects to a placeholder so the button works end-to-end today.
export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.redirect(new URL("/", process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"));
  }

  const clientId = process.env.XERO_CLIENT_ID;
  const redirectUri = process.env.XERO_REDIRECT_URI;
  const scopes = process.env.XERO_SCOPES;

  if (!clientId || !redirectUri || !scopes) {
    return NextResponse.json(
      {
        error:
          "Xero env vars missing. Set XERO_CLIENT_ID, XERO_REDIRECT_URI, XERO_SCOPES in .env.local. Round 3 will implement the full flow.",
      },
      { status: 501 }
    );
  }

  // Generate CSRF-protection state — store in cookie, verify in callback
  const state = crypto.randomUUID();
  const authUrl = new URL("https://login.xero.com/identity/connect/authorize");
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("client_id", clientId);
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("scope", scopes);
  authUrl.searchParams.set("state", state);

  const response = NextResponse.redirect(authUrl.toString());
  response.cookies.set("xero-oauth-state", state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 600, // 10 minutes
    path: "/",
  });
  return response;
}
