import { createHash, randomBytes } from 'crypto'
import { createSupabaseAdminClient } from '@/lib/supabase'
import { z } from 'zod'

// Preview token configuration
export const PREVIEW_CONFIG = {
  tokenLength: 32,
  defaultExpiryMinutes: 60 * 24, // 24 hours
  maxExpiryMinutes: 60 * 24 * 7, // 7 days
  cleanupIntervalMinutes: 60 // Clean expired tokens every hour
}

// Preview link types
export type PreviewType = 'campaign' | 'page'

export interface PreviewTokenData {
  id: string
  token: string
  type: PreviewType
  resource_id: string
  organization_id: string
  created_by: string
  expires_at: string
  created_at: string
  metadata: Record<string, any>
}

export interface CreatePreviewTokenOptions {
  type: PreviewType
  resourceId: string
  organizationId: string
  createdBy: string
  expiryMinutes?: number
  metadata?: Record<string, any>
}

export interface PreviewTokenValidation {
  isValid: boolean
  token?: PreviewTokenData
  error?: string
  resource?: any
}

// Generate secure preview token
export function generatePreviewToken(): string {
  return randomBytes(PREVIEW_CONFIG.tokenLength).toString('hex')
}

// Create signed preview token hash
export function createTokenHash(token: string, organizationId: string): string {
  const secret = process.env.PREVIEW_TOKEN_SECRET || 'default-secret'
  const data = `${token}:${organizationId}:${secret}`
  return createHash('sha256').update(data).digest('hex')
}

// Validate token signature
export function validateTokenSignature(token: string, organizationId: string, hash: string): boolean {
  const expectedHash = createTokenHash(token, organizationId)
  return expectedHash === hash
}

// Create preview token
export async function createPreviewToken(options: CreatePreviewTokenOptions): Promise<PreviewTokenData | null> {
  const {
    type,
    resourceId,
    organizationId,
    createdBy,
    expiryMinutes = PREVIEW_CONFIG.defaultExpiryMinutes,
    metadata = {}
  } = options

  try {
    // Validate expiry time
    const validExpiryMinutes = Math.min(expiryMinutes, PREVIEW_CONFIG.maxExpiryMinutes)
    const expiresAt = new Date(Date.now() + validExpiryMinutes * 60 * 1000)

    // Generate token
    const token = generatePreviewToken()
    const supabase = createSupabaseAdminClient()

    // Store token in database
    const { data: previewToken, error } = await supabase
      .from('preview_links')
      .insert([{
        token,
        type,
        resource_id: resourceId,
        organization_id: organizationId,
        created_by: createdBy,
        expire_at: expiresAt.toISOString(),
        metadata
      }])
      .select()
      .single()

    if (error) {
      console.error('Error creating preview token:', error)
      return null
    }

    return {
      id: previewToken.id,
      token: previewToken.token,
      type: previewToken.type as PreviewType,
      resource_id: previewToken.resource_id,
      organization_id: previewToken.organization_id,
      created_by: previewToken.created_by,
      expires_at: previewToken.expire_at,
      created_at: previewToken.created_at,
      metadata: previewToken.metadata || {}
    }

  } catch (error) {
    console.error('Error in createPreviewToken:', error)
    return null
  }
}

// Validate preview token
export async function validatePreviewToken(token: string): Promise<PreviewTokenValidation> {
  try {
    const supabase = createSupabaseAdminClient()

    // Get token from database
    const { data: previewToken, error } = await supabase
      .from('preview_links')
      .select('*')
      .eq('token', token)
      .single()

    if (error || !previewToken) {
      return {
        isValid: false,
        error: 'Preview token not found'
      }
    }

    // Check if token is expired
    const now = new Date()
    const expiresAt = new Date(previewToken.expire_at)

    if (now > expiresAt) {
      return {
        isValid: false,
        error: 'Preview token has expired'
      }
    }

    // Get the resource being previewed
    let resource = null
    
    if (previewToken.type === 'campaign') {
      const { data: campaign } = await supabase
        .from('campaigns')
        .select(`
          id,
          title,
          slug,
          description,
          hero_image_url,
          rules_markdown,
          status,
          period,
          completion_policy,
          reward_policy,
          fp_db_url,
          organization_id,
          checkpoints (
            id,
            title,
            description,
            type,
            meta,
            category,
            image_url,
            sort_order
          )
        `)
        .eq('id', previewToken.resource_id)
        .eq('organization_id', previewToken.organization_id)
        .single()

      resource = campaign
    } else if (previewToken.type === 'page') {
      const { data: page } = await supabase
        .from('pages')
        .select(`
          id,
          title,
          slug,
          content,
          settings,
          meta_title,
          meta_description,
          status,
          organization_id,
          campaign_id,
          campaigns (
            id,
            title,
            slug,
            status
          )
        `)
        .eq('id', previewToken.resource_id)
        .eq('organization_id', previewToken.organization_id)
        .single()

      resource = page
    }

    if (!resource) {
      return {
        isValid: false,
        error: 'Resource not found'
      }
    }

    return {
      isValid: true,
      token: {
        id: previewToken.id,
        token: previewToken.token,
        type: previewToken.type as PreviewType,
        resource_id: previewToken.resource_id,
        organization_id: previewToken.organization_id,
        created_by: previewToken.created_by,
        expires_at: previewToken.expire_at,
        created_at: previewToken.created_at,
        metadata: previewToken.metadata || {}
      },
      resource
    }

  } catch (error) {
    console.error('Error validating preview token:', error)
    return {
      isValid: false,
      error: 'Error validating token'
    }
  }
}

// Generate preview URL
export function generatePreviewUrl(token: string, organizationId: string, type: PreviewType, slug?: string): string {
  const baseUrl = process.env.NEXT_PUBLIC_MAIN_DOMAIN || 'localhost:3000'
  const protocol = process.env.NODE_ENV === 'production' ? 'https' : 'http'
  
  if (type === 'campaign') {
    return `${protocol}://preview.${baseUrl}/campaign/${slug}?token=${token}`
  } else if (type === 'page') {
    return `${protocol}://preview.${baseUrl}/page/${slug}?token=${token}`
  }
  
  return `${protocol}://preview.${baseUrl}?token=${token}`
}

// Clean up expired tokens
export async function cleanupExpiredTokens(): Promise<number> {
  try {
    const supabase = createSupabaseAdminClient()
    const now = new Date().toISOString()

    const { data, error } = await supabase
      .from('preview_links')
      .delete()
      .lt('expire_at', now)
      .select('id')

    if (error) {
      console.error('Error cleaning up expired tokens:', error)
      return 0
    }

    return data?.length || 0
  } catch (error) {
    console.error('Error in cleanupExpiredTokens:', error)
    return 0
  }
}

// Revoke preview token
export async function revokePreviewToken(tokenId: string, organizationId: string): Promise<boolean> {
  try {
    const supabase = createSupabaseAdminClient()

    const { error } = await supabase
      .from('preview_links')
      .delete()
      .eq('id', tokenId)
      .eq('organization_id', organizationId)

    if (error) {
      console.error('Error revoking preview token:', error)
      return false
    }

    return true
  } catch (error) {
    console.error('Error in revokePreviewToken:', error)
    return false
  }
}

// Get preview tokens for organization
export async function getPreviewTokens(organizationId: string, type?: PreviewType): Promise<PreviewTokenData[]> {
  try {
    const supabase = createSupabaseAdminClient()

    let query = supabase
      .from('preview_links')
      .select('*')
      .eq('organization_id', organizationId)
      .order('created_at', { ascending: false })

    if (type) {
      query = query.eq('type', type)
    }

    const { data: tokens, error } = await query

    if (error) {
      console.error('Error fetching preview tokens:', error)
      return []
    }

    return tokens?.map(token => ({
      id: token.id,
      token: token.token,
      type: token.type as PreviewType,
      resource_id: token.resource_id,
      organization_id: token.organization_id,
      created_by: token.created_by,
      expires_at: token.expire_at,
      created_at: token.created_at,
      metadata: token.metadata || {}
    })) || []

  } catch (error) {
    console.error('Error in getPreviewTokens:', error)
    return []
  }
}

// Preview URL validation schema
export const PreviewUrlSchema = z.object({
  token: z.string().min(1),
  redirect?: z.string().optional()
})

// Background job to clean expired tokens
export function scheduleTokenCleanup() {
  setInterval(async () => {
    const cleanedCount = await cleanupExpiredTokens()
    if (cleanedCount > 0) {
      console.log(`Cleaned up ${cleanedCount} expired preview tokens`)
    }
  }, PREVIEW_CONFIG.cleanupIntervalMinutes * 60 * 1000)
}