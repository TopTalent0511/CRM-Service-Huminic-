-- Initialize CRM Service Database
-- This script sets up the initial database structure for the CRM service

-- Create extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Create main database schema
CREATE SCHEMA IF NOT EXISTS public;

-- Create a function to generate tenant schemas
CREATE OR REPLACE FUNCTION create_tenant_schema(tenant_id UUID)
RETURNS TEXT AS $$
DECLARE
    schema_name TEXT;
BEGIN
    -- Convert UUID to schema name (replace hyphens with underscores)
    schema_name := 'tenant_' || replace(tenant_id::TEXT, '-', '_');
    
    -- Create schema if it doesn't exist
    EXECUTE 'CREATE SCHEMA IF NOT EXISTS ' || schema_name;
    
    -- Create leads table in tenant schema
    EXECUTE '
        CREATE TABLE IF NOT EXISTS ' || schema_name || '.leads (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            vin_solutions_id VARCHAR(255) UNIQUE,
            tenant_id UUID NOT NULL,
            first_name VARCHAR(255) NOT NULL,
            last_name VARCHAR(255) NOT NULL,
            email VARCHAR(255) NOT NULL,
            phone VARCHAR(50) NOT NULL,
            source VARCHAR(255),
            status VARCHAR(100) DEFAULT ''new'',
            created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
            updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
            raw_data JSONB,
            CONSTRAINT leads_email_check CHECK (email ~* ''^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$''),
            CONSTRAINT leads_phone_check CHECK (phone ~* ''^[\+]?[1-9][\d]{0,15}$'')
        )
    ';
    
    -- Create customers table in tenant schema
    EXECUTE '
        CREATE TABLE IF NOT EXISTS ' || schema_name || '.customers (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            vin_solutions_id VARCHAR(255) UNIQUE,
            tenant_id UUID NOT NULL,
            first_name VARCHAR(255) NOT NULL,
            last_name VARCHAR(255) NOT NULL,
            email VARCHAR(255) NOT NULL,
            phone VARCHAR(50) NOT NULL,
            address JSONB,
            created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
            updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
            raw_data JSONB,
            CONSTRAINT customers_email_check CHECK (email ~* ''^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$''),
            CONSTRAINT customers_phone_check CHECK (phone ~* ''^[\+]?[1-9][\d]{0,15}$'')
        )
    ';
    
    -- Create indexes for leads table
    EXECUTE 'CREATE INDEX IF NOT EXISTS idx_' || schema_name || '_leads_tenant_id ON ' || schema_name || '.leads(tenant_id)';
    EXECUTE 'CREATE INDEX IF NOT EXISTS idx_' || schema_name || '_leads_vin_solutions_id ON ' || schema_name || '.leads(vin_solutions_id)';
    EXECUTE 'CREATE INDEX IF NOT EXISTS idx_' || schema_name || '_leads_email ON ' || schema_name || '.leads(email)';
    EXECUTE 'CREATE INDEX IF NOT EXISTS idx_' || schema_name || '_leads_status ON ' || schema_name || '.leads(status)';
    EXECUTE 'CREATE INDEX IF NOT EXISTS idx_' || schema_name || '_leads_created_at ON ' || schema_name || '.leads(created_at)';
    
    -- Create indexes for customers table
    EXECUTE 'CREATE INDEX IF NOT EXISTS idx_' || schema_name || '_customers_tenant_id ON ' || schema_name || '.customers(tenant_id)';
    EXECUTE 'CREATE INDEX IF NOT EXISTS idx_' || schema_name || '_customers_vin_solutions_id ON ' || schema_name || '.customers(vin_solutions_id)';
    EXECUTE 'CREATE INDEX IF NOT EXISTS idx_' || schema_name || '_customers_email ON ' || schema_name || '.customers(email)';
    EXECUTE 'CREATE INDEX IF NOT EXISTS idx_' || schema_name || '_customers_created_at ON ' || schema_name || '.customers(created_at)';
    
    -- Create updated_at trigger function
    EXECUTE '
        CREATE OR REPLACE FUNCTION ' || schema_name || '.update_updated_at_column()
        RETURNS TRIGGER AS $trigger$
        BEGIN
            NEW.updated_at = NOW();
            RETURN NEW;
        END;
        $trigger$ LANGUAGE plpgsql
    ';
    
    -- Create triggers for leads table
    EXECUTE '
        DROP TRIGGER IF EXISTS update_leads_updated_at ON ' || schema_name || '.leads;
        CREATE TRIGGER update_leads_updated_at
            BEFORE UPDATE ON ' || schema_name || '.leads
            FOR EACH ROW
            EXECUTE FUNCTION ' || schema_name || '.update_updated_at_column()
    ';
    
    -- Create triggers for customers table
    EXECUTE '
        DROP TRIGGER IF EXISTS update_customers_updated_at ON ' || schema_name || '.customers;
        CREATE TRIGGER update_customers_updated_at
            BEFORE UPDATE ON ' || schema_name || '.customers
            FOR EACH ROW
            EXECUTE FUNCTION ' || schema_name || '.update_updated_at_column()
    ';
    
    RETURN schema_name;
END;
$$ LANGUAGE plpgsql;

-- Create audit log table for tracking changes
CREATE TABLE IF NOT EXISTS audit_log (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    table_name VARCHAR(100) NOT NULL,
    record_id UUID NOT NULL,
    action VARCHAR(20) NOT NULL, -- INSERT, UPDATE, DELETE
    old_values JSONB,
    new_values JSONB,
    changed_by UUID,
    changed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create index for audit log
CREATE INDEX IF NOT EXISTS idx_audit_log_tenant_id ON audit_log(tenant_id);
CREATE INDEX IF NOT EXISTS idx_audit_log_table_name ON audit_log(table_name);
CREATE INDEX IF NOT EXISTS idx_audit_log_record_id ON audit_log(record_id);
CREATE INDEX IF NOT EXISTS idx_audit_log_changed_at ON audit_log(changed_at);

-- Create function to log changes
CREATE OR REPLACE FUNCTION log_table_changes()
RETURNS TRIGGER AS $trigger$
BEGIN
    IF TG_OP = 'DELETE' THEN
        INSERT INTO audit_log (tenant_id, table_name, record_id, action, old_values, changed_by)
        VALUES (OLD.tenant_id, TG_TABLE_NAME, OLD.id, TG_OP, to_jsonb(OLD), current_setting('app.current_user_id', true)::UUID);
        RETURN OLD;
    ELSIF TG_OP = 'UPDATE' THEN
        INSERT INTO audit_log (tenant_id, table_name, record_id, action, old_values, new_values, changed_by)
        VALUES (NEW.tenant_id, TG_TABLE_NAME, NEW.id, TG_OP, to_jsonb(OLD), to_jsonb(NEW), current_setting('app.current_user_id', true)::UUID);
        RETURN NEW;
    ELSIF TG_OP = 'INSERT' THEN
        INSERT INTO audit_log (tenant_id, table_name, record_id, action, new_values, changed_by)
        VALUES (NEW.tenant_id, TG_TABLE_NAME, NEW.id, TG_OP, to_jsonb(NEW), current_setting('app.current_user_id', true)::UUID);
        RETURN NEW;
    END IF;
    RETURN NULL;
END;
$trigger$ LANGUAGE plpgsql;

-- Create a function to set up audit triggers for a tenant schema
CREATE OR REPLACE FUNCTION setup_audit_triggers(tenant_id UUID)
RETURNS VOID AS $$
DECLARE
    schema_name TEXT;
BEGIN
    schema_name := 'tenant_' || replace(tenant_id::TEXT, '-', '_');
    
    -- Create audit triggers for leads table
    EXECUTE '
        DROP TRIGGER IF EXISTS audit_leads_trigger ON ' || schema_name || '.leads;
        CREATE TRIGGER audit_leads_trigger
            AFTER INSERT OR UPDATE OR DELETE ON ' || schema_name || '.leads
            FOR EACH ROW
            EXECUTE FUNCTION log_table_changes()
    ';
    
    -- Create audit triggers for customers table
    EXECUTE '
        DROP TRIGGER IF EXISTS audit_customers_trigger ON ' || schema_name || '.customers;
        CREATE TRIGGER audit_customers_trigger
            AFTER INSERT OR UPDATE OR DELETE ON ' || schema_name || '.customers
            FOR EACH ROW
            EXECUTE FUNCTION log_table_changes()
    ';
END;
$$ LANGUAGE plpgsql;

-- Create a view for tenant management
CREATE OR REPLACE VIEW tenant_schemas AS
SELECT 
    schemaname as schema_name,
    CASE 
        WHEN schemaname LIKE 'tenant_%' THEN 
            replace(schemaname, 'tenant_', '')::UUID
        ELSE NULL
    END as tenant_id
FROM pg_tables 
WHERE schemaname LIKE 'tenant_%'
GROUP BY schemaname;

-- Grant necessary permissions
GRANT USAGE ON SCHEMA public TO huminic_user;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO huminic_user;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO huminic_user;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO huminic_user;

-- Set default privileges for future objects
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO huminic_user;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO huminic_user;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO huminic_user;
