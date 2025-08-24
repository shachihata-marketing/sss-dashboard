import { Campaign as BaseCampaign, CreateCampaign as BaseCreateCampaign, UpdateCampaign as BaseUpdateCampaign } from '@/lib/types'
import { CampaignId, OrganizationId } from '@/lib/types/enhanced'

/**
 * Campaign feature types
 */

// Re-export base types
export type Campaign = BaseCampaign
export type CreateCampaign = BaseCreateCampaign
export type UpdateCampaign = BaseUpdateCampaign

// Extended campaign types for UI
export interface CampaignWithStats extends Campaign {
  stats: {
    totalCheckpoints: number
    totalParticipants: number
    completionRate: number
    averageStamps: number
    rewardsDistributed: number
  }
}

export interface CampaignListItem {
  id: CampaignId
  title: string
  slug: string
  status: CampaignStatus
  organizationId: OrganizationId
  organizationName: string
  createdAt: Date
  updatedAt?: Date
  participantCount: number
  checkpointCount: number
}

export interface CampaignFormData extends Omit<CreateCampaign, 'organization_id'> {
  organizationId: string
}

export interface CampaignFilters {
  status?: CampaignStatus[]
  organizationId?: string
  search?: string
  dateRange?: {
    from: Date
    to: Date
  }
  tags?: string[]
}

export interface CampaignSortOptions {
  field: 'title' | 'created_at' | 'updated_at' | 'status' | 'participant_count'
  direction: 'asc' | 'desc'
}

// Campaign status types
export type CampaignStatus = 'draft' | 'published' | 'paused' | 'ended' | 'archived'

// Completion policy types  
export type CompletionMode = 'ALL' | 'AT_LEAST' | 'SPECIFIC_SET' | 'PER_CATEGORY_AT_LEAST' | 'SEQUENCE'

export type CompletionPolicy = 
  | { mode: 'ALL' }
  | { mode: 'AT_LEAST'; n: number }
  | { mode: 'SPECIFIC_SET'; required_checkpoint_ids: string[] }
  | { mode: 'PER_CATEGORY_AT_LEAST'; per_category: Record<string, number> }
  | { mode: 'SEQUENCE'; sequence_ids: string[] }

// Reward policy types
export type RewardType = 'NONE' | 'COUPON' | 'ROULETTE' | 'POINTS' | 'BADGE'

export interface RewardConfig {
  type: RewardType
  couponId?: string
  rouletteSetId?: string
  points?: number
  badgeId?: string
  limits: {
    perUser: number
  }
}

export interface StampRewardConfig extends RewardConfig {
  enabled: boolean
  everyN: number
  limits: {
    perUserPerDay: number
  }
}

export interface RewardPolicy {
  onComplete: RewardConfig
  onStamp: StampRewardConfig
}

// Campaign analytics types
export interface CampaignAnalytics {
  overview: {
    totalParticipants: number
    totalStamps: number
    completionRate: number
    averageTimeToComplete: number
  }
  participation: {
    dailySignups: Array<{ date: string; count: number }>
    participantsByRegion: Array<{ region: string; count: number }>
    deviceTypes: Array<{ type: string; percentage: number }>
  }
  engagement: {
    checkpointPopularity: Array<{ checkpointId: string; visits: number }>
    dropoffPoints: Array<{ checkpointId: string; dropoffRate: number }>
    timeSpentPerCheckpoint: Array<{ checkpointId: string; averageTime: number }>
  }
  rewards: {
    totalDistributed: number
    rewardsByType: Array<{ type: string; count: number }>
    redemptionRate: number
  }
}

// Campaign builder types
export interface CampaignBuilderState {
  campaign: Partial<Campaign>
  checkpoints: any[]
  isDirty: boolean
  isValid: boolean
  errors: Record<string, string[]>
}

export interface CampaignBuilderActions {
  updateCampaign: (updates: Partial<Campaign>) => void
  addCheckpoint: (checkpoint: any) => void
  updateCheckpoint: (id: string, updates: any) => void
  removeCheckpoint: (id: string) => void
  reorderCheckpoints: (fromIndex: number, toIndex: number) => void
  validate: () => boolean
  save: () => Promise<void>
  publish: () => Promise<void>
  reset: () => void
}