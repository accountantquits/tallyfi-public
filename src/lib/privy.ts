import { PrivyClient } from "@privy-io/server-auth";
import { cookies } from "next/headers";
import { db } from "./db";

const privyAppId = process.env.NEXT_PUBLIC_PRIVY_APP_ID;
const privyAppSecret = process.env.PRIVY_APP_SECRET;

if (!privyAppId || !privyAppSecret) {
  console.warn(
    "[privy] missing NEXT_PUBLIC_PRIVY_APP_ID or PRIVY_APP_SECRET — auth will not work"
  );
}

export const privy = new PrivyClient(
  privyAppId ?? "missing-app-id",
  privyAppSecret ?? "missing-secret"
);

/**
 * Verify the current request has a valid Privy session.
 * Reads the Privy access token from the cookie the client sets.
 * Returns the Privy user id (DID) or null if unauthenticated.
 */
export async function getCurrentPrivyId(): Promise<string | null> {
  const cookieStore = cookies();
  const token = cookieStore.get("privy-token")?.value;
  if (!token) return null;

  try {
    const claims = await privy.verifyAuthToken(token);
    return claims.userId;
  } catch (err) {
    console.error("[privy] token verification failed", err);
    return null;
  }
}

/**
 * Fetch-or-create a DB user from a Privy ID.
 * We pull email + wallet from Privy on first login and cache in our DB.
 */
export async function getOrCreateUser(privyId: string) {
  const existing = await db.user.findUnique({ where: { privyId } });
  if (existing) return existing;

  // Fetch fresh profile from Privy to populate our user record
  const privyUser = await privy.getUser(privyId);
  const email = privyUser.email?.address;
  const wallet =
    privyUser.wallet?.address ??
    privyUser.linkedAccounts.find((a) => a.type === "wallet")?.address;

  return db.user.create({
    data: {
      privyId,
      email: email ?? null,
      walletAddress: wallet ?? null,
    },
  });
}

/**
 * Convenience: return the DB user for the current request, or null.
 */
export async function getCurrentUser() {
  const privyId = await getCurrentPrivyId();
  if (!privyId) return null;
  return getOrCreateUser(privyId);
}
