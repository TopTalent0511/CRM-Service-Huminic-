import dotenv from 'dotenv';

dotenv.config();

export interface EnvironmentConfig {
  // Server
  port: number;
  nodeEnv: string;
  
  // Database
  database: {
    host: string;
    port: number;
    name: string;
    user: string;
    password: string;
    ssl: boolean;
  };
  
  // Vin Solutions API
  vinSolutions: {
    apiUrl: string;
    apiKey: string;
    apiSecret: string;
    dealerId: string;
  };
  
  // JWT
  jwt: {
    secret: string;
    expiresIn: string;
  };
  
  // Logging
  logging: {
    level: string;
    file: string;
  };
  
  // Retry Configuration
  retry: {
    maxAttempts: number;
    delayMs: number;
    backoffMultiplier: number;
  };
  
  // Rate Limiting
  rateLimit: {
    windowMs: number;
    maxRequests: number;
  };
}

const config: EnvironmentConfig = {
  port: parseInt(process.env.PORT || '3002', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  
  database: {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    name: process.env.DB_NAME || 'huminic_crm',
    user: process.env.DB_USER || 'huminic_user',
    password: process.env.DB_PASSWORD || 'huminic_password',
    ssl: process.env.DB_SSL === 'true',
  },
  
  vinSolutions: {
    apiUrl: process.env.VIN_SOLUTIONS_API_URL || 'https://api.sandbox.vinsolutions.com',
    apiKey: process.env.VIN_SOLUTIONS_API_KEY || '',
    apiSecret: process.env.VIN_SOLUTIONS_API_SECRET || '',
    dealerId: process.env.VIN_SOLUTIONS_DEALER_ID || '',
  },
  
  jwt: {
    secret: process.env.JWT_SECRET || 'your_jwt_secret_here',
    expiresIn: process.env.JWT_EXPIRES_IN || '24h',
  },
  
  logging: {
    level: process.env.LOG_LEVEL || 'info',
    file: process.env.LOG_FILE || 'logs/crm-service.log',
  },
  
  retry: {
    maxAttempts: parseInt(process.env.MAX_RETRY_ATTEMPTS || '3', 10),
    delayMs: parseInt(process.env.RETRY_DELAY_MS || '1000', 10),
    backoffMultiplier: parseFloat(process.env.RETRY_BACKOFF_MULTIPLIER || '2'),
  },
  
  rateLimit: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000', 10),
    maxRequests: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100', 10),
  },
};

// Validation
const requiredEnvVars = [
  'VIN_SOLUTIONS_API_KEY',
  'VIN_SOLUTIONS_API_SECRET',
  'VIN_SOLUTIONS_DEALER_ID',
  'JWT_SECRET',
];

for (const envVar of requiredEnvVars) {
  if (!process.env[envVar]) {
    throw new Error(`Missing required environment variable: ${envVar}`);
  }
}

export default config;
