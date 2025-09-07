import { v4 as uuidv4 } from 'uuid';
import database from '../config/database';
import { Customer, CreateCustomerRequest, UpdateCustomerRequest } from '../types';
import logger from '../utils/logger';

export class CustomerModel {
  private tenantId: string;
  private schemaName: string;

  constructor(tenantId: string) {
    this.tenantId = tenantId;
    this.schemaName = `tenant_${tenantId.replace(/-/g, '_')}`;
  }

  async create(customerData: CreateCustomerRequest): Promise<Customer> {
    const id = uuidv4();
    const now = new Date();

    const query = `
      INSERT INTO ${this.schemaName}.customers (
        id, tenant_id, first_name, last_name, email, phone, address, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING *
    `;

    const values = [
      id,
      this.tenantId,
      customerData.firstName,
      customerData.lastName,
      customerData.email,
      customerData.phone,
      customerData.address ? JSON.stringify(customerData.address) : null,
      now,
      now
    ];

    try {
      const result = await database.query(query, values);
      const customer = this.mapRowToCustomer(result.rows[0]);
      
      logger.info('Customer created successfully', { customerId: id, tenantId: this.tenantId });
      return customer;
    } catch (error) {
      logger.error('Failed to create customer', { error, customerData, tenantId: this.tenantId });
      throw error;
    }
  }

  async findById(id: string): Promise<Customer | null> {
    const query = `
      SELECT * FROM ${this.schemaName}.customers 
      WHERE id = $1 AND tenant_id = $2
    `;

    try {
      const result = await database.query(query, [id, this.tenantId]);
      
      if (result.rows.length === 0) {
        return null;
      }

      return this.mapRowToCustomer(result.rows[0]);
    } catch (error) {
      logger.error('Failed to find customer by ID', { error, customerId: id, tenantId: this.tenantId });
      throw error;
    }
  }

  async findByVinSolutionsId(vinSolutionsId: string): Promise<Customer | null> {
    const query = `
      SELECT * FROM ${this.schemaName}.customers 
      WHERE vin_solutions_id = $1 AND tenant_id = $2
    `;

    try {
      const result = await database.query(query, [vinSolutionsId, this.tenantId]);
      
      if (result.rows.length === 0) {
        return null;
      }

      return this.mapRowToCustomer(result.rows[0]);
    } catch (error) {
      logger.error('Failed to find customer by Vin Solutions ID', { 
        error, 
        vinSolutionsId, 
        tenantId: this.tenantId 
      });
      throw error;
    }
  }

  async update(id: string, updateData: UpdateCustomerRequest): Promise<Customer | null> {
    const fields = [];
    const values = [];
    let paramCount = 1;

    // Build dynamic update query
    Object.entries(updateData).forEach(([key, value]) => {
      if (value !== undefined) {
        const dbField = this.camelToSnakeCase(key);
        if (key === 'address') {
          fields.push(`${dbField} = $${paramCount}`);
          values.push(JSON.stringify(value));
        } else {
          fields.push(`${dbField} = $${paramCount}`);
          values.push(value);
        }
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
      UPDATE ${this.schemaName}.customers 
      SET ${fields.join(', ')}
      WHERE id = $${paramCount - 1} AND tenant_id = $${paramCount}
      RETURNING *
    `;

    try {
      const result = await database.query(query, values);
      
      if (result.rows.length === 0) {
        return null;
      }

      const customer = this.mapRowToCustomer(result.rows[0]);
      logger.info('Customer updated successfully', { customerId: id, tenantId: this.tenantId });
      return customer;
    } catch (error) {
      logger.error('Failed to update customer', { error, customerId: id, tenantId: this.tenantId });
      throw error;
    }
  }

  async updateVinSolutionsId(id: string, vinSolutionsId: string, rawData?: any): Promise<Customer | null> {
    const query = `
      UPDATE ${this.schemaName}.customers 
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

      const customer = this.mapRowToCustomer(result.rows[0]);
      logger.info('Customer Vin Solutions ID updated', { 
        customerId: id, 
        vinSolutionsId, 
        tenantId: this.tenantId 
      });
      return customer;
    } catch (error) {
      logger.error('Failed to update customer Vin Solutions ID', { 
        error, 
        customerId: id, 
        vinSolutionsId, 
        tenantId: this.tenantId 
      });
      throw error;
    }
  }

  async delete(id: string): Promise<boolean> {
    const query = `
      DELETE FROM ${this.schemaName}.customers 
      WHERE id = $1 AND tenant_id = $2
    `;

    try {
      const result = await database.query(query, [id, this.tenantId]);
      
      if (result.rowCount === 0) {
        return false;
      }

      logger.info('Customer deleted successfully', { customerId: id, tenantId: this.tenantId });
      return true;
    } catch (error) {
      logger.error('Failed to delete customer', { error, customerId: id, tenantId: this.tenantId });
      throw error;
    }
  }

  async list(limit: number = 50, offset: number = 0): Promise<Customer[]> {
    const query = `
      SELECT * FROM ${this.schemaName}.customers 
      WHERE tenant_id = $1
      ORDER BY created_at DESC
      LIMIT $2 OFFSET $3
    `;

    try {
      const result = await database.query(query, [this.tenantId, limit, offset]);
      return result.rows.map((row: any) => this.mapRowToCustomer(row));
    } catch (error) {
      logger.error('Failed to list customers', { error, tenantId: this.tenantId });
      throw error;
    }
  }

  private mapRowToCustomer(row: any): Customer {
    return {
      id: row.id,
      vinSolutionsId: row.vin_solutions_id,
      tenantId: row.tenant_id,
      firstName: row.first_name,
      lastName: row.last_name,
      email: row.email,
      phone: row.phone,
      address: row.address ? JSON.parse(row.address) : undefined,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      rawData: row.raw_data
    };
  }

  private camelToSnakeCase(str: string): string {
    return str.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`);
  }
}
