import { revalidateTag, revalidatePath } from 'next/cache'
import { createSupabaseAdminClient } from '@/lib/supabase'

export interface PublishOptions {
  revalidateCache?: boolean
  organizationSubdomain?: string
}

export interface PublishResult {
  success: boolean
  error?: string
  revalidatedPaths?: string[]
  revalidatedTags?: string[]
}

/**
 * Revalidate ISR cache for campaign-related paths
 */
export async function revalidateCampaignPaths(
  campaignSlug: string, 
  organizationSubdomain: string
): Promise<string[]> {
  const revalidatedPaths: string[] = []

  try {
    // Main campaign path
    const campaignPath = `/campaign/${campaignSlug}`
    await revalidatePath(campaignPath)
    revalidatedPaths.push(campaignPath)

    // Organization homepage (campaigns list)
    await revalidatePath('/')
    revalidatedPaths.push('/')

    // API routes (for stamp collection, etc.)
    await revalidatePath(`/api/public/campaigns/${campaignSlug}`)
    revalidatedPaths.push(`/api/public/campaigns/${campaignSlug}`)

    // Revalidate campaign-specific tags
    await revalidateTag(`campaign:${campaignSlug}`)
    await revalidateTag(`org:${organizationSubdomain}`)
    await revalidateTag('campaigns')

    console.log(`Revalidated campaign paths for ${campaignSlug}:`, revalidatedPaths)
  } catch (error) {
    console.error('Error revalidating campaign paths:', error)
  }

  return revalidatedPaths
}

/**
 * Revalidate ISR cache for page-related paths
 */
export async function revalidatePagePaths(
  pageSlug: string, 
  organizationSubdomain: string,
  campaignSlug?: string
): Promise<string[]> {
  const revalidatedPaths: string[] = []

  try {
    // Main page path
    const pagePath = `/${pageSlug}`
    await revalidatePath(pagePath)
    revalidatedPaths.push(pagePath)

    // If page is associated with a campaign, revalidate campaign too
    if (campaignSlug) {
      const campaignPagePath = `/campaign/${campaignSlug}/${pageSlug}`
      await revalidatePath(campaignPagePath)
      revalidatedPaths.push(campaignPagePath)
    }

    // Organization homepage
    await revalidatePath('/')
    revalidatedPaths.push('/')

    // Revalidate page-specific tags
    await revalidateTag(`page:${pageSlug}`)
    await revalidateTag(`org:${organizationSubdomain}`)
    if (campaignSlug) {
      await revalidateTag(`campaign:${campaignSlug}`)
    }

    console.log(`Revalidated page paths for ${pageSlug}:`, revalidatedPaths)
  } catch (error) {
    console.error('Error revalidating page paths:', error)
  }

  return revalidatedPaths
}

/**
 * Publish a campaign with validation and ISR revalidation
 */
export async function publishCampaign(
  campaignId: string, 
  options: PublishOptions = {}
): Promise<PublishResult> {
  const { revalidateCache = true } = options

  try {
    const supabase = createSupabaseAdminClient()

    // Get campaign with organization data
    const { data: campaign, error: fetchError } = await supabase
      .from('campaigns')
      .select(`
        id,
        slug,
        status,
        title,
        organization_id,
        organizations (
          subdomain
        )
      `)
      .eq('id', campaignId)
      .single()

    if (fetchError || !campaign) {
      return {
        success: false,
        error: 'Campaign not found'
      }
    }

    if (campaign.status === 'published') {
      return {
        success: false,
        error: 'Campaign is already published'
      }
    }

    // Validate campaign before publishing (reuse existing validation)
    const validateResponse = await fetch(`${process.env.NEXT_PUBLIC_APP_URL}/api/admin/campaigns/${campaignId}/publish/validate`)
    const validateData = await validateResponse.json()

    if (!validateData.success || !validateData.data.valid) {
      return {
        success: false,
        error: 'Campaign validation failed',
        details: validateData.data?.errors
      }
    }

    // Publish the campaign
    const { error: updateError } = await supabase
      .from('campaigns')
      .update({ 
        status: 'published',
        updated_at: new Date().toISOString()
      })
      .eq('id', campaignId)

    if (updateError) {
      return {
        success: false,
        error: 'Failed to update campaign status'
      }
    }

    // Revalidate cache if requested
    let revalidatedPaths: string[] = []
    let revalidatedTags: string[] = []

    if (revalidateCache && campaign.organizations?.subdomain) {
      revalidatedPaths = await revalidateCampaignPaths(campaign.slug, campaign.organizations.subdomain)
      revalidatedTags = [`campaign:${campaign.slug}`, `org:${campaign.organizations.subdomain}`, 'campaigns']
    }

    // Create audit log
    await supabase
      .from('audit_logs')
      .insert([{
        action: 'CAMP_PUBLISH',
        entity: 'campaign',
        entity_id: campaignId,
        details: {
          organization_id: campaign.organization_id,
          title: campaign.title,
          slug: campaign.slug,
          revalidated_paths: revalidatedPaths,
          revalidated_tags: revalidatedTags
        }
      }])

    return {
      success: true,
      revalidatedPaths,
      revalidatedTags
    }

  } catch (error) {
    console.error('Error publishing campaign:', error)
    return {
      success: false,
      error: 'Internal server error'
    }
  }
}

/**
 * Unpublish a campaign with ISR revalidation
 */
export async function unpublishCampaign(
  campaignId: string, 
  options: PublishOptions = {}
): Promise<PublishResult> {
  const { revalidateCache = true } = options

  try {
    const supabase = createSupabaseAdminClient()

    // Get campaign with organization data
    const { data: campaign, error: fetchError } = await supabase
      .from('campaigns')
      .select(`
        id,
        slug,
        status,
        title,
        organization_id,
        organizations (
          subdomain
        )
      `)
      .eq('id', campaignId)
      .single()

    if (fetchError || !campaign) {
      return {
        success: false,
        error: 'Campaign not found'
      }
    }

    if (campaign.status !== 'published') {
      return {
        success: false,
        error: 'Campaign is not published'
      }
    }

    // Unpublish the campaign
    const { error: updateError } = await supabase
      .from('campaigns')
      .update({ 
        status: 'draft',
        updated_at: new Date().toISOString()
      })
      .eq('id', campaignId)

    if (updateError) {
      return {
        success: false,
        error: 'Failed to update campaign status'
      }
    }

    // Revalidate cache if requested
    let revalidatedPaths: string[] = []
    let revalidatedTags: string[] = []

    if (revalidateCache && campaign.organizations?.subdomain) {
      revalidatedPaths = await revalidateCampaignPaths(campaign.slug, campaign.organizations.subdomain)
      revalidatedTags = [`campaign:${campaign.slug}`, `org:${campaign.organizations.subdomain}`, 'campaigns']
    }

    // Create audit log
    await supabase
      .from('audit_logs')
      .insert([{
        action: 'CAMP_UNPUBLISH',
        entity: 'campaign',
        entity_id: campaignId,
        details: {
          organization_id: campaign.organization_id,
          title: campaign.title,
          slug: campaign.slug,
          revalidated_paths: revalidatedPaths,
          revalidated_tags: revalidatedTags
        }
      }])

    return {
      success: true,
      revalidatedPaths,
      revalidatedTags
    }

  } catch (error) {
    console.error('Error unpublishing campaign:', error)
    return {
      success: false,
      error: 'Internal server error'
    }
  }
}

/**
 * Publish a page with validation and ISR revalidation
 */
export async function publishPage(
  pageId: string, 
  options: PublishOptions = {}
): Promise<PublishResult> {
  const { revalidateCache = true } = options

  try {
    const supabase = createSupabaseAdminClient()

    // Get page with organization and campaign data
    const { data: page, error: fetchError } = await supabase
      .from('pages')
      .select(`
        id,
        slug,
        status,
        title,
        organization_id,
        campaign_id,
        organizations (
          subdomain
        ),
        campaigns (
          slug
        )
      `)
      .eq('id', pageId)
      .single()

    if (fetchError || !page) {
      return {
        success: false,
        error: 'Page not found'
      }
    }

    if (page.status === 'published') {
      return {
        success: false,
        error: 'Page is already published'
      }
    }

    // Basic validation
    if (!page.title?.trim()) {
      return {
        success: false,
        error: 'Page title is required'
      }
    }

    if (!page.slug?.trim()) {
      return {
        success: false,
        error: 'Page slug is required'
      }
    }

    // Publish the page
    const { error: updateError } = await supabase
      .from('pages')
      .update({ 
        status: 'published',
        updated_at: new Date().toISOString()
      })
      .eq('id', pageId)

    if (updateError) {
      return {
        success: false,
        error: 'Failed to update page status'
      }
    }

    // Revalidate cache if requested
    let revalidatedPaths: string[] = []
    let revalidatedTags: string[] = []

    if (revalidateCache && page.organizations?.subdomain) {
      revalidatedPaths = await revalidatePagePaths(
        page.slug, 
        page.organizations.subdomain,
        page.campaigns?.slug
      )
      revalidatedTags = [
        `page:${page.slug}`, 
        `org:${page.organizations.subdomain}`
      ]
      if (page.campaigns?.slug) {
        revalidatedTags.push(`campaign:${page.campaigns.slug}`)
      }
    }

    // Create audit log
    await supabase
      .from('audit_logs')
      .insert([{
        action: 'PAGE_PUBLISH',
        entity: 'page',
        entity_id: pageId,
        details: {
          organization_id: page.organization_id,
          campaign_id: page.campaign_id,
          title: page.title,
          slug: page.slug,
          revalidated_paths: revalidatedPaths,
          revalidated_tags: revalidatedTags
        }
      }])

    return {
      success: true,
      revalidatedPaths,
      revalidatedTags
    }

  } catch (error) {
    console.error('Error publishing page:', error)
    return {
      success: false,
      error: 'Internal server error'
    }
  }
}

/**
 * Unpublish a page with ISR revalidation
 */
export async function unpublishPage(
  pageId: string, 
  options: PublishOptions = {}
): Promise<PublishResult> {
  const { revalidateCache = true } = options

  try {
    const supabase = createSupabaseAdminClient()

    // Get page with organization and campaign data
    const { data: page, error: fetchError } = await supabase
      .from('pages')
      .select(`
        id,
        slug,
        status,
        title,
        organization_id,
        campaign_id,
        organizations (
          subdomain
        ),
        campaigns (
          slug
        )
      `)
      .eq('id', pageId)
      .single()

    if (fetchError || !page) {
      return {
        success: false,
        error: 'Page not found'
      }
    }

    if (page.status !== 'published') {
      return {
        success: false,
        error: 'Page is not published'
      }
    }

    // Unpublish the page
    const { error: updateError } = await supabase
      .from('pages')
      .update({ 
        status: 'draft',
        updated_at: new Date().toISOString()
      })
      .eq('id', pageId)

    if (updateError) {
      return {
        success: false,
        error: 'Failed to update page status'
      }
    }

    // Revalidate cache if requested
    let revalidatedPaths: string[] = []
    let revalidatedTags: string[] = []

    if (revalidateCache && page.organizations?.subdomain) {
      revalidatedPaths = await revalidatePagePaths(
        page.slug, 
        page.organizations.subdomain,
        page.campaigns?.slug
      )
      revalidatedTags = [
        `page:${page.slug}`, 
        `org:${page.organizations.subdomain}`
      ]
      if (page.campaigns?.slug) {
        revalidatedTags.push(`campaign:${page.campaigns.slug}`)
      }
    }

    // Create audit log
    await supabase
      .from('audit_logs')
      .insert([{
        action: 'PAGE_UNPUBLISH',
        entity: 'page',
        entity_id: pageId,
        details: {
          organization_id: page.organization_id,
          campaign_id: page.campaign_id,
          title: page.title,
          slug: page.slug,
          revalidated_paths: revalidatedPaths,
          revalidated_tags: revalidatedTags
        }
      }])

    return {
      success: true,
      revalidatedPaths,
      revalidatedTags
    }

  } catch (error) {
    console.error('Error unpublishing page:', error)
    return {
      success: false,
      error: 'Internal server error'
    }
  }
}