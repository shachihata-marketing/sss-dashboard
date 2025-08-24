import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseAdminClient } from '@/lib/supabase'
import { createPreviewToken, generatePreviewUrl, PreviewType } from '@/lib/preview-tokens'
import { z } from 'zod'

// Request validation schema
const CreatePreviewTokenSchema = z.object({
  type: z.enum(['campaign', 'page']),
  resource_id: z.string().uuid(),
  expiry_minutes: z.number().min(5).max(60 * 24 * 7).optional(), // 5 minutes to 7 days
  metadata: z.record(z.any()).optional()
})

// POST /api/admin/preview-tokens - Create preview token
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    
    // Validate request body
    const validationResult = CreatePreviewTokenSchema.safeParse(body)
    if (!validationResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid request data',
          details: validationResult.error.issues
        },
        { status: 400 }
      )
    }

    const { type, resource_id, expiry_minutes, metadata } = validationResult.data
    
    // TODO: Get actual user ID from auth session
    // For now, using a placeholder admin user ID
    const createdBy = 'admin-user-id'
    
    const supabase = createSupabaseAdminClient()

    // Verify resource exists and get organization
    let organizationId: string
    let resourceSlug: string

    if (type === 'campaign') {
      const { data: campaign, error } = await supabase
        .from('campaigns')
        .select('organization_id, slug')
        .eq('id', resource_id)
        .single()

      if (error || !campaign) {
        return NextResponse.json(
          { success: false, error: 'Campaign not found' },
          { status: 404 }
        )
      }

      organizationId = campaign.organization_id
      resourceSlug = campaign.slug
    } else if (type === 'page') {
      const { data: page, error } = await supabase
        .from('pages')
        .select('organization_id, slug')
        .eq('id', resource_id)
        .single()

      if (error || !page) {
        return NextResponse.json(
          { success: false, error: 'Page not found' },
          { status: 404 }
        )
      }

      organizationId = page.organization_id
      resourceSlug = page.slug
    } else {
      return NextResponse.json(
        { success: false, error: 'Invalid preview type' },
        { status: 400 }
      )
    }

    // Create preview token
    const token = await createPreviewToken({
      type: type as PreviewType,
      resourceId: resource_id,
      organizationId,
      createdBy,
      expiryMinutes: expiry_minutes,
      metadata
    })

    if (!token) {
      return NextResponse.json(
        { success: false, error: 'Failed to create preview token' },
        { status: 500 }
      )
    }

    // Generate preview URL
    const previewUrl = generatePreviewUrl(token.token, organizationId, type as PreviewType, resourceSlug)

    // Create audit log
    await supabase
      .from('audit_logs')
      .insert([{
        action: 'PREVIEW_TOKEN_CREATE',
        entity: type,
        entity_id: resource_id,
        details: {
          token_id: token.id,
          type,
          expires_at: token.expires_at,
          preview_url: previewUrl
        }
      }])

    return NextResponse.json({
      success: true,
      data: {
        token,
        preview_url: previewUrl
      },
      message: 'Preview token created successfully'
    }, { status: 201 })

  } catch (error) {
    console.error('Preview token creation error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// GET /api/admin/preview-tokens - List preview tokens
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const type = searchParams.get('type') as PreviewType | null
    const page = Math.max(1, parseInt(searchParams.get('page') || '1'))
    const limit = Math.min(50, Math.max(1, parseInt(searchParams.get('limit') || '10')))
    
    const offset = (page - 1) * limit
    const supabase = createSupabaseAdminClient()

    // Build query
    let query = supabase
      .from('preview_links')
      .select(`
        *,
        campaigns (
          title,
          slug
        ),
        pages (
          title,
          slug
        )
      `, { count: 'exact' })
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1)

    if (type && ['campaign', 'page'].includes(type)) {
      query = query.eq('type', type)
    }

    const { data: tokens, error, count } = await query

    if (error) {
      console.error('Error fetching preview tokens:', error)
      return NextResponse.json(
        { success: false, error: 'Failed to fetch preview tokens' },
        { status: 500 }
      )
    }

    // Enrich tokens with URLs and status
    const enrichedTokens = tokens?.map(token => {
      const now = new Date()
      const expiresAt = new Date(token.expire_at)
      const isExpired = now > expiresAt
      
      let resourceInfo = null
      let resourceSlug = null

      if (token.type === 'campaign' && token.campaigns) {
        resourceInfo = token.campaigns
        resourceSlug = token.campaigns.slug
      } else if (token.type === 'page' && token.pages) {
        resourceInfo = token.pages
        resourceSlug = token.pages.slug
      }

      const previewUrl = resourceSlug 
        ? generatePreviewUrl(token.token, token.organization_id, token.type as PreviewType, resourceSlug)
        : null

      return {
        id: token.id,
        token: token.token,
        type: token.type,
        resource_id: token.resource_id,
        organization_id: token.organization_id,
        created_by: token.created_by,
        expires_at: token.expire_at,
        created_at: token.created_at,
        metadata: token.metadata,
        is_expired: isExpired,
        resource_info: resourceInfo,
        preview_url: previewUrl
      }
    }) || []

    // Calculate pagination info
    const totalPages = Math.ceil((count || 0) / limit)
    const hasNext = page < totalPages
    const hasPrev = page > 1

    return NextResponse.json({
      success: true,
      data: enrichedTokens,
      pagination: {
        page,
        limit,
        total: count || 0,
        totalPages,
        hasNext,
        hasPrev
      }
    })

  } catch (error) {
    console.error('Preview tokens GET error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}