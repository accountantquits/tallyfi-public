# TallyFi

> Crypto-native invoicing with automatic Xero bookkeeping. Create an invoice, it posts to your general ledger. Customer pays in USDC, debtors clear automatically.

**Built for a 3-day hackathon. Demo-ready, not production-ready.**

---

## The Magic Moment

1. Issuer creates invoice in TallyFi → Xero auto-posts `Dr Debtors / Cr Revenue`
2. Customer pays in USDC on Polygon via a payment link
3. On-chain confirmation triggers → Xero auto-posts `Dr USDC / Cr Debtors`
4. Both parties get email notifications

No clearing account. No manual journal entries. No reconciliation headaches.

---

## Tech Stack

| Layer | Tool |
|------|------|
| Frontend | Next.js 14 (App Router), TypeScript, Tailwind, shadcn/ui |
| Database | PostgreSQL (Supabase) + Prisma |
| Auth + Wallets | Privy (email login creates embedded wallet) |
| Blockchain | viem + wagmi, Polygon Amoy testnet |
| Payment detection | Alchemy webhooks |
| Accounting | Xero API (OAuth 2.0) |
| Email | SendGrid |
| Hosting | Vercel |

---

## ⚡ Setup Checklist (Do This in Parallel While Code Is Being Written)

Work through these in order. Total time: **~2-3 hours**. You'll collect credentials and paste them into `.env.local` at the end.

### 1. Vercel + GitHub (5 min)

- [ ] Create a GitHub repo named `tallyfi` (private is fine)
- [ ] Sign up / log into [vercel.com](https://vercel.com)
- [ ] Install Vercel CLI: `npm i -g vercel` (we'll deploy via CLI once code exists)

### 2. Supabase Database (10 min)

- [ ] Sign up at [supabase.com](https://supabase.com)
- [ ] Create new project — name it `tallyfi`, pick a region close to you
- [ ] Save the database password somewhere safe
- [ ] Once provisioned, go to **Project Settings → Database → Connection string → URI**
- [ ] Copy the `postgres://...` connection string
- [ ] Save as `DATABASE_URL` (you'll paste into .env later)

### 3. Privy (Auth + Wallets) (15 min)

- [ ] Sign up at [privy.io](https://privy.io)
- [ ] Create new app — name it `TallyFi`
- [ ] In the dashboard: **Login Methods** → enable **Email** and **Wallet**
- [ ] **Embedded Wallets** → enable "Create on login" for users without wallets
- [ ] **Configuration → Allowed Domains** → add `http://localhost:3000` and your future Vercel URL
- [ ] Copy **App ID** → save as `NEXT_PUBLIC_PRIVY_APP_ID`
- [ ] Copy **App Secret** → save as `PRIVY_APP_SECRET`

### 4. Alchemy (RPC + Webhooks) (15 min)

- [ ] Sign up at [alchemy.com](https://alchemy.com)
- [ ] Create new app: **Chain: Polygon**, **Network: Polygon Amoy**
- [ ] Copy the **HTTPS URL** → save as `POLYGON_AMOY_RPC_URL`
- [ ] Copy the **API Key** → save as `ALCHEMY_API_KEY`
- [ ] **Webhooks** tab → we'll configure this AFTER deployment (needs public URL)

### 5. Xero Developer App (20 min) ⭐ CRITICAL

- [ ] Sign up at [developer.xero.com](https://developer.xero.com)
- [ ] **My Apps → New app**
  - App name: `TallyFi`
  - Integration type: **Web app**
  - Company or application URL: `http://localhost:3000`
  - OAuth 2.0 redirect URI: `http://localhost:3000/api/xero/callback`
- [ ] After creation, go to **Configuration** tab
- [ ] Copy **Client ID** → save as `XERO_CLIENT_ID`
- [ ] Generate + copy **Client Secret** → save as `XERO_CLIENT_SECRET`
- [ ] We'll add the production redirect URI after Vercel deploy

### 6. Xero Demo Company Setup (20 min) ⭐ CRITICAL

This is the account the app will post to during the demo.

- [ ] Go to [go.xero.com](https://go.xero.com) → sign in with the same account
- [ ] Top-left org switcher → **My Xero** → **Try the demo company**
- [ ] Once inside Demo Company, go to **Accounting → Chart of Accounts**
- [ ] Click **Add Account**:
  - Account Type: **Current Asset**
  - Code: `185`
  - Name: `USDC Wallet`
  - Description: `USDC stablecoin holdings across all chains`
  - Tax: **No Tax** (or `Tax Exempt`)
  - ✅ **Enable payments to this account** ← critical, do not skip
  - Save
- [ ] Verify the account appears in the list and shows "Payments enabled"

### 7. SendGrid (15 min)

- [ ] Log into [sendgrid.com](https://sendgrid.com)
- [ ] **Settings → API Keys → Create API Key**
  - Name: `TallyFi`
  - Permissions: **Full Access** (for hackathon simplicity)
- [ ] Copy the key immediately → save as `SENDGRID_API_KEY`
- [ ] **Settings → Sender Authentication → Single Sender Verification**
  - Add and verify your email address (you'll send FROM this address)
  - Save as `SENDGRID_FROM_EMAIL`
- [ ] (Skip domain authentication for hackathon — single sender is enough)

### 8. Test Wallet + Testnet Funds (10 min)

You need one wallet to act as the issuer's receiving address during the demo.

- [ ] Create a new MetaMask wallet (or use a spare one — **do not use a wallet with real funds**)
- [ ] Save the wallet address → this will be your demo `ISSUER_WALLET_ADDRESS`
- [ ] Add Polygon Amoy network to MetaMask:
  - Network name: `Polygon Amoy`
  - RPC URL: `https://rpc-amoy.polygon.technology/`
  - Chain ID: `80002`
  - Symbol: `MATIC`
- [ ] Get testnet MATIC from [faucet.polygon.technology](https://faucet.polygon.technology/) (select Amoy)
- [ ] Get testnet USDC from [faucet.circle.com](https://faucet.circle.com/) (select Polygon Amoy)
- [ ] Verify both show up in MetaMask (you may need to import the USDC token: contract `0x41E94Eb019C0762f9Bfcf9Fb1E58725BfB0e7582`)

---

## 📝 Environment Variables

Once you've collected everything above, create `.env.local` in the project root:

```bash
# Database
DATABASE_URL="postgres://postgres.xxx:password@aws-0-region.pooler.supabase.com:6543/postgres"
DIRECT_URL="postgres://postgres.xxx:password@aws-0-region.pooler.supabase.com:5432/postgres"

# Privy (Auth + Wallets)
NEXT_PUBLIC_PRIVY_APP_ID="clxxx..."
PRIVY_APP_SECRET="xxx..."

# Alchemy (Polygon Amoy)
POLYGON_AMOY_RPC_URL="https://polygon-amoy.g.alchemy.com/v2/YOUR_KEY"
ALCHEMY_API_KEY="xxx..."
ALCHEMY_WEBHOOK_SIGNING_KEY=""  # fill in after webhook is created

# Xero
XERO_CLIENT_ID="xxx..."
XERO_CLIENT_SECRET="xxx..."
XERO_REDIRECT_URI="http://localhost:3000/api/xero/callback"

# SendGrid
SENDGRID_API_KEY="SG.xxx..."
SENDGRID_FROM_EMAIL="you@example.com"
SENDGRID_FROM_NAME="TallyFi"

# App config
NEXT_PUBLIC_APP_URL="http://localhost:3000"
ISSUER_WALLET_ADDRESS="0xYourTestWalletAddress"  # hardcoded receiver for MVP

# USDC on Polygon Amoy
NEXT_PUBLIC_USDC_CONTRACT_ADDRESS="0x41E94Eb019C0762f9Bfcf9Fb1E58725BfB0e7582"
NEXT_PUBLIC_CHAIN_ID="80002"
```

---

## 🏃 Running Locally (after code is delivered)

```bash
pnpm install
pnpm prisma db push       # create tables in Supabase
pnpm dev                  # http://localhost:3000
```

### What works after Round 2

✅ Sign in / sign up via Privy
✅ Landing page, dashboard, new invoice form, settings, public payment page
✅ Create invoice (saved to DB, **not yet** synced to Xero)
✅ Edit personal/company/notification settings
✅ Connect Xero via OAuth (token storage works; invoice sync comes Round 3)
✅ Public payment page renders with full invoice details

### What doesn't work yet (intentional — comes in later rounds)

❌ Invoice actually syncs to Xero with `Dr Debtors / Cr Revenue` → **Round 3**
❌ "Pay" button on payment page sends USDC → **Round 4**
❌ Alchemy webhook clears invoice in Xero with `Dr USDC / Cr Debtors` → **Round 4**
❌ SendGrid emails to customer + issuer → **Round 4**


---

## 🎯 Demo Script

1. **Open dashboard** → empty state, "Connect Xero" button prominent
2. **Click Connect Xero** → OAuth flow → return to dashboard (org name displayed)
3. **Click New Invoice** → fill form (vendor email, amount, description) → Submit
4. **Show the dashboard** → invoice appears with "Awaiting Payment" status
5. **Cut to Xero tab** → refresh Accounting → Sales → **invoice is there with `Dr Debtors $X / Cr Revenue $X`** ✨
6. **Open the customer email** → click payment link
7. **On payment page** → connect wallet → click Pay USDC → confirm in MetaMask
8. **Cut back to dashboard** → status flips to **Paid** (live via polling/realtime)
9. **Cut to Xero tab** → refresh → **invoice shows as PAID, with the payment line `Dr USDC Wallet / Cr Debtors`** ✨✨
10. **Close with the pitch**: "Today this works on Polygon with USDC. Next: any EVM chain, any stablecoin, with cross-chain bridging via LI.FI. And QuickBooks."

**Record this as a backup video on Day 2 evening in case live demo fails.**

---

## 📁 Project Structure (what will be generated)

```
tallyfi/
├── README.md                    # this file
├── package.json
├── .env.example
├── .env.local                   # you create this
├── next.config.js
├── tailwind.config.ts
├── tsconfig.json
├── prisma/
│   └── schema.prisma
├── src/
│   ├── app/
│   │   ├── layout.tsx
│   │   ├── page.tsx             # landing page
│   │   ├── dashboard/page.tsx   # invoice dashboard
│   │   ├── invoices/new/page.tsx
│   │   ├── pay/[id]/page.tsx    # customer payment page
│   │   └── api/
│   │       ├── invoices/route.ts
│   │       ├── xero/{connect,callback,status}/route.ts
│   │       └── webhooks/alchemy/route.ts
│   ├── components/
│   │   ├── ui/                  # shadcn/ui
│   │   ├── invoice-table.tsx
│   │   ├── invoice-form.tsx
│   │   ├── connect-xero-button.tsx
│   │   └── pay-button.tsx
│   ├── lib/
│   │   ├── db.ts
│   │   ├── xero.ts
│   │   ├── email.ts
│   │   ├── privy.ts
│   │   └── utils.ts
│   └── styles/globals.css
└── scripts/
    └── setup-alchemy-webhook.ts
```

---

## 🐛 Troubleshooting

**Xero OAuth fails with "unauthorized_client"**
→ Make sure redirect URI in `.env` exactly matches the one in Xero developer portal (trailing slashes matter)

**Webhook never fires**
→ Alchemy webhooks need a public URL. During dev, use `ngrok http 3000` and register the ngrok URL in Alchemy's webhook config. After deploy, update to Vercel URL.

**"Payments to this account not enabled" error from Xero**
→ Go back to Chart of Accounts and verify the USDC account (code 185) has "Enable payments to this account" ticked

**USDC transfer fails in MetaMask**
→ Check you have MATIC for gas on Polygon Amoy, and that you imported USDC as a token

---

## 🎤 Judging Pitch (60 seconds)

> "Crypto businesses today have a bookkeeping problem. They use tools like Request Finance to invoice clients in USDC, but when payment lands, a junior accountant has to manually journal it into Xero. They usually get it wrong — dumping everything into a clearing account that never reconciles.
>
> TallyFi fixes this. One click creates an invoice that's simultaneously on-chain *and* in your general ledger. When the customer pays in USDC, our Alchemy webhook picks up the transfer and posts the payment to Xero with the exact right journal entry — debtors clear, USDC asset increases, no clearing accounts, no manual work.
>
> We've solved the last mile of crypto payments: the accounting."

---

Built with ☕ and stubbornness in 3 days.
