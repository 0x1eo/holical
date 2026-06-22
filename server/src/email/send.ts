import nodemailer, { type Transporter } from 'nodemailer';
import { config } from '../config.js';
import { query } from '../db/pool.js';

let transporter: Transporter | null = null;

function getTransport(): Transporter {
  if (transporter) return transporter;
  transporter = config.smtp.enabled
    ? nodemailer.createTransport(config.smtp.url)
    : nodemailer.createTransport({ jsonTransport: true });
  return transporter;
}

const SHELL = (title: string, body: string) => `<!doctype html>
<html><body style="margin:0;background:#fbf6ec;font-family:Helvetica,Arial,sans-serif;color:#241d14">
  <div style="max-width:560px;margin:0 auto;padding:32px">
    <div style="font-size:22px;font-weight:700;color:#e0701e;margin-bottom:8px">HoliCal</div>
    <div style="background:#fffdf8;border:1px solid #e6dac5;border-radius:16px;padding:24px">
      <h1 style="font-size:20px;margin:0 0 12px">${title}</h1>
      ${body}
    </div>
    <p style="color:#8a7d68;font-size:12px;margin-top:16px">You are receiving this because you use HoliCal.</p>
  </div>
</body></html>`;

export interface Mail {
  to: string;
  userId?: number | null;
  subject: string;
  title: string;
  body: string;
}

export interface SendResult {
  // True only when a real SMTP transport accepted the message. With no
  // SMTP_URL configured the mail is logged/audited but not actually delivered.
  delivered: boolean;
  logged: boolean;
  error?: string;
}

// Never throws: a failed notification must not break the triggering request.
// Callers that care (e.g. the settings "test email" button) can inspect the
// returned result; everything else ignores it.
export async function sendMail(mail: Mail): Promise<SendResult> {
  const html = SHELL(mail.title, mail.body);
  let delivered = false;
  let error: string | undefined;
  try {
    const info = await getTransport().sendMail({
      from: config.smtp.from,
      to: mail.to,
      subject: mail.subject,
      html,
    });
    // jsonTransport "succeeds" but does not deliver; only count real SMTP.
    delivered = config.smtp.enabled;
    if (!config.smtp.enabled && config.env !== 'test') {
      console.log(`[email] → ${mail.to}: ${mail.subject}`, (info as any).message?.toString?.() ?? '');
    }
  } catch (err) {
    error = err instanceof Error ? err.message : String(err);
    console.error('[email] send failed:', err);
  }
  try {
    await query(
      `INSERT INTO email_audit (user_id, email, subject, body) VALUES ($1,$2,$3,$4)`,
      [mail.userId ?? null, mail.to, mail.subject, html],
    );
  } catch (err) {
    console.error('[email] audit insert failed:', err);
  }
  return { delivered, logged: !config.smtp.enabled, error };
}

export function btn(href: string, label: string): string {
  return `<p><a href="${href}" style="display:inline-block;background:#e0701e;color:#fff8ef;text-decoration:none;padding:10px 18px;border-radius:12px;font-weight:600">${label}</a></p>`;
}
