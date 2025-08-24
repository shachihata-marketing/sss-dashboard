import { SupabaseClient } from '@supabase/supabase-js';
import { BaseRepository, QueryOptions } from './base.repository';
import { Checkpoint, CreateCheckpoint } from '../types';
import { ResourceNotFoundError, BusinessLogicError } from '../errors';

export interface CheckpointEntity extends Checkpoint {
  id: string;
  created_at: Date;
  updated_at?: Date;
}

export interface CheckpointFilters {
  campaign_id?: string;
  type?: 'SOUND' | 'QR' | 'NFC' | 'GPS';
  category?: string;
}

export interface CheckpointQueryOptions extends QueryOptions {
  filters?: CheckpointFilters;
  includeCampaign?: boolean;
}

export class CheckpointRepository extends BaseRepository<CheckpointEntity> {
  constructor(supabase: SupabaseClient) {
    super(supabase, 'checkpoints', 'CheckpointRepository');
  }

  /**
   * Find checkpoints by campaign
   */
  async findByCampaign(
    campaignId: string,
    options: Omit<CheckpointQueryOptions, 'filters'> = {}
  ): Promise<{ data: CheckpointEntity[]; meta: any }> {
    return this.findMany({
      ...options,
      filters: { campaign_id: campaignId },
      sort: options.sort || { field: 'sort_order', direction: 'asc' },
    });
  }

  /**
   * Find checkpoints by type
   */
  async findByType(
    type: 'SOUND' | 'QR' | 'NFC' | 'GPS',
    campaignId?: string,
    options: Omit<CheckpointQueryOptions, 'filters'> = {}
  ): Promise<{ data: CheckpointEntity[]; meta: any }> {
    const filters: CheckpointFilters = { type };
    if (campaignId) {
      filters.campaign_id = campaignId;
    }

    return this.findMany({
      ...options,
      filters,
    });
  }

  /**
   * Find checkpoints by category
   */
  async findByCategory(
    category: string,
    campaignId?: string,
    options: Omit<CheckpointQueryOptions, 'filters'> = {}
  ): Promise<{ data: CheckpointEntity[]; meta: any }> {
    const filters: CheckpointFilters = { category };
    if (campaignId) {
      filters.campaign_id = campaignId;
    }

    return this.findMany({
      ...options,
      filters,
    });
  }

  /**
   * Create checkpoint with validation
   */
  async create(data: CreateCheckpoint): Promise<CheckpointEntity> {
    // Validate type-specific requirements
    this.validateCheckpointData(data);

    // Set sort_order if not provided
    if (data.sort_order === undefined) {
      const maxOrder = await this.getMaxSortOrder(data.campaign_id);
      data.sort_order = maxOrder + 1;
    }

    return super.create(data);
  }

  /**
   * Update checkpoint with validation
   */
  async update(id: string, data: Partial<CreateCheckpoint>): Promise<CheckpointEntity> {
    const existing = await this.findById(id);
    if (!existing) {
      throw new ResourceNotFoundError(`Checkpoint with ID ${id} not found`);
    }

    // Validate type-specific requirements if type is being changed
    if (data.type || data.meta || data.geo || data.qr_payload || data.nfc_uid) {
      const updatedData = { ...existing, ...data };
      this.validateCheckpointData(updatedData);
    }

    return super.update(id, data);
  }

  /**
   * Reorder checkpoints
   */
  async reorder(campaignId: string, orderedIds: string[]): Promise<void> {
    try {
      this.logger.debug('Reordering checkpoints', {
        action: 'reorder',
        resource: 'checkpoints',
        metadata: { campaignId, orderedIds }
      });

      // Verify all checkpoints belong to the campaign
      const { data: checkpoints, error } = await this.supabase
        .from(this.tableName)
        .select('id')
        .eq('campaign_id', campaignId)
        .in('id', orderedIds);

      if (error) {
        throw error;
      }

      if (checkpoints.length !== orderedIds.length) {
        throw new BusinessLogicError(
          'Some checkpoints do not belong to the specified campaign',
          {
            resource: 'checkpoints',
            action: 'reorder',
            metadata: { campaignId, orderedIds, foundIds: checkpoints.map(c => c.id) }
          }
        );
      }

      // Update sort_order for each checkpoint
      const updates = orderedIds.map((id, index) => 
        this.supabase
          .from(this.tableName)
          .update({ sort_order: index })
          .eq('id', id)
      );

      await Promise.all(updates);

      this.logger.info('Checkpoints reordered successfully', {
        action: 'reorder',
        resource: 'checkpoints',
        metadata: { campaignId, count: orderedIds.length }
      });
    } catch (error) {
      this.logger.error(error as Error, {
        action: 'reorder',
        resource: 'checkpoints',
        metadata: { campaignId, orderedIds }
      });
      throw error;
    }
  }

  /**
   * Duplicate checkpoint
   */
  async duplicate(id: string, newTitle?: string): Promise<CheckpointEntity> {
    const original = await this.findById(id);
    if (!original) {
      throw new ResourceNotFoundError(`Checkpoint with ID ${id} not found`);
    }

    const { id: _, created_at, updated_at, ...checkpointData } = original;
    
    // Get next sort order
    const maxOrder = await this.getMaxSortOrder(original.campaign_id);

    return this.create({
      ...checkpointData,
      title: newTitle || `${original.title} (Copy)`,
      sort_order: maxOrder + 1,
    });
  }

  /**
   * Get checkpoint categories for a campaign
   */
  async getCategories(campaignId: string): Promise<string[]> {
    try {
      const { data, error } = await this.supabase
        .from(this.tableName)
        .select('category')
        .eq('campaign_id', campaignId)
        .not('category', 'is', null);

      if (error) {
        throw error;
      }

      // Extract unique categories
      const categories = [...new Set(data.map(item => item.category).filter(Boolean))];
      return categories;
    } catch (error) {
      this.logger.error(error as Error, {
        action: 'getCategories',
        resource: 'checkpoints',
        metadata: { campaignId }
      });
      throw error;
    }
  }

  /**
   * Get checkpoint statistics by campaign
   */
  async getStatistics(campaignId: string): Promise<{
    total: number;
    byType: Record<string, number>;
    byCategory: Record<string, number>;
    hasGeoFencing: boolean;
  }> {
    try {
      const { data, error } = await this.supabase
        .from(this.tableName)
        .select('type, category, geo')
        .eq('campaign_id', campaignId);

      if (error) {
        throw error;
      }

      const byType: Record<string, number> = {};
      const byCategory: Record<string, number> = {};
      let hasGeoFencing = false;

      data.forEach(checkpoint => {
        // Count by type
        byType[checkpoint.type] = (byType[checkpoint.type] || 0) + 1;

        // Count by category
        if (checkpoint.category) {
          byCategory[checkpoint.category] = (byCategory[checkpoint.category] || 0) + 1;
        }

        // Check for geo-fencing
        if (checkpoint.geo) {
          hasGeoFencing = true;
        }
      });

      return {
        total: data.length,
        byType,
        byCategory,
        hasGeoFencing,
      };
    } catch (error) {
      this.logger.error(error as Error, {
        action: 'getStatistics',
        resource: 'checkpoints',
        metadata: { campaignId }
      });
      throw error;
    }
  }

  /**
   * Find checkpoint by QR payload
   */
  async findByQRPayload(qrPayload: string): Promise<CheckpointEntity | null> {
    try {
      const { data, error } = await this.supabase
        .from(this.tableName)
        .select('*')
        .eq('type', 'QR')
        .eq('qr_payload', qrPayload)
        .single();

      if (error) {
        if (error.code === 'PGRST116') {
          return null;
        }
        throw error;
      }

      return data as CheckpointEntity;
    } catch (error) {
      this.logger.error(error as Error, {
        action: 'findByQRPayload',
        resource: 'checkpoints',
        metadata: { qrPayload }
      });
      throw error;
    }
  }

  /**
   * Find checkpoint by NFC UID
   */
  async findByNFCUID(nfcUid: string): Promise<CheckpointEntity | null> {
    try {
      const { data, error } = await this.supabase
        .from(this.tableName)
        .select('*')
        .eq('type', 'NFC')
        .eq('nfc_uid', nfcUid)
        .single();

      if (error) {
        if (error.code === 'PGRST116') {
          return null;
        }
        throw error;
      }

      return data as CheckpointEntity;
    } catch (error) {
      this.logger.error(error as Error, {
        action: 'findByNFCUID',
        resource: 'checkpoints',
        metadata: { nfcUid }
      });
      throw error;
    }
  }

  /**
   * Get maximum sort order for campaign
   */
  private async getMaxSortOrder(campaignId: string): Promise<number> {
    try {
      const { data, error } = await this.supabase
        .from(this.tableName)
        .select('sort_order')
        .eq('campaign_id', campaignId)
        .order('sort_order', { ascending: false })
        .limit(1)
        .single();

      if (error && error.code !== 'PGRST116') {
        throw error;
      }

      return data?.sort_order || 0;
    } catch (error) {
      this.logger.error(error as Error, {
        action: 'getMaxSortOrder',
        resource: 'checkpoints',
        metadata: { campaignId }
      });
      throw error;
    }
  }

  /**
   * Validate checkpoint type-specific data
   */
  private validateCheckpointData(data: CreateCheckpoint | Checkpoint): void {
    switch (data.type) {
      case 'SOUND':
        if (!data.meta || data.meta.length < 1 || data.meta.length > 256) {
          throw new BusinessLogicError(
            'SOUND checkpoints must have meta field with 1-256 characters',
            {
              resource: 'checkpoints',
              action: 'validate',
              metadata: { type: data.type, metaLength: data.meta?.length }
            }
          );
        }
        break;

      case 'GPS':
        if (!data.geo || !data.geo.lat || !data.geo.lng || !data.geo.radiusM) {
          throw new BusinessLogicError(
            'GPS checkpoints must have geo field with lat, lng, and radiusM',
            {
              resource: 'checkpoints',
              action: 'validate',
              metadata: { type: data.type, hasGeo: !!data.geo }
            }
          );
        }
        if (data.geo.radiusM < 1) {
          throw new BusinessLogicError(
            'GPS checkpoint radius must be at least 1 meter',
            {
              resource: 'checkpoints',
              action: 'validate',
              metadata: { type: data.type, radius: data.geo.radiusM }
            }
          );
        }
        break;

      case 'QR':
        if (!data.qr_payload || data.qr_payload.length === 0) {
          throw new BusinessLogicError(
            'QR checkpoints must have qr_payload field',
            {
              resource: 'checkpoints',
              action: 'validate',
              metadata: { type: data.type, hasPayload: !!data.qr_payload }
            }
          );
        }
        break;

      case 'NFC':
        if (!data.nfc_uid || data.nfc_uid.length === 0) {
          throw new BusinessLogicError(
            'NFC checkpoints must have nfc_uid field',
            {
              resource: 'checkpoints',
              action: 'validate',
              metadata: { type: data.type, hasUID: !!data.nfc_uid }
            }
          );
        }
        break;

      default:
        throw new BusinessLogicError(
          `Unknown checkpoint type: ${data.type}`,
          {
            resource: 'checkpoints',
            action: 'validate',
            metadata: { type: data.type }
          }
        );
    }
  }
}