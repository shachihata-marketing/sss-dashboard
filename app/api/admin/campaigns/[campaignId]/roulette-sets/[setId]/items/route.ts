import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseAdminClient } from '@/lib/supabase'
import { CreateRouletteItemSchema } from '@/lib/types'

// GET /api/admin/campaigns/[campaignId]/roulette-sets/[setId]/items - List items for roulette set
export async function GET(
  request: NextRequest,
  { params }: { params: { campaignId: string; setId: string } }
) {
  try {
    const supabase = createSupabaseAdminClient()
    
    // Verify roulette set exists and belongs to campaign
    const { data: rouletteSet } = await supabase
      .from('roulette_sets')
      .select('id, title')
      .eq('id', params.setId)
      .eq('campaign_id', params.campaignId)
      .single()
    
    if (!rouletteSet) {
      return NextResponse.json(
        { success: false, error: 'Roulette set not found' },
        { status: 404 }
      )
    }
    
    const { data: items, error } = await supabase
      .from('roulette_items')
      .select(`
        *,
        coupons (
          id,
          title,
          type
        )
      `)
      .eq('set_id', params.setId)
      .order('weight', { ascending: false })
    
    if (error) {
      console.error('Error fetching roulette items:', error)
      return NextResponse.json(
        { success: false, error: 'Failed to fetch roulette items' },
        { status: 500 }
      )
    }
    
    return NextResponse.json({
      success: true,
      data: items || []
    })
  } catch (error) {
    console.error('Roulette items GET error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// POST /api/admin/campaigns/[campaignId]/roulette-sets/[setId]/items - Create new roulette item
export async function POST(
  request: NextRequest,
  { params }: { params: { campaignId: string; setId: string } }
) {
  try {
    const body = await request.json()
    const itemData = { ...body, set_id: params.setId }
    
    // Validate request body
    const validationResult = CreateRouletteItemSchema.safeParse(itemData)
    if (!validationResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid roulette item data',
          details: validationResult.error.issues
        },
        { status: 400 }
      )
    }
    
    const supabase = createSupabaseAdminClient()
    
    // Verify roulette set exists and get campaign info
    const { data: rouletteSet } = await supabase
      .from('roulette_sets')
      .select(`
        id,
        title,
        campaigns (id, organization_id, status)
      `)
      .eq('id', params.setId)
      .eq('campaign_id', params.campaignId)
      .single()
    
    if (!rouletteSet) {
      return NextResponse.json(
        { success: false, error: 'Roulette set not found' },
        { status: 404 }
      )
    }
    
    // Validate coupon belongs to same campaign if specified
    if (validationResult.data.coupon_id) {
      const { data: coupon } = await supabase
        .from('coupons')
        .select('id')
        .eq('id', validationResult.data.coupon_id)
        .eq('campaign_id', params.campaignId)
        .single()
      
      if (!coupon) {
        return NextResponse.json(
          { success: false, error: 'Coupon not found or does not belong to this campaign' },
          { status: 400 }
        )
      }
    }
    
    // Create roulette item
    const { data: item, error } = await supabase
      .from('roulette_items')
      .insert([validationResult.data])
      .select(`
        *,
        coupons (
          id,
          title,
          type
        )
      `)
      .single()
    
    if (error) {
      console.error('Error creating roulette item:', error)
      return NextResponse.json(
        { success: false, error: 'Failed to create roulette item' },
        { status: 500 }
      )
    }
    
    // Create audit log
    await supabase
      .from('audit_logs')
      .insert([{
        action: 'ROULETTE_ITEM_CREATE',
        entity: 'roulette_item',
        entity_id: item.id,
        details: {
          campaign_id: params.campaignId,
          organization_id: rouletteSet.campaigns.organization_id,
          set_id: params.setId,
          title: item.title,
          weight: item.weight,
          inventory: item.inventory,
          coupon_id: item.coupon_id
        }
      }])
    
    return NextResponse.json({
      success: true,
      data: item,
      message: 'Roulette item created successfully'
    }, { status: 201 })
    
  } catch (error) {
    console.error('Roulette item POST error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}