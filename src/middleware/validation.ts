import { Request, Response, NextFunction } from 'express';
import Joi from 'joi';
import { ValidationError } from '../utils/errors';
import logger from '../utils/logger';

export const validateRequest = (schema: {
  body?: Joi.ObjectSchema;
  query?: Joi.ObjectSchema;
  params?: Joi.ObjectSchema;
}) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const errors: string[] = [];

    // Validate request body
    if (schema.body) {
      const { error } = schema.body.validate(req.body, { abortEarly: false });
      if (error) {
        errors.push(...error.details.map(detail => detail.message));
      }
    }

    // Validate query parameters
    if (schema.query) {
      const { error } = schema.query.validate(req.query, { abortEarly: false });
      if (error) {
        errors.push(...error.details.map(detail => detail.message));
      }
    }

    // Validate route parameters
    if (schema.params) {
      const { error } = schema.params.validate(req.params, { abortEarly: false });
      if (error) {
        errors.push(...error.details.map(detail => detail.message));
      }
    }

    if (errors.length > 0) {
      logger.warn('Validation failed', {
        errors,
        path: req.path,
        method: req.method,
        tenantId: req.tenant?.tenantId
      });
      throw new ValidationError('Validation failed', errors);
    }

    next();
  };
};

// Common validation schemas
const baseSchemas = {
  // UUID validation
  uuid: Joi.string().uuid().required(),
  uuidOptional: Joi.string().uuid().optional(),

  // Email validation
  email: Joi.string().email().required(),
  emailOptional: Joi.string().email().optional(),

  // Phone validation (basic)
  phone: Joi.string().pattern(/^[\+]?[1-9][\d]{0,15}$/).required(),
  phoneOptional: Joi.string().pattern(/^[\+]?[1-9][\d]{0,15}$/).optional(),

  // Name validation
  name: Joi.string().min(1).max(255).required(),
  nameOptional: Joi.string().min(1).max(255).optional(),

  // Address validation
  address: Joi.object({
    street: Joi.string().min(1).max(255).required(),
    city: Joi.string().min(1).max(100).required(),
    state: Joi.string().min(1).max(50).required(),
    zipCode: Joi.string().min(1).max(20).required(),
    country: Joi.string().min(1).max(50).optional()
  }).optional(),

  // Pagination
  pagination: {
    limit: Joi.number().integer().min(1).max(100).default(50),
    offset: Joi.number().integer().min(0).default(0)
  }
};

export const schemas = {
  ...baseSchemas,

  // Lead schemas
  createLead: Joi.object({
    firstName: baseSchemas.name,
    lastName: baseSchemas.name,
    email: baseSchemas.email,
    phone: baseSchemas.phone,
    source: Joi.string().max(255).optional(),
    status: Joi.string().max(100).optional(),
    customFields: Joi.object().optional()
  }),

  updateLead: Joi.object({
    firstName: baseSchemas.nameOptional,
    lastName: baseSchemas.nameOptional,
    email: baseSchemas.emailOptional,
    phone: baseSchemas.phoneOptional,
    source: Joi.string().max(255).optional(),
    status: Joi.string().max(100).optional(),
    customFields: Joi.object().optional()
  }).min(1), // At least one field must be provided

  // Customer schemas
  createCustomer: Joi.object({
    firstName: baseSchemas.name,
    lastName: baseSchemas.name,
    email: baseSchemas.email,
    phone: baseSchemas.phone,
    address: baseSchemas.address,
    customFields: Joi.object().optional()
  }),

  updateCustomer: Joi.object({
    firstName: baseSchemas.nameOptional,
    lastName: baseSchemas.nameOptional,
    email: baseSchemas.emailOptional,
    phone: baseSchemas.phoneOptional,
    address: baseSchemas.address,
    customFields: Joi.object().optional()
  }).min(1), // At least one field must be provided

  // Common parameter schemas
  idParam: Joi.object({
    id: baseSchemas.uuid
  }),

  // Query schemas
  listQuery: Joi.object({
    limit: baseSchemas.pagination.limit,
    offset: baseSchemas.pagination.offset
  })
};

export const sanitizeInput = (req: Request, res: Response, next: NextFunction): void => {
  // Sanitize string inputs to prevent XSS
  const sanitizeString = (str: string): string => {
    return str.trim().replace(/[<>]/g, '');
  };

  const sanitizeObject = (obj: any): any => {
    if (typeof obj === 'string') {
      return sanitizeString(obj);
    }
    
    if (Array.isArray(obj)) {
      return obj.map(sanitizeObject);
    }
    
    if (obj && typeof obj === 'object') {
      const sanitized: any = {};
      for (const [key, value] of Object.entries(obj)) {
        sanitized[key] = sanitizeObject(value);
      }
      return sanitized;
    }
    
    return obj;
  };

  // Sanitize request body
  if (req.body && typeof req.body === 'object') {
    req.body = sanitizeObject(req.body);
  }

  // Sanitize query parameters
  if (req.query && typeof req.query === 'object') {
    req.query = sanitizeObject(req.query);
  }

  next();
};
