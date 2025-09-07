import request from 'supertest';
import express from 'express';
import leadsRoutes from '../../src/routes/leads';
import { LeadModel } from '../../src/models/Lead';
import vinSolutionsService from '../../src/services/VinSolutionsService';
import database from '../../src/config/database';
import { authenticateToken, requirePermission } from '../../src/middleware/auth';
import { errorHandler } from '../../src/middleware/errorHandler';

// Mock dependencies
jest.mock('../../src/models/Lead');
jest.mock('../../src/services/VinSolutionsService');
jest.mock('../../src/config/database');
jest.mock('../../src/middleware/auth');

const mockLeadModel = LeadModel as jest.MockedClass<typeof LeadModel>;
const mockVinSolutionsService = vinSolutionsService as jest.Mocked<typeof vinSolutionsService>;
const mockDatabase = database as jest.Mocked<typeof database>;
const mockAuthenticateToken = authenticateToken as jest.MockedFunction<typeof authenticateToken>;
const mockRequirePermission = requirePermission as jest.MockedFunction<typeof requirePermission>;

describe('Leads Routes', () => {
  let app: express.Application;

  beforeEach(() => {
    jest.clearAllMocks();
    
    // Create Express app
    app = express();
    app.use(express.json());
    
    // Mock authentication middleware
    mockAuthenticateToken.mockImplementation((req, res, next) => {
      req.tenant = {
        tenantId: 'test-tenant-123',
        userId: 'test-user-123',
        permissions: ['crm:leads:create', 'crm:leads:read', 'crm:leads:update', 'crm:leads:delete']
      };
      next();
    });

    mockRequirePermission.mockImplementation(() => (req, res, next) => next());

    app.use('/crm/leads', leadsRoutes);
    app.use(errorHandler);
  });

  describe('POST /crm/leads', () => {
    it('should create a new lead successfully', async () => {
      const leadData = {
        firstName: 'John',
        lastName: 'Doe',
        email: 'john.doe@example.com',
        phone: '+1234567890',
        source: 'website',
        status: 'new'
      };

      const mockLead = {
        id: 'lead-123',
        vinSolutionsId: null,
        tenantId: 'test-tenant-123',
        firstName: 'John',
        lastName: 'Doe',
        email: 'john.doe@example.com',
        phone: '+1234567890',
        source: 'website',
        status: 'new',
        createdAt: new Date(),
        updatedAt: new Date(),
        rawData: null
      };

      const mockVinSolutionsLead = {
        id: 'vs-lead-123',
        firstName: 'John',
        lastName: 'Doe',
        email: 'john.doe@example.com',
        phone: '+1234567890',
        source: 'website',
        status: 'new',
        dealerId: 'dealer-123',
        createdAt: '2023-01-01T00:00:00Z',
        updatedAt: '2023-01-01T00:00:00Z'
      };

      // Mock LeadModel methods
      const mockLeadModelInstance = {
        list: jest.fn().mockResolvedValue([]),
        create: jest.fn().mockResolvedValue(mockLead),
        updateVinSolutionsId: jest.fn().mockResolvedValue(mockLead)
      };
      mockLeadModel.mockImplementation(() => mockLeadModelInstance as any);

      // Mock VinSolutionsService
      mockVinSolutionsService.createLead.mockResolvedValue(mockVinSolutionsLead);
      mockVinSolutionsService['config'] = { dealerId: 'dealer-123' } as any;

      // Mock database
      mockDatabase.createTenantSchema.mockResolvedValue();

      const response = await request(app)
        .post('/crm/leads')
        .send(leadData)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.firstName).toBe('John');
      expect(response.body.data.lastName).toBe('Doe');
      expect(response.body.meta.tenantId).toBe('test-tenant-123');
    });

    it('should update existing lead when email matches', async () => {
      const leadData = {
        firstName: 'John',
        lastName: 'Doe',
        email: 'john.doe@example.com',
        phone: '+1234567890',
        source: 'website',
        status: 'new'
      };

      const existingLead = {
        id: 'existing-lead-123',
        vinSolutionsId: null,
        tenantId: 'test-tenant-123',
        firstName: 'John',
        lastName: 'Doe',
        email: 'john.doe@example.com',
        phone: '+1234567890',
        source: 'website',
        status: 'new',
        createdAt: new Date(),
        updatedAt: new Date(),
        rawData: null
      };

      const updatedLead = {
        ...existingLead,
        firstName: 'John',
        lastName: 'Doe',
        phone: '+1234567890',
        source: 'website',
        status: 'new'
      };

      // Mock LeadModel methods
      const mockLeadModelInstance = {
        list: jest.fn().mockResolvedValue([existingLead]),
        update: jest.fn().mockResolvedValue(updatedLead),
        updateVinSolutionsId: jest.fn().mockResolvedValue(updatedLead)
      };
      mockLeadModel.mockImplementation(() => mockLeadModelInstance as any);

      // Mock VinSolutionsService
      mockVinSolutionsService.createLead.mockResolvedValue({
        id: 'vs-lead-123',
        firstName: 'John',
        lastName: 'Doe',
        email: 'john.doe@example.com',
        phone: '+1234567890',
        source: 'website',
        status: 'new',
        dealerId: 'dealer-123',
        createdAt: '2023-01-01T00:00:00Z',
        updatedAt: '2023-01-01T00:00:00Z'
      });
      mockVinSolutionsService['config'] = { dealerId: 'dealer-123' } as any;

      // Mock database
      mockDatabase.createTenantSchema.mockResolvedValue();

      const response = await request(app)
        .post('/crm/leads')
        .send(leadData)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(mockLeadModelInstance.update).toHaveBeenCalledWith('existing-lead-123', expect.objectContaining({
        firstName: 'John',
        lastName: 'Doe',
        email: 'john.doe@example.com',
        phone: '+1234567890',
        source: 'website',
        status: 'new'
      }));
    });

    it('should return 400 for invalid data', async () => {
      const invalidData = {
        firstName: '', // Invalid: empty string
        lastName: 'Doe',
        email: 'invalid-email', // Invalid: not an email
        phone: '123' // Invalid: too short
      };

      const response = await request(app)
        .post('/crm/leads')
        .send(invalidData)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /crm/leads/:id', () => {
    it('should get a lead by ID successfully', async () => {
      const leadId = 'lead-123';
      const mockLead = {
        id: leadId,
        vinSolutionsId: 'vs-lead-123',
        tenantId: 'test-tenant-123',
        firstName: 'John',
        lastName: 'Doe',
        email: 'john.doe@example.com',
        phone: '+1234567890',
        source: 'website',
        status: 'new',
        createdAt: new Date(),
        updatedAt: new Date(),
        rawData: null
      };

      // Mock LeadModel methods
      const mockLeadModelInstance = {
        findById: jest.fn().mockResolvedValue(mockLead)
      };
      mockLeadModel.mockImplementation(() => mockLeadModelInstance as any);

      const response = await request(app)
        .get(`/crm/leads/${leadId}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.id).toBe(leadId);
      expect(mockLeadModelInstance.findById).toHaveBeenCalledWith(leadId);
    });

    it('should return 404 when lead not found', async () => {
      const leadId = 'non-existent';

      // Mock LeadModel methods
      const mockLeadModelInstance = {
        findById: jest.fn().mockResolvedValue(null)
      };
      mockLeadModel.mockImplementation(() => mockLeadModelInstance as any);

      const response = await request(app)
        .get(`/crm/leads/${leadId}`)
        .expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('NOT_FOUND');
    });
  });

  describe('GET /crm/leads', () => {
    it('should list leads successfully', async () => {
      const mockLeads = [
        {
          id: 'lead-1',
          vinSolutionsId: 'vs-lead-1',
          tenantId: 'test-tenant-123',
          firstName: 'John',
          lastName: 'Doe',
          email: 'john.doe@example.com',
          phone: '+1234567890',
          source: 'website',
          status: 'new',
          createdAt: new Date(),
          updatedAt: new Date(),
          rawData: null
        },
        {
          id: 'lead-2',
          vinSolutionsId: 'vs-lead-2',
          tenantId: 'test-tenant-123',
          firstName: 'Jane',
          lastName: 'Smith',
          email: 'jane.smith@example.com',
          phone: '+0987654321',
          source: 'referral',
          status: 'contacted',
          createdAt: new Date(),
          updatedAt: new Date(),
          rawData: null
        }
      ];

      // Mock LeadModel methods
      const mockLeadModelInstance = {
        list: jest.fn().mockResolvedValue(mockLeads)
      };
      mockLeadModel.mockImplementation(() => mockLeadModelInstance as any);

      const response = await request(app)
        .get('/crm/leads')
        .query({ limit: 10, offset: 0 })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveLength(2);
      expect(mockLeadModelInstance.list).toHaveBeenCalledWith(10, 0);
    });
  });

  describe('PUT /crm/leads/:id', () => {
    it('should update a lead successfully', async () => {
      const leadId = 'lead-123';
      const updateData = {
        firstName: 'Jane',
        status: 'contacted'
      };

      const updatedLead = {
        id: leadId,
        vinSolutionsId: 'vs-lead-123',
        tenantId: 'test-tenant-123',
        firstName: 'Jane',
        lastName: 'Doe',
        email: 'john.doe@example.com',
        phone: '+1234567890',
        source: 'website',
        status: 'contacted',
        createdAt: new Date(),
        updatedAt: new Date(),
        rawData: null
      };

      // Mock LeadModel methods
      const mockLeadModelInstance = {
        update: jest.fn().mockResolvedValue(updatedLead),
        updateVinSolutionsId: jest.fn().mockResolvedValue(updatedLead)
      };
      mockLeadModel.mockImplementation(() => mockLeadModelInstance as any);

      // Mock VinSolutionsService
      mockVinSolutionsService.updateLead.mockResolvedValue({
        id: 'vs-lead-123',
        firstName: 'Jane',
        lastName: 'Doe',
        email: 'john.doe@example.com',
        phone: '+1234567890',
        source: 'website',
        status: 'contacted',
        dealerId: 'dealer-123',
        createdAt: '2023-01-01T00:00:00Z',
        updatedAt: '2023-01-01T00:00:00Z'
      });
      mockVinSolutionsService['config'] = { dealerId: 'dealer-123' } as any;

      const response = await request(app)
        .put(`/crm/leads/${leadId}`)
        .send(updateData)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.firstName).toBe('Jane');
      expect(response.body.data.status).toBe('contacted');
    });
  });

  describe('DELETE /crm/leads/:id', () => {
    it('should delete a lead successfully', async () => {
      const leadId = 'lead-123';

      // Mock LeadModel methods
      const mockLeadModelInstance = {
        delete: jest.fn().mockResolvedValue(true)
      };
      mockLeadModel.mockImplementation(() => mockLeadModelInstance as any);

      const response = await request(app)
        .delete(`/crm/leads/${leadId}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeNull();
      expect(mockLeadModelInstance.delete).toHaveBeenCalledWith(leadId);
    });

    it('should return 404 when lead not found for deletion', async () => {
      const leadId = 'non-existent';

      // Mock LeadModel methods
      const mockLeadModelInstance = {
        delete: jest.fn().mockResolvedValue(false)
      };
      mockLeadModel.mockImplementation(() => mockLeadModelInstance as any);

      const response = await request(app)
        .delete(`/crm/leads/${leadId}`)
        .expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('NOT_FOUND');
    });
  });
});
