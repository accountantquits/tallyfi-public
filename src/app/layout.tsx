import type { Metadata } from "next";
import { GeistMono } from "geist/font/mono";
import { Lato } from "next/font/google";
import { Toaster } from "sonner";
import { Providers } from "@/components/providers";
import "@/styles/globals.css";

const lato = Lato({
  subsets: ["latin"],
  weight: ["400", "700", "900"],
  variable: "--font-lato",
});

export const metadata: Metadata = {
  title: "TallyFi — Crypto invoicing with automatic bookkeeping",
  description:
    "Create invoices payable in USDC. Your Xero ledger stays in sync automatically. No clearing accounts, no manual journals.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${lato.variable} ${GeistMono.variable}`}
    >
      <body className="font-sans">
        <Providers>{children}</Providers>
        <Toaster
          position="bottom-right"
          toastOptions={{
            style: {
              background: "hsl(20 14% 12%)",
              color: "hsl(40 30% 98%)",
              border: "1px solid hsl(20 14% 20%)",
            },
          }}
        />
      </body>
    </html>
  );
}
