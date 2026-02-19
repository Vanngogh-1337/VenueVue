import jwt from 'jsonwebtoken';
import type { Request, Response, NextFunction } from 'express';

if (!process.env.JWT_SECRET) {
  console.warn('[MobileAuth] JWT_SECRET not set — mobile token auth will be unavailable');
}

const JWT_SECRET = process.env.JWT_SECRET || '';
const JWT_EXPIRY = '30d';

export function signToken(userId: number): string {
  return jwt.sign({ userId }, JWT_SECRET, { expiresIn: JWT_EXPIRY });
}

export function verifyToken(token: string): { userId: number } | null {
  try {
    return jwt.verify(token, JWT_SECRET) as { userId: number };
  } catch {
    return null;
  }
}

export function mobileAuthMiddleware(req: Request, _res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith('Bearer ')) {
    const token = authHeader.substring(7);
    const payload = verifyToken(token);
    if (payload) {
      (req as any).session = (req as any).session || {};
      (req as any).session.userId = payload.userId;
    }
  }
  next();
}
