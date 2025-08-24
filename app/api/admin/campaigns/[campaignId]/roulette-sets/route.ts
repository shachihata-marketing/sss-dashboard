import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseAdminClient } from '@/lib/supabase'
import { CreateRouletteSetSchema } from '@/lib/types'

// GET /api/admin/campaigns/[campaignId]/roulette-sets - List roulette sets for campaign
export async function GET(
  request: NextRequest,
  { params }: { params: { campaignId: string } }
) {
  try {
    const { searchParams } = new URL(request.url)
    const page = Math.max(1, parseInt(searchParams.get('page') || '1'))
    const limit = Math.min(50, Math.max(1, parseInt(searchParams.get('limit') || '10')))
    const search = searchParams.get('search') || ''
    
    const offset = (page - 1) * limit
    const supabase = createSupabaseAdminClient()
    
    // Verify campaign exists
    const { data: campaign } = await supabase
      .from('campaigns')
      .select('id, title')
      .eq('id', params.campaignId)
      .single()
    
    if (!campaign) {
      return NextResponse.json(
        { success: false, error: 'Campaign not found' },
        { status: 404 }
      )
    }
    
    let query = supabase
      .from('roulette_sets')
      .select(`
        *,
        roulette_items (
          id,
          title,
          weight,
          inventory,
          coupon_id
        )
      `, { count: 'exact' })
      .eq('campaign_id', params.campaignId)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1)
    
    if (search) {
      query = query.ilike('title', `%${search}%`)
    }
    
    const { data: rouletteSets, error, count } = await query
    
    if (error) {
      console.error('Error fetching roulette sets:', error)
      return NextResponse.json(
        { success: false, error: 'Failed to fetch roulette sets' },
        { status: 500 }
      )
    }
    
    // Calculate pagination info
    const totalPages = Math.ceil((count || 0) / limit)
    const hasNext = page < totalPages
    const hasPrev = page > 1
    
    return NextResponse.json({
      success: true,
      data: rouletteSets || [],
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
    console.error('Roulette sets GET error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// POST /api/admin/campaigns/[campaignId]/roulette-sets - Create new roulette set
export async function POST(
  request: NextRequest,
  { params }: { params: { campaignId: string } }
) {
  try {
    const body = await request.json()
    const rouletteSetData = { ...body, campaign_id: params.campaignId }
    
    // Validate request body
    const validationResult = CreateRouletteSetSchema.safeParse(rouletteSetData)
    if (!validationResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid roulette set data',
          details: validationResult.error.issues
        },
        { status: 400 }
      )
    }
    
    const supabase = createSupabaseAdminClient()
    
    // Verify campaign exists and get organization info
    const { data: campaign } = await supabase
      .from('campaigns')
      .select('id, organization_id, title, status')
      .eq('id', params.campaignId)
      .single()
    
    if (!campaign) {
      return NextResponse.json(
        { success: false, error: 'Campaign not found' },
        { status: 404 }
      )
    }
    
    // Create roulette set
    const { data: rouletteSet, error } = await supabase
      .from('roulette_sets')
      .insert([validationResult.data])
      .select()
      .single()
    
    if (error) {
      console.error('Error creating roulette set:', error)
      return NextResponse.json(
        { success: false, error: 'Failed to create roulette set' },
        { status: 500 }
      )
    }
    
    // Create audit log
    await supabase
      .from('audit_logs')
      .insert([{
        action: 'ROULETTE_SET_CREATE',
        entity: 'roulette_set',
        entity_id: rouletteSet.id,
        details: {
          campaign_id: params.campaignId,
          organization_id: campaign.organization_id,
          title: rouletteSet.title,
          spins_per_user: rouletteSet.spins_per_user
        }
      }])
    
    return NextResponse.json({
      success: true,
      data: rouletteSet,
      message: 'Roulette set created successfully'
    }, { status: 201 })
    
  } catch (error) {
    console.error('Roulette set POST error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}