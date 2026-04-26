"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { usePrivy } from "@privy-io/react-auth";
import { useEffect } from "react";
import { ArrowRight, Check } from "lucide-react";
import { TopNav } from "@/components/top-nav";
import { Button } from "@/components/ui/button";

export default function LandingPage() {
  const { ready, authenticated, login } = usePrivy();
  const router = useRouter();

  // If already signed in, bounce to dashboard
  useEffect(() => {
    if (ready && authenticated) {
      router.push("/dashboard");
    }
  }, [ready, authenticated, router]);

  return (
    <div className="min-h-screen paper-grain">
      <TopNav />

      {/* Hero */}
      <section className="container pb-20 pt-16 md:pt-24">
        <div className="mx-auto max-w-3xl">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs">
            <span className="flex h-1.5 w-1.5 animate-pulse rounded-full bg-success" />
            <span className="text-muted-foreground">
              Submitted for{" "}
              <a
                href="https://hackathon.theaccountantquits.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="underline hover:text-foreground transition-colors"
              >
                The Accountant Quits Hackathon
              </a>
            </span>
          </div>

          <h1 className="font-bold text-5xl leading-[1.05] tracking-tight md:text-7xl">
            The invoice is onchain.
            <br />
            <span className="text-muted-foreground">
              The bookkeeping is done.
            </span>
          </h1>

          <p className="mt-8 max-w-xl text-lg leading-relaxed text-muted-foreground">
            TallyFi lets crypto businesses invoice in USDC and watch their Xero
            ledger stay perfectly synced. No clearing accounts. No manual
            journals. No month-end chaos.
          </p>

          <div className="mt-10 flex flex-wrap gap-3">
            <Button size="lg" onClick={login}>
              Start invoicing
              <ArrowRight className="ml-1 h-4 w-4" />
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link href="#how-it-works">See how it works</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Ledger-style accounting illustration */}
      <section id="how-it-works" className="border-y bg-card">
        <div className="container py-20">
          <div className="mx-auto max-w-5xl">
            <div className="mb-16 max-w-2xl">
              <h2 className="font-bold text-4xl tracking-tight md:text-5xl">
                Every invoice. Two entries. Zero work.
              </h2>
              <p className="mt-4 text-muted-foreground">
                When you create an invoice, we post it to Xero. When the
                payment lands onchain, we clear it. Here's what actually
                happens under the hood.
              </p>
            </div>

            {/* Journal entries visualization */}
            <div className="grid gap-8 md:grid-cols-2">
              <div className="rounded-xl border bg-background p-6 shadow-sm">
                <div className="mb-4 flex items-center justify-between">
                  <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Step 1 · Invoice created
                  </div>
                  <div className="rounded bg-warning-muted px-2 py-0.5 text-xs text-warning">
                    Awaiting payment
                  </div>
                </div>
                <div className="ledger-rule h-px" />
                <div className="py-4 font-mono text-sm tabular-nums">
                  <div className="grid grid-cols-[auto_1fr_auto] gap-x-6 gap-y-2">
                    <span className="text-muted-foreground">Dr</span>
                    <span>Accounts Receivable</span>
                    <span>$500.00</span>

                    <span />
                    <span className="pl-8 text-muted-foreground">
                      Cr Sales Revenue
                    </span>
                    <span className="text-muted-foreground">$500.00</span>
                  </div>
                </div>
                <div className="ledger-rule h-px" />
                <p className="mt-4 text-xs text-muted-foreground">
                  Posted automatically via Xero API when you click Create.
                </p>
              </div>

              <div className="rounded-xl border bg-background p-6 shadow-sm">
                <div className="mb-4 flex items-center justify-between">
                  <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Step 2 · Payment received
                  </div>
                  <div className="rounded bg-success-muted px-2 py-0.5 text-xs text-success">
                    Paid
                  </div>
                </div>
                <div className="ledger-rule h-px" />
                <div className="py-4 font-mono text-sm tabular-nums">
                  <div className="grid grid-cols-[auto_1fr_auto] gap-x-6 gap-y-2">
                    <span className="text-muted-foreground">Dr</span>
                    <span>USDC Wallet</span>
                    <span>$499.98</span>

                    <span className="text-muted-foreground">Dr</span>
                    <span>FX Loss</span>
                    <span>$0.02</span>

                    <span />
                    <span className="pl-8 text-muted-foreground">
                      Cr Accounts Receivable
                    </span>
                    <span className="text-muted-foreground">$500.00</span>
                  </div>
                </div>
                <div className="ledger-rule h-px" />
                <p className="mt-4 text-xs text-muted-foreground">
                  Alchemy webhook detects the USDC transfer. We post to Xero
                  and apply the payment.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Value props */}
      <section className="container py-20">
        <div className="mx-auto grid max-w-5xl gap-12 md:grid-cols-3">
          {[
            {
              title: "Xero numbering preserved",
              body: "Your invoice numbers stay sequential. Whether you bill one client in Xero and another in TallyFi, the counter keeps climbing.",
            },
            {
              title: "Depeg handling",
              body: "When USDC trades at $0.9998, we book the $0.02 difference to FX loss. Your Debtors balance clears cleanly. No dust left behind.",
            },
            {
              title: "Two-way visibility",
              body: "Open the invoice in Xero, click through to TallyFi. See the tx hash, the wallet, the block. Full onchain audit trail.",
            },
          ].map((item) => (
            <div key={item.title} className="space-y-3">
              <Check className="h-5 w-5 text-accent" />
              <h3 className="font-bold text-xl">{item.title}</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {item.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="border-t bg-card">
        <div className="container py-20 text-center">
          <h2 className="font-bold text-4xl tracking-tight md:text-5xl">
            Ship invoices. Skip the journals.
          </h2>
          <p className="mx-auto mt-4 max-w-lg text-muted-foreground">
            Connect your Xero demo company and send your first crypto invoice
            in under two minutes.
          </p>
          <Button size="lg" className="mt-8" onClick={login}>
            Get started
            <ArrowRight className="ml-1 h-4 w-4" />
          </Button>
        </div>
      </section>

      <footer className="border-t py-8">
        <div className="container flex flex-wrap items-center justify-between gap-4 text-xs text-muted-foreground">
          <span className="font-bold text-base">TallyFi</span>
          <span>Built for the 2026 virtual hackathon · Ethereum Sepolia</span>
        </div>
      </footer>
    </div>
  );
}
