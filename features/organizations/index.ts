/**
 * Organizations Feature Barrel Export
 */

// Types
export type { 
  Organization, 
  CreateOrganization, 
  UpdateOrganization,
  OrganizationBrand,
  OrganizationOptions,
  OrganizationContact 
} from './types'

// Components
export { OrganizationForm } from './components/OrganizationForm'
export { OrganizationList } from './components/OrganizationList'
export { OrganizationCard } from './components/OrganizationCard'
export { OrganizationSettings } from './components/OrganizationSettings'
export { OrganizationBrandEditor } from './components/OrganizationBrandEditor'
export { OrganizationContactList } from './components/OrganizationContactList'

// Hooks
export { useOrganizations } from './hooks/useOrganizations'
export { useOrganization } from './hooks/useOrganization'
export { useOrganizationContext } from '@/hooks/useOrganizationContext'

// Services
export { OrganizationService } from '@/lib/services/organization.service'

// Utils
export { organizationUtils } from './utils/organization.utils'

// Constants
export { ORGANIZATION_ROLES, CONTACT_ROLES } from './constants'