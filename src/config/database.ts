import { Pool, PoolConfig } from 'pg';
import config from './environment';
import logger from '../utils/logger';

class DatabaseConnection {
  private pool: Pool;

  constructor() {
    const poolConfig: PoolConfig = {
      host: config.database.host,
      port: config.database.port,
      database: config.database.name,
      user: config.database.user,
      password: config.database.password,
      ssl: config.database.ssl ? { rejectUnauthorized: false } : false,
      max: 20,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 2000,
    };

    this.pool = new Pool(poolConfig);

    this.pool.on('error', (err) => {
      logger.error('Unexpected error on idle client', err);
    });

    this.pool.on('connect', () => {
      logger.info('New client connected to database');
    });
  }

  async query(text: string, params?: any[]): Promise<any> {
    const start = Date.now();
    try {
      const res = await this.pool.query(text, params);
      const duration = Date.now() - start;
      logger.debug('Executed query', { text, duration, rows: res.rowCount });
      return res;
    } catch (error) {
      logger.error('Database query error', { text, error });
      throw error;
    }
  }

  async getClient() {
    return await this.pool.connect();
  }

  async close() {
    await this.pool.end();
    logger.info('Database connection pool closed');
  }

  // Tenant-specific schema operations
  async createTenantSchema(tenantId: string): Promise<void> {
    const schemaName = `tenant_${tenantId.replace(/-/g, '_')}`;
    
    try {
      // Create schema
      await this.query(`CREATE SCHEMA IF NOT EXISTS ${schemaName}`);
      
      // Create tables in tenant schema
      await this.query(`
        CREATE TABLE IF NOT EXISTS ${schemaName}.leads (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          vin_solutions_id VARCHAR(255) UNIQUE,
          tenant_id UUID NOT NULL,
          first_name VARCHAR(255),
          last_name VARCHAR(255),
          email VARCHAR(255),
          phone VARCHAR(50),
          source VARCHAR(255),
          status VARCHAR(100),
          created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
          raw_data JSONB
        )
      `);

      await this.query(`
        CREATE TABLE IF NOT EXISTS ${schemaName}.customers (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          vin_solutions_id VARCHAR(255) UNIQUE,
          tenant_id UUID NOT NULL,
          first_name VARCHAR(255),
          last_name VARCHAR(255),
          email VARCHAR(255),
          phone VARCHAR(50),
          address JSONB,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
          raw_data JSONB
        )
      `);

      // Create indexes
      await this.query(`CREATE INDEX IF NOT EXISTS idx_${schemaName}_leads_tenant_id ON ${schemaName}.leads(tenant_id)`);
      await this.query(`CREATE INDEX IF NOT EXISTS idx_${schemaName}_leads_vin_solutions_id ON ${schemaName}.leads(vin_solutions_id)`);
      await this.query(`CREATE INDEX IF NOT EXISTS idx_${schemaName}_customers_tenant_id ON ${schemaName}.customers(tenant_id)`);
      await this.query(`CREATE INDEX IF NOT EXISTS idx_${schemaName}_customers_vin_solutions_id ON ${schemaName}.customers(vin_solutions_id)`);

      logger.info(`Created tenant schema: ${schemaName}`);
    } catch (error) {
      logger.error(`Failed to create tenant schema: ${schemaName}`, error);
      throw error;
    }
  }

  async getTenantSchema(tenantId: string): Promise<string> {
    return `tenant_${tenantId.replace(/-/g, '_')}`;
  }
}

export default new DatabaseConnection();
