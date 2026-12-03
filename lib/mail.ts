import nodemailer from 'nodemailer';

// Works with SMTP_URL, or with SMTP_HOST / SMTP_PORT / SMTP_USER / SMTP_PASS. Port 465 uses TLS; other ports use STARTTLS.
function transport() {
  if (process.env.SMTP_URL) return nodemailer.createTransport(process.env.SMTP_URL);
  const { SMTP_HOST: host, SMTP_USER: user, SMTP_PASS: pass } = process.env;
  if (!host) return null;
  const port = Number(process.env.SMTP_PORT ?? 587);
  return nodemailer.createTransport({ host, port, secure: port === 465, auth: user ? { user, pass } : undefined });
}

export async function sendMail(to: string, subject: string, text: string) {
  const t = transport();
  if (!t) { console.log(`[mail disabled] to=${to} subject=${subject}\n${text}`); return; }
  await t.sendMail({ from: process.env.MAIL_FROM ?? process.env.SMTP_FROM, to, subject, text });
}
