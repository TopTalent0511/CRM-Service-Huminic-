import { v4 as uuidv4 } from 'uuid';
import database from '../config/database';
import { Lead, CreateLeadRequest, UpdateLeadRequest, VinSolutionsLead } from '../types';
import logger from '../utils/logger';

export class LeadModel {
  private tenantId: string;
  private schemaName: string;

  constructor(tenantId: string) {
    this.tenantId = tenantId;
    this.schemaName = `tenant_${tenantId.replace(/-/g, '_')}`;
  }

  async create(leadData: CreateLeadRequest): Promise<Lead> {
    const id = uuidv4();
    const now = new Date();

    const query = `
      INSERT INTO ${this.schemaName}.leads (
        id, tenant_id, first_name, last_name, email, phone, source, status, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      RETURNING *
    `;

    const values = [
      id,
      this.tenantId,
      leadData.firstName,
      leadData.lastName,
      leadData.email,
      leadData.phone,
      leadData.source || null,
      leadData.status || 'new',
      now,
      now
    ];

    try {
      const result = await database.query(query, values);
      const lead = this.mapRowToLead(result.rows[0]);
      
      logger.info('Lead created successfully', { leadId: id, tenantId: this.tenantId });
      return lead;
    } catch (error) {
      logger.error('Failed to create lead', { error, leadData, tenantId: this.tenantId });
      throw error;
    }
  }

  async findById(id: string): Promise<Lead | null> {
    const query = `
      SELECT * FROM ${this.schemaName}.leads 
      WHERE id = $1 AND tenant_id = $2
    `;

    try {
      const result = await database.query(query, [id, this.tenantId]);
      
      if (result.rows.length === 0) {
        return null;
      }

      return this.mapRowToLead(result.rows[0]);
    } catch (error) {
      logger.error('Failed to find lead by ID', { error, leadId: id, tenantId: this.tenantId });
      throw error;
    }
  }

  async findByVinSolutionsId(vinSolutionsId: string): Promise<Lead | null> {
    const query = `
      SELECT * FROM ${this.schemaName}.leads 
      WHERE vin_solutions_id = $1 AND tenant_id = $2
    `;

    try {
      const result = await database.query(query, [vinSolutionsId, this.tenantId]);
      
      if (result.rows.length === 0) {
        return null;
      }

      return this.mapRowToLead(result.rows[0]);
    } catch (error) {
      logger.error('Failed to find lead by Vin Solutions ID', { 
        error, 
        vinSolutionsId, 
        tenantId: this.tenantId 
      });
      throw error;
    }
  }

  async update(id: string, updateData: UpdateLeadRequest): Promise<Lead | null> {
    const fields = [];
    const values = [];
    let paramCount = 1;

    // Build dynamic update query
    Object.entries(updateData).forEach(([key, value]) => {
      if (value !== undefined) {
        const dbField = this.camelToSnakeCase(key);
        fields.push(`${dbField} = $${paramCount}`);
        values.push(value);
        paramCount++;
      }
    });

    if (fields.length === 0) {
      throw new Error('No fields to update');
    }

    // Add updated_at
    fields.push(`updated_at = $${paramCount}`);
    values.push(new Date());
    paramCount++;

    // Add WHERE clause parameters
    values.push(id, this.tenantId);

    const query = `
      UPDATE ${this.schemaName}.leads 
      SET ${fields.join(', ')}
      WHERE id = $${paramCount - 1} AND tenant_id = $${paramCount}
      RETURNING *
    `;

    try {
      const result = await database.query(query, values);
      
      if (result.rows.length === 0) {
        return null;
      }

      const lead = this.mapRowToLead(result.rows[0]);
      logger.info('Lead updated successfully', { leadId: id, tenantId: this.tenantId });
      return lead;
    } catch (error) {
      logger.error('Failed to update lead', { error, leadId: id, tenantId: this.tenantId });
      throw error;
    }
  }

  async updateVinSolutionsId(id: string, vinSolutionsId: string, rawData?: any): Promise<Lead | null> {
    const query = `
      UPDATE ${this.schemaName}.leads 
      SET vin_solutions_id = $1, raw_data = $2, updated_at = $3
      WHERE id = $4 AND tenant_id = $5
      RETURNING *
    `;

    try {
      const result = await database.query(query, [
        vinSolutionsId,
        rawData ? JSON.stringify(rawData) : null,
        new Date(),
        id,
        this.tenantId
      ]);
      
      if (result.rows.length === 0) {
        return null;
      }

      const lead = this.mapRowToLead(result.rows[0]);
      logger.info('Lead Vin Solutions ID updated', { 
        leadId: id, 
        vinSolutionsId, 
        tenantId: this.tenantId 
      });
      return lead;
    } catch (error) {
      logger.error('Failed to update lead Vin Solutions ID', { 
        error, 
        leadId: id, 
        vinSolutionsId, 
        tenantId: this.tenantId 
      });
      throw error;
    }
  }

  async delete(id: string): Promise<boolean> {
    const query = `
      DELETE FROM ${this.schemaName}.leads 
      WHERE id = $1 AND tenant_id = $2
    `;

    try {
      const result = await database.query(query, [id, this.tenantId]);
      
      if (result.rowCount === 0) {
        return false;
      }

      logger.info('Lead deleted successfully', { leadId: id, tenantId: this.tenantId });
      return true;
    } catch (error) {
      logger.error('Failed to delete lead', { error, leadId: id, tenantId: this.tenantId });
      throw error;
    }
  }

  async list(limit: number = 50, offset: number = 0): Promise<Lead[]> {
    const query = `
      SELECT * FROM ${this.schemaName}.leads 
      WHERE tenant_id = $1
      ORDER BY created_at DESC
      LIMIT $2 OFFSET $3
    `;

    try {
      const result = await database.query(query, [this.tenantId, limit, offset]);
      return result.rows.map((row: any) => this.mapRowToLead(row));
    } catch (error) {
      logger.error('Failed to list leads', { error, tenantId: this.tenantId });
      throw error;
    }
  }

  private mapRowToLead(row: any): Lead {
    return {
      id: row.id,
      vinSolutionsId: row.vin_solutions_id,
      tenantId: row.tenant_id,
      firstName: row.first_name,
      lastName: row.last_name,
      email: row.email,
      phone: row.phone,
      source: row.source,
      status: row.status,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      rawData: row.raw_data
    };
  }

  private camelToSnakeCase(str: string): string {
    return str.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`);
  }
}
