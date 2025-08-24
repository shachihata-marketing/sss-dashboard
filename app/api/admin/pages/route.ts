import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseAdminClient } from '@/lib/supabase'
import { CreatePageSchema } from '@/lib/types'

// GET /api/admin/pages - List pages for organization
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const page = Math.max(1, parseInt(searchParams.get('page') || '1'))
    const limit = Math.min(50, Math.max(1, parseInt(searchParams.get('limit') || '10')))
    const status = searchParams.get('status')
    const campaignId = searchParams.get('campaignId')
    const search = searchParams.get('search') || ''
    
    const offset = (page - 1) * limit
    const supabase = createSupabaseAdminClient()

    let query = supabase
      .from('pages')
      .select(`
        *,
        campaigns (
          id,
          title,
          status
        )
      `, { count: 'exact' })
      .order('updated_at', { ascending: false })
      .range(offset, offset + limit - 1)

    // Apply filters
    if (status && ['draft', 'published'].includes(status)) {
      query = query.eq('status', status)
    }

    if (campaignId) {
      query = query.eq('campaign_id', campaignId)
    }

    if (search) {
      query = query.or(`title.ilike.%${search}%,slug.ilike.%${search}%`)
    }

    const { data: pages, error, count } = await query

    if (error) {
      console.error('Error fetching pages:', error)
      return NextResponse.json(
        { success: false, error: 'Failed to fetch pages' },
        { status: 500 }
      )
    }

    // Calculate pagination info
    const totalPages = Math.ceil((count || 0) / limit)
    const hasNext = page < totalPages
    const hasPrev = page > 1

    return NextResponse.json({
      success: true,
      data: pages || [],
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
    console.error('Pages GET error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// POST /api/admin/pages - Create new page
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    
    // Validate request body
    const validationResult = CreatePageSchema.safeParse(body)
    if (!validationResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid page data',
          details: validationResult.error.issues
        },
        { status: 400 }
      )
    }

    const supabase = createSupabaseAdminClient()

    // Verify organization exists
    const { data: organization } = await supabase
      .from('organizations')
      .select('id')
      .eq('id', validationResult.data.organization_id)
      .single()

    if (!organization) {
      return NextResponse.json(
        { success: false, error: 'Organization not found' },
        { status: 404 }
      )
    }

    // Verify campaign exists if specified
    if (validationResult.data.campaign_id) {
      const { data: campaign } = await supabase
        .from('campaigns')
        .select('id')
        .eq('id', validationResult.data.campaign_id)
        .eq('organization_id', validationResult.data.organization_id)
        .single()

      if (!campaign) {
        return NextResponse.json(
          { success: false, error: 'Campaign not found or does not belong to organization' },
          { status: 404 }
        )
      }
    }

    // Check for slug uniqueness within organization/campaign
    const { data: existingPage } = await supabase
      .from('pages')
      .select('id')
      .eq('organization_id', validationResult.data.organization_id)
      .eq('campaign_id', validationResult.data.campaign_id)
      .eq('slug', validationResult.data.slug)
      .single()

    if (existingPage) {
      return NextResponse.json(
        { success: false, error: 'A page with this slug already exists for this campaign' },
        { status: 400 }
      )
    }

    // Create page
    const { data: page, error } = await supabase
      .from('pages')
      .insert([validationResult.data])
      .select()
      .single()

    if (error) {
      console.error('Error creating page:', error)
      return NextResponse.json(
        { success: false, error: 'Failed to create page' },
        { status: 500 }
      )
    }

    // Create audit log
    await supabase
      .from('audit_logs')
      .insert([{
        action: 'PAGE_CREATE',
        entity: 'page',
        entity_id: page.id,
        details: {
          organization_id: page.organization_id,
          campaign_id: page.campaign_id,
          title: page.title,
          slug: page.slug,
          status: page.status
        }
      }])

    return NextResponse.json({
      success: true,
      data: page,
      message: 'Page created successfully'
    }, { status: 201 })

  } catch (error) {
    console.error('Page POST error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}