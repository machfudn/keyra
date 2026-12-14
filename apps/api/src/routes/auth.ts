import { OpenAPIHono, createRoute, z } from '@hono/zod-openapi';
import { sign } from 'hono/jwt';
import { generateSaltBase64, hashPassword, sha256Hex, verifyPassword } from '../lib/security.js';
import type { Env } from '../types.js';

export const authRouter = new OpenAPIHono<{ Bindings: Env }>();

const AuthResponseSchema = z.object({
  user: z.object({
    id: z.string(),
    email: z.string().email(),
    kdfSalt: z.string(),
  }),
  accessToken: z.string(),
  refreshToken: z.string(),
});

const ErrorSchema = z.object({ error: z.string() });

async function issueTokens(
  db: D1Database,
  jwtSecret: string,
  userId: string,
  email: string,
  deviceName?: string
) {
  const now = Math.floor(Date.now() / 1000);
  const accessToken = await sign(
    { sub: userId, email, iat: now, exp: now + 15 * 60 },
    jwtSecret,
    'HS256'
  );

  const rawRefresh = crypto.randomUUID() + '.' + crypto.randomUUID();
  const tokenHash = await sha256Hex(rawRefresh);
  const expiresAt = now + 30 * 24 * 60 * 60;

  await db
    .prepare(
      'INSERT INTO refresh_tokens (id, user_id, token_hash, device_name, expires_at) VALUES (?, ?, ?, ?, ?)'
    )
    .bind(crypto.randomUUID(), userId, tokenHash, deviceName || 'unknown', expiresAt)
    .run();

  return { accessToken, refreshToken: rawRefresh };
}

const registerRoute = createRoute({
  method: 'post',
  path: '/register',
  tags: ['Auth'],
  request: {
    body: {
      content: {
        'application/json': {
          schema: z.object({
            email: z.string().email(),
            password: z.string().min(8),
            deviceName: z.string().optional(),
          }),
        },
      },
    },
  },
  responses: {
    201: { content: { 'application/json': { schema: AuthResponseSchema } }, description: 'Registered' },
    409: { content: { 'application/json': { schema: ErrorSchema } }, description: 'Email exists' },
  },
});

authRouter.openapi(registerRoute, async (c) => {
  const { email, password, deviceName } = c.req.valid('json');
  const normalizedEmail = email.toLowerCase().trim();

  const existing = await c.env.DB.prepare('SELECT id FROM users WHERE email = ?')
    .bind(normalizedEmail)
    .first();
  if (existing) {
    return c.json({ error: 'Email already registered' }, 409);
  }

  const userId = crypto.randomUUID();
  const passwordHash = await hashPassword(password);
  const kdfSalt = generateSaltBase64(16);

  await c.env.DB.prepare(
    'INSERT INTO users (id, email, password_hash, kdf_salt) VALUES (?, ?, ?, ?)'
  )
    .bind(userId, normalizedEmail, passwordHash, kdfSalt)
    .run();

  const tokens = await issueTokens(c.env.DB, c.env.JWT_SECRET, userId, normalizedEmail, deviceName);
  return c.json(
    {
      user: { id: userId, email: normalizedEmail, kdfSalt },
      ...tokens,
    },
    201
  );
});

const loginRoute = createRoute({
  method: 'post',
  path: '/login',
  tags: ['Auth'],
  request: {
    body: {
      content: {
        'application/json': {
          schema: z.object({
            email: z.string().email(),
            password: z.string(),
            deviceName: z.string().optional(),
          }),
        },
      },
    },
  },
  responses: {
    200: { content: { 'application/json': { schema: AuthResponseSchema } }, description: 'Logged in' },
    401: { content: { 'application/json': { schema: ErrorSchema } }, description: 'Invalid credentials' },
  },
});

authRouter.openapi(loginRoute, async (c) => {
  const { email, password, deviceName } = c.req.valid('json');
  const normalizedEmail = email.toLowerCase().trim();

  const user = await c.env.DB.prepare(
    'SELECT id, email, password_hash, kdf_salt FROM users WHERE email = ?'
  )
    .bind(normalizedEmail)
    .first<{ id: string; email: string; password_hash: string; kdf_salt: string }>();

  if (!user || !(await verifyPassword(password, user.password_hash))) {
    return c.json({ error: 'Invalid email or password' }, 401);
  }

  const tokens = await issueTokens(c.env.DB, c.env.JWT_SECRET, user.id, user.email, deviceName);
  return c.json(
    {
      user: { id: user.id, email: user.email, kdfSalt: user.kdf_salt },
      ...tokens,
    },
    200
  );
});

const refreshRoute = createRoute({
  method: 'post',
  path: '/refresh',
  tags: ['Auth'],
  request: {
    body: {
      content: {
        'application/json': {
          schema: z.object({
            refreshToken: z.string(),
            deviceName: z.string().optional(),
          }),
        },
      },
    },
  },
  responses: {
    200: {
      content: {
        'application/json': {
          schema: z.object({ accessToken: z.string(), refreshToken: z.string() }),
        },
      },
      description: 'Token rotated',
    },
    401: { content: { 'application/json': { schema: ErrorSchema } }, description: 'Invalid refresh token' },
  },
});

authRouter.openapi(refreshRoute, async (c) => {
  const { refreshToken, deviceName } = c.req.valid('json');
  const tokenHash = await sha256Hex(refreshToken);
  const now = Math.floor(Date.now() / 1000);

  const row = await c.env.DB.prepare(
    `SELECT rt.id, rt.user_id, rt.expires_at, rt.revoked_at, u.email
     FROM refresh_tokens rt
     JOIN users u ON u.id = rt.user_id
     WHERE rt.token_hash = ?`
  )
    .bind(tokenHash)
    .first<{
      id: string;
      user_id: string;
      expires_at: number;
      revoked_at: number | null;
      email: string;
    }>();

  if (!row || row.revoked_at !== null || row.expires_at < now) {
    return c.json({ error: 'Invalid or expired refresh token' }, 401);
  }

  await c.env.DB.prepare('UPDATE refresh_tokens SET revoked_at = ? WHERE id = ?')
    .bind(now, row.id)
    .run();

  const tokens = await issueTokens(c.env.DB, c.env.JWT_SECRET, row.user_id, row.email, deviceName);
  return c.json(tokens, 200);
});

const logoutRoute = createRoute({
  method: 'post',
  path: '/logout',
  tags: ['Auth'],
  request: {
    body: {
      content: {
        'application/json': {
          schema: z.object({ refreshToken: z.string() }),
        },
      },
    },
  },
  responses: {
    200: { content: { 'application/json': { schema: z.object({ ok: z.boolean() }) } }, description: 'Logged out' },
  },
});

authRouter.openapi(logoutRoute, async (c) => {
  const { refreshToken } = c.req.valid('json');
  const tokenHash = await sha256Hex(refreshToken);
  const now = Math.floor(Date.now() / 1000);
  await c.env.DB.prepare('UPDATE refresh_tokens SET revoked_at = ? WHERE token_hash = ?')
    .bind(now, tokenHash)
    .run();
  return c.json({ ok: true }, 200);
});
