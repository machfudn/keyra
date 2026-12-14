import { cors } from 'hono/cors';
import type { MiddlewareHandler } from 'hono';
import type { Env } from '../types.js';

const CAPACITOR_ORIGINS = new Set([
  'capacitor://localhost',
  'ionic://localhost',
  'http://localhost',
  'https://localhost',
]);

export function strictCors(): MiddlewareHandler<{ Bindings: Env }> {
  return async (c, next) => {
    const allowedWebOrigins = (c.env.ALLOWED_ORIGINS || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const extId = (c.env.CHROME_EXTENSION_ID || '').trim();
    const extOrigin = extId ? `chrome-extension://${extId}` : null;

    const handler = cors({
      origin: (origin) => {
        if (!origin) return null;
        if (CAPACITOR_ORIGINS.has(origin)) return origin;
        if (allowedWebOrigins.includes(origin)) return origin;
        if (extOrigin && origin === extOrigin) return origin;
        // Allow any chrome-extension:// during local dev when CHROME_EXTENSION_ID is unset
        if (!extOrigin && origin.startsWith('chrome-extension://')) return origin;
        return null;
      },
      allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowHeaders: ['Content-Type', 'Authorization'],
      maxAge: 86400,
    });

    return handler(c, next);
  };
}
