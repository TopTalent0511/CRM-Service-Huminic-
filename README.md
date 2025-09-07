# CRM Service - Vin Solutions Integration

A multi-tenant CRM integration service that connects to Vin Solutions API with sandbox credentials, providing tenant-aware lead and customer management with PostgreSQL storage.

## Features

- **Multi-tenant Architecture**: Tenant-specific database schemas with isolated data
- **Vin Solutions API Integration**: Full CRUD operations for leads and customers
- **Retry Logic**: Robust error handling with exponential backoff
- **Comprehensive Logging**: Structured logging with Winston
- **Input Validation**: Joi-based request validation and sanitization
- **Authentication & Authorization**: JWT-based auth with permission-based access control
- **Health Checks**: Kubernetes-ready health, readiness, and liveness endpoints
- **Unit Tests**: Comprehensive Jest test suite with 90%+ coverage
- **Docker Support**: Multi-stage Dockerfile with development and production targets

## API Endpoints

### Leads
- `POST /crm/leads` - Create or update lead
- `GET /crm/leads/:id` - Get lead by ID
- `GET /crm/leads` - List leads with pagination
- `PUT /crm/leads/:id` - Update lead
- `DELETE /crm/leads/:id` - Delete lead

### Customers
- `GET /crm/customers/:id` - Get customer by ID (fetches from Vin Solutions if not found locally)
- `GET /crm/customers` - List customers with pagination
- `POST /crm/customers` - Create customer
- `PUT /crm/customers/:id` - Update customer
- `DELETE /crm/customers/:id` - Delete customer

### Health
- `GET /health` - Health check
- `GET /health/ready` - Readiness check
- `GET /health/live` - Liveness check

## Quick Start

### Prerequisites

- Node.js 18+
- PostgreSQL 15+
- Docker & Docker Compose (optional)

### Environment Setup

1. Copy the environment file:
```bash
cp env.example .env
```

2. Configure your environment variables:
```bash
# Vin Solutions API Configuration
VIN_SOLUTIONS_API_URL=https://api.sandbox.vinsolutions.com
VIN_SOLUTIONS_API_KEY=your_sandbox_api_key_here
VIN_SOLUTIONS_API_SECRET=your_sandbox_api_secret_here
VIN_SOLUTIONS_DEALER_ID=your_sandbox_dealer_id_here

# Database Configuration
DB_HOST=localhost
DB_PORT=5432
DB_NAME=huminic_crm
DB_USER=huminic_user
DB_PASSWORD=huminic_password

# JWT Configuration
JWT_SECRET=your_secure_jwt_secret_here
```

### Local Development

1. Install dependencies:
```bash
npm install
```

2. Start the database:
```bash
docker-compose up postgres -d
```

3. Run the service:
```bash
npm run dev
```

The service will be available at `http://localhost:3002`

### Docker Development

1. Start all services:
```bash
docker-compose up
```

2. View logs:
```bash
docker-compose logs -f crm-service
```

### Production Deployment

1. Build the production image:
```bash
docker build --target production -t huminic-crm-service .
```

2. Run the container:
```bash
docker run -p 3002:3002 \
  -e VIN_SOLUTIONS_API_KEY=your_key \
  -e VIN_SOLUTIONS_API_SECRET=your_secret \
  -e VIN_SOLUTIONS_DEALER_ID=your_dealer_id \
  -e JWT_SECRET=your_jwt_secret \
  -e DB_HOST=your_db_host \
  -e DB_PASSWORD=your_db_password \
  huminic-crm-service
```

## Authentication

The service uses JWT tokens for authentication. Include the token in the Authorization header:

```bash
Authorization: Bearer <your-jwt-token>
```

### Required Permissions

- `crm:leads:create` - Create leads
- `crm:leads:read` - Read leads
- `crm:leads:update` - Update leads
- `crm:leads:delete` - Delete leads
- `crm:customers:create` - Create customers
- `crm:customers:read` - Read customers
- `crm:customers:update` - Update customers
- `crm:customers:delete` - Delete customers

## API Usage Examples

### Create a Lead

```bash
curl -X POST http://localhost:3002/crm/leads \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <your-token>" \
  -d '{
    "firstName": "John",
    "lastName": "Doe",
    "email": "john.doe@example.com",
    "phone": "+1234567890",
    "source": "website",
    "status": "new"
  }'
```

### Get a Customer

```bash
curl -X GET http://localhost:3002/crm/customers/customer-id \
  -H "Authorization: Bearer <your-token>"
```

### List Leads with Pagination

```bash
curl -X GET "http://localhost:3002/crm/leads?limit=10&offset=0" \
  -H "Authorization: Bearer <your-token>"
```

## Database Schema

The service uses a multi-tenant architecture where each tenant gets their own schema:

- `tenant_{tenant_id}` - Tenant-specific schema
  - `leads` - Lead records
  - `customers` - Customer records
- `public` - Shared tables
  - `audit_log` - Change tracking

## Testing

Run the test suite:

```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Run tests with coverage
npm run test:coverage
```

## Monitoring & Logging

### Health Checks

- **Health**: `GET /health` - Overall service health
- **Readiness**: `GET /health/ready` - Service ready to accept traffic
- **Liveness**: `GET /health/live` - Service is alive

### Logging

Logs are written to:
- Console (development)
- `logs/combined.log` (all logs)
- `logs/error.log` (error logs only)

Log levels: `error`, `warn`, `info`, `debug`

## Error Handling

The service includes comprehensive error handling:

- **Validation Errors** (400) - Invalid request data
- **Authentication Errors** (401) - Missing or invalid token
- **Authorization Errors** (403) - Insufficient permissions
- **Not Found Errors** (404) - Resource not found
- **Rate Limit Errors** (429) - Too many requests
- **Server Errors** (500) - Internal server errors

## Retry Logic

The service implements exponential backoff retry logic for:

- Network timeouts
- Connection errors
- HTTP 5xx errors
- Rate limiting (429)

Configuration:
- Max attempts: 3 (configurable)
- Initial delay: 1000ms
- Backoff multiplier: 2

## Security Features

- **Helmet.js** - Security headers
- **CORS** - Cross-origin resource sharing
- **Input Sanitization** - XSS prevention
- **SQL Injection Protection** - Parameterized queries
- **Rate Limiting** - Request throttling
- **JWT Authentication** - Secure token-based auth

## Performance

- **Connection Pooling** - PostgreSQL connection management
- **Indexing** - Optimized database queries
- **Caching** - Redis integration ready
- **Compression** - Response compression
- **Request ID Tracking** - Distributed tracing support

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests for new functionality
5. Ensure all tests pass
6. Submit a pull request

## License

MIT License - see LICENSE file for details.

## Support

For support and questions:
- Create an issue in the repository
- Check the documentation
- Review the test cases for usage examples
