// Outbound email over SMTP (nodemailer). Configure SMTP_HOST / SMTP_PORT /
// SMTP_USER / SMTP_PASS / SMTP_FROM — a Gmail account with an app password is
// enough. With SMTP_HOST unset (local dev) nothing is sent: the message is
// printed to the server log so a verification link can still be followed.

import nodemailer from "nodemailer";

export async function sendMail(to: string, subject: string, text: string): Promise<void> {
  const host = process.env.SMTP_HOST;
  if (!host) {
    console.log(`[mailer] SMTP_HOST not set — email not sent.\nTo: ${to}\nSubject: ${subject}\n${text}`);
    return;
  }
  const port = Number(process.env.SMTP_PORT) || 587;
  const user = process.env.SMTP_USER;
  const transport = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    ...(user ? { auth: { user, pass: process.env.SMTP_PASS ?? "" } } : {}),
  });
  await transport.sendMail({ from: process.env.SMTP_FROM || user, to, subject, text });
}
