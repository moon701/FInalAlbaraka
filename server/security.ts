import crypto from 'crypto';
import type { Request, Response, NextFunction } from 'express';
import type { UserRole } from '../src/types/platform.ts';
import { getConfiguredSessionSecret } from './env.ts';

const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSecret(): string {
  return getConfiguredSessionSecret() || EPHEMERAL_SECRET;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export interface TokenPayload {
  uid: number;
  role: UserRole;
  tv?: number;
  exp: number;
}

export function signSessionToken(
  uid: number,
  role: UserRole,
  tokenVersion = 0,
  ttlHours = 12
): string {
  const payload: TokenPayload = {
    uid,
    role,
    tv: tokenVersion,
    exp: Date.now() + ttlHours * 3600 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as TokenPayload;
    if (!parsed || typeof parsed.uid !== 'number' || typeof parsed.exp !== 'number') return null;
    if (parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function signReceiptAccessToken(documentId: number, userId: number, ttlSeconds = 300): string {
  const payload = {
    docId: documentId,
    uid: userId,
    exp: Date.now() + ttlSeconds * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(`receipt:${encoded}`)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyReceiptAccessToken(token: string): { docId: number; uid: number } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(`receipt:${encoded}`)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
      docId: number;
      uid: number;
      exp: number;
    };
    if (parsed.exp < Date.now()) return null;
    return { docId: parsed.docId, uid: parsed.uid };
  } catch {
    return null;
  }
}

export const ROLE_PERMISSIONS: Record<UserRole, string[]> = {
  super_admin: ['*'],
  initiative_manager: [
    'dashboard:view',
    'initiatives:read',
    'initiatives:write',
    'donations:read_scoped',
    'sponsorships:read',
    'reports:view',
    'news:write',
    'volunteers:read',
    'volunteers:write',
    'contacts:read',
    'contacts:write',
  ],
  camp_manager: [
    'dashboard:view',
    'camps:read',
    'camps:write',
    'camp_activities:write',
    'beneficiaries:read',
    'beneficiaries:write',
    'families:read',
    'families:write',
    'guardians:read',
    'guardians:write',
    'guardian_requests:manage',
    'employees:read',
    'employees:camp_write',
    'volunteers:read',
    'reports:view',
  ],
  accountant: [
    'dashboard:view',
    'donations:read',
    'donations:write',
    'donations:verify',
    'verifications:read',
    'verifications:write',
    'sponsorships:read',
    'sponsorships:payments',
    'reports:view',
    'audit:read',
  ],
  data_entry: [
    'dashboard:view',
    'beneficiaries:read',
    'beneficiaries:write',
    'families:read',
    'families:write',
    'guardians:read',
    'guardians:write',
    'guardian_requests:manage',
    'camps:read',
    'volunteers:read',
    'reports:view',
  ],
  guardian: [
    'dashboard:view',
    'guardian:self_family',
    'guardian:self_children',
    'guardian:requests',
  ],
  donor: [
    'portal:donations',
    'portal:receipts_own',
    'portal:profile',
  ],
  sponsor: [
    'portal:sponsorships_own',
    'portal:donations',
    'portal:receipts_own',
    'portal:profile',
  ],
  volunteer: [
    'portal:volunteer_own',
    'portal:profile',
  ],
};

export function hasPermission(role: UserRole, permission: string): boolean {
  const perms = ROLE_PERMISSIONS[role] ?? [];
  return perms.includes('*') || perms.includes(permission);
}

export interface AuthedRequest extends Request {
  auth?: TokenPayload;
}

type AuthUserLookup = (uid: number) => {
  role: UserRole;
  status: 'active' | 'inactive' | 'suspended';
  tokenVersion: number;
} | null;
let authUserLookup: AuthUserLookup | null = null;

export function registerAuthUserLookup(fn: AuthUserLookup): void {
  authUserLookup = fn;
}

export function extractAuth(req: AuthedRequest, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    const token = header.slice(7).trim();
    const verified = verifySessionToken(token);
    if (verified) {
      if (authUserLookup) {
        const liveUser = authUserLookup(verified.uid);
        if (
          liveUser &&
          liveUser.status === 'active' &&
          (verified.tv ?? 0) === liveUser.tokenVersion
        ) {
          // Always sync authoritative role from DB so role changes or deactivations apply immediately
          req.auth = { ...verified, role: liveUser.role };
        }
      } else {
        req.auth = verified;
      }
    }
  }
  next();
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.auth) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  if (authUserLookup) {
    const liveUser = authUserLookup(req.auth.uid);
    if (!liveUser || liveUser.status !== 'active') {
      res.status(403).json({ error: 'Account is inactive or suspended' });
      return;
    }
    if ((req.auth.tv ?? 0) !== liveUser.tokenVersion) {
      res.status(401).json({ error: 'Session expired or revoked. Please sign in again.' });
      return;
    }
    req.auth.role = liveUser.role;
  }
  next();
}

export function requirePermission(permission: string) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    if (!req.auth) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    if (!hasPermission(req.auth.role, permission)) {
      res.status(403).json({ error: 'Insufficient permissions for this operation' });
      return;
    }
    next();
  };
}
