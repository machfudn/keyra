import { OpenAPIHono, createRoute, z } from '@hono/zod-openapi';
import { requireAuth } from '../middleware/auth.js';
import type { AuthVariables, Env } from '../types.js';

export const otpRouter = new OpenAPIHono<{ Bindings: Env; Variables: AuthVariables }>();
otpRouter.use('*', requireAuth);

const OtpEntrySchema = z.object({
  id: z.string(),
  encryptedPayload: z.string(),
  iv: z.string(),
  version: z.number(),
  createdAt: z.number(),
  updatedAt: z.number(),
  deletedAt: z.number().nullable(),
});

const ErrorSchema = z.object({ error: z.string() });

const listRoute = createRoute({
  method: 'get',
  path: '/',
  tags: ['OTP'],
  security: [{ Bearer: [] }],
  request: {
    query: z.object({
      since: z.string().optional(),
    }),
  },
  responses: {
    200: {
      content: {
        'application/json': {
          schema: z.object({
            entries: z.array(OtpEntrySchema),
            serverTime: z.number(),
          }),
        },
      },
      description: 'List encrypted OTP entries (supports incremental sync via ?since=)',
    },
  },
});

otpRouter.openapi(listRoute, async (c) => {
  const userId = c.get('userId');
  const sinceParam = c.req.valid('query').since;
  const since = sinceParam ? Number(sinceParam) : 0;

  const stmt =
    since > 0
      ? c.env.DB.prepare(
          `SELECT id, encrypted_payload, iv, version, created_at, updated_at, deleted_at
           FROM otp_entries WHERE user_id = ? AND updated_at >= ? ORDER BY updated_at ASC`
        ).bind(userId, since)
      : c.env.DB.prepare(
          `SELECT id, encrypted_payload, iv, version, created_at, updated_at, deleted_at
           FROM otp_entries WHERE user_id = ? AND deleted_at IS NULL ORDER BY created_at ASC`
        ).bind(userId);

  const { results } = await stmt.all<{
    id: string;
    encrypted_payload: string;
    iv: string;
    version: number;
    created_at: number;
    updated_at: number;
    deleted_at: number | null;
  }>();

  return c.json(
    {
      entries: results.map((r) => ({
        id: r.id,
        encryptedPayload: r.encrypted_payload,
        iv: r.iv,
        version: r.version,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
        deletedAt: r.deleted_at,
      })),
      serverTime: Math.floor(Date.now() / 1000),
    },
    200
  );
});

const createOtpRoute = createRoute({
  method: 'post',
  path: '/',
  tags: ['OTP'],
  security: [{ Bearer: [] }],
  request: {
    body: {
      content: {
        'application/json': {
          schema: z.object({
            id: z.string().optional(),
            encryptedPayload: z.string(),
            iv: z.string(),
          }),
        },
      },
    },
  },
  responses: {
    201: { content: { 'application/json': { schema: OtpEntrySchema } }, description: 'Created' },
  },
});

otpRouter.openapi(createOtpRoute, async (c) => {
  const userId = c.get('userId');
  const body = c.req.valid('json');
  const id = body.id || crypto.randomUUID();
  const now = Math.floor(Date.now() / 1000);

  await c.env.DB.prepare(
    `INSERT INTO otp_entries (id, user_id, encrypted_payload, iv, version, created_at, updated_at)
     VALUES (?, ?, ?, ?, 1, ?, ?)`
  )
    .bind(id, userId, body.encryptedPayload, body.iv, now, now)
    .run();

  return c.json(
    {
      id,
      encryptedPayload: body.encryptedPayload,
      iv: body.iv,
      version: 1,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    },
    201
  );
});

const updateOtpRoute = createRoute({
  method: 'put',
  path: '/{id}',
  tags: ['OTP'],
  security: [{ Bearer: [] }],
  request: {
    params: z.object({ id: z.string() }),
    body: {
      content: {
        'application/json': {
          schema: z.object({
            encryptedPayload: z.string(),
            iv: z.string(),
            version: z.number().int().positive(),
          }),
        },
      },
    },
  },
  responses: {
    200: { content: { 'application/json': { schema: OtpEntrySchema } }, description: 'Updated' },
    404: { content: { 'application/json': { schema: ErrorSchema } }, description: 'Not found' },
    409: { content: { 'application/json': { schema: ErrorSchema } }, description: 'Version conflict' },
  },
});

otpRouter.openapi(updateOtpRoute, async (c) => {
  const userId = c.get('userId');
  const { id } = c.req.valid('param');
  const body = c.req.valid('json');
  const now = Math.floor(Date.now() / 1000);

  const existing = await c.env.DB.prepare(
    'SELECT version, created_at FROM otp_entries WHERE id = ? AND user_id = ? AND deleted_at IS NULL'
  )
    .bind(id, userId)
    .first<{ version: number; created_at: number }>();

  if (!existing) return c.json({ error: 'OTP entry not found' }, 404);
  if (existing.version !== body.version) {
    return c.json({ error: 'Version conflict: entry was modified on another device' }, 409);
  }

  const nextVersion = existing.version + 1;
  await c.env.DB.prepare(
    'UPDATE otp_entries SET encrypted_payload = ?, iv = ?, version = ?, updated_at = ? WHERE id = ? AND user_id = ?'
  )
    .bind(body.encryptedPayload, body.iv, nextVersion, now, id, userId)
    .run();

  return c.json(
    {
      id,
      encryptedPayload: body.encryptedPayload,
      iv: body.iv,
      version: nextVersion,
      createdAt: existing.created_at,
      updatedAt: now,
      deletedAt: null,
    },
    200
  );
});

const deleteOtpRoute = createRoute({
  method: 'delete',
  path: '/{id}',
  tags: ['OTP'],
  security: [{ Bearer: [] }],
  request: {
    params: z.object({ id: z.string() }),
  },
  responses: {
    200: { content: { 'application/json': { schema: z.object({ ok: z.boolean() }) } }, description: 'Soft deleted' },
    404: { content: { 'application/json': { schema: ErrorSchema } }, description: 'Not found' },
  },
});

otpRouter.openapi(deleteOtpRoute, async (c) => {
  const userId = c.get('userId');
  const { id } = c.req.valid('param');
  const now = Math.floor(Date.now() / 1000);

  const res = await c.env.DB.prepare(
    'UPDATE otp_entries SET deleted_at = ?, updated_at = ? WHERE id = ? AND user_id = ? AND deleted_at IS NULL'
  )
    .bind(now, now, id, userId)
    .run();

  if (!res.meta.changes) return c.json({ error: 'OTP entry not found' }, 404);
  return c.json({ ok: true }, 200);
});

const bulkImportRoute = createRoute({
  method: 'post',
  path: '/bulk',
  tags: ['OTP'],
  security: [{ Bearer: [] }],
  request: {
    body: {
      content: {
        'application/json': {
          schema: z.object({
            entries: z.array(
              z.object({
                id: z.string().optional(),
                encryptedPayload: z.string(),
                iv: z.string(),
              })
            ),
          }),
        },
      },
    },
  },
  responses: {
    201: {
      content: { 'application/json': { schema: z.object({ inserted: z.number() }) } },
      description: 'Bulk imported',
    },
  },
});

otpRouter.openapi(bulkImportRoute, async (c) => {
  const userId = c.get('userId');
  const { entries } = c.req.valid('json');
  const now = Math.floor(Date.now() / 1000);

  const statements = entries.map((entry) =>
    c.env.DB.prepare(
      `INSERT INTO otp_entries (id, user_id, encrypted_payload, iv, version, created_at, updated_at)
       VALUES (?, ?, ?, ?, 1, ?, ?)`
    ).bind(entry.id || crypto.randomUUID(), userId, entry.encryptedPayload, entry.iv, now, now)
  );

  if (statements.length > 0) {
    await c.env.DB.batch(statements);
  }
  return c.json({ inserted: statements.length }, 201);
});
