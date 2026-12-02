import type { NextFunction, Request, Response } from 'express';
import { pool } from '../db/pool.js';

/**
 * Enforce idempotency on mutating financial endpoints via `Idempotency-Key` header.
 */
export async function checkIdempotency(req: Request, res: Response, next: NextFunction): Promise<void> {
  const key = req.headers['idempotency-key'];
  if (!key || typeof key !== 'string' || !req.user) {
    next();
    return;
  }

  const scopedKey = `${req.user.id}:${req.path}:${key}`;
  try {
    const existing = await pool.query<{ status_code: number; response_body: unknown }>(
      `SELECT status_code, response_body FROM public.idempotency_keys WHERE key = $1`,
      [scopedKey]
    );
    if (existing.rowCount) {
      res.status(existing.rows[0].status_code).json(existing.rows[0].response_body);
      return;
    }
    res.locals.idempotencyScopedKey = scopedKey;
    next();
  } catch (err) {
    console.error('Idempotency check error:', err);
    next();
  }
}

export async function saveIdempotencyResponse(
  req: Request,
  res: Response,
  statusCode: number,
  body: unknown
): Promise<void> {
  const scopedKey = res.locals.idempotencyScopedKey as string | undefined;
  if (!scopedKey || !req.user) return;
  try {
    await pool.query(
      `INSERT INTO public.idempotency_keys (key, user_id, endpoint, status_code, response_body)
       VALUES ($1, $2, $3, $4, $5) ON CONFLICT (key) DO NOTHING`,
      [scopedKey, req.user.id, req.path, statusCode, JSON.stringify(body)]
    );
  } catch (err) {
    console.error('Failed to save idempotency response:', err);
  }
}
