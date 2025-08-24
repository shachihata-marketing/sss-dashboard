import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseAdminClient } from '@/lib/supabase'
import { CreateCheckpointSchema } from '@/lib/types'

// GET /api/admin/campaigns/[campaignId]/checkpoints - List checkpoints for a campaign
export async function GET(
  request: NextRequest,
  { params }: { params: { campaignId: string } }
) {
  try {
    const { searchParams } = new URL(request.url)
    const page = Math.max(1, parseInt(searchParams.get('page') || '1'))
    const limit = Math.min(50, Math.max(1, parseInt(searchParams.get('limit') || '20')))
    const type = searchParams.get('type')
    const category = searchParams.get('category')
    
    const offset = (page - 1) * limit
    const supabase = createSupabaseAdminClient()
    
    // Verify campaign exists and get organization info
    const { data: campaign } = await supabase
      .from('campaigns')
      .select('id, organization_id, title')
      .eq('id', params.campaignId)
      .single()
    
    if (!campaign) {
      return NextResponse.json(
        { success: false, error: 'Campaign not found' },
        { status: 404 }
      )
    }
    
    let query = supabase
      .from('checkpoints')
      .select('*', { count: 'exact' })
      .eq('campaign_id', params.campaignId)
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true })
      .range(offset, offset + limit - 1)
    
    // Apply filters
    if (type && ['SOUND', 'QR', 'NFC', 'GPS'].includes(type)) {
      query = query.eq('type', type)
    }
    
    if (category) {
      query = query.eq('category', category)
    }
    
    const { data: checkpoints, error, count } = await query
    
    if (error) {
      console.error('Error fetching checkpoints:', error)
      return NextResponse.json(
        { success: false, error: 'Failed to fetch checkpoints' },
        { status: 500 }
      )
    }
    
    const totalPages = count ? Math.ceil(count / limit) : 0
    
    return NextResponse.json({
      success: true,
      data: checkpoints,
      campaign: {
        id: campaign.id,
        title: campaign.title,
        organization_id: campaign.organization_id
      },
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
    console.error('Checkpoints GET error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// POST /api/admin/campaigns/[campaignId]/checkpoints - Create new checkpoint
export async function POST(
  request: NextRequest,
  { params }: { params: { campaignId: string } }
) {
  try {
    const body = await request.json()
    
    // Validate input data
    const validationResult = CreateCheckpointSchema.safeParse({
      ...body,
      campaign_id: params.campaignId
    })
    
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
    
    const checkpointData = validationResult.data
    const supabase = createSupabaseAdminClient()
    
    // Verify campaign exists and is not published
    const { data: campaign } = await supabase
      .from('campaigns')
      .select('id, status, organization_id')
      .eq('id', params.campaignId)
      .single()
    
    if (!campaign) {
      return NextResponse.json(
        { success: false, error: 'Campaign not found' },
        { status: 404 }
      )
    }
    
    if (campaign.status === 'published') {
      return NextResponse.json(
        { success: false, error: 'Cannot modify checkpoints of published campaigns' },
        { status: 400 }
      )
    }
    
    // For SOUND checkpoints, check meta uniqueness within campaign
    if (checkpointData.type === 'SOUND' && checkpointData.meta) {
      const { data: existingCheckpoint } = await supabase
        .from('checkpoints')
        .select('id')
        .eq('campaign_id', params.campaignId)
        .eq('meta', checkpointData.meta)
        .single()
      
      if (existingCheckpoint) {
        return NextResponse.json(
          { success: false, error: 'SOUND checkpoint meta value must be unique within campaign' },
          { status: 409 }
        )
      }
    }
    
    // Set sort_order to last position if not specified
    if (checkpointData.sort_order === 0) {
      const { data: lastCheckpoint } = await supabase
        .from('checkpoints')
        .select('sort_order')
        .eq('campaign_id', params.campaignId)
        .order('sort_order', { ascending: false })
        .limit(1)
        .single()
      
      checkpointData.sort_order = (lastCheckpoint?.sort_order || 0) + 10
    }
    
    // Create checkpoint
    const { data: checkpoint, error } = await supabase
      .from('checkpoints')
      .insert([checkpointData])
      .select()
      .single()
    
    if (error) {
      console.error('Error creating checkpoint:', error)
      return NextResponse.json(
        { success: false, error: 'Failed to create checkpoint' },
        { status: 500 }
      )
    }
    
    // Create audit log
    await supabase
      .from('audit_logs')
      .insert([{
        action: 'CHECKPOINT_CREATE',
        entity: 'checkpoint',
        entity_id: checkpoint.id,
        details: {
          campaign_id: params.campaignId,
          organization_id: campaign.organization_id,
          title: checkpoint.title,
          type: checkpoint.type,
          meta: checkpoint.meta,
          category: checkpoint.category
        }
      }])
    
    return NextResponse.json({
      success: true,
      data: checkpoint,
      message: 'Checkpoint created successfully'
    }, { status: 201 })
    
  } catch (error) {
    console.error('Checkpoint POST error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}