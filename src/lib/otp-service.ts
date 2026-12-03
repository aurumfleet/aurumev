import crypto from "node:crypto";
import net from "node:net";
import tls from "node:tls";
import { z } from "zod";
import { query, queryOne, withTransaction } from "@/lib/db";

export const OTP_TYPES = ["numeric", "alphanumeric", "alphabet"] as const;
export type OtpType = (typeof OTP_TYPES)[number];

const DEFAULT_OTP_SIZE = 6;
const DEFAULT_VALIDITY_MINUTES = 5;
const MAX_GENERATION_ATTEMPTS = 3;
const MAX_VERIFY_ATTEMPTS = 5;
const PROOF_TTL_MINUTES = 20;

const EMAIL_SCHEMA = z
  .string()
  .trim()
  .toLowerCase()
  .min(5)
  .max(254)
  .email("Enter a valid email address.");

export function getOtpConfig() {
  const parsedSize = Number.parseInt(process.env.OTP_SIZE || String(DEFAULT_OTP_SIZE), 10);
  const otpSize =
    Number.isFinite(parsedSize) && parsedSize >= 4 && parsedSize <= 10
      ? parsedSize
      : DEFAULT_OTP_SIZE;

  const parsedMinutes = Number.parseInt(
    process.env.OTP_VALIDITY_PERIOD_MINUTES || String(DEFAULT_VALIDITY_MINUTES),
    10
  );
  const validityMinutes =
    Number.isFinite(parsedMinutes) && parsedMinutes >= 1 && parsedMinutes <= 30
      ? parsedMinutes
      : DEFAULT_VALIDITY_MINUTES;

  const allowedDomains = (process.env.ALLOWED_DOMAINS || "")
    .split(",")
    .map((d) => d.trim().toLowerCase())
    .filter(Boolean);

  const spamKeywords = (process.env.BLOCK_KEYWORDS_RULES || "")
    .split(",")
    .map((w) => w.trim().toLowerCase())
    .filter(Boolean);

  return {
    otpSize,
    validityMinutes,
    allowedDomains,
    spamKeywords,
    maxGenerationAttempts: MAX_GENERATION_ATTEMPTS,
    maxVerifyAttempts: MAX_VERIFY_ATTEMPTS,
  };
}

export class OtpServiceError extends Error {
  readonly status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = "OtpServiceError";
    this.status = status;
  }
}

export function normalizeAndValidateEmail(raw: string): string {
  const parsed = EMAIL_SCHEMA.safeParse(raw);
  if (!parsed.success) {
    throw new OtpServiceError("Enter a valid email address.", 400);
  }
  const email = parsed.data;
  const { allowedDomains } = getOtpConfig();
  if (allowedDomains.length > 0) {
    const domain = email.split("@")[1]?.toLowerCase() || "";
    if (!allowedDomains.includes(domain)) {
      throw new OtpServiceError("Email domain is not permitted for OTP delivery.", 400);
    }
  }
  return email;
}

/**
 * CSPRNG OTP generator implementing the numeric / alphanumeric / alphabet modes
 * from github.com/sauravhathi/otp-service using Node's crypto.randomInt.
 */
export function generateOtpCode(size: number, type: OtpType): string {
  if (!Number.isInteger(size) || size < 4 || size > 10) {
    throw new OtpServiceError("Invalid OTP size.", 400);
  }
  const digits = "0123456789";
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
  const charset =
    type === "numeric" ? digits : type === "alphabet" ? letters : `${digits}${letters}`;

  let otp = "";
  for (let i = 0; i < size; i++) {
    otp += charset.charAt(crypto.randomInt(0, charset.length));
  }
  return otp;
}

function hashOtpSecret(email: string, otp: string): string {
  const pepper = process.env.AUTH_SECRET?.trim() || "aurum-otp-hash-domain-v1";
  return crypto
    .createHmac("sha256", pepper)
    .update(`${email.toLowerCase()}:${otp}`)
    .digest("hex");
}

export function hashProofToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function timingSafeHexEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex"));
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function buildOtpEmailHtml(
  otp: string,
  organization: string,
  validityMinutes: number
): string {
  const safeOrg = escapeHtml(organization);
  const safeOtp = escapeHtml(otp);
  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${safeOrg} OTP Verification</title>
  </head>
  <body style="font-family: Arial, sans-serif; background-color: #090b0f; color: #f8fafc; margin: 0; padding: 24px;">
    <div style="max-width: 560px; margin: 0 auto; background: #11151e; border: 1px solid rgba(252, 170, 48, 0.45); border-radius: 16px; overflow: hidden;">
      <div style="background: linear-gradient(135deg, #161b26 0%, #0f1117 100%); padding: 24px; text-align: center; border-bottom: 1px solid rgba(255,255,255,0.1);">
        <h1 style="margin: 0; font-size: 20px; color: #fcaa30;">${safeOrg}</h1>
        <p style="margin: 6px 0 0; font-size: 13px; color: #cbd5e1;">One-Time Password (OTP) Verification</p>
      </div>
      <div style="padding: 28px 24px; text-align: center;">
        <p style="margin: 0 0 14px; font-size: 14px; color: #e2e8f0;">Use the verification code below to verify your email address:</p>
        <p style="margin: 0; font-size: 34px; letter-spacing: 6px; font-weight: 700; color: #fcaa30;">${safeOtp}</p>
        <p style="margin: 16px 0 0; font-size: 12px; color: #94a3b8;">This code expires in ${validityMinutes} minute(s). Do not share it with anyone.</p>
      </div>
      <div style="padding: 16px 24px; border-top: 1px solid rgba(255,255,255,0.08); text-align: center; font-size: 11px; color: #94a3b8;">
        Aurum Fleet Solutions Pvt Ltd &middot; Email OTP Engine
      </div>
    </div>
  </body>
</html>`;
}

function getUpstreamOtpUrl(): string | null {
  const raw = process.env.OTP_SERVICE_URL?.trim();
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (
      parsed.protocol === "https:" ||
      (parsed.protocol === "http:" &&
        (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1"))
    ) {
      return parsed.origin + parsed.pathname.replace(/\/+$/, "");
    }
  } catch {
    return null;
  }
  return null;
}

interface SmtpSettings {
  host: string;
  port: number;
  user: string;
  pass: string;
  from: string;
  secure: boolean;
}

function getSmtpSettings(): SmtpSettings | null {
  const gmailUser = process.env.GMAIL_USER?.trim();
  const gmailPass = process.env.GMAIL_PASS?.trim();
  const smtpUser = process.env.SMTP_USER?.trim() || gmailUser || "";
  const smtpPass = process.env.SMTP_PASS?.trim() || gmailPass || "";
  if (!smtpUser || !smtpPass) return null;

  const host =
    process.env.SMTP_HOST?.trim() || (gmailUser ? "smtp.gmail.com" : "");
  if (!host) return null;

  const defaultPort = host === "smtp.gmail.com" ? 465 : 587;
  const parsedPort = Number.parseInt(process.env.SMTP_PORT || String(defaultPort), 10);
  const port = Number.isFinite(parsedPort) ? parsedPort : defaultPort;
  const from = process.env.EMAIL_FROM?.trim() || `AURUM EV <${smtpUser}>`;

  return {
    host,
    port,
    user: smtpUser,
    pass: smtpPass,
    from,
    secure: port === 465,
  };
}

function getResendApiKey(): string | null {
  if (process.env.EMAIL_PROVIDER?.trim().toLowerCase() !== "resend") return null;
  return process.env.RESEND_API_KEY?.trim() || process.env.SMTP_PASS?.trim() || null;
}

async function sendViaSmtp(
  settings: SmtpSettings,
  toEmail: string,
  subject: string,
  textBody: string,
  htmlBody: string
): Promise<void> {
  const cleanHeader = (val: string) => val.replace(/[\r\n]+/g, " ").trim();
  const boundary = `aurum-otp-${crypto.randomBytes(8).toString("hex")}`;
  const rawMessage = [
    `From: ${cleanHeader(settings.from)}`,
    `To: ${cleanHeader(toEmail)}`,
    `Subject: ${cleanHeader(subject)}`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    "",
    `--${boundary}`,
    'Content-Type: text/plain; charset="utf-8"',
    "Content-Transfer-Encoding: 7bit",
    "",
    textBody,
    "",
    `--${boundary}`,
    'Content-Type: text/html; charset="utf-8"',
    "Content-Transfer-Encoding: 7bit",
    "",
    htmlBody,
    "",
    `--${boundary}--`,
  ].join("\r\n");

  const dotStuffed = `${rawMessage.replace(/^\./gm, "..")}\r\n.`;
  const fromAddressMatch = settings.from.match(/<([^>]+)>/);
  const envelopeFrom = (fromAddressMatch?.[1] || settings.user).trim();

  await new Promise<void>((resolve, reject) => {
    let socket: net.Socket | tls.TLSSocket = settings.secure
      ? tls.connect({ host: settings.host, port: settings.port, servername: settings.host })
      : net.connect({ host: settings.host, port: settings.port });

    let settled = false;
    const timeout = setTimeout(() => {
      if (!settled) {
        settled = true;
        socket.destroy();
        reject(new Error("SMTP delivery timed out."));
      }
    }, 10_000);

    const finish = (err?: Error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      socket.destroy();
      if (err) reject(err);
      else resolve();
    };

    const readResponse = (): Promise<{ code: number; text: string }> =>
      new Promise((res, rej) => {
        let buffer = "";
        const onData = (chunk: Buffer) => {
          buffer += chunk.toString("utf8");
          const lines = buffer.split("\r\n");
          for (const line of lines) {
            if (/^\d{3} /.test(line)) {
              socket.off("data", onData);
              socket.off("error", onErr);
              res({ code: Number.parseInt(line.slice(0, 3), 10), text: buffer });
              return;
            }
          }
        };
        const onErr = (err: Error) => {
          socket.off("data", onData);
          rej(err);
        };
        socket.on("data", onData);
        socket.once("error", onErr);
      });

    const writeCmd = async (cmd: string, expectedCode: number) => {
      const wait = readResponse();
      socket.write(`${cmd}\r\n`);
      const resp = await wait;
      if (resp.code !== expectedCode) {
        throw new Error(`SMTP error (${resp.code}) on command.`);
      }
      return resp;
    };

    socket.once("error", (err) => finish(err));

    (async () => {
      const greeting = await readResponse();
      if (greeting.code !== 220) throw new Error("SMTP server rejected connection.");

      const ehlo = await writeCmd("EHLO aurumfleets.com", 250);
      if (!settings.secure) {
        if (ehlo.text.toUpperCase().includes("STARTTLS")) {
          await writeCmd("STARTTLS", 220);
          socket = await new Promise<tls.TLSSocket>((resTls, rejTls) => {
            const upgraded = tls.connect(
              { socket, servername: settings.host },
              () => resTls(upgraded)
            );
            upgraded.once("error", rejTls);
          });
          await writeCmd("EHLO aurumfleets.com", 250);
        } else {
          const isLoopback =
            settings.host === "127.0.0.1" ||
            settings.host === "localhost" ||
            settings.host === "::1";
          if (!isLoopback) {
            throw new Error("Remote SMTP server does not advertise STARTTLS.");
          }
        }
      }

      const authPlain = Buffer.from(`\u0000${settings.user}\u0000${settings.pass}`).toString(
        "base64"
      );
      await writeCmd(`AUTH PLAIN ${authPlain}`, 235);
      await writeCmd(`MAIL FROM:<${envelopeFrom}>`, 250);
      await writeCmd(`RCPT TO:<${toEmail}>`, 250);
      await writeCmd("DATA", 354);

      const dataWait = readResponse();
      socket.write(`${dotStuffed}\r\n`);
      const dataResp = await dataWait;
      if (dataResp.code !== 250) throw new Error("SMTP failed to accept OTP message.");

      await writeCmd("QUIT", 221).catch(() => undefined);
      finish();
    })().catch((err) => finish(err instanceof Error ? err : new Error("SMTP send failed")));
  });
}

async function sendViaResend(
  apiKey: string,
  fromEmail: string,
  toEmail: string,
  subject: string,
  textBody: string,
  htmlBody: string
): Promise<void> {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: fromEmail,
      to: [toEmail],
      subject,
      text: textBody,
      html: htmlBody,
    }),
  });
  if (!res.ok) {
    throw new OtpServiceError("Unable to dispatch OTP email via provider.", 502);
  }
}

export function isLocalSandboxAllowed(hostHeader: string | null): boolean {
  if (process.env.VITEST === "true") return true;
  if (process.env.VERCEL === "1" || process.env.ALLOW_SANDBOX_OTP === "false") {
    return false;
  }
  const hostname = (hostHeader || "").split(":")[0]?.toLowerCase() || "";
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";
}

export interface GenerateOtpParams {
  email: string;
  type?: OtpType;
  organization?: string;
  subject?: string;
  clientIp: string;
  hostHeader: string | null;
}

export interface GenerateOtpResult {
  message: string;
  deliveryMode: "upstream" | "smtp" | "resend" | "sandbox";
  expiresInMinutes: number;
  devOtp?: string;
}

async function assertNotBlocked(email: string, clientIp: string, candidateStrings: string[]) {
  const realIp =
    clientIp && clientIp !== "local" && clientIp !== "unknown" ? clientIp : "";

  const existingBlock = await queryOne<{ id: string }>(
    `SELECT id FROM otp_blocklist
     WHERE email = $1 OR ($2 <> '' AND ip_address = $2)
     LIMIT 1`,
    [email, realIp]
  );
  if (existingBlock) {
    throw new OtpServiceError("Request blocked due to spam rules.", 400);
  }

  const { spamKeywords } = getOtpConfig();
  if (spamKeywords.length > 0) {
    const joined = candidateStrings.join(" ").toLowerCase();
    for (const word of spamKeywords) {
      if (word && joined.includes(word)) {
        await query(
          `INSERT INTO otp_blocklist (email, ip_address, reason) VALUES ($1, $2, $3)`,
          [email, realIp || null, `Blocked keyword: ${word.slice(0, 40)}`]
        );
        throw new OtpServiceError("Spam detected", 400);
      }
    }
  }
}

export async function generateAndSendEmailOtp(
  params: GenerateOtpParams
): Promise<GenerateOtpResult> {
  const email = normalizeAndValidateEmail(params.email);
  const type: OtpType = OTP_TYPES.includes(params.type ?? "numeric")
    ? (params.type ?? "numeric")
    : "numeric";
  const organization = (params.organization || "AURUM EV").trim().slice(0, 80) || "AURUM EV";
  const subject =
    (params.subject || "AURUM EV One-Time Password (OTP)").trim().slice(0, 120) ||
    "AURUM EV One-Time Password (OTP)";

  await assertNotBlocked(email, params.clientIp, [organization, subject]);
  const config = getOtpConfig();

  // Mode 1: Remote sauravhathi/otp-service upstream proxy if configured
  const upstreamUrl = getUpstreamOtpUrl();
  if (upstreamUrl) {
    const upstreamRes = await fetch(`${upstreamUrl}/api/otp/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, type, organization, subject }),
    });
    const payload = await upstreamRes.json().catch(() => null);
    if (!upstreamRes.ok) {
      throw new OtpServiceError(
        payload?.error || "Upstream OTP service could not generate OTP.",
        upstreamRes.status >= 400 && upstreamRes.status < 500 ? upstreamRes.status : 502
      );
    }
    return {
      message: payload?.message || "OTP is generated and sent to your email",
      deliveryMode: "upstream",
      expiresInMinutes: config.validityMinutes,
    };
  }

  // Enforce sauravhathi/otp-service attempt window before generating/sending
  const recentAttemptsRes = await queryOne<{ cnt: string }>(
    `SELECT COALESCE(MAX(generation_attempts), 0)::text AS cnt
     FROM email_otps
     WHERE email = $1 AND expires_at > NOW()`,
    [email]
  );
  const activeAttempts = Number(recentAttemptsRes?.cnt ?? "0");
  if (activeAttempts >= config.maxGenerationAttempts) {
    throw new OtpServiceError("Maximum attempts reached. Try again later.", 429);
  }

  const smtp = getSmtpSettings();
  const resendKey = getResendApiKey();
  const sandboxAllowed = isLocalSandboxAllowed(params.hostHeader);

  if (!smtp && !resendKey && !sandboxAllowed) {
    throw new OtpServiceError(
      "Email OTP provider is not configured on this server.",
      503
    );
  }

  const otp = generateOtpCode(config.otpSize, type);
  const otpHash = hashOtpSecret(email, otp);

  await withTransaction(async (tx) => {
    await tx.query("DELETE FROM email_otps WHERE email = $1", [email]);
    await tx.query(
      `INSERT INTO email_otps
       (email, otp_hash, otp_type, generation_attempts, verify_attempts, expires_at)
       VALUES ($1, $2, $3, $4, 0, NOW() + ($5 * INTERVAL '1 minute'))`,
      [email, otpHash, type, activeAttempts + 1, config.validityMinutes]
    );
  });

  const html = buildOtpEmailHtml(otp, organization, config.validityMinutes);
  const text = `Your ${organization} OTP is ${otp}. Valid for ${config.validityMinutes} minutes.`;

  if (resendKey) {
    const fromEmail = process.env.EMAIL_FROM?.trim() || "AURUM EV <onboarding@resend.dev>";
    await sendViaResend(resendKey, fromEmail, email, subject, text, html);
    return {
      message: "OTP is generated and sent to your email",
      deliveryMode: "resend",
      expiresInMinutes: config.validityMinutes,
    };
  }

  if (smtp) {
    await sendViaSmtp(smtp, email, subject, text, html);
    return {
      message: "OTP is generated and sent to your email",
      deliveryMode: "smtp",
      expiresInMinutes: config.validityMinutes,
    };
  }

  // Local test / unconfigured localhost preview
  return {
    message: "OTP generated in local test mode (SMTP not configured)",
    deliveryMode: "sandbox",
    expiresInMinutes: config.validityMinutes,
    devOtp: otp,
  };
}

export async function verifyEmailOtp(params: {
  email: string;
  otp: string;
}): Promise<{ verified: true; message: string; verificationToken: string }> {
  const email = normalizeAndValidateEmail(params.email);
  const rawOtp = String(params.otp || "").trim();
  const config = getOtpConfig();

  if (!rawOtp || rawOtp.length !== config.otpSize) {
    throw new OtpServiceError("Invalid OTP", 400);
  }

  const upstreamUrl = getUpstreamOtpUrl();
  if (upstreamUrl) {
    const upstreamRes = await fetch(`${upstreamUrl}/api/otp/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, otp: rawOtp }),
    });
    const payload = await upstreamRes.json().catch(() => null);
    if (!upstreamRes.ok) {
      throw new OtpServiceError(payload?.error || "Invalid OTP", 400);
    }
    const proofToken = await createEmailVerificationProof(email);
    return {
      verified: true,
      message: payload?.message || "OTP is verified",
      verificationToken: proofToken,
    };
  }

  const activeRow = await queryOne<{
    id: string;
    otp_hash: string;
    verify_attempts: number;
  }>(
    `SELECT id, otp_hash, verify_attempts
     FROM email_otps
     WHERE email = $1 AND expires_at > NOW()
     ORDER BY created_at DESC
     LIMIT 1`,
    [email]
  );

  if (!activeRow) {
    throw new OtpServiceError("Invalid OTP", 400);
  }

  if (activeRow.verify_attempts >= config.maxVerifyAttempts) {
    await query("DELETE FROM email_otps WHERE id = $1", [activeRow.id]);
    throw new OtpServiceError("Maximum verification attempts exceeded. Request a new OTP.", 429);
  }

  const candidateHash = hashOtpSecret(email, rawOtp);
  if (!timingSafeHexEqual(candidateHash, activeRow.otp_hash)) {
    await query(
      "UPDATE email_otps SET verify_attempts = verify_attempts + 1 WHERE id = $1",
      [activeRow.id]
    );
    throw new OtpServiceError("Invalid OTP", 400);
  }

  // Single-use delete on successful match & issue verification proof token
  const proofToken = crypto.randomBytes(24).toString("base64url");
  const proofHash = hashProofToken(proofToken);

  await withTransaction(async (tx) => {
    await tx.query("DELETE FROM email_otps WHERE id = $1", [activeRow.id]);
    await tx.query(
      `INSERT INTO email_otp_verifications (email, proof_hash, expires_at)
       VALUES ($1, $2, NOW() + ($3 * INTERVAL '1 minute'))`,
      [email, proofHash, PROOF_TTL_MINUTES]
    );
  });

  return {
    verified: true,
    message: "OTP is verified",
    verificationToken: proofToken,
  };
}

async function createEmailVerificationProof(email: string): Promise<string> {
  const proofToken = crypto.randomBytes(24).toString("base64url");
  await query(
    `INSERT INTO email_otp_verifications (email, proof_hash, expires_at)
     VALUES ($1, $2, NOW() + ($3 * INTERVAL '1 minute'))`,
    [email.toLowerCase(), hashProofToken(proofToken), PROOF_TTL_MINUTES]
  );
  return proofToken;
}

export async function consumeEmailVerificationProof(
  email: string,
  proofToken: string
): Promise<boolean> {
  const normalizedEmail = email.trim().toLowerCase();
  const trimmedToken = proofToken.trim();
  if (!normalizedEmail || trimmedToken.length < 16) return false;

  const res = await queryOne<{ id: string }>(
    `UPDATE email_otp_verifications
     SET consumed_at = NOW()
     WHERE email = $1
       AND proof_hash = $2
       AND consumed_at IS NULL
       AND expires_at > NOW()
     RETURNING id`,
    [normalizedEmail, hashProofToken(trimmedToken)]
  );
  return Boolean(res?.id);
}
