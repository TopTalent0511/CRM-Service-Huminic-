import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import config from '../config/environment';
import { TenantContext } from '../types';
import { AuthenticationError, AuthorizationError } from '../utils/errors';
import logger from '../utils/logger';

// Extend Express Request interface to include tenant context
declare global {
  namespace Express {
    interface Request {
      tenant?: TenantContext;
    }
  }
}

export interface JwtPayload {
  tenantId: string;
  userId?: string;
  permissions?: string[];
  iat?: number;
  exp?: number;
}

export const authenticateToken = (req: Request, res: Response, next: NextFunction): void => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

  if (!token) {
    logger.warn('Authentication failed: No token provided', {
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      path: req.path
    });
    throw new AuthenticationError('Access token required');
  }

  try {
    const decoded = jwt.verify(token, config.jwt.secret) as JwtPayload;
    
    // Validate required fields
    if (!decoded.tenantId) {
      throw new AuthenticationError('Invalid token: missing tenant ID');
    }

    // Set tenant context
    req.tenant = {
      tenantId: decoded.tenantId,
      userId: decoded.userId,
      permissions: decoded.permissions || []
    };

    logger.debug('Token authenticated successfully', {
      tenantId: decoded.tenantId,
      userId: decoded.userId,
      path: req.path
    });

    next();
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      logger.warn('Authentication failed: Invalid token', {
        error: error.message,
        ip: req.ip,
        path: req.path
      });
      throw new AuthenticationError('Invalid or expired token');
    }
    
    if (error instanceof jwt.TokenExpiredError) {
      logger.warn('Authentication failed: Token expired', {
        ip: req.ip,
        path: req.path
      });
      throw new AuthenticationError('Token expired');
    }

    throw error;
  }
};

export const requirePermission = (permission: string) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.tenant) {
      throw new AuthenticationError('Authentication required');
    }

    if (!req.tenant.permissions || !req.tenant.permissions.includes(permission)) {
      logger.warn('Authorization failed: Insufficient permissions', {
        tenantId: req.tenant.tenantId,
        userId: req.tenant.userId,
        requiredPermission: permission,
        userPermissions: req.tenant.permissions,
        path: req.path
      });
      throw new AuthorizationError(`Permission '${permission}' required`);
    }

    next();
  };
};

export const requireAnyPermission = (permissions: string[]) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.tenant) {
      throw new AuthenticationError('Authentication required');
    }

    if (!req.tenant.permissions || !permissions.some(p => req.tenant!.permissions!.includes(p))) {
      logger.warn('Authorization failed: Insufficient permissions', {
        tenantId: req.tenant.tenantId,
        userId: req.tenant.userId,
        requiredPermissions: permissions,
        userPermissions: req.tenant.permissions,
        path: req.path
      });
      throw new AuthorizationError(`One of the following permissions required: ${permissions.join(', ')}`);
    }

    next();
  };
};

export const optionalAuth = (req: Request, res: Response, next: NextFunction): void => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    // No token provided, continue without authentication
    next();
    return;
  }

  try {
    const decoded = jwt.verify(token, config.jwt.secret) as JwtPayload;
    
    if (decoded.tenantId) {
      req.tenant = {
        tenantId: decoded.tenantId,
        userId: decoded.userId,
        permissions: decoded.permissions || []
      };
    }

    next();
  } catch (error) {
    // Invalid token, but continue without authentication for optional auth
    logger.debug('Optional authentication failed, continuing without auth', {
      error: error instanceof Error ? error.message : 'Unknown error',
      path: req.path
    });
    next();
  }
};
