import sgMail from "@sendgrid/mail";

const FROM_EMAIL = process.env.SENDGRID_FROM_EMAIL ?? "hello@theaccountantquits.com";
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
</head>
<body style="margin:0;padding:0;background:#f4f4f0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f0;padding:48px 16px;">
    <tr>
      <td align="center">
        <table width="520" cellpadding="0" cellspacing="0">

          <!-- Logo -->
          <tr>
            <td align="center" style="padding-bottom:24px;">
              <span style="font-size:22px;font-style:italic;font-weight:700;letter-spacing:-0.5px;color:#111;">TallyFi</span>
            </td>
          </tr>

          <!-- Card -->
          <tr>
            <td style="background:#ffffff;border-radius:12px;padding:40px 40px 32px;">
              ${body}

              <!-- Sign off -->
              <p style="margin:32px 0 0;font-size:14px;color:#444;line-height:1.6;">
                Cheers,<br/>
                <strong>The TallyFi Team</strong>
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function ctaButton(href: string, label: string) {
  return `<table cellpadding="0" cellspacing="0" style="margin:28px 0 0;">
    <tr>
      <td style="border-radius:8px;background:#111;">
        <a href="${href}" style="display:inline-block;padding:13px 28px;font-size:14px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:8px;">${label}</a>
      </td>
    </tr>
  </table>`;
}

// ── 1a. Invoice created → notify issuer ("your invoice has been sent") ────────

export async function sendInvoiceCreatedToIssuer(params: {
  issuerEmail: string;
  customerName: string | null;
  customerEmail: string;
  invoiceNumber: string;
  amount: string;        // formatted, e.g. "$120.00"
  currency: string;
  dueDate: string | null;
  invoiceId: string;
}) {
  init();

  const customerLabel = params.customerName ?? params.customerEmail;
  const invoiceLink = `${APP_URL}/invoices/${params.invoiceId}`;

  const body = `
    <p style="margin:0 0 16px;font-size:15px;color:#111;line-height:1.6;">
      Your invoice to <strong>${customerLabel}</strong> for
      <strong>${params.amount} ${params.currency}</strong> has been
      successfully created and sent.
    </p>
    ${params.dueDate ? `<p style="margin:0;font-size:14px;color:#555;">Payment due date is <strong>${params.dueDate}</strong>.</p>` : ""}
    ${ctaButton(invoiceLink, "View Invoice")}`;

  await sgMail.send({
    to: params.issuerEmail,
    from: { email: FROM_EMAIL, name: FROM_NAME },
    subject: `Invoice ${params.invoiceNumber} sent to ${customerLabel}`,
    html: htmlShell(body),
  });
}

// ── 1b. Invoice created → notify customer ("you have a new invoice") ──────────

export async function sendInvoiceToCustomer(params: {
  customerEmail: string;
  customerName: string | null;
  issuerLabel: string;
  invoiceNumber: string;
  amount: string;
  currency: string;
  dueDate: string | null;
  invoiceId: string;
}) {
  init();

  const greeting = params.customerName ? params.customerName : "there";
  const payLink = `${APP_URL}/pay/${params.invoiceId}`;

  const body = `
    <p style="margin:0 0 16px;font-size:15px;color:#111;line-height:1.6;">
      Hi ${greeting}, you have a new invoice from
      <strong>${params.issuerLabel}</strong> for
      <strong>${params.amount} ${params.currency}</strong>.
    </p>
    ${params.dueDate ? `<p style="margin:0;font-size:14px;color:#555;">Payment due date is <strong>${params.dueDate}</strong>.</p>` : ""}
    ${ctaButton(payLink, `Pay ${params.amount} USDC`)}`;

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
  customerLabel: string;
  invoiceNumber: string;
  amount: string;
  currency: string;
  paidAt: string;
  txHash: string;
  txExplorerUrl: string;
  invoiceId: string;
}) {
  init();

  const invoiceLink = `${APP_URL}/invoices/${params.invoiceId}`;
  const shortHash = `${params.txHash.slice(0, 10)}…${params.txHash.slice(-6)}`;

  const body = `
    <p style="margin:0 0 16px;font-size:15px;color:#111;line-height:1.6;">
      Invoice <strong>${params.invoiceNumber}</strong> from
      <strong>${params.customerLabel}</strong> for
      <strong>${params.amount} ${params.currency}</strong> has been paid.
    </p>
    <p style="margin:0;font-size:14px;color:#555;">
      Payment confirmed on <strong>${params.paidAt}</strong>.<br/>
      Transaction: <a href="${params.txExplorerUrl}" style="color:#111;font-family:monospace;font-size:13px;">${shortHash} ↗</a>
    </p>
    ${ctaButton(invoiceLink, "View Invoice")}`;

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
  const greeting = params.customerName ?? "there";
  const shortHash = `${params.txHash.slice(0, 10)}…${params.txHash.slice(-6)}`;

  const body = `
    <p style="margin:0 0 16px;font-size:15px;color:#111;line-height:1.6;">
      Hi ${greeting}, your payment of <strong>${params.amount} ${params.currency}</strong> to
      <strong>${params.issuerLabel}</strong> has been confirmed on-chain.
    </p>
    <p style="margin:0;font-size:14px;color:#555;">
      Confirmed on <strong>${params.paidAt}</strong>.<br/>
      Transaction: <a href="${params.txExplorerUrl}" style="color:#111;font-family:monospace;font-size:13px;">${shortHash} ↗</a>
    </p>
    ${ctaButton(billLink, "View Receipt")}`;

  await sgMail.send({
    to: params.customerEmail,
    from: { email: FROM_EMAIL, name: FROM_NAME },
    subject: `Payment confirmed — Invoice ${params.invoiceNumber} to ${params.issuerLabel}`,
    html: htmlShell(body),
  });
}
