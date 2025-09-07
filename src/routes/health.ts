import { Router, Request, Response } from 'express';
import vinSolutionsService from '../services/VinSolutionsService';
import database from '../config/database';
import { asyncHandler } from '../middleware/errorHandler';
import { ApiResponse } from '../types';
import logger from '../utils/logger';

const router = Router();

// GET /health - Health check endpoint
router.get('/', asyncHandler(async (req: Request, res: Response) => {
  const healthCheck = {
    status: 'healthy',
    timestamp: new Date().toISOString(),
    service: 'crm-service',
    version: process.env.npm_package_version || '1.0.0',
    uptime: process.uptime(),
    checks: {
      database: 'unknown',
      vinSolutionsApi: 'unknown'
    }
  };

  try {
    // Test database connection
    await database.query('SELECT 1');
    healthCheck.checks.database = 'healthy';
  } catch (error) {
    healthCheck.checks.database = 'unhealthy';
    healthCheck.status = 'unhealthy';
    logger.error('Database health check failed', error);
  }

  try {
    // Test Vin Solutions API connection
    const isConnected = await vinSolutionsService.testConnection();
    healthCheck.checks.vinSolutionsApi = isConnected ? 'healthy' : 'unhealthy';
    
    if (!isConnected) {
      healthCheck.status = 'degraded';
    }
  } catch (error) {
    healthCheck.checks.vinSolutionsApi = 'unhealthy';
    healthCheck.status = 'degraded';
    logger.error('Vin Solutions API health check failed', error);
  }

  const response: ApiResponse<typeof healthCheck> = {
    success: healthCheck.status === 'healthy',
    data: healthCheck,
    meta: {
      timestamp: new Date().toISOString(),
      requestId: req.headers['x-request-id'] as string || 'unknown',
      tenantId: 'system'
    }
  };

  const statusCode = healthCheck.status === 'healthy' ? 200 : 
                     healthCheck.status === 'degraded' ? 200 : 503;

  res.status(statusCode).json(response);
}));

// GET /health/ready - Readiness check
router.get('/ready', asyncHandler(async (req: Request, res: Response) => {
  const readinessCheck = {
    status: 'ready',
    timestamp: new Date().toISOString(),
    service: 'crm-service',
    checks: {
      database: 'unknown',
      vinSolutionsApi: 'unknown'
    }
  };

  let isReady = true;

  try {
    // Test database connection
    await database.query('SELECT 1');
    readinessCheck.checks.database = 'ready';
  } catch (error) {
    readinessCheck.checks.database = 'not_ready';
    isReady = false;
    logger.error('Database readiness check failed', error);
  }

  try {
    // Test Vin Solutions API connection
    const isConnected = await vinSolutionsService.testConnection();
    readinessCheck.checks.vinSolutionsApi = isConnected ? 'ready' : 'not_ready';
    
    if (!isConnected) {
      isReady = false;
    }
  } catch (error) {
    readinessCheck.checks.vinSolutionsApi = 'not_ready';
    isReady = false;
    logger.error('Vin Solutions API readiness check failed', error);
  }

  readinessCheck.status = isReady ? 'ready' : 'not_ready';

  const response: ApiResponse<typeof readinessCheck> = {
    success: isReady,
    data: readinessCheck,
    meta: {
      timestamp: new Date().toISOString(),
      requestId: req.headers['x-request-id'] as string || 'unknown',
      tenantId: 'system'
    }
  };

  res.status(isReady ? 200 : 503).json(response);
}));

// GET /health/live - Liveness check
router.get('/live', asyncHandler(async (req: Request, res: Response) => {
  const livenessCheck = {
    status: 'alive',
    timestamp: new Date().toISOString(),
    service: 'crm-service',
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    pid: process.pid
  };

  const response: ApiResponse<typeof livenessCheck> = {
    success: true,
    data: livenessCheck,
    meta: {
      timestamp: new Date().toISOString(),
      requestId: req.headers['x-request-id'] as string || 'unknown',
      tenantId: 'system'
    }
  };

  res.json(response);
}));

export default router;
