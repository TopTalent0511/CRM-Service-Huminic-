import { Router, Request, Response } from 'express';
import { CustomerModel } from '../models/Customer';
import vinSolutionsService from '../services/VinSolutionsService';
import database from '../config/database';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { validateRequest, schemas, sanitizeInput } from '../middleware/validation';
import { asyncHandler } from '../middleware/errorHandler';
import { NotFoundError } from '../utils/errors';
import { CreateCustomerRequest, UpdateCustomerRequest, ApiResponse } from '../types';
import logger from '../utils/logger';

const router = Router();

// Apply authentication and sanitization to all routes
router.use(authenticateToken);
router.use(sanitizeInput);

// GET /crm/customers/:id - Get customer by ID
router.get('/:id',
  requirePermission('crm:customers:read'),
  validateRequest({ params: schemas.idParam }),
  asyncHandler(async (req: Request, res: Response) => {
    const tenantId = req.tenant!.tenantId;
    const customerId = req.params.id;

    logger.info('Getting customer', { customerId, tenantId });

    const customerModel = new CustomerModel(tenantId);
    let customer = await customerModel.findById(customerId);

    if (!customer) {
      // Try to fetch from Vin Solutions API
      try {
        logger.info('Customer not found locally, fetching from Vin Solutions', { customerId, tenantId });
        
        const vinSolutionsCustomer = await vinSolutionsService.getCustomer(customerId);
        
        // Create local record
        const createData: CreateCustomerRequest = {
          firstName: vinSolutionsCustomer.firstName,
          lastName: vinSolutionsCustomer.lastName,
          email: vinSolutionsCustomer.email,
          phone: vinSolutionsCustomer.phone,
          address: vinSolutionsCustomer.address,
          customFields: vinSolutionsCustomer.customFields
        };

        customer = await customerModel.create(createData);
        
        // Update with Vin Solutions ID and raw data
        await customerModel.updateVinSolutionsId(customer.id, vinSolutionsCustomer.id!, vinSolutionsCustomer);
        customer.vinSolutionsId = vinSolutionsCustomer.id;
        
        logger.info('Customer created from Vin Solutions data', { customerId: customer.id, tenantId });
      } catch (error) {
        logger.warn('Failed to fetch customer from Vin Solutions', { 
          error: error instanceof Error ? error.message : 'Unknown error',
          customerId,
          tenantId
        });
        throw new NotFoundError('Customer', customerId);
      }
    }

    const response: ApiResponse<typeof customer> = {
      success: true,
      data: customer,
      meta: {
        timestamp: new Date().toISOString(),
        requestId: req.headers['x-request-id'] as string || 'unknown',
        tenantId
      }
    };

    res.json(response);
  })
);

// GET /crm/customers - List customers
router.get('/',
  requirePermission('crm:customers:read'),
  validateRequest({ query: schemas.listQuery }),
  asyncHandler(async (req: Request, res: Response) => {
    const tenantId = req.tenant!.tenantId;
    const limit = parseInt(req.query.limit as string) || 50;
    const offset = parseInt(req.query.offset as string) || 0;

    logger.info('Listing customers', { tenantId, limit, offset });

    const customerModel = new CustomerModel(tenantId);
    const customers = await customerModel.list(limit, offset);

    const response: ApiResponse<typeof customers> = {
      success: true,
      data: customers,
      meta: {
        timestamp: new Date().toISOString(),
        requestId: req.headers['x-request-id'] as string || 'unknown',
        tenantId
      }
    };

    res.json(response);
  })
);

// POST /crm/customers - Create customer
router.post('/',
  requirePermission('crm:customers:create'),
  validateRequest({ body: schemas.createCustomer }),
  asyncHandler(async (req: Request, res: Response) => {
    const tenantId = req.tenant!.tenantId;
    const customerData: CreateCustomerRequest = req.body;

    logger.info('Creating customer', { tenantId, customerData });

    // Ensure tenant schema exists
    await database.createTenantSchema(tenantId);

    const customerModel = new CustomerModel(tenantId);

    try {
      // Create local customer record
      const customer = await customerModel.create(customerData);

      // Create in Vin Solutions
      try {
        const vinSolutionsCustomer = await vinSolutionsService.createCustomer({
          firstName: customerData.firstName,
          lastName: customerData.lastName,
          email: customerData.email,
          phone: customerData.phone,
          address: customerData.address,
          dealerId: vinSolutionsService['config'].dealerId
        });

        // Update local record with Vin Solutions ID
        await customerModel.updateVinSolutionsId(customer.id, vinSolutionsCustomer.id!, vinSolutionsCustomer);
        customer.vinSolutionsId = vinSolutionsCustomer.id;
      } catch (error) {
        logger.warn('Failed to create customer in Vin Solutions', { 
          error: error instanceof Error ? error.message : 'Unknown error',
          customerId: customer.id
        });
        // Continue with local creation even if Vin Solutions fails
      }

      const response: ApiResponse<typeof customer> = {
        success: true,
        data: customer,
        meta: {
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id'] as string || 'unknown',
          tenantId
        }
      };

      res.status(201).json(response);
    } catch (error) {
      logger.error('Failed to create customer', { 
        error: error instanceof Error ? error.message : 'Unknown error',
        tenantId,
        customerData
      });
      throw error;
    }
  })
);

// PUT /crm/customers/:id - Update customer
router.put('/:id',
  requirePermission('crm:customers:update'),
  validateRequest({ 
    params: schemas.idParam,
    body: schemas.updateCustomer 
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const tenantId = req.tenant!.tenantId;
    const customerId = req.params.id;
    const updateData: UpdateCustomerRequest = req.body;

    logger.info('Updating customer', { customerId, tenantId, updateData });

    const customerModel = new CustomerModel(tenantId);
    const customer = await customerModel.update(customerId, updateData);

    if (!customer) {
      throw new NotFoundError('Customer', customerId);
    }

    // Update in Vin Solutions if we have a Vin Solutions ID
    if (customer.vinSolutionsId) {
      try {
        const vinSolutionsCustomer = await vinSolutionsService.updateCustomer(customer.vinSolutionsId, {
          ...updateData,
          dealerId: vinSolutionsService['config'].dealerId
        });

        // Update local record with latest Vin Solutions data
        await customerModel.updateVinSolutionsId(customer.id, vinSolutionsCustomer.id!, vinSolutionsCustomer);
      } catch (error) {
        logger.warn('Failed to update customer in Vin Solutions', { 
          error: error instanceof Error ? error.message : 'Unknown error',
          customerId,
          vinSolutionsId: customer.vinSolutionsId
        });
        // Continue with local update even if Vin Solutions fails
      }
    }

    const response: ApiResponse<typeof customer> = {
      success: true,
      data: customer,
      meta: {
        timestamp: new Date().toISOString(),
        requestId: req.headers['x-request-id'] as string || 'unknown',
        tenantId
      }
    };

    res.json(response);
  })
);

// DELETE /crm/customers/:id - Delete customer
router.delete('/:id',
  requirePermission('crm:customers:delete'),
  validateRequest({ params: schemas.idParam }),
  asyncHandler(async (req: Request, res: Response) => {
    const tenantId = req.tenant!.tenantId;
    const customerId = req.params.id;

    logger.info('Deleting customer', { customerId, tenantId });

    const customerModel = new CustomerModel(tenantId);
    const deleted = await customerModel.delete(customerId);

    if (!deleted) {
      throw new NotFoundError('Customer', customerId);
    }

    const response: ApiResponse<null> = {
      success: true,
      data: null,
      meta: {
        timestamp: new Date().toISOString(),
        requestId: req.headers['x-request-id'] as string || 'unknown',
        tenantId
      }
    };

    res.json(response);
  })
);

export default router;
