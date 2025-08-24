/**
 * Campaigns Feature Barrel Export
 */

// Types
export type { 
  Campaign, 
  CreateCampaign, 
  UpdateCampaign, 
  CampaignStatus,
  CompletionPolicy,
  RewardPolicy 
} from './types'

// Components
export { CampaignForm } from './components/CampaignForm'
export { CampaignList } from './components/CampaignList'
export { CampaignCard } from './components/CampaignCard'
export { CampaignDetails } from './components/CampaignDetails'
export { CampaignSettings } from './components/CampaignSettings'
export { CampaignStats } from './components/CampaignStats'

// Hooks
export { useCampaigns } from './hooks/useCampaigns'
export { useCampaign } from './hooks/useCampaign'
export { useCampaignOperations } from '@/hooks/useCampaignOperations'

// Services
export { CampaignService } from '@/lib/services/campaign.service'

// Utils
export { campaignUtils } from './utils/campaign.utils'

// Constants
export { CAMPAIGN_STATUS, COMPLETION_MODES, REWARD_TYPES } from './constants'