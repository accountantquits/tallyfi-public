"use client";

import Image from "next/image";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { usePrivy, useWallets } from "@privy-io/react-auth";
import { createWalletClient, custom, parseUnits } from "viem";
import { sepolia } from "viem/chains";
import {
  ArrowUpRight,
  Building2,
  CheckCircle2,
  Clock,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { UsdcIcon } from "@/components/usdc-icon";
import {
  cn,
  formatCurrency,
  formatInvoiceDate,
  shortenAddress,
  shortenTxHash,
  txExplorerUrl,
} from "@/lib/utils";

const USDC_CONTRACT = "0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238" as const;
const USDC_ABI = [
  {
    type: "function",
    name: "transfer",
    inputs: [
      { name: "to", type: "address" },
      { name: "amount", type: "uint256" },
    ],
    outputs: [{ type: "bool" }],
    stateMutability: "nonpayable",
  },
] as const;

interface PublicInvoice {
  id: string;
  internalRef: number;
  xeroInvoiceNumber: string | null;
  status: "AWAITING_PAYMENT" | "PAID" | "DRAFT" | "VOIDED";
  description: string;
  amount: string;
  currency: string;
  dueDate: string | null;
  createdAt: string;
  customerName: string | null;
  customerEmail: string;
  issuerName: string | null;
  issuerCompany: string | null;
  receivingWallet: string;
  paymentTxHash: string | null;
  paidAt: string | null;
}

export default function PayInvoicePage() {
  const params = useParams();
  const id = params?.id as string;
  const { ready, connectWallet } = usePrivy();
  const { wallets } = useWallets();

  // Only ever use external wallets (MetaMask, Coinbase, WalletConnect, etc.)
  // Never use the Privy embedded wallet — the customer brings their own.
  const externalWallet = wallets.find((w) => w.walletClientType !== "privy") ?? null;

  const [invoice, setInvoice] = useState<PublicInvoice | null>(null);
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState(false);
  const [sentTxHash, setSentTxHash] = useState<string | null>(null);
  const [showBridgeNotice, setShowBridgeNotice] = useState(false);

  useEffect(() => {
    if (!id) return;
    fetch(`/api/invoices/${id}/public`)
      .then((r) => r.json())
      .then((data) => {
        setInvoice(data.invoice ?? null);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [id]);

  // Poll for status updates while awaiting payment
  useEffect(() => {
    if (!invoice || invoice.status !== "AWAITING_PAYMENT") return;
    const interval = setInterval(() => {
      fetch(`/api/invoices/${id}/public`)
        .then((r) => r.json())
        .then((data) => setInvoice(data.invoice ?? null))
        .catch(() => {});
    }, 5000);
    return () => clearInterval(interval);
  }, [id, invoice]);

  const handlePay = async () => {
    if (!invoice) return;
    if (!externalWallet) {
      toast.error("Please connect your wallet first.");
      return;
    }

    const wallet = externalWallet;

    setPaying(true);
    try {
      await wallet.switchChain(sepolia.id);

      const provider = await wallet.getEthereumProvider();
      const walletClient = createWalletClient({
        chain: sepolia,
        transport: custom(provider),
      });

      const [account] = await walletClient.getAddresses();

      // Register this wallet against the invoice BEFORE sending the tx.
      // This lets the webhook match by wallet → invoiceId (not just amount).
      await fetch(`/api/invoices/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pendingPayerWallet: account }),
      });

      // USDC has 6 decimals
      const usdcAmount = parseUnits(
        parseFloat(invoice.amount).toFixed(6),
        6
      );

      const txHash = await walletClient.writeContract({
        address: USDC_CONTRACT,
        abi: USDC_ABI,
        functionName: "transfer",
        args: [invoice.receivingWallet as `0x${string}`, usdcAmount],
        account,
      });

      setSentTxHash(txHash);
      toast.success("Payment sent! Waiting for confirmation…");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Transaction failed";
      if (msg.includes("insufficient")) {
        toast.error("Insufficient USDC balance in your wallet.");
      } else if (msg.includes("rejected") || msg.includes("denied")) {
        toast.error("Transaction cancelled.");
      } else {
        toast.error(msg);
      }
    } finally {
      setPaying(false);
    }
  };

  if (loading) {
    return <LoadingShell />;
  }

  if (!invoice) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background paper-grain">
        <div className="text-center">
          <h1 className="font-bold text-3xl">Invoice not found</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            This payment link may have expired or been revoked.
          </p>
        </div>
      </div>
    );
  }

  const isPaid = invoice.status === "PAID";
  const issuerLabel = invoice.issuerCompany || invoice.issuerName || "The issuer";

  return (
    <div className="min-h-screen bg-background paper-grain">
      {/* Minimal top bar */}
      <header className="border-b">
        <div className="container flex h-16 items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Image src="/logo-icon.png" alt="TallyFi icon" width={28} height={28} className="shrink-0" />
            <Image src="/logo-wordmark.png" alt="TallyFi" width={80} height={24} className="shrink-0" />
          </div>
          {!externalWallet && (
            <Button variant="ghost" size="sm" onClick={connectWallet}>
              Connect wallet
            </Button>
          )}
        </div>
      </header>

      <main className="container max-w-2xl py-12 md:py-20">
        {/* Status pill */}
        <div className="mb-8 flex items-center justify-center">
          {isPaid ? (
            <div className="inline-flex items-center gap-2 rounded-full bg-success-muted px-4 py-1.5 text-sm text-success">
              <CheckCircle2 className="h-4 w-4" />
              Paid
            </div>
          ) : (
            <div className="inline-flex items-center gap-2 rounded-full bg-warning-muted px-4 py-1.5 text-sm text-warning">
              <Clock className="h-4 w-4" />
              Awaiting your payment
            </div>
          )}
        </div>

        {/* Invoice card */}
        <div className="overflow-hidden rounded-2xl border bg-card shadow-sm">
          {/* Header */}
          <div className="border-b px-8 py-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Invoice from
                </div>
                <div className="mt-1 font-bold text-2xl">{issuerLabel}</div>
              </div>
              <div className="text-right">
                <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {invoice.xeroInvoiceNumber ? "Invoice" : "Reference"}
                </div>
                <div className="mt-1 font-mono text-sm">
                  {invoice.xeroInvoiceNumber ?? `#${invoice.internalRef}`}
                </div>
              </div>
            </div>
          </div>

          {/* Amount hero */}
          <div className="px-8 py-10 text-center">
            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Total due
            </div>
            <div className="mt-3 font-mono text-5xl font-light tabular-nums tracking-tight md:text-6xl">
              {formatCurrency(invoice.amount, invoice.currency)}
            </div>
            <div className="mt-3 flex items-center justify-center gap-2 text-sm text-muted-foreground">
              <span>payable in</span>
              <UsdcIcon className="h-4 w-4" />
              <span className="font-medium">
                {parseFloat(invoice.amount).toFixed(2)} USDC
              </span>
              <span>on Sepolia</span>
            </div>
          </div>

          {/* Details */}
          <div className="border-t px-8 py-6">
            <dl className="grid grid-cols-1 gap-4 text-sm md:grid-cols-2">
              <Detail label="Description" value={invoice.description} />
              <Detail label="Issued" value={formatInvoiceDate(invoice.createdAt)} />
              {invoice.dueDate && (
                <Detail label="Due" value={formatInvoiceDate(invoice.dueDate)} />
              )}
              <Detail
                label="Billed to"
                value={invoice.customerName ?? invoice.customerEmail}
              />
              <Detail
                label="Payable to"
                value={shortenAddress(invoice.receivingWallet, 6)}
                mono
              />
              {isPaid && invoice.paymentTxHash && (
                <Detail
                  label="Transaction"
                  mono
                  value={
                    <a
                      href={txExplorerUrl(invoice.paymentTxHash)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-accent hover:underline"
                    >
                      {shortenTxHash(invoice.paymentTxHash)}
                      <ArrowUpRight className="h-3 w-3" />
                    </a>
                  }
                />
              )}
            </dl>
          </div>

          {/* CTA */}
          {!isPaid && (
            <div className="border-t bg-muted/40 px-8 py-6 space-y-5">
              {sentTxHash ? (
                <div className="space-y-3 text-center">
                  <div className="flex items-center justify-center gap-2 text-sm font-medium text-success">
                    <CheckCircle2 className="h-4 w-4" />
                    Payment sent — waiting for confirmation
                  </div>
                  <a
                    href={txExplorerUrl(sentTxHash)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                  >
                    {shortenTxHash(sentTxHash)}
                    <ArrowUpRight className="h-3 w-3" />
                  </a>
                </div>
              ) : (
                <>
                  {/* ── Payment method selector ── */}
                  <div>
                    <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Payment method
                    </p>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {/* Option A — Pay in crypto (active) */}
                      <div className="relative flex cursor-default flex-col gap-2 rounded-xl border-2 border-primary bg-primary/5 p-4">
                        <div className="flex items-start justify-between gap-2">
                          <UsdcIcon className="h-6 w-6 shrink-0" />
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                            Active
                          </span>
                        </div>
                        <div>
                          <p className="text-sm font-semibold">Pay in crypto</p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            Send USDC directly from your wallet
                          </p>
                        </div>
                      </div>

                      {/* Option B — Pay via Bridge (coming soon) */}
                      <div
                        className="relative flex cursor-not-allowed flex-col gap-2 rounded-xl border border-border bg-muted/30 p-4 opacity-70"
                        onClick={() => setShowBridgeNotice((v) => !v)}
                        style={{ cursor: "pointer" }}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <Building2 className="h-6 w-6 shrink-0 text-muted-foreground" />
                          <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground">
                            Coming soon
                          </span>
                        </div>
                        <div>
                          <p className="text-sm font-semibold">Pay with fiat via Bridge</p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            Pay with your bank account or card. We convert to crypto automatically.
                          </p>
                          <p className="mt-1.5 text-xs text-muted-foreground/70">
                            Powered by Bridge.xyz
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Bridge coming-soon notice */}
                    {showBridgeNotice && (
                      <div className="mt-3 rounded-xl border bg-card p-4">
                        <p className="text-sm font-semibold">🔜 Coming soon</p>
                        <p className="mt-1.5 text-sm text-muted-foreground">
                          Fiat payments via Bridge are coming to TallyFi. Your invoice
                          issuer will be notified when this is available.
                        </p>
                        <button
                          onClick={() => setShowBridgeNotice(false)}
                          className="mt-3 text-xs text-muted-foreground underline hover:text-foreground"
                        >
                          Dismiss
                        </button>
                      </div>
                    )}
                  </div>

                  {/* ── Pay button ── */}
                  {!ready ? (
                    <Button className="w-full" size="lg" disabled>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Loading…
                    </Button>
                  ) : !externalWallet ? (
                    <Button className="w-full" size="lg" onClick={connectWallet}>
                      Connect wallet to pay
                    </Button>
                  ) : (
                    <>
                      <Button
                        className="w-full"
                        size="lg"
                        onClick={handlePay}
                        disabled={paying}
                      >
                        {paying ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            Sending payment…
                          </>
                        ) : (
                          <>Pay {parseFloat(invoice.amount).toFixed(2)} USDC</>
                        )}
                      </Button>
                      <p className="text-center text-xs text-muted-foreground">
                        Paying from{" "}
                        <span className="font-mono">
                          {shortenAddress(externalWallet.address, 6)}
                        </span>
                      </p>
                    </>
                  )}

                  {/* ── Footer security line ── */}
                  <div className="space-y-1 text-center">
                    <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                      <ShieldCheck className="h-3 w-3" />
                      Secured by Privy · Sends USDC on Sepolia
                    </p>
                    <p className="text-xs text-muted-foreground/70">
                      Want to pay with your bank account?{" "}
                      Fiat payments via Bridge coming soon.
                    </p>
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* Footer note */}
        <p className="mt-6 text-center text-xs text-muted-foreground">
          Questions about this invoice? Reply to the email from{" "}
          <span className="font-medium text-foreground">{issuerLabel}</span>.
        </p>
      </main>
    </div>
  );
}

function Detail({
  label,
  value,
  mono,
}: {
  label: string;
  value: React.ReactNode;
  mono?: boolean;
}) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </dt>
      <dd className={cn("mt-1 text-foreground", mono && "font-mono text-xs")}>
        {value}
      </dd>
    </div>
  );
}

function LoadingShell() {
  return (
    <div className="min-h-screen bg-background paper-grain">
      <div className="container py-24">
        <div className="mx-auto max-w-2xl animate-pulse space-y-6">
          <div className="h-8 w-32 rounded-full bg-muted" />
          <div className="h-96 rounded-2xl border bg-card" />
        </div>
      </div>
    </div>
  );
}
