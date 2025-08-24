/**
 * Main Features Barrel Export
 * 
 * This file exports all features in the application following a feature-based architecture.
 * Each feature is self-contained with its own components, hooks, services, and types.
 */

// Core Features
export * as Auth from './auth'
export * as Organizations from './organizations'
export * as Campaigns from './campaigns'
export * as Checkpoints from './checkpoints'
export * as Rewards from './rewards'
export * as Analytics from './analytics'

// Admin Features
export * as UserManagement from './admin/user-management'
export * as SystemSettings from './admin/system-settings'
export * as AuditLogs from './admin/audit-logs'

// Public Features
export * as SiteBuilder from './site-builder'
export * as StampCollection from './stamp-collection'
export * as RewardRedemption from './reward-redemption'

// Shared
export * as SharedComponents from '../shared/components'
export * as SharedHooks from '../shared/hooks'
export * as SharedUtils from '../shared/utils'

// Re-export commonly used types
export type { 
  AuthUser, 
  AuthSession 
} from './auth/types'

export type { 
  Campaign, 
  CampaignStatus 
} from './campaigns/types'

export type { 
  Organization, 
  OrganizationBrand 
} from './organizations/types'

export type { 
  Checkpoint, 
  CheckpointType 
} from './checkpoints/types'

// Feature registry for dynamic loading
export const FEATURES = {
  AUTH: 'auth',
  ORGANIZATIONS: 'organizations', 
  CAMPAIGNS: 'campaigns',
  CHECKPOINTS: 'checkpoints',
  REWARDS: 'rewards',
  ANALYTICS: 'analytics',
  USER_MANAGEMENT: 'admin/user-management',
  SYSTEM_SETTINGS: 'admin/system-settings',
  AUDIT_LOGS: 'admin/audit-logs',
  SITE_BUILDER: 'site-builder',
  STAMP_COLLECTION: 'stamp-collection',
  REWARD_REDEMPTION: 'reward-redemption'
} as const

export type FeatureKey = typeof FEATURES[keyof typeof FEATURES]

// Feature permissions mapping
export const FEATURE_PERMISSIONS = {
  [FEATURES.AUTH]: [],
  [FEATURES.ORGANIZATIONS]: ['organizations.read'],
  [FEATURES.CAMPAIGNS]: ['campaigns.read'],
  [FEATURES.CHECKPOINTS]: ['checkpoints.read'],
  [FEATURES.REWARDS]: ['rewards.read'],
  [FEATURES.ANALYTICS]: ['analytics.read'],
  [FEATURES.USER_MANAGEMENT]: ['users.read', 'admin'],
  [FEATURES.SYSTEM_SETTINGS]: ['system.manage', 'super_admin'],
  [FEATURES.AUDIT_LOGS]: ['audit.read', 'admin'],
  [FEATURES.SITE_BUILDER]: ['campaigns.manage'],
  [FEATURES.STAMP_COLLECTION]: [],
  [FEATURES.REWARD_REDEMPTION]: []
} as const