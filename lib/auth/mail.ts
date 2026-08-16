import { resolve4 } from 'node:dns/promises';
import nodemailer from 'nodemailer';
import type { UserRole } from './roles';

export function isMailConfigured() {
  if (process.env.MAIL_TRANSPORT === 'sendmail') return Boolean(process.env.SMTP_FROM);
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASSWORD && process.env.SMTP_FROM);
}

export async function sendMagicLink(email: string, link: string) {
  if (!isMailConfigured()) throw new Error('Email delivery is not configured');
  const transporter = await createMailTransport();

  await transporter.sendMail({
    from: process.env.SMTP_FROM,
    to: email,
    subject: 'Sign in to Reeka AI',
    text: `Use this secure link to sign in to Reeka AI:\n\n${link}\n\nThis link expires in 15 minutes. If you did not request it, ignore this email.`,
    html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#171717"><h2>Sign in to Reeka AI</h2><p>Use the button below to securely sign in. This link expires in 15 minutes.</p><p style="margin:28px 0"><a href="${link}" style="background:#f15a29;color:#fff;padding:12px 18px;text-decoration:none;border-radius:6px;font-weight:600">Sign in to Reeka AI</a></p><p style="font-size:13px;color:#666">If you did not request this email, you can safely ignore it.</p></div>`,
  });
}

function roleLabel(role: UserRole): string {
  return role.charAt(0).toUpperCase() + role.slice(1);
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export async function sendRoleChangedEmail({
  email,
  previousRole,
  newRole,
  team,
  changedBy,
}: {
  email: string;
  previousRole: UserRole;
  newRole: UserRole;
  team: string | null;
  changedBy: string;
}) {
  if (!isMailConfigured()) throw new Error('Email delivery is not configured');
  const transporter = await createMailTransport();
  const oldLabel = roleLabel(previousRole);
  const newLabel = roleLabel(newRole);
  const teamText = team ? ` Your assigned team is ${team}.` : '';
  await transporter.sendMail({
    from: process.env.SMTP_FROM,
    to: email,
    subject: `Your Reeka AI role changed to ${newLabel}`,
    text: `Your Reeka AI access role was changed from ${oldLabel} to ${newLabel} by ${changedBy}.${teamText}\n\nSign in to Reeka AI to use your updated access.`,
    html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#171717"><h2>Your Reeka AI role has changed</h2><p>Your access role was changed from <strong>${oldLabel}</strong> to <strong>${newLabel}</strong>.</p>${team ? `<p>Assigned team: <strong>${escapeHtml(team)}</strong></p>` : ''}<p style="font-size:13px;color:#666">Changed by ${escapeHtml(changedBy)}.</p></div>`,
  });
}

export async function sendAccountChangedEmail({
  email,
  changedBy,
  changes,
}: {
  email: string;
  changedBy: string;
  changes: string[];
}) {
  if (!isMailConfigured()) throw new Error('Email delivery is not configured');
  const transporter = await createMailTransport();
  const lines = changes.map((change) => `- ${change}`).join('\n');
  const rows = changes.map((change) => `<li style="margin:6px 0">${escapeHtml(change)}</li>`).join('');
  await transporter.sendMail({
    from: process.env.SMTP_FROM,
    to: email,
    subject: 'Your Reeka AI account was updated',
    text: `Your Reeka AI account settings were updated by ${changedBy}:\n\n${lines}\n\nSign in to Reeka AI to review your access.`,
    html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#171717"><h2>Your Reeka AI account was updated</h2><p>The following settings changed:</p><ul>${rows}</ul><p style="font-size:13px;color:#666">Changed by ${escapeHtml(changedBy)}.</p></div>`,
  });
}

async function createMailTransport() {
  return process.env.MAIL_TRANSPORT === 'sendmail'
    ? nodemailer.createTransport({
        sendmail: true,
        newline: 'unix',
        path: process.env.SENDMAIL_PATH || '/usr/sbin/sendmail',
      })
    : createSmtpTransport();
}

async function createSmtpTransport() {
  const port = Number(process.env.SMTP_PORT || 465);
  const smtpHost = process.env.SMTP_HOST!;
  const [smtpAddress] = await resolve4(smtpHost);
  if (!smtpAddress) throw new Error('The SMTP server has no IPv4 address');
  return nodemailer.createTransport({
    host: smtpAddress,
    port,
    secure: process.env.SMTP_SECURE ? process.env.SMTP_SECURE === 'true' : port === 465,
    connectionTimeout: 15_000,
    greetingTimeout: 15_000,
    tls: { servername: smtpHost },
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD },
  });
}
