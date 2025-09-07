import { LeadModel } from '../../src/models/Lead';
import database from '../../src/config/database';
import { CreateLeadRequest, UpdateLeadRequest } from '../../src/types';

// Mock database
jest.mock('../../src/config/database', () => ({
  query: jest.fn(),
  createTenantSchema: jest.fn(),
  getTenantSchema: jest.fn((tenantId: string) => `tenant_${tenantId.replace(/-/g, '_')}`),
}));

const mockDatabase = database as jest.Mocked<typeof database>;

describe('LeadModel', () => {
  const tenantId = 'test-tenant-123';
  const leadModel = new LeadModel(tenantId);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('create', () => {
    it('should create a new lead successfully', async () => {
      const leadData: CreateLeadRequest = {
        firstName: 'John',
        lastName: 'Doe',
        email: 'john.doe@example.com',
        phone: '+1234567890',
        source: 'website',
        status: 'new'
      };

      const mockLead = {
        id: 'lead-123',
        tenant_id: tenantId,
        first_name: 'John',
        last_name: 'Doe',
        email: 'john.doe@example.com',
        phone: '+1234567890',
        source: 'website',
        status: 'new',
        created_at: new Date(),
        updated_at: new Date(),
        vin_solutions_id: null,
        raw_data: null
      };

      mockDatabase.query.mockResolvedValueOnce({ rows: [mockLead] });

      const result = await leadModel.create(leadData);

      expect(mockDatabase.query).toHaveBeenCalledWith(
        expect.stringContaining('INSERT INTO'),
        expect.arrayContaining([
          expect.any(String), // id
          tenantId,
          'John',
          'Doe',
          'john.doe@example.com',
          '+1234567890',
          'website',
          'new',
          expect.any(Date),
          expect.any(Date)
        ])
      );

      expect(result).toEqual({
        id: 'lead-123',
        vinSolutionsId: null,
        tenantId: tenantId,
        firstName: 'John',
        lastName: 'Doe',
        email: 'john.doe@example.com',
        phone: '+1234567890',
        source: 'website',
        status: 'new',
        createdAt: expect.any(Date),
        updatedAt: expect.any(Date),
        rawData: null
      });
    });

    it('should handle database errors', async () => {
      const leadData: CreateLeadRequest = {
        firstName: 'John',
        lastName: 'Doe',
        email: 'john.doe@example.com',
        phone: '+1234567890'
      };

      mockDatabase.query.mockRejectedValueOnce(new Error('Database error'));

      await expect(leadModel.create(leadData)).rejects.toThrow('Database error');
    });
  });

  describe('findById', () => {
    it('should find a lead by ID', async () => {
      const leadId = 'lead-123';
      const mockLead = {
        id: leadId,
        tenant_id: tenantId,
        first_name: 'John',
        last_name: 'Doe',
        email: 'john.doe@example.com',
        phone: '+1234567890',
        source: 'website',
        status: 'new',
        created_at: new Date(),
        updated_at: new Date(),
        vin_solutions_id: null,
        raw_data: null
      };

      mockDatabase.query.mockResolvedValueOnce({ rows: [mockLead] });

      const result = await leadModel.findById(leadId);

      expect(mockDatabase.query).toHaveBeenCalledWith(
        expect.stringContaining('SELECT * FROM'),
        [leadId, tenantId]
      );

      expect(result).toEqual({
        id: leadId,
        vinSolutionsId: null,
        tenantId: tenantId,
        firstName: 'John',
        lastName: 'Doe',
        email: 'john.doe@example.com',
        phone: '+1234567890',
        source: 'website',
        status: 'new',
        createdAt: expect.any(Date),
        updatedAt: expect.any(Date),
        rawData: null
      });
    });

    it('should return null when lead not found', async () => {
      const leadId = 'non-existent';
      mockDatabase.query.mockResolvedValueOnce({ rows: [] });

      const result = await leadModel.findById(leadId);

      expect(result).toBeNull();
    });
  });

  describe('update', () => {
    it('should update a lead successfully', async () => {
      const leadId = 'lead-123';
      const updateData: UpdateLeadRequest = {
        firstName: 'Jane',
        status: 'contacted'
      };

      const mockUpdatedLead = {
        id: leadId,
        tenant_id: tenantId,
        first_name: 'Jane',
        last_name: 'Doe',
        email: 'john.doe@example.com',
        phone: '+1234567890',
        source: 'website',
        status: 'contacted',
        created_at: new Date(),
        updated_at: new Date(),
        vin_solutions_id: null,
        raw_data: null
      };

      mockDatabase.query.mockResolvedValueOnce({ rows: [mockUpdatedLead] });

      const result = await leadModel.update(leadId, updateData);

      expect(mockDatabase.query).toHaveBeenCalledWith(
        expect.stringContaining('UPDATE'),
        expect.arrayContaining(['Jane', 'contacted', expect.any(Date), leadId, tenantId])
      );

      expect(result).toEqual({
        id: leadId,
        vinSolutionsId: null,
        tenantId: tenantId,
        firstName: 'Jane',
        lastName: 'Doe',
        email: 'john.doe@example.com',
        phone: '+1234567890',
        source: 'website',
        status: 'contacted',
        createdAt: expect.any(Date),
        updatedAt: expect.any(Date),
        rawData: null
      });
    });

    it('should return null when lead not found for update', async () => {
      const leadId = 'non-existent';
      const updateData: UpdateLeadRequest = { firstName: 'Jane' };

      mockDatabase.query.mockResolvedValueOnce({ rows: [] });

      const result = await leadModel.update(leadId, updateData);

      expect(result).toBeNull();
    });

    it('should throw error when no fields to update', async () => {
      const leadId = 'lead-123';
      const updateData: UpdateLeadRequest = {};

      await expect(leadModel.update(leadId, updateData)).rejects.toThrow('No fields to update');
    });
  });

  describe('delete', () => {
    it('should delete a lead successfully', async () => {
      const leadId = 'lead-123';
      mockDatabase.query.mockResolvedValueOnce({ rowCount: 1 });

      const result = await leadModel.delete(leadId);

      expect(mockDatabase.query).toHaveBeenCalledWith(
        expect.stringContaining('DELETE FROM'),
        [leadId, tenantId]
      );

      expect(result).toBe(true);
    });

    it('should return false when lead not found for deletion', async () => {
      const leadId = 'non-existent';
      mockDatabase.query.mockResolvedValueOnce({ rowCount: 0 });

      const result = await leadModel.delete(leadId);

      expect(result).toBe(false);
    });
  });

  describe('list', () => {
    it('should list leads with pagination', async () => {
      const mockLeads = [
        {
          id: 'lead-1',
          tenant_id: tenantId,
          first_name: 'John',
          last_name: 'Doe',
          email: 'john.doe@example.com',
          phone: '+1234567890',
          source: 'website',
          status: 'new',
          created_at: new Date(),
          updated_at: new Date(),
          vin_solutions_id: null,
          raw_data: null
        },
        {
          id: 'lead-2',
          tenant_id: tenantId,
          first_name: 'Jane',
          last_name: 'Smith',
          email: 'jane.smith@example.com',
          phone: '+0987654321',
          source: 'referral',
          status: 'contacted',
          created_at: new Date(),
          updated_at: new Date(),
          vin_solutions_id: null,
          raw_data: null
        }
      ];

      mockDatabase.query.mockResolvedValueOnce({ rows: mockLeads });

      const result = await leadModel.list(10, 0);

      expect(mockDatabase.query).toHaveBeenCalledWith(
        expect.stringContaining('SELECT * FROM'),
        [tenantId, 10, 0]
      );

      expect(result).toHaveLength(2);
      expect(result[0].firstName).toBe('John');
      expect(result[1].firstName).toBe('Jane');
    });
  });
});
