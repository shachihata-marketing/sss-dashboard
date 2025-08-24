import { SupabaseClient } from '@supabase/supabase-js';
import { BaseRepository, QueryOptions } from './base.repository';
import { Campaign, CreateCampaign, UpdateCampaign } from '../types';
import { CampaignNotFoundError, BusinessLogicError, InvalidStateTransitionError } from '../errors';

export interface CampaignEntity extends Campaign {
  id: string;
  created_at: Date;
  updated_at: Date;
}

export interface CampaignFilters {
  organization_id?: string;
  status?: 'draft' | 'published';
  slug?: string;
}

export interface CampaignQueryOptions extends QueryOptions {
  filters?: CampaignFilters;
  includeCheckpoints?: boolean;
  includeCoupons?: boolean;
  includeRouletteItems?: boolean;
}

export class CampaignRepository extends BaseRepository<CampaignEntity> {
  constructor(supabase: SupabaseClient) {
    super(supabase, 'campaigns', 'CampaignRepository');
  }

  /**
   * Find campaign by slug within organization
   */
  async findBySlug(organizationId: string, slug: string): Promise<CampaignEntity | null> {
    try {
      this.logger.debug('Finding campaign by slug', {
        action: 'findBySlug',
        resource: 'campaigns',
        metadata: { organizationId, slug }
      });

      const { data, error } = await this.supabase
        .from(this.tableName)
        .select('*')
        .eq('organization_id', organizationId)
        .eq('slug', slug)
        .single();

      if (error) {
        if (error.code === 'PGRST116') {
          return null;
        }
        throw error;
      }

      return data as CampaignEntity;
    } catch (error) {
      this.logger.error(error as Error, {
        action: 'findBySlug',
        resource: 'campaigns',
        metadata: { organizationId, slug }
      });
      throw error;
    }
  }

  /**
   * Find campaigns with related data
   */
  async findManyWithRelations(options: CampaignQueryOptions = {}): Promise<{
    data: (CampaignEntity & {
      checkpoints?: any[];
      coupons?: any[];
      roulette_sets?: any[];
    })[];
    meta: any;
  }> {
    try {
      let selectQuery = '*';
      
      if (options.includeCheckpoints) {
        selectQuery += ', checkpoints(*)';
      }
      
      if (options.includeCoupons) {
        selectQuery += ', coupons(*)';
      }
      
      if (options.includeRouletteItems) {
        selectQuery += ', roulette_sets(*, roulette_items(*))';
      }

      const result = await this.findMany({
        ...options,
        select: selectQuery,
      });

      return result;
    } catch (error) {
      this.logger.error(error as Error, {
        action: 'findManyWithRelations',
        resource: 'campaigns',
        metadata: { options }
      });
      throw error;
    }
  }

  /**
   * Get campaigns by organization
   */
  async findByOrganization(
    organizationId: string, 
    options: Omit<CampaignQueryOptions, 'filters'> = {}
  ): Promise<{ data: CampaignEntity[]; meta: any }> {
    return this.findMany({
      ...options,
      filters: { ...options.filters, organization_id: organizationId },
    });
  }

  /**
   * Get published campaigns only
   */
  async findPublished(
    organizationId?: string,
    options: Omit<CampaignQueryOptions, 'filters'> = {}
  ): Promise<{ data: CampaignEntity[]; meta: any }> {
    const filters: CampaignFilters = { status: 'published' };
    if (organizationId) {
      filters.organization_id = organizationId;
    }

    return this.findMany({
      ...options,
      filters,
    });
  }

  /**
   * Create campaign with slug uniqueness validation
   */
  async create(data: CreateCampaign): Promise<CampaignEntity> {
    // Check slug uniqueness within organization
    const existing = await this.findBySlug(data.organization_id, data.slug);
    if (existing) {
      throw new BusinessLogicError(
        `Campaign with slug '${data.slug}' already exists in this organization`,
        {
          resource: 'campaigns',
          action: 'create',
          metadata: { slug: data.slug, organizationId: data.organization_id }
        }
      );
    }

    return super.create(data);
  }

  /**
   * Update campaign with business logic validation
   */
  async update(id: string, data: UpdateCampaign): Promise<CampaignEntity> {
    const existing = await this.findById(id);
    if (!existing) {
      throw new CampaignNotFoundError(`Campaign with ID ${id} not found`);
    }

    // Prevent slug changes if already published
    if (data.slug && data.slug !== existing.slug && existing.status === 'published') {
      throw new InvalidStateTransitionError(
        'Cannot change slug of published campaign',
        {
          resource: 'campaigns',
          action: 'update',
          metadata: { id, currentStatus: existing.status }
        }
      );
    }

    // Check slug uniqueness if changing slug
    if (data.slug && data.slug !== existing.slug) {
      const slugExists = await this.findBySlug(existing.organization_id, data.slug);
      if (slugExists) {
        throw new BusinessLogicError(
          `Campaign with slug '${data.slug}' already exists in this organization`,
          {
            resource: 'campaigns',
            action: 'update',
            metadata: { slug: data.slug, organizationId: existing.organization_id }
          }
        );
      }
    }

    return super.update(id, data);
  }

  /**
   * Publish campaign
   */
  async publish(id: string): Promise<CampaignEntity> {
    const campaign = await this.findById(id);
    if (!campaign) {
      throw new CampaignNotFoundError(`Campaign with ID ${id} not found`);
    }

    if (campaign.status === 'published') {
      throw new InvalidStateTransitionError(
        'Campaign is already published',
        {
          resource: 'campaigns',
          action: 'publish',
          metadata: { id, currentStatus: campaign.status }
        }
      );
    }

    // Validate campaign has required checkpoints
    const checkpointsCount = await this.supabase
      .from('checkpoints')
      .select('id', { count: 'exact', head: true })
      .eq('campaign_id', id);

    if (checkpointsCount.error) {
      throw new Error(`Failed to validate checkpoints: ${checkpointsCount.error.message}`);
    }

    if ((checkpointsCount.count || 0) === 0) {
      throw new BusinessLogicError(
        'Campaign must have at least one checkpoint before publishing',
        {
          resource: 'campaigns',
          action: 'publish',
          metadata: { id }
        }
      );
    }

    return this.update(id, { status: 'published' });
  }

  /**
   * Unpublish campaign (set back to draft)
   */
  async unpublish(id: string): Promise<CampaignEntity> {
    const campaign = await this.findById(id);
    if (!campaign) {
      throw new CampaignNotFoundError(`Campaign with ID ${id} not found`);
    }

    if (campaign.status === 'draft') {
      throw new InvalidStateTransitionError(
        'Campaign is already in draft status',
        {
          resource: 'campaigns',
          action: 'unpublish',
          metadata: { id, currentStatus: campaign.status }
        }
      );
    }

    return this.update(id, { status: 'draft' });
  }

  /**
   * Get campaign statistics
   */
  async getStatistics(id: string): Promise<{
    checkpointsCount: number;
    couponsCount: number;
    rouletteSetsCount: number;
    totalParticipants?: number;
  }> {
    try {
      const [checkpoints, coupons, rouletteSets] = await Promise.all([
        this.supabase
          .from('checkpoints')
          .select('id', { count: 'exact', head: true })
          .eq('campaign_id', id),
        this.supabase
          .from('coupons')
          .select('id', { count: 'exact', head: true })
          .eq('campaign_id', id),
        this.supabase
          .from('roulette_sets')
          .select('id', { count: 'exact', head: true })
          .eq('campaign_id', id),
      ]);

      if (checkpoints.error || coupons.error || rouletteSets.error) {
        throw new Error('Failed to fetch campaign statistics');
      }

      return {
        checkpointsCount: checkpoints.count || 0,
        couponsCount: coupons.count || 0,
        rouletteSetsCount: rouletteSets.count || 0,
      };
    } catch (error) {
      this.logger.error(error as Error, {
        action: 'getStatistics',
        resource: 'campaigns',
        metadata: { id }
      });
      throw error;
    }
  }

  /**
   * Duplicate campaign
   */
  async duplicate(
    id: string, 
    newSlug: string, 
    newTitle?: string
  ): Promise<CampaignEntity> {
    const original = await this.findById(id);
    if (!original) {
      throw new CampaignNotFoundError(`Campaign with ID ${id} not found`);
    }

    // Check new slug uniqueness
    const existing = await this.findBySlug(original.organization_id, newSlug);
    if (existing) {
      throw new BusinessLogicError(
        `Campaign with slug '${newSlug}' already exists in this organization`,
        {
          resource: 'campaigns',
          action: 'duplicate',
          metadata: { slug: newSlug, organizationId: original.organization_id }
        }
      );
    }

    const { id: _, created_at, updated_at, ...campaignData } = original;
    
    return this.create({
      ...campaignData,
      slug: newSlug,
      title: newTitle || `${original.title} (Copy)`,
      status: 'draft', // Always create as draft
    });
  }
}