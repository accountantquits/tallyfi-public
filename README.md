# TallyFi

> Crypto-native invoicing with automatic ERP bookkeeping. Create an invoice, it posts to your general ledger. Customer pays in USDC, debtors clear automatically.

**Submitted to [The Accountant Quits Hackathon](https://hackathon.theaccountantquits.com/)**

---

## The Magic Moment

1. Issuer creates invoice in TallyFi → Xero auto-posts `Dr Accounts Receivable / Cr Revenue`
2. Customer pays in USDC via a payment link — from any wallet (MetaMask, Coinbase, etc.)
3. On-chain confirmation triggers an Alchemy webhook → Xero auto-posts `Dr USDC Wallet / Cr Accounts Receivable`
4. Both parties receive email notifications via SendGrid

No clearing accounts. No manual journal entries. No reconciliation headaches.

---

## Features

- **Invoice management** — create, send, and track invoices with line items and tax
- **Client contacts** — save client details with default sales accounts per client
- **Xero integration** — full OAuth 2.0, chart of accounts sync, per-invoice account overrides, configurable default rules (AR, AP, FX Gains/Loss)
- **USDC payments** — customer connects their own wallet (MetaMask, WalletConnect, etc.) and pays directly
- **Automatic reconciliation** — Alchemy webhook detects the on-chain transfer and posts the Xero payment entry with the tx hash as reference
- **USDC depeg tracking** — captures USDC price at payment and posts any FX adjustment
- **Transactional emails** — SendGrid emails to issuer and customer on invoice creation and payment
- **Payment method selector** — crypto (active) and fiat via Bridge (coming soon)
- **ERP settings** — Xero connected; QuickBooks and Rillet coming soon

---

## Tech Stack

| Layer | Tool |
|-------|------|
| Frontend | Next.js 14 (App Router), TypeScript, Tailwind CSS, shadcn/ui |
| Database | PostgreSQL (Supabase) + Prisma ORM |
| Auth + Wallet connection | Privy |
| Blockchain | viem, Ethereum Sepolia testnet |
| Payment detection | Alchemy Address Activity webhooks |
| Accounting | Xero API (OAuth 2.0) |
| Email | SendGrid |
| Hosting | Vercel |

---

## Getting Started

### Prerequisites

- Node.js 18+
- A [Supabase](https://supabase.com) project (free tier works)
- A [Privy](https://privy.io) app
- An [Alchemy](https://alchemy.com) account
- A [Xero](https://developer.xero.com) developer app + a Xero organisation to test with
- A [SendGrid](https://sendgrid.com) account with a verified sender email
- A MetaMask wallet with Sepolia ETH and USDC for testing

### 1. Clone the repo

```bash
git clone https://github.com/accountantquits/tallyfi.git
cd tallyfi
npm install
```

### 2. Set up environment variables

```bash
cp .env.example .env.local
# Fill in every value — see the table below
```

### 3. Push the database schema

```bash
npx dotenv-cli -e .env.local -- npx prisma db push
```

### 4. Run locally

```bash
npm run dev
# → http://localhost:3000
```

---

## Environment Variables

| Variable | Where to get it |
|----------|----------------|
| `DATABASE_URL` | Supabase → Project Settings → Database → Connection string (Transaction pooler, port 6543) |
| `DIRECT_URL` | Supabase → Project Settings → Database → Connection string (Direct, port 5432) |
| `NEXT_PUBLIC_PRIVY_APP_ID` | privy.io → your app → Settings |
| `PRIVY_APP_SECRET` | privy.io → your app → Settings |
| `ALCHEMY_API_KEY` | alchemy.com → your app → API Key |
| `ALCHEMY_WEBHOOK_SIGNING_KEY` | Alchemy → Webhooks → your webhook → Signing Key (set up after deploy) |
| `XERO_CLIENT_ID` | developer.xero.com → My Apps → your app → Configuration |
| `XERO_CLIENT_SECRET` | developer.xero.com → My Apps → your app → Configuration |
| `XERO_REDIRECT_URI` | Must match exactly what is registered in your Xero app |
| `SENDGRID_API_KEY` | sendgrid.com → Settings → API Keys |
| `SENDGRID_FROM_EMAIL` | A verified Single Sender address in SendGrid |
| `ISSUER_WALLET_ADDRESS` | The wallet address that receives USDC payments |

See `.env.example` for the full list with inline comments.

---

## Xero Setup

For invoices to sync correctly, create a **USDC account** in your Xero chart of accounts:

1. Xero → Accounting → Chart of Accounts → Add Account
2. Account Type: **Current Asset**
3. Code: `185` (you can change this later in Settings → ERP)
4. Name: `USDC Wallet`
5. Tax: **No Tax / Tax Exempt**
6. Tick **Enable payments to this account** ← required, do not skip
7. Save

Then connect TallyFi to Xero via **Settings → ERP → Xero → Connect** and sync your accounts.

---

## Alchemy Webhook Setup

TallyFi detects on-chain USDC payments via an Alchemy Address Activity webhook.

1. Deploy to Vercel first (you need a public URL)
2. Alchemy → Webhooks → Create Webhook
   - Type: **Address Activity**
   - Network: **Ethereum Sepolia**
   - Address: your `ISSUER_WALLET_ADDRESS`
   - Webhook URL: `https://yourdomain.vercel.app/api/webhooks/alchemy`
3. Copy the **Signing Key** → add as `ALCHEMY_WEBHOOK_SIGNING_KEY` in Vercel env vars
4. Redeploy

---

## Deploying to Vercel

```bash
npx vercel   # first time
git push     # subsequent deploys via GitHub integration
```

Add all `.env.local` values to Vercel → Project Settings → Environment Variables.

Update `XERO_REDIRECT_URI` to your Vercel URL and add it to your Xero developer app's OAuth redirect URIs.

---

## Project Structure

```
tallyfi/
├── prisma/
│   └── schema.prisma          # Database models
├── public/                    # Logos, favicons
├── src/
│   ├── app/
│   │   ├── page.tsx           # Landing page
│   │   ├── dashboard/         # Invoice dashboard
│   │   ├── invoices/
│   │   │   ├── new/           # Create invoice form
│   │   │   └── [id]/          # Invoice detail view
│   │   ├── contacts/          # Client contact management
│   │   ├── bills/             # Bills (payables)
│   │   ├── pay/[id]/          # Public payment page (no auth required)
│   │   ├── settings/          # User, company, ERP settings
│   │   └── api/
│   │       ├── contacts/      # CRUD contacts
│   │       ├── invoices/      # Create, list, get invoices
│   │       ├── settings/      # Personal, company, notifications
│   │       ├── webhooks/
│   │       │   └── alchemy/   # On-chain payment detection
│   │       └── xero/          # OAuth, sync, account management
│   ├── components/
│   │   ├── ui/                # shadcn/ui primitives
│   │   ├── contact-form.tsx
│   │   ├── invoice-table.tsx
│   │   ├── top-nav.tsx
│   │   └── usdc-icon.tsx
│   └── lib/
│       ├── db.ts              # Prisma client
│       ├── privy.ts           # Server-side auth helper
│       ├── sendgrid.ts        # Email templates
│       ├── utils.ts
│       └── xero.ts            # Xero API calls
└── .env.example
```

---

## Payment Flow

```
Customer opens /pay/[id]
        │
        ▼
Clicks "Connect wallet to pay" → connects MetaMask / WalletConnect / etc.
        │
        ▼
Clicks "Pay X USDC"
        │
        ├── PATCH /api/invoices/[id]  ← registers payer wallet before tx fires
        ▼
writeContract() → USDC transfer on Sepolia
        │
        ▼
Alchemy webhook → POST /api/webhooks/alchemy
        │
        ├── Match invoice (Tier 1: payer wallet exact match, Tier 2: amount fallback)
        ├── Mark invoice PAID in DB
        ├── POST payment to Xero (Dr USDC Wallet / Cr AR) with tx hash as Reference
        └── Send confirmation emails to issuer + customer via SendGrid
```

---

## Troubleshooting

**Xero OAuth fails with "unauthorized_client"**
The redirect URI in `.env.local` must match exactly what is registered in your Xero developer app — trailing slashes matter.

**Webhook never fires**
You need a public URL. During local dev, use `ngrok http 3000` and register the ngrok URL in Alchemy. After deploying to Vercel, update to your Vercel URL.

**"Payments to this account not enabled" error from Xero**
Edit the USDC account in Xero Chart of Accounts and tick "Enable payments to this account".

**USDC transfer fails on pay page**
Check you have Sepolia ETH for gas and Sepolia USDC in your wallet. Contract address: `0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238`. Get Sepolia ETH from [sepoliafaucet.com](https://sepoliafaucet.com).

---

Built in 3 days for [The Accountant Quits Hackathon](https://hackathon.theaccountantquits.com/).
