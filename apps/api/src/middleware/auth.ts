import { verify } from 'hono/jwt';
import type { MiddlewareHandler } from 'hono';
import type { AuthVariables, Env } from '../types.js';

export const requireAuth: MiddlewareHandler<{
  Bindings: Env;
  Variables: AuthVariables;
}> = async (c, next) => {
  const authHeader = c.req.header('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return c.json({ error: 'Unauthorized: missing Bearer token' }, 401);
  }

  const token = authHeader.slice(7).trim();
  try {
    const payload = await verify(token, c.env.JWT_SECRET, 'HS256');
    if (typeof payload.sub !== 'string' || typeof payload.email !== 'string') {
      return c.json({ error: 'Invalid token payload' }, 401);
    }
    c.set('userId', payload.sub);
    c.set('email', payload.email);
    await next();
  } catch {
    return c.json({ error: 'Invalid or expired access token' }, 401);
  }
};
