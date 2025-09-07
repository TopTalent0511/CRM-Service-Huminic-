import axios, { AxiosInstance, AxiosResponse } from 'axios';
import config from '../config/environment';
import { 
  VinSolutionsLead, 
  VinSolutionsCustomer, 
  VinSolutionsApiResponse, 
  VinSolutionsApiError,
  VinSolutionsConfig 
} from '../types';
import { RetryUtil } from '../utils/retry';
import { VinSolutionsApiError as VinSolutionsError } from '../utils/errors';
import logger from '../utils/logger';

export class VinSolutionsService {
  private apiClient: AxiosInstance;
  private config: VinSolutionsConfig;

  constructor() {
    this.config = {
      apiUrl: config.vinSolutions.apiUrl,
      apiKey: config.vinSolutions.apiKey,
      apiSecret: config.vinSolutions.apiSecret,
      dealerId: config.vinSolutions.dealerId,
    };

    this.apiClient = axios.create({
      baseURL: this.config.apiUrl,
      timeout: 30000,
      headers: {
        'Content-Type': 'application/vnd.coxauto.v3+json',
        'Accept': 'application/vnd.coxauto.v3+json',
        'x-api-key': this.config.apiKey,
      },
    });

    this.setupInterceptors();
  }

  private setupInterceptors(): void {
    // Request interceptor
    this.apiClient.interceptors.request.use(
      (config) => {
        logger.debug('Making request to Vin Solutions API', {
          method: config.method,
          url: config.url,
          dealerId: this.config.dealerId
        });
        return config;
      },
      (error) => {
        logger.error('Request interceptor error', error);
        return Promise.reject(error);
      }
    );

    // Response interceptor
    this.apiClient.interceptors.response.use(
      (response: AxiosResponse) => {
        logger.debug('Received response from Vin Solutions API', {
          status: response.status,
          url: response.config.url
        });
        return response;
      },
      (error) => {
        logger.error('Response interceptor error', {
          status: error.response?.status,
          message: error.message,
          url: error.config?.url
        });
        return Promise.reject(error);
      }
    );
  }

  async createLead(leadData: VinSolutionsLead): Promise<VinSolutionsLead> {
    return RetryUtil.executeWithRetry(async () => {
      try {
        const response = await this.apiClient.post<VinSolutionsApiResponse<VinSolutionsLead>>(
          '/api/v1/leads',
          {
            ...leadData,
            dealerId: this.config.dealerId,
          }
        );

        if (!response.data.success) {
          throw new VinSolutionsError(
            response.data.error?.message || 'Failed to create lead',
            response.status,
            response.data.error
          );
        }

        logger.info('Lead created successfully in Vin Solutions', {
          leadId: response.data.data?.id,
          dealerId: this.config.dealerId
        });

        return response.data.data!;
      } catch (error) {
        if (axios.isAxiosError(error)) {
          const statusCode = error.response?.status || 500;
          const errorMessage = error.response?.data?.error?.message || error.message;
          
          throw new VinSolutionsError(
            `Failed to create lead: ${errorMessage}`,
            statusCode,
            error.response?.data
          );
        }
        throw error;
      }
    });
  }

  async updateLead(leadId: string, leadData: Partial<VinSolutionsLead>): Promise<VinSolutionsLead> {
    return RetryUtil.executeWithRetry(async () => {
      try {
        const response = await this.apiClient.put<VinSolutionsApiResponse<VinSolutionsLead>>(
          `/api/v1/leads/${leadId}`,
          {
            ...leadData,
            dealerId: this.config.dealerId,
          }
        );

        if (!response.data.success) {
          throw new VinSolutionsError(
            response.data.error?.message || 'Failed to update lead',
            response.status,
            response.data.error
          );
        }

        logger.info('Lead updated successfully in Vin Solutions', {
          leadId,
          dealerId: this.config.dealerId
        });

        return response.data.data!;
      } catch (error) {
        if (axios.isAxiosError(error)) {
          const statusCode = error.response?.status || 500;
          const errorMessage = error.response?.data?.error?.message || error.message;
          
          if (statusCode === 404) {
            throw new VinSolutionsError(
              `Lead with ID ${leadId} not found`,
              404,
              error.response?.data
            );
          }
          
          throw new VinSolutionsError(
            `Failed to update lead: ${errorMessage}`,
            statusCode,
            error.response?.data
          );
        }
        throw error;
      }
    });
  }

  async getLead(leadId: string): Promise<VinSolutionsLead> {
    return RetryUtil.executeWithRetry(async () => {
      try {
        const response = await this.apiClient.get<VinSolutionsApiResponse<VinSolutionsLead>>(
          `/api/v1/leads/${leadId}`
        );

        if (!response.data.success) {
          throw new VinSolutionsError(
            response.data.error?.message || 'Failed to get lead',
            response.status,
            response.data.error
          );
        }

        logger.debug('Lead retrieved successfully from Vin Solutions', {
          leadId,
          dealerId: this.config.dealerId
        });

        return response.data.data!;
      } catch (error) {
        if (axios.isAxiosError(error)) {
          const statusCode = error.response?.status || 500;
          const errorMessage = error.response?.data?.error?.message || error.message;
          
          if (statusCode === 404) {
            throw new VinSolutionsError(
              `Lead with ID ${leadId} not found`,
              404,
              error.response?.data
            );
          }
          
          throw new VinSolutionsError(
            `Failed to get lead: ${errorMessage}`,
            statusCode,
            error.response?.data
          );
        }
        throw error;
      }
    });
  }

  async createCustomer(customerData: VinSolutionsCustomer): Promise<VinSolutionsCustomer> {
    return RetryUtil.executeWithRetry(async () => {
      try {
        const response = await this.apiClient.post<VinSolutionsApiResponse<VinSolutionsCustomer>>(
          '/api/v1/customers',
          {
            ...customerData,
            dealerId: this.config.dealerId,
          }
        );

        if (!response.data.success) {
          throw new VinSolutionsError(
            response.data.error?.message || 'Failed to create customer',
            response.status,
            response.data.error
          );
        }

        logger.info('Customer created successfully in Vin Solutions', {
          customerId: response.data.data?.id,
          dealerId: this.config.dealerId
        });

        return response.data.data!;
      } catch (error) {
        if (axios.isAxiosError(error)) {
          const statusCode = error.response?.status || 500;
          const errorMessage = error.response?.data?.error?.message || error.message;
          
          throw new VinSolutionsError(
            `Failed to create customer: ${errorMessage}`,
            statusCode,
            error.response?.data
          );
        }
        throw error;
      }
    });
  }

  async getCustomer(customerId: string): Promise<VinSolutionsCustomer> {
    return RetryUtil.executeWithRetry(async () => {
      try {
        const response = await this.apiClient.get<VinSolutionsApiResponse<VinSolutionsCustomer>>(
          `/api/v1/customers/${customerId}`
        );

        if (!response.data.success) {
          throw new VinSolutionsError(
            response.data.error?.message || 'Failed to get customer',
            response.status,
            response.data.error
          );
        }

        logger.debug('Customer retrieved successfully from Vin Solutions', {
          customerId,
          dealerId: this.config.dealerId
        });

        return response.data.data!;
      } catch (error) {
        if (axios.isAxiosError(error)) {
          const statusCode = error.response?.status || 500;
          const errorMessage = error.response?.data?.error?.message || error.message;
          
          if (statusCode === 404) {
            throw new VinSolutionsError(
              `Customer with ID ${customerId} not found`,
              404,
              error.response?.data
            );
          }
          
          throw new VinSolutionsError(
            `Failed to get customer: ${errorMessage}`,
            statusCode,
            error.response?.data
          );
        }
        throw error;
      }
    });
  }

  async updateCustomer(customerId: string, customerData: Partial<VinSolutionsCustomer>): Promise<VinSolutionsCustomer> {
    return RetryUtil.executeWithRetry(async () => {
      try {
        const response = await this.apiClient.put<VinSolutionsApiResponse<VinSolutionsCustomer>>(
          `/api/v1/customers/${customerId}`,
          {
            ...customerData,
            dealerId: this.config.dealerId,
          }
        );

        if (!response.data.success) {
          throw new VinSolutionsError(
            response.data.error?.message || 'Failed to update customer',
            response.status,
            response.data.error
          );
        }

        logger.info('Customer updated successfully in Vin Solutions', {
          customerId,
          dealerId: this.config.dealerId
        });

        return response.data.data!;
      } catch (error) {
        if (axios.isAxiosError(error)) {
          const statusCode = error.response?.status || 500;
          const errorMessage = error.response?.data?.error?.message || error.message;
          
          if (statusCode === 404) {
            throw new VinSolutionsError(
              `Customer with ID ${customerId} not found`,
              404,
              error.response?.data
            );
          }
          
          throw new VinSolutionsError(
            `Failed to update customer: ${errorMessage}`,
            statusCode,
            error.response?.data
          );
        }
        throw error;
      }
    });
  }

  async testConnection(): Promise<boolean> {
    try {
      const response = await this.apiClient.get('/api/v1/health');
      return response.status === 200;
    } catch (error) {
      logger.error('Vin Solutions API connection test failed', error);
      return false;
    }
  }
}

export default new VinSolutionsService();
