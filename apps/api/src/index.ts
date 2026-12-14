import { OpenAPIHono } from '@hono/zod-openapi';
import { swaggerUI } from '@hono/swagger-ui';
import { strictCors } from './middleware/cors.js';
import { authRouter } from './routes/auth.js';
import { otpRouter } from './routes/otp.js';
import type { Env } from './types.js';

const app = new OpenAPIHono<{ Bindings: Env }>();

app.use('*', strictCors());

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
