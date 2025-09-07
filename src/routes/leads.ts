import { Router, Request, Response } from 'express';
import { LeadModel } from '../models/Lead';
import { CustomerModel } from '../models/Customer';
import vinSolutionsService from '../services/VinSolutionsService';
import database from '../config/database';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { validateRequest, schemas, sanitizeInput } from '../middleware/validation';
import { asyncHandler } from '../middleware/errorHandler';
import { NotFoundError, TenantError } from '../utils/errors';
import { CreateLeadRequest, UpdateLeadRequest, ApiResponse } from '../types';
import logger from '../utils/logger';

const router = Router();

// Apply authentication and sanitization to all routes
router.use(authenticateToken);
router.use(sanitizeInput);

// POST /crm/leads - Create or update lead
router.post('/', 
  requirePermission('crm:leads:create'),
  validateRequest({ body: schemas.createLead }),
  asyncHandler(async (req: Request, res: Response) => {
    const tenantId = req.tenant!.tenantId;
    const leadData: CreateLeadRequest = req.body;

    logger.info('Creating lead', { tenantId, leadData });

    // Ensure tenant schema exists
    await database.createTenantSchema(tenantId);

    const leadModel = new LeadModel(tenantId);

    try {
      // Check if lead already exists by email
      const existingLeads = await leadModel.list(1, 0);
      const existingLead = existingLeads.find(lead => lead.email === leadData.email);

      let lead;
      let vinSolutionsLead;

      if (existingLead) {
        // Update existing lead
        logger.info('Updating existing lead', { leadId: existingLead.id, tenantId });
        
        const updateData: UpdateLeadRequest = {
          firstName: leadData.firstName,
          lastName: leadData.lastName,
          email: leadData.email,
          phone: leadData.phone,
          source: leadData.source,
          status: leadData.status
        };

        lead = await leadModel.update(existingLead.id, updateData);

        if (!lead) {
          throw new NotFoundError('Lead', existingLead.id);
        }

        // Update in Vin Solutions if we have a Vin Solutions ID
        if (lead.vinSolutionsId) {
          try {
            vinSolutionsLead = await vinSolutionsService.updateLead(lead.vinSolutionsId, {
              firstName: leadData.firstName,
              lastName: leadData.lastName,
              email: leadData.email,
              phone: leadData.phone,
              source: leadData.source,
              status: leadData.status,
              dealerId: vinSolutionsService['config'].dealerId
            });

            // Update local record with latest Vin Solutions data
            await leadModel.updateVinSolutionsId(lead.id, vinSolutionsLead.id!, vinSolutionsLead);
          } catch (error) {
            logger.warn('Failed to update lead in Vin Solutions', { 
              error: error instanceof Error ? error.message : 'Unknown error',
              leadId: lead.id,
              vinSolutionsId: lead.vinSolutionsId
            });
            // Continue with local update even if Vin Solutions fails
          }
        } else {
          // Create new lead in Vin Solutions
          try {
            vinSolutionsLead = await vinSolutionsService.createLead({
              firstName: leadData.firstName,
              lastName: leadData.lastName,
              email: leadData.email,
              phone: leadData.phone,
              source: leadData.source,
              status: leadData.status,
              dealerId: vinSolutionsService['config'].dealerId
            });

            // Update local record with Vin Solutions ID
            await leadModel.updateVinSolutionsId(lead.id, vinSolutionsLead.id!, vinSolutionsLead);
            lead.vinSolutionsId = vinSolutionsLead.id;
          } catch (error) {
            logger.warn('Failed to create lead in Vin Solutions', { 
              error: error instanceof Error ? error.message : 'Unknown error',
              leadId: lead.id
            });
            // Continue with local creation even if Vin Solutions fails
          }
        }
      } else {
        // Create new lead
        logger.info('Creating new lead', { tenantId });
        
        lead = await leadModel.create(leadData);

        // Create in Vin Solutions
        try {
          vinSolutionsLead = await vinSolutionsService.createLead({
            firstName: leadData.firstName,
            lastName: leadData.lastName,
            email: leadData.email,
            phone: leadData.phone,
            source: leadData.source,
            status: leadData.status,
            dealerId: vinSolutionsService['config'].dealerId
          });

          // Update local record with Vin Solutions ID
          await leadModel.updateVinSolutionsId(lead.id, vinSolutionsLead.id!, vinSolutionsLead);
          lead.vinSolutionsId = vinSolutionsLead.id;
        } catch (error) {
          logger.warn('Failed to create lead in Vin Solutions', { 
            error: error instanceof Error ? error.message : 'Unknown error',
            leadId: lead.id
          });
          // Continue with local creation even if Vin Solutions fails
        }
      }

      const response: ApiResponse<typeof lead> = {
        success: true,
        data: lead,
        meta: {
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id'] as string || 'unknown',
          tenantId
        }
      };

      res.status(201).json(response);
    } catch (error) {
      logger.error('Failed to create/update lead', { 
        error: error instanceof Error ? error.message : 'Unknown error',
        tenantId,
        leadData
      });
      throw error;
    }
  })
);

// GET /crm/leads/:id - Get lead by ID
router.get('/:id',
  requirePermission('crm:leads:read'),
  validateRequest({ params: schemas.idParam }),
  asyncHandler(async (req: Request, res: Response) => {
    const tenantId = req.tenant!.tenantId;
    const leadId = req.params.id;

    logger.info('Getting lead', { leadId, tenantId });

    const leadModel = new LeadModel(tenantId);
    const lead = await leadModel.findById(leadId);

    if (!lead) {
      throw new NotFoundError('Lead', leadId);
    }

    const response: ApiResponse<typeof lead> = {
      success: true,
      data: lead,
      meta: {
        timestamp: new Date().toISOString(),
        requestId: req.headers['x-request-id'] as string || 'unknown',
        tenantId
      }
    };

    res.json(response);
  })
);

// GET /crm/leads - List leads
router.get('/',
  requirePermission('crm:leads:read'),
  validateRequest({ query: schemas.listQuery }),
  asyncHandler(async (req: Request, res: Response) => {
    const tenantId = req.tenant!.tenantId;
    const limit = parseInt(req.query.limit as string) || 50;
    const offset = parseInt(req.query.offset as string) || 0;

    logger.info('Listing leads', { tenantId, limit, offset });

    const leadModel = new LeadModel(tenantId);
    const leads = await leadModel.list(limit, offset);

    const response: ApiResponse<typeof leads> = {
      success: true,
      data: leads,
      meta: {
        timestamp: new Date().toISOString(),
        requestId: req.headers['x-request-id'] as string || 'unknown',
        tenantId
      }
    };

    res.json(response);
  })
);

// PUT /crm/leads/:id - Update lead
router.put('/:id',
  requirePermission('crm:leads:update'),
  validateRequest({ 
    params: schemas.idParam,
    body: schemas.updateLead 
  }),
  asyncHandler(async (req: Request, res: Response) => {
    const tenantId = req.tenant!.tenantId;
    const leadId = req.params.id;
    const updateData: UpdateLeadRequest = req.body;

    logger.info('Updating lead', { leadId, tenantId, updateData });

    const leadModel = new LeadModel(tenantId);
    const lead = await leadModel.update(leadId, updateData);

    if (!lead) {
      throw new NotFoundError('Lead', leadId);
    }

    // Update in Vin Solutions if we have a Vin Solutions ID
    if (lead.vinSolutionsId) {
      try {
        const vinSolutionsLead = await vinSolutionsService.updateLead(lead.vinSolutionsId, {
          ...updateData,
          dealerId: vinSolutionsService['config'].dealerId
        });

        // Update local record with latest Vin Solutions data
        await leadModel.updateVinSolutionsId(lead.id, vinSolutionsLead.id!, vinSolutionsLead);
      } catch (error) {
        logger.warn('Failed to update lead in Vin Solutions', { 
          error: error instanceof Error ? error.message : 'Unknown error',
          leadId,
          vinSolutionsId: lead.vinSolutionsId
        });
        // Continue with local update even if Vin Solutions fails
      }
    }

    const response: ApiResponse<typeof lead> = {
      success: true,
      data: lead,
      meta: {
        timestamp: new Date().toISOString(),
        requestId: req.headers['x-request-id'] as string || 'unknown',
        tenantId
      }
    };

    res.json(response);
  })
);

// DELETE /crm/leads/:id - Delete lead
router.delete('/:id',
  requirePermission('crm:leads:delete'),
  validateRequest({ params: schemas.idParam }),
  asyncHandler(async (req: Request, res: Response) => {
    const tenantId = req.tenant!.tenantId;
    const leadId = req.params.id;

    logger.info('Deleting lead', { leadId, tenantId });

    const leadModel = new LeadModel(tenantId);
    const deleted = await leadModel.delete(leadId);

    if (!deleted) {
      throw new NotFoundError('Lead', leadId);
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
