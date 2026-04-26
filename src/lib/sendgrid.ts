import sgMail from "@sendgrid/mail";

const FROM_EMAIL = process.env.SENDGRID_FROM_EMAIL ?? "umar@theaccountantquits.com";
const FROM_NAME  = process.env.SENDGRID_FROM_NAME  ?? "TallyFi";
const APP_URL    = process.env.NEXT_PUBLIC_APP_URL  ?? "https://tallyfi.vercel.app";

function init() {
  const key = process.env.SENDGRID_API_KEY;
  if (!key) throw new Error("SENDGRID_API_KEY is not set");
  sgMail.setApiKey(key);
}

// ── Shared HTML shell ─────────────────────────────────────────────────────────

function htmlShell(body: string) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>TallyFi</title>
</head>
<body style="margin:0;padding:0;background:#f9f9f7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f9f9f7;padding:40px 16px;">
    <tr>
      <td align="center">
        <table width="560" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;border:1px solid #e5e5e0;overflow:hidden;">

          <!-- Header -->
          <tr>
            <td style="padding:24px 32px;border-bottom:1px solid #e5e5e0;">
              <span style="font-size:20px;font-style:italic;font-weight:600;letter-spacing:-0.5px;color:#111;">TallyFi</span>
            </td>
          </tr>

          <!-- Body -->
          ${body}

          <!-- Footer -->
          <tr>
            <td style="padding:20px 32px;border-top:1px solid #e5e5e0;font-size:11px;color:#999;text-align:center;">
              Sent by TallyFi · Crypto invoicing with automatic Xero bookkeeping
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function btn(href: string, label: string) {
  return `<a href="${href}" style="display:inline-block;background:#111;color:#fff;text-decoration:none;padding:12px 24px;border-radius:8px;font-size:14px;font-weight:500;">${label}</a>`;
}

function row(label: string, value: string) {
  return `<tr>
    <td style="padding:8px 0;font-size:13px;color:#666;width:140px;vertical-align:top;">${label}</td>
    <td style="padding:8px 0;font-size:13px;color:#111;font-weight:500;">${value}</td>
  </tr>`;
}

// ── 1. Invoice created → notify customer ──────────────────────────────────────

export async function sendInvoiceToCustomer(params: {
  customerEmail: string;
  customerName: string | null;
  issuerLabel: string;          // company name or display name or email
  invoiceNumber: string;        // "INV-0042" or "#5"
  amount: string;               // formatted, e.g. "$120.00"
  currency: string;
  description: string;
  dueDate: string | null;       // formatted or null
  invoiceId: string;
}) {
  init();

  const payLink = `${APP_URL}/pay/${params.invoiceId}`;
  const greeting = params.customerName ? `Hi ${params.customerName},` : "Hi,";

  const body = `
  <tr>
    <td style="padding:32px 32px 24px;">
      <p style="margin:0 0 4px;font-size:13px;color:#666;">Invoice from</p>
      <h1 style="margin:0 0 24px;font-size:22px;font-style:italic;font-weight:600;color:#111;">${params.issuerLabel}</h1>
      <p style="margin:0 0 24px;font-size:14px;color:#444;line-height:1.6;">${greeting}<br/>You have a new invoice waiting for payment.</p>

      <!-- Invoice details -->
      <table cellpadding="0" cellspacing="0" style="width:100%;margin-bottom:28px;border:1px solid #e5e5e0;border-radius:8px;overflow:hidden;">
        <tr style="background:#f9f9f7;">
          <td colspan="2" style="padding:12px 16px;font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:0.06em;color:#888;">Invoice details</td>
        </tr>
        <tr><td colspan="2" style="padding:0 16px;">
          <table cellpadding="0" cellspacing="0" style="width:100%;">
            ${row("Invoice", params.invoiceNumber)}
            ${row("Description", params.description)}
            ${row("Amount due", `<span style="font-size:16px;">${params.amount} ${params.currency}</span>`)}
            ${params.dueDate ? row("Due date", params.dueDate) : ""}
          </table>
        </td></tr>
        <tr><td colspan="2" style="padding:16px;border-top:1px solid #e5e5e0;">
          ${btn(payLink, `Pay ${params.amount} USDC`)}
        </td></tr>
      </table>

      <p style="margin:0;font-size:12px;color:#999;">Payment is made in USDC on Ethereum Sepolia. You will need a crypto wallet to complete this payment.</p>
    </td>
  </tr>`;

  await sgMail.send({
    to: params.customerEmail,
    from: { email: FROM_EMAIL, name: FROM_NAME },
    subject: `Invoice ${params.invoiceNumber} from ${params.issuerLabel} — ${params.amount} due`,
    html: htmlShell(body),
  });
}

// ── 2. Invoice paid → notify issuer ──────────────────────────────────────────

export async function sendPaymentConfirmedToIssuer(params: {
  issuerEmail: string;
  issuerName: string | null;
  customerLabel: string;        // customer name, company, or email
  invoiceNumber: string;
  amount: string;
  currency: string;
  paidAt: string;               // formatted date
  txHash: string;
  txExplorerUrl: string;
  invoiceId: string;
}) {
  init();

  const invoiceLink = `${APP_URL}/invoices/${params.invoiceId}`;

  const body = `
  <tr>
    <td style="padding:32px 32px 24px;">
      <p style="margin:0 0 8px;font-size:13px;color:#22c55e;font-weight:600;">✓ Payment received</p>
      <h1 style="margin:0 0 24px;font-size:22px;font-style:italic;font-weight:600;color:#111;">Invoice ${params.invoiceNumber} has been paid</h1>

      <table cellpadding="0" cellspacing="0" style="width:100%;margin-bottom:28px;border:1px solid #e5e5e0;border-radius:8px;overflow:hidden;">
        <tr style="background:#f9f9f7;">
          <td colspan="2" style="padding:12px 16px;font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:0.06em;color:#888;">Payment details</td>
        </tr>
        <tr><td colspan="2" style="padding:0 16px;">
          <table cellpadding="0" cellspacing="0" style="width:100%;">
            ${row("Invoice", params.invoiceNumber)}
            ${row("From", params.customerLabel)}
            ${row("Amount", `<span style="font-size:16px;">${params.amount} ${params.currency}</span>`)}
            ${row("Paid on", params.paidAt)}
            ${row("Transaction", `<a href="${params.txExplorerUrl}" style="color:#111;font-family:monospace;font-size:12px;">${params.txHash.slice(0, 20)}…  ↗</a>`)}
          </table>
        </td></tr>
        <tr><td colspan="2" style="padding:16px;border-top:1px solid #e5e5e0;">
          ${btn(invoiceLink, "View invoice")}
        </td></tr>
      </table>

      <p style="margin:0;font-size:12px;color:#999;">This payment has been automatically recorded in Xero with the transaction hash as the reference.</p>
    </td>
  </tr>`;

  await sgMail.send({
    to: params.issuerEmail,
    from: { email: FROM_EMAIL, name: FROM_NAME },
    subject: `Payment received — Invoice ${params.invoiceNumber} (${params.amount} ${params.currency})`,
    html: htmlShell(body),
  });
}

// ── 3. Invoice paid → send receipt to customer ────────────────────────────────

export async function sendPaymentReceiptToCustomer(params: {
  customerEmail: string;
  customerName: string | null;
  issuerLabel: string;
  invoiceNumber: string;
  amount: string;
  currency: string;
  paidAt: string;
  txHash: string;
  txExplorerUrl: string;
  invoiceId: string;
}) {
  init();

  const billLink = `${APP_URL}/bills/${params.invoiceId}`;
  const greeting = params.customerName ? `Hi ${params.customerName},` : "Hi,";

  const body = `
  <tr>
    <td style="padding:32px 32px 24px;">
      <p style="margin:0 0 8px;font-size:13px;color:#22c55e;font-weight:600;">✓ Payment confirmed</p>
      <h1 style="margin:0 0 24px;font-size:22px;font-style:italic;font-weight:600;color:#111;">Your payment has been confirmed</h1>
      <p style="margin:0 0 24px;font-size:14px;color:#444;line-height:1.6;">${greeting}<br/>Your payment to ${params.issuerLabel} has been confirmed on-chain. Here's your receipt.</p>

      <table cellpadding="0" cellspacing="0" style="width:100%;margin-bottom:28px;border:1px solid #e5e5e0;border-radius:8px;overflow:hidden;">
        <tr style="background:#f9f9f7;">
          <td colspan="2" style="padding:12px 16px;font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:0.06em;color:#888;">Receipt</td>
        </tr>
        <tr><td colspan="2" style="padding:0 16px;">
          <table cellpadding="0" cellspacing="0" style="width:100%;">
            ${row("Invoice", params.invoiceNumber)}
            ${row("Paid to", params.issuerLabel)}
            ${row("Amount", `<span style="font-size:16px;">${params.amount} ${params.currency}</span>`)}
            ${row("Paid on", params.paidAt)}
            ${row("Transaction", `<a href="${params.txExplorerUrl}" style="color:#111;font-family:monospace;font-size:12px;">${params.txHash.slice(0, 20)}…  ↗</a>`)}
          </table>
        </td></tr>
        <tr><td colspan="2" style="padding:16px;border-top:1px solid #e5e5e0;">
          ${btn(billLink, "View receipt")}
        </td></tr>
      </table>

      <p style="margin:0;font-size:12px;color:#999;">Keep this email as your payment confirmation. The transaction hash links to the on-chain record.</p>
    </td>
  </tr>`;

  await sgMail.send({
    to: params.customerEmail,
    from: { email: FROM_EMAIL, name: FROM_NAME },
    subject: `Payment confirmed — Invoice ${params.invoiceNumber} to ${params.issuerLabel}`,
    html: htmlShell(body),
  });
}
