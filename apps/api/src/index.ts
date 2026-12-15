import { OpenAPIHono } from '@hono/zod-openapi';
import { swaggerUI } from '@hono/swagger-ui';
import { strictCors } from './middleware/cors.js';
import { authRouter } from './routes/auth.js';
import { otpRouter } from './routes/otp.js';
import type { Env } from './types.js';

const app = new OpenAPIHono<{ Bindings: Env }>();

const FAVICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
  <rect width="1024" height="1024" fill="#FFE500"/>
  <rect x="64" y="64" width="24" height="24" fill="#0A0A0A"/>
  <rect x="936" y="64" width="24" height="24" fill="#0A0A0A"/>
  <rect x="64" y="936" width="24" height="24" fill="#0A0A0A"/>
  <rect x="936" y="936" width="24" height="24" fill="#0A0A0A"/>
  <rect x="176" y="176" width="720" height="720" rx="48" fill="#0A0A0A"/>
  <rect x="136" y="136" width="720" height="720" rx="48" fill="#FFFFFF" stroke="#0A0A0A" stroke-width="32"/>
  <path d="M376 312 V248 C376 196 420 160 472 160 H520 C572 160 616 196 616 248 V312" fill="none" stroke="#0A0A0A" stroke-width="44" stroke-linecap="square"/>
  <rect x="276" y="296" width="112" height="408" fill="#0A0A0A"/>
  <polygon points="388,488 572,296 708,296 496,512" fill="#0A0A0A"/>
  <polygon points="388,512 496,488 712,704 572,704" fill="#0A0A0A"/>
  <rect x="608" y="456" width="96" height="88" fill="#FFE500" stroke="#0A0A0A" stroke-width="24"/>
</svg>`;

app.use('*', strictCors());

app.get('/favicon.svg', (c) =>
  c.body(FAVICON_SVG, 200, {
    'Content-Type': 'image/svg+xml',
    'Cache-Control': 'public, max-age=86400',
  })
);
app.get('/favicon.ico', (c) =>
  c.body(FAVICON_SVG, 200, {
    'Content-Type': 'image/svg+xml',
    'Cache-Control': 'public, max-age=86400',
  })
);

app.get('/health', (c) => c.json({ status: 'ok', service: 'keyra-api' }));

app.route('/auth', authRouter);
app.route('/otp', otpRouter);

app.openAPIRegistry.registerComponent('securitySchemes', 'Bearer', {
  type: 'http',
  scheme: 'bearer',
  bearerFormat: 'JWT',
});

app.doc('/openapi.json', {
  openapi: '3.0.0',
  info: {
    title: 'Keyra API',
    version: '1.0.0',
    description: 'End-to-End Encrypted Authenticator Sync API (Hono + Cloudflare D1)',
  },
});

app.get('/docs', swaggerUI({ url: '/openapi.json' }));

export default app;
