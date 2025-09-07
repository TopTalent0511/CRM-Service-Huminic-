import { VinSolutionsService } from '../../src/services/VinSolutionsService';
import { VinSolutionsLead, VinSolutionsCustomer } from '../../src/types';
import { RetryUtil } from '../../src/utils/retry';
import { VinSolutionsApiError } from '../../src/utils/errors';
import axios from 'axios';

// Mock axios
jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

// Mock RetryUtil
jest.mock('../../src/utils/retry', () => ({
  RetryUtil: {
    executeWithRetry: jest.fn(),
  },
}));

const mockRetryUtil = RetryUtil as jest.Mocked<typeof RetryUtil>;

describe('VinSolutionsService', () => {
  let service: VinSolutionsService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new VinSolutionsService();
  });

  describe('createLead', () => {
    it('should create a lead successfully', async () => {
      const leadData: VinSolutionsLead = {
        firstName: 'John',
        lastName: 'Doe',
        email: 'john.doe@example.com',
        phone: '+1234567890',
        dealerId: 'dealer-123'
      };

      const mockResponse = {
        success: true,
        data: {
          id: 'vs-lead-123',
          ...leadData,
          createdAt: '2023-01-01T00:00:00Z',
          updatedAt: '2023-01-01T00:00:00Z'
        }
      };

      mockRetryUtil.executeWithRetry.mockResolvedValueOnce(mockResponse.data);

      const result = await service.createLead(leadData);

      expect(mockRetryUtil.executeWithRetry).toHaveBeenCalledWith(
        expect.any(Function)
      );

      expect(result).toEqual(mockResponse.data);
    });

    it('should handle API errors', async () => {
      const leadData: VinSolutionsLead = {
        firstName: 'John',
        lastName: 'Doe',
        email: 'john.doe@example.com',
        phone: '+1234567890',
        dealerId: 'dealer-123'
      };

      const mockError = new VinSolutionsApiError('API Error', 400, { code: 'VALIDATION_ERROR' });
      mockRetryUtil.executeWithRetry.mockRejectedValueOnce(mockError);

      await expect(service.createLead(leadData)).rejects.toThrow(VinSolutionsApiError);
    });
  });

  describe('updateLead', () => {
    it('should update a lead successfully', async () => {
      const leadId = 'vs-lead-123';
      const updateData: Partial<VinSolutionsLead> = {
        firstName: 'Jane',
        status: 'contacted'
      };

      const mockResponse = {
        success: true,
        data: {
          id: leadId,
          firstName: 'Jane',
          lastName: 'Doe',
          email: 'john.doe@example.com',
          phone: '+1234567890',
          status: 'contacted',
          dealerId: 'dealer-123',
          createdAt: '2023-01-01T00:00:00Z',
          updatedAt: '2023-01-01T00:00:00Z'
        }
      };

      mockRetryUtil.executeWithRetry.mockResolvedValueOnce(mockResponse.data);

      const result = await service.updateLead(leadId, updateData);

      expect(mockRetryUtil.executeWithRetry).toHaveBeenCalledWith(
        expect.any(Function)
      );

      expect(result).toEqual(mockResponse.data);
    });

    it('should handle 404 errors', async () => {
      const leadId = 'non-existent';
      const updateData: Partial<VinSolutionsLead> = { firstName: 'Jane' };

      const mockError = new VinSolutionsApiError('Lead not found', 404);
      mockRetryUtil.executeWithRetry.mockRejectedValueOnce(mockError);

      await expect(service.updateLead(leadId, updateData)).rejects.toThrow(VinSolutionsApiError);
    });
  });

  describe('getLead', () => {
    it('should get a lead successfully', async () => {
      const leadId = 'vs-lead-123';
      const mockResponse = {
        success: true,
        data: {
          id: leadId,
          firstName: 'John',
          lastName: 'Doe',
          email: 'john.doe@example.com',
          phone: '+1234567890',
          dealerId: 'dealer-123',
          createdAt: '2023-01-01T00:00:00Z',
          updatedAt: '2023-01-01T00:00:00Z'
        }
      };

      mockRetryUtil.executeWithRetry.mockResolvedValueOnce(mockResponse.data);

      const result = await service.getLead(leadId);

      expect(mockRetryUtil.executeWithRetry).toHaveBeenCalledWith(
        expect.any(Function)
      );

      expect(result).toEqual(mockResponse.data);
    });
  });

  describe('createCustomer', () => {
    it('should create a customer successfully', async () => {
      const customerData: VinSolutionsCustomer = {
        firstName: 'John',
        lastName: 'Doe',
        email: 'john.doe@example.com',
        phone: '+1234567890',
        dealerId: 'dealer-123',
        address: {
          street: '123 Main St',
          city: 'Anytown',
          state: 'CA',
          zipCode: '12345'
        }
      };

      const mockResponse = {
        success: true,
        data: {
          id: 'vs-customer-123',
          ...customerData,
          createdAt: '2023-01-01T00:00:00Z',
          updatedAt: '2023-01-01T00:00:00Z'
        }
      };

      mockRetryUtil.executeWithRetry.mockResolvedValueOnce(mockResponse.data);

      const result = await service.createCustomer(customerData);

      expect(mockRetryUtil.executeWithRetry).toHaveBeenCalledWith(
        expect.any(Function)
      );

      expect(result).toEqual(mockResponse.data);
    });
  });

  describe('getCustomer', () => {
    it('should get a customer successfully', async () => {
      const customerId = 'vs-customer-123';
      const mockResponse = {
        success: true,
        data: {
          id: customerId,
          firstName: 'John',
          lastName: 'Doe',
          email: 'john.doe@example.com',
          phone: '+1234567890',
          dealerId: 'dealer-123',
          address: {
            street: '123 Main St',
            city: 'Anytown',
            state: 'CA',
            zipCode: '12345'
          },
          createdAt: '2023-01-01T00:00:00Z',
          updatedAt: '2023-01-01T00:00:00Z'
        }
      };

      mockRetryUtil.executeWithRetry.mockResolvedValueOnce(mockResponse.data);

      const result = await service.getCustomer(customerId);

      expect(mockRetryUtil.executeWithRetry).toHaveBeenCalledWith(
        expect.any(Function)
      );

      expect(result).toEqual(mockResponse.data);
    });
  });

  describe('testConnection', () => {
    it('should return true for successful connection', async () => {
      mockedAxios.create.mockReturnValue({
        get: jest.fn().mockResolvedValue({ status: 200 })
      } as any);

      const result = await service.testConnection();

      expect(result).toBe(true);
    });

    it('should return false for failed connection', async () => {
      mockedAxios.create.mockReturnValue({
        get: jest.fn().mockRejectedValue(new Error('Connection failed'))
      } as any);

      const result = await service.testConnection();

      expect(result).toBe(false);
    });
  });
});
