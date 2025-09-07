export interface VinSolutionsLead {
  id?: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  source?: string;
  status?: string;
  dealerId: string;
  createdAt?: string;
  updatedAt?: string;
  customFields?: Record<string, any>;
}

export interface VinSolutionsCustomer {
  id?: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  address?: {
    street: string;
    city: string;
    state: string;
    zipCode: string;
    country?: string;
  };
  dealerId: string;
  createdAt?: string;
  updatedAt?: string;
  customFields?: Record<string, any>;
}

export interface VinSolutionsApiResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: any;
  };
  pagination?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface VinSolutionsApiError {
  code: string;
  message: string;
  details?: any;
  statusCode?: number;
}

export interface Lead {
  id: string;
  vinSolutionsId?: string;
  tenantId: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  source?: string;
  status?: string;
  createdAt: Date;
  updatedAt: Date;
  rawData?: any;
}

export interface Customer {
  id: string;
  vinSolutionsId?: string;
  tenantId: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  address?: {
    street: string;
    city: string;
    state: string;
    zipCode: string;
    country?: string;
  };
  createdAt: Date;
  updatedAt: Date;
  rawData?: any;
}

export interface CreateLeadRequest {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  source?: string;
  status?: string;
  customFields?: Record<string, any>;
}

export interface UpdateLeadRequest {
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  source?: string;
  status?: string;
  customFields?: Record<string, any>;
}

export interface CreateCustomerRequest {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  address?: {
    street: string;
    city: string;
    state: string;
    zipCode: string;
    country?: string;
  };
  customFields?: Record<string, any>;
}

export interface UpdateCustomerRequest {
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  address?: {
    street: string;
    city: string;
    state: string;
    zipCode: string;
    country?: string;
  };
  customFields?: Record<string, any>;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: any;
  };
  meta?: {
    timestamp: string;
    requestId: string;
    tenantId: string;
  };
}

export interface RetryConfig {
  maxAttempts: number;
  delayMs: number;
  backoffMultiplier: number;
}

export interface VinSolutionsConfig {
  apiUrl: string;
  apiKey: string;
  apiSecret: string;
  dealerId: string;
}

export interface TenantContext {
  tenantId: string;
  userId?: string;
  permissions?: string[];
}
