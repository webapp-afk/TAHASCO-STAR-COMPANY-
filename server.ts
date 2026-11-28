import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response } from 'express';
import nodemailer from 'nodemailer';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

interface LowStockPayloadItem {
  sku: string;
  name: string;
  quantity: number;
  minStockLevel: number;
  supplier?: string;
  sellingPrice?: number;
  status: 'low_stock' | 'out_of_stock';
}

interface LowStockSummaryRequest {
  recipientEmail: string;
  companyName: string;
  currencySymbol: string;
  triggerReason: string;
  generatedAt?: string;
  items: LowStockPayloadItem[];
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// Simple in-memory per-IP rate limiter for alert dispatches (30 requests per 5 minutes)
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
const RATE_WINDOW_MS = 5 * 60 * 1000;
const RATE_MAX_REQUESTS = 30;

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const bucket = rateBuckets.get(ip);
  if (!bucket || now > bucket.resetAt) {
    rateBuckets.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (bucket.count >= RATE_MAX_REQUESTS) {
    return false;
  }
  bucket.count += 1;
  return true;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeText(value: unknown, maxLen: number, fallback = ''): string {
  if (typeof value !== 'string') return fallback;
  return value.replace(/[\r\n\t]+/g, ' ').trim().slice(0, maxLen) || fallback;
}

function getSmtpConfig() {
  const host = (process.env.SMTP_HOST || '').trim();
  const port = Number(process.env.SMTP_PORT) || 587;
  const secure = String(process.env.SMTP_SECURE || '').toLowerCase() === 'true' || port === 465;
  const user = (process.env.SMTP_USER || '').trim();
  const pass = process.env.SMTP_PASS || '';
  const from = (process.env.SMTP_FROM || '').trim() || user;
  const adminOverride = (process.env.ALERT_ADMIN_EMAIL || '').trim();

  const configured = Boolean(host && user && pass);
  return {
    configured,
    host,
    port,
    secure,
    user,
    pass,
    from,
    adminOverride: EMAIL_REGEX.test(adminOverride) ? adminOverride : '',
  };
}

function validateAndParsePayload(
  body: unknown
): { ok: true; data: LowStockSummaryRequest } | { ok: false; error: string } {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Request body must be a JSON object.' };
  }
  const obj = body as Record<string, unknown>;
  const recipientEmail = sanitizeText(obj.recipientEmail, 160);
  if (!EMAIL_REGEX.test(recipientEmail)) {
    return { ok: false, error: 'A valid administrator recipientEmail is required.' };
  }

  const companyName = sanitizeText(obj.companyName, 120, 'TAHASCO STAR COMPANY');
  const currencySymbol = sanitizeText(obj.currencySymbol, 12, 'GHS');
  const triggerReason = sanitizeText(obj.triggerReason, 160, 'Automated inventory threshold check');
  const generatedAt = sanitizeText(obj.generatedAt, 64, new Date().toISOString());

  if (!Array.isArray(obj.items) || obj.items.length === 0) {
    return { ok: false, error: 'At least one low-stock item is required.' };
  }
  if (obj.items.length > 500) {
    return { ok: false, error: 'Items list exceeds maximum batch limit of 500.' };
  }

  const items: LowStockPayloadItem[] = [];
  for (const rawItem of obj.items) {
    if (!rawItem || typeof rawItem !== 'object') {
      return { ok: false, error: 'Invalid item entry in payload.' };
    }
    const itemObj = rawItem as Record<string, unknown>;
    const sku = sanitizeText(itemObj.sku, 64);
    const name = sanitizeText(itemObj.name, 160);
    const quantity = Number(itemObj.quantity);
    const minStockLevel = Number(itemObj.minStockLevel);
    const sellingPrice =
      itemObj.sellingPrice !== undefined ? Number(itemObj.sellingPrice) : undefined;
    const supplier = itemObj.supplier ? sanitizeText(itemObj.supplier, 120) : undefined;
    const status = itemObj.status === 'out_of_stock' ? 'out_of_stock' : 'low_stock';

    if (!sku || !name || !Number.isFinite(quantity) || !Number.isFinite(minStockLevel)) {
      return { ok: false, error: 'Each low-stock item requires valid sku, name, quantity, and minStockLevel.' };
    }
    if (quantity < 0 || minStockLevel < 0) {
      return { ok: false, error: 'Item quantities cannot be negative.' };
    }
    if (sellingPrice !== undefined && (!Number.isFinite(sellingPrice) || sellingPrice < 0)) {
      return { ok: false, error: 'Invalid sellingPrice on item.' };
    }

    items.push({
      sku,
      name,
      quantity: Math.floor(quantity),
      minStockLevel: Math.floor(minStockLevel),
      supplier,
      sellingPrice,
      status,
    });
  }

  return {
    ok: true,
    data: {
      recipientEmail,
      companyName,
      currencySymbol,
      triggerReason,
      generatedAt,
      items,
    },
  };
}

function buildEmailContent(payload: LowStockSummaryRequest) {
  const outOfStockCount = payload.items.filter((i) => i.status === 'out_of_stock').length;
  const lowStockCount = payload.items.length - outOfStockCount;
  const subject = `[${payload.companyName}] Stock Alert Summary: ${payload.items.length} item${
    payload.items.length === 1 ? '' : 's'
  } below minimum threshold`;

  const textLines = [
    `${payload.companyName} — Automated Low-Stock Summary`,
    `Trigger: ${payload.triggerReason}`,
    `Generated: ${payload.generatedAt}`,
    `Out of Stock: ${outOfStockCount} | Low Stock: ${lowStockCount} | Total Flagged: ${payload.items.length}`,
    '',
    ...payload.items.map(
      (item, idx) =>
        `${idx + 1}. [${item.status === 'out_of_stock' ? 'OUT OF STOCK' : 'LOW STOCK'}] ${item.name} (${
          item.sku
        }) — On Hand: ${item.quantity}, Minimum: ${item.minStockLevel}${
          item.supplier ? ` | Supplier: ${item.supplier}` : ''
        }`
    ),
  ];

  const rowsHtml = payload.items
    .map((item) => {
      const badgeColor = item.status === 'out_of_stock' ? '#B91C1C' : '#B45309';
      const badgeBg = item.status === 'out_of_stock' ? '#FEF2F2' : '#FFFBEB';
      const statusLabel = item.status === 'out_of_stock' ? 'OUT OF STOCK' : 'LOW STOCK';
      return `
        <tr>
          <td style="padding:10px 12px;border-bottom:1px solid #E2E8F0;font-family:monospace;font-size:12px;color:#334155;">${escapeHtml(
            item.sku
          )}</td>
          <td style="padding:10px 12px;border-bottom:1px solid #E2E8F0;font-size:13px;font-weight:600;color:#0F172A;">
            ${escapeHtml(item.name)}
            ${
              item.supplier
                ? `<div style="font-size:11px;font-weight:400;color:#64748B;margin-top:2px;">Supplier: ${escapeHtml(
                    item.supplier
                  )}</div>`
                : ''
            }
          </td>
          <td style="padding:10px 12px;border-bottom:1px solid #E2E8F0;text-align:right;font-family:monospace;font-weight:700;color:${badgeColor};">${
        item.quantity
      }</td>
          <td style="padding:10px 12px;border-bottom:1px solid #E2E8F0;text-align:right;font-family:monospace;color:#475569;">${
        item.minStockLevel
      }</td>
          <td style="padding:10px 12px;border-bottom:1px solid #E2E8F0;text-align:center;">
            <span style="display:inline-block;padding:3px 8px;border-radius:4px;background:${badgeBg};color:${badgeColor};font-size:11px;font-weight:700;">${statusLabel}</span>
          </td>
        </tr>
      `;
    })
    .join('');

  const html = `
    <div style="font-family:Inter,Arial,sans-serif;max-width:680px;margin:0 auto;color:#0F172A;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:10px;overflow:hidden;">
      <div style="background:#0A2259;color:#FFFFFF;padding:20px 24px;border-bottom:4px solid #EA580C;">
        <div style="font-size:18px;font-weight:700;letter-spacing:0.3px;">${escapeHtml(payload.companyName)}</div>
        <div style="font-size:12px;color:#CBD5E1;margin-top:4px;">Automated Inventory Low-Stock Summary Report</div>
      </div>
      <div style="padding:20px 24px;">
        <p style="margin:0 0 12px 0;font-size:14px;color:#334155;">
          <strong>Trigger:</strong> ${escapeHtml(payload.triggerReason)}
        </p>
        <p style="margin:0 0 16px 0;font-size:13px;color:#475569;">
          Out of Stock: <strong style="color:#B91C1C;">${outOfStockCount}</strong> &nbsp;|&nbsp;
          Low Stock: <strong style="color:#B45309;">${lowStockCount}</strong> &nbsp;|&nbsp;
          Total Below Threshold: <strong>${payload.items.length}</strong>
        </p>
        <table style="width:100%;border-collapse:collapse;border:1px solid #E2E8F0;">
          <thead>
            <tr style="background:#F8FAFC;text-align:left;font-size:11px;text-transform:uppercase;color:#64748B;">
              <th style="padding:10px 12px;border-bottom:1px solid #E2E8F0;">SKU</th>
              <th style="padding:10px 12px;border-bottom:1px solid #E2E8F0;">Product</th>
              <th style="padding:10px 12px;border-bottom:1px solid #E2E8F0;text-align:right;">On Hand</th>
              <th style="padding:10px 12px;border-bottom:1px solid #E2E8F0;text-align:right;">Min Level</th>
              <th style="padding:10px 12px;border-bottom:1px solid #E2E8F0;text-align:center;">Status</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>
        <p style="margin:18px 0 0 0;font-size:11px;color:#64748B;">
          Generated at ${escapeHtml(payload.generatedAt || new Date().toISOString())}
        </p>
      </div>
    </div>
  `;

  return {
    subject,
    text: textLines.join('\n'),
    html,
  };
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/alerts/email-status', (_req: Request, res: Response) => {
    const smtp = getSmtpConfig();
    res.json({
      configured: smtp.configured,
      smtpHostSet: Boolean(smtp.host),
      smtpPort: smtp.port,
      fromConfigured: Boolean(smtp.from),
      adminOverrideSet: Boolean(smtp.adminOverride),
    });
  });

  app.post('/api/alerts/low-stock-summary', async (req: Request, res: Response) => {
    if (req.get('x-requested-with') !== 'tahasco-erp') {
      res.status(403).json({ ok: false, error: 'Missing required X-Requested-With header.' });
      return;
    }

    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkRateLimit(clientIp)) {
      res.status(429).json({ ok: false, error: 'Too many alert dispatch requests. Try again shortly.' });
      return;
    }

    const parsed = validateAndParsePayload(req.body);
    if (parsed.ok === false) {
      res.status(400).json({ ok: false, error: parsed.error });
      return;
    }

    const smtp = getSmtpConfig();
    const effectiveRecipient = smtp.adminOverride || parsed.data.recipientEmail;
    const { subject, text, html } = buildEmailContent(parsed.data);

    if (!smtp.configured) {
      console.info(
        `[Low-Stock Alert Outbox] Prepared summary email for ${effectiveRecipient}: ${subject} (${parsed.data.items.length} items)`
      );
      res.json({
        ok: true,
        deliveryMode: 'outbox_logged',
        configured: false,
        recipientEmail: effectiveRecipient,
        subject,
        text,
      });
      return;
    }

    try {
      const transporter = nodemailer.createTransport({
        host: smtp.host,
        port: smtp.port,
        secure: smtp.secure,
        auth: {
          user: smtp.user,
          pass: smtp.pass,
        },
        connectionTimeout: 8000,
        greetingTimeout: 8000,
        socketTimeout: 10000,
      });

      const info = await transporter.sendMail({
        from: smtp.from,
        to: effectiveRecipient,
        subject,
        text,
        html,
      });

      res.json({
        ok: true,
        deliveryMode: 'smtp_sent',
        configured: true,
        recipientEmail: effectiveRecipient,
        subject,
        text,
        messageId: info.messageId,
      });
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'SMTP delivery failed';
      console.error('[Low-Stock Alert SMTP Error]', errorMessage);
      res.json({
        ok: false,
        deliveryMode: 'failed',
        configured: true,
        recipientEmail: effectiveRecipient,
        subject,
        text,
        errorMessage,
      });
    }
  });

  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.info(`TAHASCO STAR COMPANY ERP server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
