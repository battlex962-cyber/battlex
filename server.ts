import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response } from 'express';
import nodemailer from 'nodemailer';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const HOST = '0.0.0.0';
const IS_PROD = process.env.NODE_ENV === 'production';

const OTP_TTL_MS = 10 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;
const SEND_WINDOW_MS = 15 * 60 * 1000;
const MAX_SENDS_PER_EMAIL = 5;
const MAX_SENDS_PER_IP = 15;
const MAX_VERIFY_ATTEMPTS = 5;
const VERIFICATION_TOKEN_TTL_MS = 15 * 60 * 1000;
const MAX_STORE_SIZE = 5000;

const SIGNING_SECRET =
  process.env.OTP_SIGNING_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

interface OtpRecord {
  hash: string;
  salt: string;
  expiresAt: number;
  lastSentAt: number;
  attempts: number;
}

interface RateBucket {
  timestamps: number[];
}

const otpStore = new Map<string, OtpRecord>();
const emailSendLimits = new Map<string, RateBucket>();
const ipSendLimits = new Map<string, RateBucket>();
const consumedTokenJtis = new Map<string, number>();

function cleanupExpiredStores(): void {
  const now = Date.now();
  for (const [key, rec] of otpStore) {
    if (rec.expiresAt <= now) {
      otpStore.delete(key);
    }
  }
  for (const [key, bucket] of emailSendLimits) {
    const fresh = bucket.timestamps.filter((ts) => now - ts < SEND_WINDOW_MS);
    if (fresh.length === 0) {
      emailSendLimits.delete(key);
    } else {
      bucket.timestamps = fresh;
    }
  }
  for (const [key, bucket] of ipSendLimits) {
    const fresh = bucket.timestamps.filter((ts) => now - ts < SEND_WINDOW_MS);
    if (fresh.length === 0) {
      ipSendLimits.delete(key);
    } else {
      bucket.timestamps = fresh;
    }
  }
  for (const [jti, exp] of consumedTokenJtis) {
    if (exp <= now) {
      consumedTokenJtis.delete(jti);
    }
  }
}

setInterval(cleanupExpiredStores, 5 * 60 * 1000).unref();

function getClientIp(req: Request): string {
  return req.ip || req.socket.remoteAddress || 'unknown';
}

function checkRateLimit(
  store: Map<string, RateBucket>,
  key: string,
  maxHits: number
): boolean {
  const now = Date.now();
  const existing = store.get(key);
  const recent = existing
    ? existing.timestamps.filter((ts) => now - ts < SEND_WINDOW_MS)
    : [];
  if (recent.length >= maxHits) {
    store.set(key, { timestamps: recent });
    return false;
  }
  recent.push(now);
  if (store.size > MAX_STORE_SIZE && !store.has(key)) {
    cleanupExpiredStores();
  }
  store.set(key, { timestamps: recent });
  return true;
}

function normalizeAndValidateEmail(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().toLowerCase();
  if (cleaned.length < 6 || cleaned.length > 120) return null;
  if (/[\r\n<>]/.test(cleaned)) return null;
  if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(cleaned)) return null;
  if (cleaned.endsWith('@battlex.app')) return null;
  return cleaned;
}

function hashOtp(otp: string, salt: string): string {
  return crypto.createHash('sha256').update(`${otp}:${salt}`).digest('hex');
}

function safeHexEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
}

function signVerificationToken(email: string): string {
  const payloadObj = {
    email,
    exp: Date.now() + VERIFICATION_TOKEN_TTL_MS,
    jti: crypto.randomBytes(16).toString('hex'),
  };
  const payloadB64 = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SIGNING_SECRET)
    .update(payloadB64)
    .digest('base64url');
  return `${payloadB64}.${sig}`;
}

function verifyAndConsumeToken(token: string, expectedEmail: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return false;

  const expectedSig = crypto
    .createHmac('sha256', SIGNING_SECRET)
    .update(payloadB64)
    .digest('base64url');
  const sigBuf = Buffer.from(sigB64, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return false;
  }

  let parsed: { email?: unknown; exp?: unknown; jti?: unknown };
  try {
    parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
  } catch {
    return false;
  }
  if (
    typeof parsed.email !== 'string' ||
    typeof parsed.exp !== 'number' ||
    typeof parsed.jti !== 'string'
  ) {
    return false;
  }
  if (parsed.exp <= Date.now()) return false;
  if (parsed.email !== expectedEmail) return false;
  if (consumedTokenJtis.has(parsed.jti)) return false;

  consumedTokenJtis.set(parsed.jti, parsed.exp);
  return true;
}

function stripEnvQuotes(raw: string | undefined): string {
  const trimmed = (raw || '').trim();
  if (
    trimmed.length >= 2 &&
    ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'")))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function getEmailProviderConfig() {
  const resendKey = stripEnvQuotes(process.env.RESEND_API_KEY);
  const smtpUser = stripEnvQuotes(process.env.SMTP_USER);
  // Strip accidental spaces from Google's 16-letter App Password display format
  const smtpPass = stripEnvQuotes(process.env.SMTP_PASS).replace(/\s+/g, '');
  const smtpHost = stripEnvQuotes(process.env.SMTP_HOST) || 'smtp.gmail.com';
  const smtpPortRaw = Number(stripEnvQuotes(process.env.SMTP_PORT) || 465);
  const smtpPort = Number.isFinite(smtpPortRaw) && smtpPortRaw > 0 ? smtpPortRaw : 465;
  const smtpFrom = stripEnvQuotes(process.env.SMTP_FROM);

  if (resendKey) {
    return {
      mode: 'resend' as const,
      resendKey,
      from: smtpFrom || 'BattleX <onboarding@resend.dev>',
    };
  }
  if (smtpUser && smtpPass) {
    return {
      mode: 'smtp' as const,
      smtpHost,
      smtpPort,
      smtpUser,
      smtpPass,
      from: smtpFrom || `BattleX <${smtpUser}>`,
    };
  }
  return { mode: 'none' as const };
}

function buildOtpEmailContent(otp: string): { subject: string; text: string; html: string } {
  const safeOtp = otp.replace(/\D/g, '').slice(0, 6);
  const subject = `BattleX Verification Code: ${safeOtp}`;
  const text = [
    `Hello,`,
    '',
    `Your BattleX verification OTP is: ${safeOtp}`,
    '',
    'This code is valid for 10 minutes. Please do not share it with anyone.',
    '',
    'If you did not request this code, please ignore this email.',
  ].join('\n');

  const html = `<!DOCTYPE html>
<html lang="en">
  <body style="margin:0;padding:24px;background:#F1F5F9;font-family:Arial,Helvetica,sans-serif;color:#0F172A;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:460px;margin:0 auto;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:12px;padding:28px;">
      <tr>
        <td style="text-align:center;">
          <div style="font-size:22px;font-weight:700;color:#0B345B;margin-bottom:8px;">BattleX</div>
          <p style="font-size:14px;line-height:1.6;color:#334155;margin:0 0 18px;">
            Your Gmail verification code is:
          </p>
          <div style="display:inline-block;padding:12px 24px;border-radius:8px;background:#F8FAFC;border:1px solid #CBD5E1;font-size:28px;font-weight:700;letter-spacing:6px;color:#0F172A;font-family:monospace;">
            ${safeOtp}
          </div>
          <p style="font-size:12px;color:#64748B;margin:20px 0 0;line-height:1.5;">
            This OTP expires in <strong>10 minutes</strong>. Do not share this code with anyone.
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { subject, text, html };
}

async function sendOtpEmail(toEmail: string, otp: string): Promise<void> {
  const config = getEmailProviderConfig();
  if (config.mode === 'none') {
    throw new Error('EMAIL_PROVIDER_NOT_CONFIGURED');
  }

  const { subject, text, html } = buildOtpEmailContent(otp);

  if (config.mode === 'resend') {
    const resp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: config.from,
        to: [toEmail],
        subject,
        text,
        html,
      }),
    });
    if (!resp.ok) {
      const errText = await resp.text().catch(() => '');
      throw new Error(`EMAIL_SEND_FAILED:${resp.status}:${errText.slice(0, 120)}`);
    }
    return;
  }

  const transporter = nodemailer.createTransport({
    host: config.smtpHost,
    port: config.smtpPort,
    secure: config.smtpPort === 465,
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
    auth: {
      user: config.smtpUser,
      pass: config.smtpPass,
    },
  });

  const info = await transporter.sendMail({
    from: config.from,
    replyTo: config.smtpUser,
    to: toEmail,
    subject,
    text,
    html,
  });

  if (
    !Array.isArray(info.accepted) ||
    info.accepted.length === 0 ||
    (Array.isArray(info.rejected) && info.rejected.length > 0)
  ) {
    throw new Error('SMTP_RECIPIENT_REJECTED');
  }
}

function classifyEmailError(
  sendErr: unknown,
  provider: 'smtp' | 'resend'
): { code: string; userMessage: string } {
  const errObj = sendErr as {
    code?: string;
    responseCode?: number;
    command?: string;
    message?: string;
  };
  const msg = String(errObj?.message || '');
  const code = String(errObj?.code || '');
  const responseCode = Number(errObj?.responseCode || 0);

  if (provider === 'resend') {
    if (msg.includes('EMAIL_SEND_FAILED:401')) {
      return {
        code: 'RESEND_UNAUTHORIZED',
        userMessage:
          'RESEND_API_KEY galat ya expired hai. Resend dashboard se nayi API key banakar AI Studio Secrets mein update karein.',
      };
    }
    if (msg.includes('EMAIL_SEND_FAILED:403')) {
      return {
        code: 'RESEND_DOMAIN_REQUIRED',
        userMessage:
          'Resend free sender (onboarding@resend.dev) se sirf aapke Resend account email par OTP ja sakti hai. Sabhi users ko OTP bhejne ke liye Resend mein apna domain verify karein ya Gmail SMTP_USER + SMTP_PASS use karein.',
      };
    }
    if (msg.includes('EMAIL_SEND_FAILED:422')) {
      return {
        code: 'RESEND_INVALID_FROM',
        userMessage:
          'Resend sender address (SMTP_FROM) invalid hai. Verified domain email set karein ya SMTP_FROM ko blank chhod dein.',
      };
    }
    return {
      code: 'RESEND_SEND_FAILED',
      userMessage: 'Resend API se OTP send nahi ho paya. API key aur sender domain check karein.',
    };
  }

  if (code === 'EAUTH' || responseCode === 535 || responseCode === 534 || msg.includes('535')) {
    return {
      code: 'SMTP_AUTH_FAILED',
      userMessage:
        'Gmail SMTP login fail hua (535). SMTP_PASS mein normal Gmail password nahi, Google Account → 2-Step Verification → App passwords se banaya hua 16-letter App Password dalein.',
    };
  }
  if (
    code === 'ETIMEDOUT' ||
    code === 'ECONNECTION' ||
    code === 'ECONNREFUSED' ||
    code === 'ESOCKET' ||
    code === 'ENOTFOUND'
  ) {
    return {
      code: `SMTP_${code}`,
      userMessage:
        'SMTP mail server se connection nahi ban paya. SMTP_HOST / SMTP_PORT check karein ya RESEND_API_KEY use karein.',
    };
  }
  return {
    code: responseCode ? `SMTP_${responseCode}` : code || 'SMTP_SEND_FAILED',
    userMessage:
      'OTP email send nahi ho paya. Please check karein ki SMTP_USER, 16-letter SMTP_PASS (App Password) aur SMTP_HOST sahi hain.',
  };
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
  });

  app.get('/api/auth/otp-config', (_req: Request, res: Response) => {
    const cfg = getEmailProviderConfig();
    res.json({ configured: cfg.mode !== 'none', provider: cfg.mode });
  });

  app.post('/api/auth/send-email-otp', async (req: Request, res: Response) => {
    try {
      const email = normalizeAndValidateEmail(req.body?.email);
      if (!email) {
        res.status(400).json({ error: 'Please enter a valid Gmail address.' });
        return;
      }

      const cfg = getEmailProviderConfig();
      if (cfg.mode === 'none') {
        res.status(503).json({
          code: 'EMAIL_PROVIDER_NOT_CONFIGURED',
          error:
            'Gmail OTP service abhi configured nahi hai. AI Studio → Settings → Secrets mein SMTP_USER aur SMTP_PASS (16-letter Gmail App Password) ya RESEND_API_KEY add karein.',
        });
        return;
      }

      const now = Date.now();
      const existing = otpStore.get(email);
      if (existing && now - existing.lastSentAt < RESEND_COOLDOWN_MS) {
        const waitSec = Math.ceil((RESEND_COOLDOWN_MS - (now - existing.lastSentAt)) / 1000);
        res.status(429).json({
          error: `Please wait ${waitSec} seconds before requesting a new OTP.`,
          retryAfterSeconds: waitSec,
        });
        return;
      }

      const clientIp = getClientIp(req);
      if (
        !checkRateLimit(emailSendLimits, email, MAX_SENDS_PER_EMAIL) ||
        !checkRateLimit(ipSendLimits, clientIp, MAX_SENDS_PER_IP)
      ) {
        res.status(429).json({
          error: 'Too many OTP requests. Please wait 15 minutes and try again.',
        });
        return;
      }

      if (otpStore.size > MAX_STORE_SIZE && !otpStore.has(email)) {
        cleanupExpiredStores();
      }

      const otp = crypto.randomInt(100000, 1000000).toString();
      const salt = crypto.randomBytes(16).toString('hex');
      const record: OtpRecord = {
        hash: hashOtp(otp, salt),
        salt,
        expiresAt: now + OTP_TTL_MS,
        lastSentAt: now,
        attempts: 0,
      };
      otpStore.set(email, record);

      try {
        await sendOtpEmail(email, otp);
      } catch (sendErr) {
        otpStore.delete(email);
        const classified = classifyEmailError(sendErr, cfg.mode);
        console.error(
          'OTP email delivery failed:',
          cfg.mode,
          classified.code
        );
        res.status(502).json({
          code: classified.code,
          provider: cfg.mode,
          error: classified.userMessage,
        });
        return;
      }

      res.json({
        sent: true,
        expiresInSeconds: Math.floor(OTP_TTL_MS / 1000),
        resendAfterSeconds: Math.floor(RESEND_COOLDOWN_MS / 1000),
      });
    } catch {
      res.status(500).json({ error: 'Unable to send OTP right now. Please try again.' });
    }
  });

  app.post('/api/auth/verify-email-otp', (req: Request, res: Response) => {
    const email = normalizeAndValidateEmail(req.body?.email);
    const rawOtp = typeof req.body?.otp === 'string' ? req.body.otp.replace(/\D/g, '') : '';

    if (!email) {
      res.status(400).json({ error: 'Please enter a valid Gmail address.' });
      return;
    }
    if (rawOtp.length !== 6) {
      res.status(400).json({ error: 'Please enter the 6-digit OTP sent to your Gmail.' });
      return;
    }

    const record = otpStore.get(email);
    if (!record) {
      res.status(400).json({ error: 'No active OTP found. Please request a new OTP.' });
      return;
    }
    if (record.expiresAt <= Date.now()) {
      otpStore.delete(email);
      res.status(400).json({ error: 'This OTP has expired. Please request a new OTP.' });
      return;
    }
    if (record.attempts >= MAX_VERIFY_ATTEMPTS) {
      otpStore.delete(email);
      res.status(429).json({
        error: 'Too many wrong attempts. Please request a new OTP.',
      });
      return;
    }

    const computedHash = hashOtp(rawOtp, record.salt);
    if (!safeHexEqual(computedHash, record.hash)) {
      record.attempts += 1;
      const remaining = Math.max(0, MAX_VERIFY_ATTEMPTS - record.attempts);
      if (remaining === 0) {
        otpStore.delete(email);
        res.status(429).json({
          error: 'Too many wrong attempts. Please request a new OTP.',
        });
        return;
      }
      res.status(400).json({
        error: `Invalid OTP. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`,
      });
      return;
    }

    otpStore.delete(email);
    const verificationToken = signVerificationToken(email);
    res.json({
      verified: true,
      email,
      verificationToken,
    });
  });

  app.post('/api/auth/consume-verification-token', (req: Request, res: Response) => {
    const email = normalizeAndValidateEmail(req.body?.email);
    const token =
      typeof req.body?.verificationToken === 'string' ? req.body.verificationToken.trim() : '';
    if (!email || !token) {
      res.status(400).json({ error: 'Missing email verification token.' });
      return;
    }
    if (!verifyAndConsumeToken(token, email)) {
      res.status(403).json({
        error: 'Gmail OTP verification expired or invalid. Please verify your Gmail again.',
      });
      return;
    }
    res.json({ valid: true, email });
  });

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  const httpServer = http.createServer(app);

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  httpServer.listen(PORT, HOST, () => {
    console.log(`BattleX server running on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
