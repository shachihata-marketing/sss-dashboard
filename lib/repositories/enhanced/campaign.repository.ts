import { SupabaseClient } from '@supabase/supabase-js'
import { EnhancedBaseRepository, FindManyOptions, FilterOptions } from './base.repository'
import { Campaign, CreateCampaign, UpdateCampaign } from '@/lib/types'
import { CampaignId, OrganizationId } from '@/lib/types/enhanced'
import { BusinessLogicError, CampaignAlreadyPublishedError } from '@/lib/errors/app-error'

export interface CampaignFilters extends FilterOptions {
  organization_id?: string
  status?: 'draft' | 'published' | 'ended'
  search?: string
  date_range?: {
    start: string
    end: string
  }
}

export interface CampaignWithRelations extends Campaign {
  organization?: {
    id: string
    name: string
    subdomain: string
  }
  checkpoints?: Array<{
    id: string
    title: string
    type: string
  }>
  _count?: {
    checkpoints: number
    participants: number
  }
}

export class CampaignRepository extends EnhancedBaseRepository<Campaign> {
  constructor(supabase: SupabaseClient) {
    super(supabase, 'campaigns', {
      organization: 'organizations(id,name,subdomain)',
      checkpoints: 'checkpoints(id,title,type)',
      stats: '_count:checkpoints(count),_participants:campaign_participants(count)'
    })
  }

  /**
   * Find campaigns by organization
   */
  async findByOrganization(
    organizationId: OrganizationId,
    options: FindManyOptions = {}
  ) {
    return this.findMany({
      ...options,
      filters: {
        ...options.filters,
        organization_id: organizationId
      }
    })
  }

  /**
   * Find campaigns by status
   */
  async findByStatus(status: Campaign['status'], options: FindManyOptions = {}) {
    return this.findMany({
      ...options,
      filters: {
        ...options.filters,
        status
      }
    })
  }

  /**
   * Find published campaigns
   */
  async findPublished(options: FindManyOptions = {}) {
    return this.findByStatus('published', options)
  }

  /**
   * Find campaigns by slug within organization
   */
  async findBySlug(organizationId: OrganizationId, slug: string): Promise<Campaign | null> {
    return this.findOne({
      organization_id: organizationId,
      slug
    })
  }

  /**
   * Check if slug is unique within organization
   */
  async isSlugUnique(organizationId: OrganizationId, slug: string, excludeId?: CampaignId): Promise<boolean> {
    const filters: FilterOptions = {
      organization_id: organizationId,
      slug
    }

    if (excludeId) {
      filters.id = { operator: 'neq', value: excludeId }
    }

    const count = await this.count(filters)
    return count === 0
  }

  /**
   * Publish a campaign
   */
  async publish(id: CampaignId): Promise<Campaign> {
    const campaign = await this.findById(id)
    
    if (!campaign) {
      throw new BusinessLogicError('Campaign not found')
    }

    if (campaign.status === 'published') {
      throw new CampaignAlreadyPublishedError()
    }

    // Validate campaign is ready for publishing
    await this.validateForPublishing(campaign)

    return this.update(id, {
      status: 'published',
      published_at: new Date().toISOString()
    } as UpdateCampaign)
  }

  /**
   * Unpublish a campaign
   */
  async unpublish(id: CampaignId): Promise<Campaign> {
    const campaign = await this.findById(id)
    
    if (!campaign) {
      throw new BusinessLogicError('Campaign not found')
    }

    if (campaign.status !== 'published') {
      throw new BusinessLogicError('Campaign is not published')
    }

    return this.update(id, {
      status: 'draft'
    } as UpdateCampaign)
  }

  /**
   * Duplicate a campaign
   */
  async duplicate(
    id: CampaignId, 
    newTitle: string, 
    newSlug: string,
    organizationId?: OrganizationId
  ): Promise<Campaign> {
    const original = await this.findById(id, {
      include: ['checkpoints']
    })

    if (!original) {
      throw new BusinessLogicError('Original campaign not found')
    }

    const targetOrgId = organizationId || original.organization_id

    // Check slug uniqueness
    const isUnique = await this.isSlugUnique(targetOrgId, newSlug)
    if (!isUnique) {
      throw new BusinessLogicError('Slug already exists in target organization')
    }

    // Create the duplicate
    const duplicateData: CreateCampaign = {
      organization_id: targetOrgId,
      title: newTitle,
      slug: newSlug,
      summary: original.summary,
      hero_image: original.hero_image,
      rules_md: original.rules_md,
      min_stamps: original.min_stamps,
      completion_policy: original.completion_policy,
      reward_policy: original.reward_policy,
      status: 'draft',
      // Generate a temporary fp_db_url (would need to be updated)
      fp_db_url: `https://temp.example.com/${newSlug}/packed.db`
    }

    const newCampaign = await this.create(duplicateData)

    // Duplicate checkpoints if they exist
    if (original.checkpoints && original.checkpoints.length > 0) {
      await this.duplicateCheckpoints(original.id, newCampaign.id)
    }

    return newCampaign
  }

  /**
   * Get campaign statistics
   */
  async getStatistics(id: CampaignId) {
    try {
      const [campaign, checkpointCount, participantCount] = await Promise.all([
        this.findById(id),
        this.supabase
          .from('checkpoints')
          .select('*', { count: 'exact', head: true })
          .eq('campaign_id', id),
        this.supabase
          .from('campaign_participants')
          .select('*', { count: 'exact', head: true })
          .eq('campaign_id', id)
      ])

      if (!campaign) {
        throw new BusinessLogicError('Campaign not found')
      }

      return {
        campaign,
        statistics: {
          checkpoints: checkpointCount.count || 0,
          participants: participantCount.count || 0,
          completionRate: 0, // Would need to calculate from completion data
          averageStamps: 0   // Would need to calculate from stamp data
        }
      }
    } catch (error) {
      this.handleError(error, 'getStatistics', { id })
      throw error
    }
  }

  /**
   * Bulk update campaign status
   */
  async bulkUpdateStatus(
    ids: CampaignId[], 
    status: Campaign['status'],
    organizationId?: OrganizationId
  ): Promise<Campaign[]> {
    const filters: FilterOptions = {
      id: { operator: 'in', value: ids }
    }

    if (organizationId) {
      filters.organization_id = organizationId
    }

    return this.updateMany(filters, { status } as UpdateCampaign)
  }

  /**
   * Search campaigns with full-text search
   */
  async search(query: string, options: FindManyOptions = {}) {
    return this.findMany({
      ...options,
      search: {
        query,
        fields: ['title', 'summary', 'slug'],
        mode: 'contains'
      }
    })
  }

  // Validation methods
  protected async validateCreate(data: CreateCampaign): Promise<void> {
    // Check organization exists
    const { count: orgCount } = await this.supabase
      .from('organizations')
      .select('*', { count: 'exact', head: true })
      .eq('id', data.organization_id)

    if (!orgCount || orgCount === 0) {
      throw new BusinessLogicError('Organization not found')
    }

    // Check slug uniqueness
    const isUnique = await this.isSlugUnique(data.organization_id, data.slug)
    if (!isUnique) {
      throw new BusinessLogicError('Campaign slug already exists in this organization')
    }

    // Validate fp_db_url format
    if (!data.fp_db_url.endsWith('/packed.db')) {
      throw new BusinessLogicError('fp_db_url must end with /packed.db')
    }
  }

  protected async validateUpdate(id: string, data: UpdateCampaign): Promise<void> {
    // If updating slug, check uniqueness
    if (data.slug) {
      const campaign = await this.findById(id)
      if (campaign) {
        const isUnique = await this.isSlugUnique(campaign.organization_id, data.slug, id as CampaignId)
        if (!isUnique) {
          throw new BusinessLogicError('Campaign slug already exists in this organization')
        }
      }
    }

    // Validate status transitions
    if (data.status) {
      const campaign = await this.findById(id)
      if (campaign) {
        this.validateStatusTransition(campaign.status, data.status)
      }
    }
  }

  protected async validateDelete(id: string): Promise<void> {
    const campaign = await this.findById(id)
    
    if (!campaign) {
      throw new BusinessLogicError('Campaign not found')
    }

    if (campaign.status === 'published') {
      throw new BusinessLogicError('Cannot delete published campaign. Unpublish first.')
    }

    // Check for participants
    const { count: participantCount } = await this.supabase
      .from('campaign_participants')
      .select('*', { count: 'exact', head: true })
      .eq('campaign_id', id)

    if (participantCount && participantCount > 0) {
      throw new BusinessLogicError('Cannot delete campaign with participants')
    }
  }

  // Helper methods
  private async validateForPublishing(campaign: Campaign): Promise<void> {
    // Check if campaign has at least one checkpoint
    const { count: checkpointCount } = await this.supabase
      .from('checkpoints')
      .select('*', { count: 'exact', head: true })
      .eq('campaign_id', campaign.id)

    if (!checkpointCount || checkpointCount === 0) {
      throw new BusinessLogicError('Campaign must have at least one checkpoint to be published')
    }

    // Validate completion policy
    if (campaign.completion_policy.mode === 'AT_LEAST') {
      if (campaign.completion_policy.n > checkpointCount) {
        throw new BusinessLogicError('Completion policy requires more checkpoints than available')
      }
    }

    // Additional validation rules can be added here
  }

  private validateStatusTransition(currentStatus: string, newStatus: string): void {
    const validTransitions: Record<string, string[]> = {
      'draft': ['published'],
      'published': ['draft', 'ended'],
      'ended': []
    }

    const allowed = validTransitions[currentStatus] || []
    if (!allowed.includes(newStatus)) {
      throw new BusinessLogicError(`Cannot transition from ${currentStatus} to ${newStatus}`)
    }
  }

  private async duplicateCheckpoints(originalCampaignId: string, newCampaignId: string): Promise<void> {
    const { data: checkpoints } = await this.supabase
      .from('checkpoints')
      .select('*')
      .eq('campaign_id', originalCampaignId)

    if (checkpoints && checkpoints.length > 0) {
      const duplicateCheckpoints = checkpoints.map(checkpoint => ({
        ...checkpoint,
        id: undefined, // Let the database generate new IDs
        campaign_id: newCampaignId,
        created_at: undefined,
        updated_at: undefined
      }))

      await this.supabase
        .from('checkpoints')
        .insert(duplicateCheckpoints)
    }
  }

  // Lifecycle hooks
  protected async afterCreate(entity: Campaign): Promise<void> {
    // Log campaign creation
    await this.supabase
      .from('audit_logs')
      .insert({
        action: 'CAMPAIGN_CREATED',
        entity: 'campaign',
        entity_id: entity.id,
        details: {
          organization_id: entity.organization_id,
          title: entity.title,
          slug: entity.slug
        }
      })
  }

  protected async afterUpdate(entity: Campaign): Promise<void> {
    // Log campaign update
    await this.supabase
      .from('audit_logs')
      .insert({
        action: 'CAMPAIGN_UPDATED',
        entity: 'campaign',
        entity_id: entity.id,
        details: {
          organization_id: entity.organization_id,
          title: entity.title,
          status: entity.status
        }
      })
  }

  protected async afterDelete(id: string): Promise<void> {
    // Log campaign deletion
    await this.supabase
      .from('audit_logs')
      .insert({
        action: 'CAMPAIGN_DELETED',
        entity: 'campaign',
        entity_id: id
      })
  }
}