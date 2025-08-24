import { Organization } from '@/lib/types'

export interface OrganizationContext {
  id: string
  subdomain: string
  name: string
  brand: any
  options: any
}

/**
 * Get organization context from request headers (for server components)
 * This function should be called from Server Components that have access to headers
 */
export function getOrganizationContextFromHeaders(headersList: Headers): OrganizationContext | null {
  try {
    const id = headersList.get('x-organization-id')
    const subdomain = headersList.get('x-organization-subdomain')
    const name = headersList.get('x-organization-name')
    const brandHeader = headersList.get('x-organization-brand')
    const optionsHeader = headersList.get('x-organization-options')
    
    if (!id || !subdomain || !name) {
      return null
    }
    
    const brand = brandHeader ? JSON.parse(brandHeader) : {}
    const options = optionsHeader ? JSON.parse(optionsHeader) : {}
    
    return {
      id,
      subdomain,
      name,
      brand,
      options
    }
  } catch (error) {
    console.error('Error getting organization context:', error)
    return null
  }
}

/**
 * Create organization-scoped Supabase client with RLS context
 */
export function createOrgScopedSupabaseClient(orgContext?: OrganizationContext | null) {
  const { createSupabaseAdminClient } = require('@/lib/supabase')
  const supabase = createSupabaseAdminClient()
  
  if (orgContext) {
    // Set organization ID for RLS policies
    supabase.auth.setAuth = async () => {
      await supabase.rpc('set_config', {
        setting_name: 'app.current_org_id',
        setting_value: orgContext.id,
        is_local: true
      })
    }
  }
  
  return supabase
}

/**
 * Apply organization branding to CSS variables
 */
export function getOrganizationBrandCSS(brand: any): Record<string, string> {
  const brandCSS: Record<string, string> = {}
  
  if (brand.colors?.primary) {
    brandCSS['--brand-primary'] = brand.colors.primary
  }
  
  if (brand.colors?.secondary) {
    brandCSS['--brand-secondary'] = brand.colors.secondary
  }
  
  if (brand.colors?.accent) {
    brandCSS['--brand-accent'] = brand.colors.accent
  }
  
  if (brand.colors?.background) {
    brandCSS['--brand-background'] = brand.colors.background
  }
  
  if (brand.colors?.text) {
    brandCSS['--brand-text'] = brand.colors.text
  }
  
  return brandCSS
}

/**
 * Get organization logo URL
 */
export function getOrganizationLogo(brand: any): string | null {
  return brand.logoUrl || null
}

/**
 * Check if organization has specific feature enabled
 */
export function hasOrganizationFeature(options: any, feature: string): boolean {
  return Boolean(options[feature])
}

/**
 * Get organization's main page URL
 */
export function getOrganizationMainURL(subdomain: string): string {
  const domain = process.env.NEXT_PUBLIC_MAIN_DOMAIN || 'localhost:3000'
  const protocol = process.env.NODE_ENV === 'production' ? 'https' : 'http'
  
  return `${protocol}://${subdomain}.${domain}`
}

/**
 * Get organization's campaign URL
 */
export function getOrganizationCampaignURL(subdomain: string, campaignSlug: string): string {
  const baseURL = getOrganizationMainURL(subdomain)
  return `${baseURL}/campaign/${campaignSlug}`
}

/**
 * Organization context provider for client components
 */
export function createOrganizationProvider(initialContext: OrganizationContext | null) {
  return {
    getContext: () => initialContext,
    getBrandCSS: () => initialContext ? getOrganizationBrandCSS(initialContext.brand) : {},
    getLogo: () => initialContext ? getOrganizationLogo(initialContext.brand) : null,
    hasFeature: (feature: string) => initialContext ? hasOrganizationFeature(initialContext.options, feature) : false,
    getMainURL: () => initialContext ? getOrganizationMainURL(initialContext.subdomain) : '',
    getCampaignURL: (campaignSlug: string) => initialContext ? getOrganizationCampaignURL(initialContext.subdomain, campaignSlug) : ''
  }
}

/**
 * Validate subdomain format
 */
export function validateSubdomain(subdomain: string): { valid: boolean; error?: string } {
  // Check length
  if (subdomain.length < 3 || subdomain.length > 63) {
    return { valid: false, error: 'Subdomain must be between 3 and 63 characters' }
  }
  
  // Check format (letters, numbers, hyphens only)
  if (!/^[a-z0-9-]+$/.test(subdomain)) {
    return { valid: false, error: 'Subdomain can only contain lowercase letters, numbers, and hyphens' }
  }
  
  // Check start/end characters
  if (subdomain.startsWith('-') || subdomain.endsWith('-')) {
    return { valid: false, error: 'Subdomain cannot start or end with a hyphen' }
  }
  
  // Check for reserved subdomains
  const reserved = ['admin', 'www', 'api', 'app', 'mail', 'ftp', 'localhost', 'staging', 'dev', 'test']
  if (reserved.includes(subdomain)) {
    return { valid: false, error: 'This subdomain is reserved and cannot be used' }
  }
  
  return { valid: true }
}

/**
 * Generate available subdomain suggestions
 */
export function generateSubdomainSuggestions(baseName: string): string[] {
  const base = baseName.toLowerCase().replace(/[^a-z0-9]/g, '')
  const suggestions = [
    base,
    `${base}app`,
    `${base}site`,
    `${base}hub`,
    `${base}2024`,
    `${base}official`,
    `get${base}`,
    `my${base}`,
    `${base}co`,
    `${base}hq`
  ]
  
  return suggestions.filter(suggestion => {
    const validation = validateSubdomain(suggestion)
    return validation.valid
  })
}