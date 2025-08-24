import { CampaignRepository, CampaignEntity } from '../repositories/campaign.repository';
import { CheckpointRepository } from '../repositories/checkpoint.repository';
import { OrganizationRepository } from '../repositories/organization.repository';
import { CreateCampaign, UpdateCampaign, Campaign } from '../types';
import { 
  CampaignNotFoundError, 
  OrganizationNotFoundError, 
  BusinessLogicError,
  InsufficientPermissionsError 
} from '../errors';
import { Logger, logPerformance } from '../logger';
import { supabase } from '../supabase';

export interface CampaignServiceOptions {
  organizationId?: string;
  userId?: string;
}

export interface CampaignListOptions {
  page?: number;
  limit?: number;
  search?: string;
  status?: 'draft' | 'published';
  includeRelations?: boolean;
}

export class CampaignService {
  private campaignRepo: CampaignRepository;
  private checkpointRepo: CheckpointRepository;
  private organizationRepo: OrganizationRepository;
  private logger: Logger;

  constructor() {
    this.campaignRepo = new CampaignRepository(supabase);
    this.checkpointRepo = new CheckpointRepository(supabase);
    this.organizationRepo = new OrganizationRepository(supabase);
    this.logger = new Logger('CampaignService');
  }

  /**
   * Get campaign by ID with organization validation
   */
  @logPerformance('getCampaignById')
  async getCampaignById(
    id: string, 
    options: CampaignServiceOptions = {}
  ): Promise<CampaignEntity> {
    const campaign = await this.campaignRepo.findById(id);
    
    if (!campaign) {
      throw new CampaignNotFoundError(`Campaign with ID ${id} not found`);
    }

    // Validate organization access if provided
    if (options.organizationId && campaign.organization_id !== options.organizationId) {
      throw new InsufficientPermissionsError(
        'Campaign does not belong to the specified organization',
        {
          resource: 'campaigns',
          action: 'getCampaignById',
          organizationId: options.organizationId,
          metadata: { campaignId: id, campaignOrgId: campaign.organization_id }
        }
      );
    }

    return campaign;
  }

  /**
   * Get campaign by slug within organization
   */
  @logPerformance('getCampaignBySlug')
  async getCampaignBySlug(
    organizationId: string, 
    slug: string
  ): Promise<CampaignEntity | null> {
    // Validate organization exists
    const organization = await this.organizationRepo.findById(organizationId);
    if (!organization) {
      throw new OrganizationNotFoundError(`Organization with ID ${organizationId} not found`);
    }

    return this.campaignRepo.findBySlug(organizationId, slug);
  }

  /**
   * List campaigns for organization
   */
  @logPerformance('listCampaigns')
  async listCampaigns(
    organizationId: string,
    options: CampaignListOptions = {}
  ): Promise<{
    campaigns: CampaignEntity[];
    meta: {
      total: number;
      page: number;
      limit: number;
      totalPages: number;
      hasNext: boolean;
      hasPrev: boolean;
    };
  }> {
    // Validate organization exists
    const organization = await this.organizationRepo.findById(organizationId);
    if (!organization) {
      throw new OrganizationNotFoundError(`Organization with ID ${organizationId} not found`);
    }

    const queryOptions = {
      pagination: {
        page: options.page || 1,
        limit: options.limit || 20,
      },
      sort: { field: 'created_at', direction: 'desc' as const },
      filters: {
        organization_id: organizationId,
        ...(options.status && { status: options.status }),
      },
      ...(options.includeRelations && {
        includeCheckpoints: true,
        includeCoupons: true,
        includeRouletteItems: true,
      }),
    };

    let result;
    if (options.includeRelations) {
      result = await this.campaignRepo.findManyWithRelations(queryOptions);
    } else {
      result = await this.campaignRepo.findMany(queryOptions);
    }

    return {
      campaigns: result.data,
      meta: result.meta,
    };
  }

  /**
   * Create new campaign
   */
  @logPerformance('createCampaign')
  async createCampaign(
    data: CreateCampaign,
    options: CampaignServiceOptions = {}
  ): Promise<CampaignEntity> {
    // Validate organization exists
    const organization = await this.organizationRepo.findById(data.organization_id);
    if (!organization) {
      throw new OrganizationNotFoundError(`Organization with ID ${data.organization_id} not found`);
    }

    // Validate organization access if provided
    if (options.organizationId && data.organization_id !== options.organizationId) {
      throw new InsufficientPermissionsError(
        'Cannot create campaign for different organization',
        {
          resource: 'campaigns',
          action: 'createCampaign',
          organizationId: options.organizationId,
          metadata: { targetOrgId: data.organization_id }
        }
      );
    }

    // Validate FP database URL format
    if (!this.isValidFPDatabaseUrl(data.fp_db_url)) {
      throw new BusinessLogicError(
        'Invalid FP database URL format. Must be HTTPS and end with /packed.db',
        {
          resource: 'campaigns',
          action: 'createCampaign',
          metadata: { fpDbUrl: data.fp_db_url }
        }
      );
    }

    const campaign = await this.campaignRepo.create(data);

    this.logger.info('Campaign created successfully', {
      action: 'createCampaign',
      resource: 'campaigns',
      organizationId: data.organization_id,
      metadata: { campaignId: campaign.id, slug: campaign.slug }
    });

    return campaign;
  }

  /**
   * Update campaign
   */
  @logPerformance('updateCampaign')
  async updateCampaign(
    id: string,
    data: UpdateCampaign,
    options: CampaignServiceOptions = {}
  ): Promise<CampaignEntity> {
    const existing = await this.getCampaignById(id, options);

    // Validate FP database URL format if being updated
    if (data.fp_db_url && !this.isValidFPDatabaseUrl(data.fp_db_url)) {
      throw new BusinessLogicError(
        'Invalid FP database URL format. Must be HTTPS and end with /packed.db',
        {
          resource: 'campaigns',
          action: 'updateCampaign',
          metadata: { fpDbUrl: data.fp_db_url }
        }
      );
    }

    const updated = await this.campaignRepo.update(id, data);

    this.logger.info('Campaign updated successfully', {
      action: 'updateCampaign',
      resource: 'campaigns',
      organizationId: existing.organization_id,
      metadata: { campaignId: id }
    });

    return updated;
  }

  /**
   * Delete campaign
   */
  @logPerformance('deleteCampaign')
  async deleteCampaign(
    id: string,
    options: CampaignServiceOptions = {}
  ): Promise<void> {
    const campaign = await this.getCampaignById(id, options);

    // Check if campaign has dependent records
    const stats = await this.campaignRepo.getStatistics(id);
    
    if (stats.checkpointsCount > 0 || stats.couponsCount > 0 || stats.rouletteSetsCount > 0) {
      throw new BusinessLogicError(
        'Cannot delete campaign with associated checkpoints, coupons, or roulette sets',
        {
          resource: 'campaigns',
          action: 'deleteCampaign',
          metadata: { campaignId: id, stats }
        }
      );
    }

    await this.campaignRepo.delete(id);

    this.logger.info('Campaign deleted successfully', {
      action: 'deleteCampaign',
      resource: 'campaigns',
      organizationId: campaign.organization_id,
      metadata: { campaignId: id }
    });
  }

  /**
   * Publish campaign
   */
  @logPerformance('publishCampaign')
  async publishCampaign(
    id: string,
    options: CampaignServiceOptions = {}
  ): Promise<CampaignEntity> {
    const campaign = await this.getCampaignById(id, options);

    // Additional business validation
    await this.validateCampaignForPublishing(id);

    const published = await this.campaignRepo.publish(id);

    this.logger.info('Campaign published successfully', {
      action: 'publishCampaign',
      resource: 'campaigns',
      organizationId: campaign.organization_id,
      metadata: { campaignId: id }
    });

    return published;
  }

  /**
   * Unpublish campaign
   */
  @logPerformance('unpublishCampaign')
  async unpublishCampaign(
    id: string,
    options: CampaignServiceOptions = {}
  ): Promise<CampaignEntity> {
    const campaign = await this.getCampaignById(id, options);

    const unpublished = await this.campaignRepo.unpublish(id);

    this.logger.info('Campaign unpublished successfully', {
      action: 'unpublishCampaign',
      resource: 'campaigns',
      organizationId: campaign.organization_id,
      metadata: { campaignId: id }
    });

    return unpublished;
  }

  /**
   * Duplicate campaign
   */
  @logPerformance('duplicateCampaign')
  async duplicateCampaign(
    id: string,
    newSlug: string,
    newTitle?: string,
    options: CampaignServiceOptions = {}
  ): Promise<CampaignEntity> {
    const original = await this.getCampaignById(id, options);

    const duplicated = await this.campaignRepo.duplicate(id, newSlug, newTitle);

    // Copy checkpoints
    const { data: checkpoints } = await this.checkpointRepo.findByCampaign(id);
    
    for (const checkpoint of checkpoints) {
      const { id: _, campaign_id, created_at, updated_at, ...checkpointData } = checkpoint;
      await this.checkpointRepo.create({
        ...checkpointData,
        campaign_id: duplicated.id,
      });
    }

    this.logger.info('Campaign duplicated successfully', {
      action: 'duplicateCampaign',
      resource: 'campaigns',
      organizationId: original.organization_id,
      metadata: { originalId: id, duplicatedId: duplicated.id, checkpointsCount: checkpoints.length }
    });

    return duplicated;
  }

  /**
   * Get campaign statistics
   */
  @logPerformance('getCampaignStatistics')
  async getCampaignStatistics(
    id: string,
    options: CampaignServiceOptions = {}
  ): Promise<{
    campaign: CampaignEntity;
    checkpoints: {
      total: number;
      byType: Record<string, number>;
      byCategory: Record<string, number>;
      hasGeoFencing: boolean;
    };
    couponsCount: number;
    rouletteSetsCount: number;
  }> {
    const campaign = await this.getCampaignById(id, options);
    
    const [campaignStats, checkpointStats] = await Promise.all([
      this.campaignRepo.getStatistics(id),
      this.checkpointRepo.getStatistics(id),
    ]);

    return {
      campaign,
      checkpoints: checkpointStats,
      couponsCount: campaignStats.couponsCount,
      rouletteSetsCount: campaignStats.rouletteSetsCount,
    };
  }

  /**
   * Validate campaign for publishing
   */
  private async validateCampaignForPublishing(campaignId: string): Promise<void> {
    const stats = await this.campaignRepo.getStatistics(campaignId);

    if (stats.checkpointsCount === 0) {
      throw new BusinessLogicError(
        'Campaign must have at least one checkpoint before publishing',
        {
          resource: 'campaigns',
          action: 'validateForPublishing',
          metadata: { campaignId, checkpointsCount: stats.checkpointsCount }
        }
      );
    }

    // Additional validation rules can be added here
    // e.g., validate that all required fields are filled
    // validate that reward policies are properly configured
  }

  /**
   * Validate FP database URL format
   */
  private isValidFPDatabaseUrl(url: string): boolean {
    try {
      const urlObj = new URL(url);
      return urlObj.protocol === 'https:' && url.endsWith('/packed.db');
    } catch {
      return false;
    }
  }
}