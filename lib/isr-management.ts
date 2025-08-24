import { revalidateTag, revalidatePath } from 'next/cache'
import { createSupabaseAdminClient } from '@/lib/supabase'

export interface ISRUpdateEvent {
  table: string
  action: 'INSERT' | 'UPDATE' | 'DELETE'
  old_record?: any
  new_record?: any
  organization_id?: string
}

export interface ISRTagConfig {
  tags: string[]
  paths: string[]
  reason: string
}

/**
 * Generate ISR tags and paths to revalidate based on content changes
 */
export function generateISRConfig(event: ISRUpdateEvent): ISRTagConfig {
  const { table, action, old_record, new_record, organization_id } = event
  const config: ISRTagConfig = {
    tags: [],
    paths: [],
    reason: `${table} ${action.toLowerCase()}`
  }

  // Get organization subdomain if needed
  const getOrgSubdomain = async (orgId: string): Promise<string | null> => {
    const supabase = createSupabaseAdminClient()
    const { data } = await supabase
      .from('organizations')
      .select('subdomain')
      .eq('id', orgId)
      .single()
    return data?.subdomain || null
  }

  switch (table) {
    case 'campaigns':
      const campaign = new_record || old_record
      if (campaign) {
        config.tags.push(`campaign:${campaign.slug}`)
        config.tags.push(`org:${campaign.organization_id}`)
        config.tags.push('campaigns')
        
        // Campaign-specific paths
        config.paths.push(`/campaign/${campaign.slug}`)
        config.paths.push('/')  // Organization homepage
        
        // If campaign status changed to/from published
        if (action === 'UPDATE' && 
            old_record?.status !== new_record?.status) {
          config.reason += ` (status: ${old_record?.status} → ${new_record?.status})`
        }
      }
      break

    case 'pages':
      const page = new_record || old_record
      if (page) {
        config.tags.push(`page:${page.slug}`)
        config.tags.push(`org:${page.organization_id}`)
        
        // Page-specific paths
        config.paths.push(`/${page.slug}`)
        config.paths.push('/')  // Organization homepage
        
        // If page is associated with a campaign
        if (page.campaign_id) {
          config.tags.push(`campaign:${page.campaign_id}`)
        }
        
        // If page status changed to/from published
        if (action === 'UPDATE' && 
            old_record?.status !== new_record?.status) {
          config.reason += ` (status: ${old_record?.status} → ${new_record?.status})`
        }
      }
      break

    case 'checkpoints':
      const checkpoint = new_record || old_record
      if (checkpoint && checkpoint.campaign_id) {
        // Revalidate the campaign when checkpoints change
        config.tags.push(`campaign:${checkpoint.campaign_id}`)
        config.tags.push(`org:${checkpoint.organization_id}`)
        
        // We need to get campaign slug for path revalidation
        // This would require a database lookup in practice
        config.reason += ` (campaign affected)`
      }
      break

    case 'organizations':
      const org = new_record || old_record
      if (org) {
        config.tags.push(`org:${org.id}`)
        config.tags.push(`org:${org.subdomain}`)
        config.paths.push('/')  // Organization homepage
        
        // If subdomain changed, revalidate old paths too
        if (action === 'UPDATE' && 
            old_record?.subdomain !== new_record?.subdomain) {
          config.reason += ` (subdomain: ${old_record?.subdomain} → ${new_record?.subdomain})`
        }
      }
      break

    case 'coupons':
    case 'roulette_sets':
    case 'roulette_items':
      // These affect campaigns with reward policies
      const item = new_record || old_record
      if (item && item.organization_id) {
        config.tags.push(`org:${item.organization_id}`)
        config.tags.push('rewards')
        config.reason += ` (rewards affected)`
      }
      break

    default:
      // For other tables, at least revalidate organization-wide
      if (organization_id) {
        config.tags.push(`org:${organization_id}`)
        config.reason += ` (organization affected)`
      }
  }

  return config
}

/**
 * Execute ISR revalidation for the given configuration
 */
export async function executeISRRevalidation(config: ISRTagConfig): Promise<void> {
  try {
    console.log(`ISR Revalidation: ${config.reason}`)
    
    // Revalidate tags
    for (const tag of config.tags) {
      await revalidateTag(tag)
      console.log(`  ✓ Revalidated tag: ${tag}`)
    }
    
    // Revalidate paths
    for (const path of config.paths) {
      await revalidatePath(path)
      console.log(`  ✓ Revalidated path: ${path}`)
    }
    
    console.log(`ISR Revalidation completed: ${config.tags.length} tags, ${config.paths.length} paths`)
    
  } catch (error) {
    console.error('ISR Revalidation error:', error)
    throw error
  }
}

/**
 * Main function to handle automatic ISR revalidation on content changes
 */
export async function handleContentUpdate(event: ISRUpdateEvent): Promise<void> {
  try {
    const config = generateISRConfig(event)
    
    // Only revalidate if we have something to revalidate
    if (config.tags.length > 0 || config.paths.length > 0) {
      await executeISRRevalidation(config)
      
      // Log the revalidation event for debugging
      const supabase = createSupabaseAdminClient()
      await supabase
        .from('audit_logs')
        .insert([{
          action: 'ISR_REVALIDATE',
          entity: event.table,
          entity_id: (event.new_record || event.old_record)?.id,
          details: {
            event_type: event.action,
            organization_id: event.organization_id,
            revalidated_tags: config.tags,
            revalidated_paths: config.paths,
            reason: config.reason
          }
        }])
    }
    
  } catch (error) {
    console.error('Failed to handle content update:', error)
    // Don't throw - we don't want ISR failures to break the main operation
  }
}

/**
 * Batch revalidation for multiple related changes
 */
export async function batchRevalidateContent(events: ISRUpdateEvent[]): Promise<void> {
  try {
    const allTags = new Set<string>()
    const allPaths = new Set<string>()
    const reasons: string[] = []
    
    // Aggregate all revalidation needs
    for (const event of events) {
      const config = generateISRConfig(event)
      config.tags.forEach(tag => allTags.add(tag))
      config.paths.forEach(path => allPaths.add(path))
      reasons.push(config.reason)
    }
    
    const batchConfig: ISRTagConfig = {
      tags: Array.from(allTags),
      paths: Array.from(allPaths),
      reason: `Batch: ${reasons.join(', ')}`
    }
    
    if (batchConfig.tags.length > 0 || batchConfig.paths.length > 0) {
      await executeISRRevalidation(batchConfig)
    }
    
  } catch (error) {
    console.error('Failed to batch revalidate content:', error)
  }
}

/**
 * Revalidate entire organization content (use sparingly)
 */
export async function revalidateOrganization(organizationId: string, reason: string = 'manual'): Promise<void> {
  try {
    const supabase = createSupabaseAdminClient()
    
    // Get organization data
    const { data: org } = await supabase
      .from('organizations')
      .select('subdomain')
      .eq('id', organizationId)
      .single()
    
    if (!org) {
      throw new Error('Organization not found')
    }
    
    // Get all campaigns and pages for this organization
    const [campaignsResult, pagesResult] = await Promise.all([
      supabase
        .from('campaigns')
        .select('slug')
        .eq('organization_id', organizationId)
        .eq('status', 'published'),
      supabase
        .from('pages')
        .select('slug')
        .eq('organization_id', organizationId)
        .eq('status', 'published')
    ])
    
    const campaigns = campaignsResult.data || []
    const pages = pagesResult.data || []
    
    const config: ISRTagConfig = {
      tags: [
        `org:${organizationId}`,
        `org:${org.subdomain}`,
        'campaigns',
        'pages',
        ...campaigns.map(c => `campaign:${c.slug}`),
        ...pages.map(p => `page:${p.slug}`)
      ],
      paths: [
        '/',
        ...campaigns.map(c => `/campaign/${c.slug}`),
        ...pages.map(p => `/${p.slug}`)
      ],
      reason: `Organization revalidation: ${reason}`
    }
    
    await executeISRRevalidation(config)
    
    // Log the full organization revalidation
    await supabase
      .from('audit_logs')
      .insert([{
        action: 'ISR_REVALIDATE_ORG',
        entity: 'organization',
        entity_id: organizationId,
        details: {
          reason,
          campaigns_count: campaigns.length,
          pages_count: pages.length,
          revalidated_tags: config.tags,
          revalidated_paths: config.paths
        }
      }])
    
  } catch (error) {
    console.error('Failed to revalidate organization:', error)
    throw error
  }
}

/**
 * Scheduled cleanup of ISR cache for expired campaigns
 */
export async function cleanupExpiredCampaigns(): Promise<void> {
  try {
    const supabase = createSupabaseAdminClient()
    const now = new Date().toISOString()
    
    // Find campaigns that have ended but are still published
    const { data: expiredCampaigns } = await supabase
      .from('campaigns')
      .select(`
        id,
        slug,
        organization_id,
        organizations (
          subdomain
        )
      `)
      .eq('status', 'published')
      .lt('period', now)  // This would need proper period parsing
    
    if (expiredCampaigns && expiredCampaigns.length > 0) {
      const events: ISRUpdateEvent[] = expiredCampaigns.map(campaign => ({
        table: 'campaigns',
        action: 'UPDATE',
        old_record: campaign,
        new_record: { ...campaign, status: 'expired' },
        organization_id: campaign.organization_id
      }))
      
      await batchRevalidateContent(events)
      
      console.log(`Cleaned up ISR cache for ${expiredCampaigns.length} expired campaigns`)
    }
    
  } catch (error) {
    console.error('Failed to cleanup expired campaigns:', error)
  }
}