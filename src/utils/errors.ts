export class CrmServiceError extends Error {
  public readonly code: string;
  public readonly statusCode: number;
  public readonly details?: any;

  constructor(message: string, code: string, statusCode: number = 500, details?: any) {
    super(message);
    this.name = 'CrmServiceError';
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
  }
}

export class VinSolutionsApiError extends CrmServiceError {
  constructor(message: string, statusCode: number = 500, details?: any) {
    super(message, 'VIN_SOLUTIONS_API_ERROR', statusCode, details);
    this.name = 'VinSolutionsApiError';
  }
}

export class ValidationError extends CrmServiceError {
  constructor(message: string, details?: any) {
    super(message, 'VALIDATION_ERROR', 400, details);
    this.name = 'ValidationError';
  }
}

export class NotFoundError extends CrmServiceError {
  constructor(resource: string, id: string) {
    super(`${resource} with ID ${id} not found`, 'NOT_FOUND', 404);
    this.name = 'NotFoundError';
  }
}

export class TenantError extends CrmServiceError {
  constructor(message: string, details?: any) {
    super(message, 'TENANT_ERROR', 403, details);
    this.name = 'TenantError';
  }
}

export class DatabaseError extends CrmServiceError {
  constructor(message: string, details?: any) {
    super(message, 'DATABASE_ERROR', 500, details);
    this.name = 'DatabaseError';
  }
}

export class AuthenticationError extends CrmServiceError {
  constructor(message: string = 'Authentication failed') {
    super(message, 'AUTHENTICATION_ERROR', 401);
    this.name = 'AuthenticationError';
  }
}

export class AuthorizationError extends CrmServiceError {
  constructor(message: string = 'Insufficient permissions') {
    super(message, 'AUTHORIZATION_ERROR', 403);
    this.name = 'AuthorizationError';
  }
}

export class RateLimitError extends CrmServiceError {
  constructor(message: string = 'Rate limit exceeded') {
    super(message, 'RATE_LIMIT_ERROR', 429);
    this.name = 'RateLimitError';
  }
}

export class ConfigurationError extends CrmServiceError {
  constructor(message: string, details?: any) {
    super(message, 'CONFIGURATION_ERROR', 500, details);
    this.name = 'ConfigurationError';
  }
}
