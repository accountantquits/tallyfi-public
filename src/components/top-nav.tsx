"use client";

import Link from "next/link";
import { usePrivy } from "@privy-io/react-auth";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { cn, shortenAddress } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export function TopNav() {
  const { ready, authenticated, user, login, logout } = usePrivy();
  const pathname = usePathname();
  const router = useRouter();

  // Sync Privy token to cookie so server-side routes can verify auth
  useEffect(() => {
    if (!ready) return;
    if (authenticated) {
      // Privy stores its token in localStorage — mirror to cookie for SSR
      const token = localStorage.getItem("privy:token")?.replace(/"/g, "");
      if (token) {
        document.cookie = `privy-token=${token}; path=/; max-age=3600; SameSite=Lax`;
      }
    } else {
      document.cookie = "privy-token=; path=/; max-age=0";
    }
  }, [ready, authenticated]);

  const navItems = [
    { href: "/dashboard", label: "Invoices" },
    { href: "/bills", label: "Bills" },
    { href: "/settings", label: "Settings" },
  ];

  return (
    <header className="sticky top-0 z-40 border-b bg-background/90 backdrop-blur-sm">
      <div className="container flex h-16 items-center justify-between">
        <Link href="/" className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded bg-primary">
            <span className="font-display text-sm italic text-primary-foreground">
              T
            </span>
          </div>
          <span className="font-display text-xl italic tracking-tight">
            TallyFi
          </span>
        </Link>

        {authenticated && (
          <nav className="hidden items-center gap-1 md:flex">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "rounded-md px-3 py-1.5 text-sm transition-colors hover:bg-secondary",
                  pathname.startsWith(item.href) &&
                    "bg-secondary font-medium text-foreground"
                )}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        )}

        <div className="flex items-center gap-3">
          {!ready ? (
            <div className="h-8 w-20 animate-pulse rounded-md bg-muted" />
          ) : authenticated ? (
            <>
              <div className="hidden text-right text-xs text-muted-foreground md:block">
                <div className="font-mono">
                  {user?.wallet?.address
                    ? shortenAddress(user.wallet.address)
                    : user?.email?.address}
                </div>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={async () => {
                  await logout();
                  router.push("/");
                }}
              >
                Sign out
              </Button>
            </>
          ) : (
            <Button size="sm" onClick={login}>
              Sign in
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}
