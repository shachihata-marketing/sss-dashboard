import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseAdminClient } from '@/lib/supabase'
import { CreateCampaignSchema } from '@/lib/types'

// GET /api/admin/campaigns - List campaigns with pagination and filtering
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const page = Math.max(1, parseInt(searchParams.get('page') || '1'))
    const limit = Math.min(50, Math.max(1, parseInt(searchParams.get('limit') || '10')))
    const search = searchParams.get('search') || ''
    const organizationId = searchParams.get('organization_id')
    const status = searchParams.get('status')
    
    const offset = (page - 1) * limit
    const supabase = createSupabaseAdminClient()
    
    let query = supabase
      .from('campaigns')
      .select(`
        *,
        organizations (
          id,
          name,
          subdomain
        )
      `, { count: 'exact' })
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1)
    
    // Apply filters
    if (organizationId) {
      query = query.eq('organization_id', organizationId)
    }
    
    if (status && ['draft', 'published'].includes(status)) {
      query = query.eq('status', status)
    }
    
    if (search) {
      query = query.or(`title.ilike.%${search}%,slug.ilike.%${search}%`)
    }
    
    const { data: campaigns, error, count } = await query
    
    if (error) {
      console.error('Error fetching campaigns:', error)
      return NextResponse.json(
        { success: false, error: 'Failed to fetch campaigns' },
        { status: 500 }
      )
    }
    
    const totalPages = count ? Math.ceil(count / limit) : 0
    
    return NextResponse.json({
      success: true,
      data: campaigns,
      pagination: {
        page,
        limit,
        total: count || 0,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1
      }
    })
  } catch (error) {
    console.error('Campaigns GET error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// POST /api/admin/campaigns - Create new campaign
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    
    // Validate input data
    const validationResult = CreateCampaignSchema.safeParse(body)
    
    if (!validationResult.success) {
      return NextResponse.json(
        { 
          success: false, 
          error: 'Validation failed',
          details: validationResult.error.issues
        },
        { status: 400 }
      )
    }
    
    const campaignData = validationResult.data
    const supabase = createSupabaseAdminClient()
    
    // Verify organization exists
    const { data: organization } = await supabase
      .from('organizations')
      .select('id')
      .eq('id', campaignData.organization_id)
      .single()
    
    if (!organization) {
      return NextResponse.json(
        { success: false, error: 'Organization not found' },
        { status: 404 }
      )
    }
    
    // Check slug uniqueness within organization
    const { data: existingCampaign } = await supabase
      .from('campaigns')
      .select('id')
      .eq('organization_id', campaignData.organization_id)
      .eq('slug', campaignData.slug)
      .single()
    
    if (existingCampaign) {
      return NextResponse.json(
        { success: false, error: 'Campaign slug already exists in this organization' },
        { status: 409 }
      )
    }
    
    // Create campaign
    const { data: campaign, error } = await supabase
      .from('campaigns')
      .insert([{
        ...campaignData,
        // Set default values
        status: 'draft',
        completion_policy: campaignData.completion_policy || { mode: 'ALL' },
        reward_policy: campaignData.reward_policy || { 
          on_complete: { type: 'NONE', limits: { per_user: 1 } },
          on_stamp: { enabled: false, every_n: 1, type: 'NONE', limits: { per_user_per_day: 1 } }
        }
      }])
      .select()
      .single()
    
    if (error) {
      console.error('Error creating campaign:', error)
      return NextResponse.json(
        { success: false, error: 'Failed to create campaign' },
        { status: 500 }
      )
    }
    
    // Create audit log
    await supabase
      .from('audit_logs')
      .insert([{
        action: 'CAMP_CREATE',
        entity: 'campaign',
        entity_id: campaign.id,
        details: {
          organization_id: campaignData.organization_id,
          title: campaign.title,
          slug: campaign.slug,
          status: campaign.status
        }
      }])
    
    return NextResponse.json({
      success: true,
      data: campaign,
      message: 'Campaign created successfully'
    }, { status: 201 })
    
  } catch (error) {
    console.error('Campaign POST error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}