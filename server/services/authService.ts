import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { getAdminEnvPassword } from '../config/env';
import { getRepository } from '../db/getRepository';

export type AuthRole = 'ADMIN' | 'OPERATOR' | 'VIEWER';

export interface AuthenticatedUser {
  id: number;
  username: string;
  fullName: string;
  role: AuthRole;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

const TOKEN_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

const TOKEN_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hexHash] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hexHash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function issueSessionToken(user: AuthenticatedUser): string {
  const payload = {
    id: user.id,
    username: user.username,
    fullName: user.fullName,
    role: user.role,
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', TOKEN_SECRET)
    .update(body)
    .digest('base64url');
  return `${body}.${sig}`;
}

export function verifySessionToken(token: string): AuthenticatedUser | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expected = crypto
    .createHmac('sha256', TOKEN_SECRET)
    .update(body)
    .digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as {
      id: number;
      username: string;
      fullName: string;
      role: AuthRole;
      exp: number;
    };
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    if (!parsed.username || !parsed.role) return null;
    return {
      id: parsed.id,
      username: parsed.username,
      fullName: parsed.fullName,
      role: parsed.role,
    };
  } catch {
    return null;
  }
}

export async function getAuthBootstrapStatus(): Promise<{
  envAdminConfigured: boolean;
  adminAccountExists: boolean;
  needsSetup: boolean;
}> {
  const envAdminConfigured = Boolean(getAdminEnvPassword());
  const adminCount = await getRepository().countActiveAdmins();
  const adminAccountExists = adminCount > 0;
  return {
    envAdminConfigured,
    adminAccountExists,
    needsSetup: !envAdminConfigured && !adminAccountExists,
  };
}

export function attachAuthUser(req: Request, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    const token = header.slice('Bearer '.length).trim();
    const user = verifySessionToken(token);
    if (user) {
      req.user = user;
    }
  }
  next();
}

export function requireAuth(roles?: AuthRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        error: 'Authentication required. Please sign in to perform this action.',
      });
      return;
    }
    if (roles && !roles.includes(req.user.role)) {
      res.status(403).json({
        error: `Insufficient permissions. Requires one of: ${roles.join(', ')}.`,
      });
      return;
    }
    next();
  };
}
