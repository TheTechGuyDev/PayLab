/**
 * Branded transactional emails. Table layout and inline styles, because email
 * clients (Gmail, Outlook, Apple Mail) ignore most modern CSS.
 */
import { webUrl } from '../common/serialize';

const C = { lagoon: '#062A22', brand: '#0B6B50', mint: '#2FD4A2', sand: '#E9F4F1', ink: '#16241F', soft: '#5B6F69', line: '#DCE8E4', warnBg: '#FFF4DB', warnInk: '#7A5300' };
const FONT = "'Helvetica Neue', Helvetica, Arial, sans-serif";

export const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export function naira(kobo: number) {
  return `₦${(kobo / 100).toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function lagosTime(iso: string | null) {
  const d = iso ? new Date(iso) : new Date();
  return d.toLocaleString('en-NG', { timeZone: 'Africa/Lagos', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true }) + ' WAT';
}

const CHANNEL: Record<string, string> = { bank_transfer: 'Bank transfer', virtual_account: 'Bank transfer (account number)', card: 'Card' };
export const channelName = (c: string | null) => (c ? CHANNEL[c] ?? c : 'Bank transfer');

interface Layout {
  preheader: string;
  label: string;
  testMode: boolean;
  body: string;
  footer: string;
}

/** The shared frame: header band, optional test notice, card body, footer. */
function layout(l: Layout) {
  const logo = `${webUrl()}/email/paylab-mark.png`;
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><title>${esc(l.label)}</title></head>
<body style="margin:0;padding:0;background:${C.sand};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(l.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.sand};"><tr><td align="center" style="padding:32px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;font-family:${FONT};">
  <tr><td style="background:${C.lagoon};border-radius:16px 16px 0 0;padding:20px 28px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
      <td style="vertical-align:middle;"><img src="${logo}" width="28" height="28" alt="" style="display:inline-block;vertical-align:middle;border:0;"><span style="display:inline-block;vertical-align:middle;margin-left:8px;font-size:20px;font-weight:700;color:#FFFFFF;letter-spacing:-0.3px;">PayLab</span></td>
      <td align="right" style="vertical-align:middle;font-size:13px;color:${C.mint};font-weight:600;">${esc(l.label)}</td>
    </tr></table>
  </td></tr>
  ${l.testMode ? `<tr><td style="background:${C.warnBg};color:${C.warnInk};font-size:13px;padding:10px 28px;">Test payment. No real money moved.</td></tr>` : ''}
  <tr><td style="background:#FFFFFF;border-radius:0 0 16px 16px;padding:32px 28px;">${l.body}</td></tr>
  <tr><td style="padding:20px 28px;font-size:12px;line-height:18px;color:${C.soft};text-align:center;">${l.footer}</td></tr>
</table>
</td></tr></table>
</body></html>`;
}

function rows(items: [string, string][]) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid ${C.line};margin-top:24px;">
${items
  .map(
    ([k, v]) =>
      `<tr><td style="padding:12px 0;border-bottom:1px solid ${C.line};font-size:14px;color:${C.soft};">${esc(k)}</td><td align="right" style="padding:12px 0;border-bottom:1px solid ${C.line};font-size:14px;color:${C.ink};font-weight:600;word-break:break-all;">${v}</td></tr>`,
  )
  .join('\n')}
</table>`;
}

function badge(text: string) {
  return `<span style="display:inline-block;background:#DDF7EE;color:${C.brand};font-size:12px;font-weight:700;padding:5px 10px;border-radius:999px;">&#10003;&nbsp;${esc(text)}</span>`;
}

function button(href: string, text: string) {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:28px;"><tr><td style="border-radius:10px;background:${C.brand};"><a href="${esc(href)}" style="display:inline-block;padding:13px 22px;font-size:15px;font-weight:600;color:#FFFFFF;text-decoration:none;border-radius:10px;">${esc(text)}</a></td></tr></table>`;
}

export interface ReceiptInput {
  merchant: string;
  mode: 'test' | 'live';
  payment: {
    id: string;
    reference: string;
    amount: number;
    amount_received: number | null;
    fee: number;
    channel: string | null;
    email: string;
    paid_at: string | null;
    metadata?: Record<string, unknown> | null;
  };
}

/** Receipt for the person or platform that paid. */
export function payerReceipt({ merchant, mode, payment: p }: ReceiptInput) {
  const paid = p.amount_received ?? p.amount;
  const when = lagosTime(p.paid_at);
  const subject = `Your receipt from ${merchant}: ${naira(paid)}`;
  const html = layout({
    preheader: `You paid ${naira(paid)} to ${merchant}. Reference ${p.reference}.`,
    label: 'Payment receipt',
    testMode: mode === 'test',
    body: `${badge('Payment successful')}
<p style="margin:18px 0 4px;font-size:15px;color:${C.soft};">You paid ${esc(merchant)}</p>
<p style="margin:0;font-size:36px;line-height:42px;font-weight:700;color:${C.ink};letter-spacing:-0.5px;">${naira(paid)}</p>
<p style="margin:6px 0 0;font-size:13px;color:${C.soft};">${esc(when)}</p>
${rows([
  ['Paid to', esc(merchant)],
  ['Amount', naira(paid)],
  ['Payment method', esc(channelName(p.channel))],
  ['Reference', esc(p.reference)],
  ['Receipt number', esc(p.id)],
  ['Paid by', esc(p.email)],
])}
<p style="margin:24px 0 0;font-size:13px;line-height:20px;color:${C.soft};">Keep this email as proof of payment. If something is wrong with your order, contact ${esc(merchant)} and quote the reference above.</p>`,
    footer: `PayLab processed this payment for ${esc(merchant)}.<br>You received this because a payment was made with ${esc(p.email)}.`,
  });
  const text = `Payment receipt\n\nYou paid ${merchant} ${naira(paid)}.\n${when}\n\nPayment method: ${channelName(p.channel)}\nReference: ${p.reference}\nReceipt number: ${p.id}\nPaid by: ${p.email}\n${mode === 'test' ? '\nTest payment. No real money moved.\n' : ''}\nPayLab processed this payment for ${merchant}.`;
  return { subject, html, text };
}

/** Alert for the merchant that money came in. */
export function merchantAlert({ merchant, mode, payment: p }: ReceiptInput) {
  const paid = p.amount_received ?? p.amount;
  const net = paid - p.fee;
  const when = lagosTime(p.paid_at);
  const customer = typeof p.metadata?.customer_name === 'string' && p.metadata.customer_name ? `${p.metadata.customer_name} (${p.email})` : p.email;
  const subject = `You received ${naira(paid)} from ${p.email}`;
  const html = layout({
    preheader: `${naira(net)} will be added to your balance after PayLab's fee.`,
    label: 'Payment received',
    testMode: mode === 'test',
    body: `${badge('New payment')}
<p style="margin:18px 0 4px;font-size:15px;color:${C.soft};">${esc(merchant)}, you just received</p>
<p style="margin:0;font-size:36px;line-height:42px;font-weight:700;color:${C.ink};letter-spacing:-0.5px;">${naira(paid)}</p>
<p style="margin:6px 0 0;font-size:13px;color:${C.soft};">${esc(when)}</p>
${rows([
  ['Customer', esc(customer)],
  ['Amount received', naira(paid)],
  ['PayLab fee', naira(p.fee)],
  ['You get', `<span style="color:${C.brand};">${naira(net)}</span>`],
  ['Payment method', esc(channelName(p.channel))],
  ['Reference', esc(p.reference)],
])}
<p style="margin:24px 0 0;font-size:13px;line-height:20px;color:${C.soft};">This moves to your available balance at the next settlement, every day at 5 pm.</p>
${button(`${webUrl()}/dashboard/transactions/`, 'View in dashboard')}`,
    footer: `Sent to the owner of ${esc(merchant)} on PayLab.<br>Payment ID ${esc(p.id)}`,
  });
  const text = `Payment received\n\n${merchant}, you just received ${naira(paid)}.\n${when}\n\nCustomer: ${customer}\nPayLab fee: ${naira(p.fee)}\nYou get: ${naira(net)}\nPayment method: ${channelName(p.channel)}\nReference: ${p.reference}\n${mode === 'test' ? '\nTest payment. No real money moved.\n' : ''}\nView it: ${webUrl()}/dashboard/transactions/`;
  return { subject, html, text };
}
