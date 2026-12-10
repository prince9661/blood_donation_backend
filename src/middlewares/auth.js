import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { ForbiddenError, UnauthorizedError } from '../utils/ApiError.js';
import { db } from '../config/database.js';

export async function authenticate(req, _res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedError('Missing or invalid authorization header');
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new UnauthorizedError('Missing access token');
    }

    let decoded;
    try {
      decoded = jwt.verify(token, env.JWT_ACCESS_SECRET);
    } catch {
      throw new UnauthorizedError('Invalid or expired access token');
    }

    const user = await db('users')
      .select('id', 'email', 'name', 'role', 'status', 'email_verified')
      .where({ id: decoded.sub })
      .first();

    if (!user || user.status === 'deleted') {
      throw new UnauthorizedError('Account not found');
    }

    if (user.status === 'suspended' || user.status === 'banned') {
      throw new ForbiddenError(`Account is ${user.status}`);
    }

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

export async function optionalAuth(req, _res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next();
  }
  return authenticate(req, _res, next);
}

export function authorize(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new UnauthorizedError('Authentication required'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(new ForbiddenError('Insufficient permissions for this action'));
    }
    return next();
  };
}

