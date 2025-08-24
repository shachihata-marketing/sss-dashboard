import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseAdminClient } from '@/lib/supabase'
import { CreateRouletteItemSchema } from '@/lib/types'

// GET /api/admin/campaigns/[campaignId]/roulette-sets/[setId]/items/[id] - Get single roulette item
export async function GET(
  request: NextRequest,
  { params }: { params: { campaignId: string; setId: string; id: string } }
) {
  try {
    const supabase = createSupabaseAdminClient()
    
    const { data: item, error } = await supabase
      .from('roulette_items')
      .select(`
        *,
        coupons (
          id,
          title,
          type
        ),
        roulette_sets!inner (
          id,
          campaign_id
        )
      `)
      .eq('id', params.id)
      .eq('set_id', params.setId)
      .eq('roulette_sets.campaign_id', params.campaignId)
      .single()
    
    if (error || !item) {
      return NextResponse.json(
        { success: false, error: 'Roulette item not found' },
        { status: 404 }
      )
    }
    
    return NextResponse.json({
      success: true,
      data: item
    })
  } catch (error) {
    console.error('Roulette item GET error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// PUT /api/admin/campaigns/[campaignId]/roulette-sets/[setId]/items/[id] - Update roulette item
export async function PUT(
  request: NextRequest,
  { params }: { params: { campaignId: string; setId: string; id: string } }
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
    
    // Get existing item and verify it belongs to the campaign
    const { data: existingItem } = await supabase
      .from('roulette_items')
      .select(`
        *,
        roulette_sets!inner (
          id,
          campaign_id,
          campaigns (
            id,
            organization_id,
            status
          )
        )
      `)
      .eq('id', params.id)
      .eq('set_id', params.setId)
      .eq('roulette_sets.campaign_id', params.campaignId)
      .single()
    
    if (!existingItem) {
      return NextResponse.json(
        { success: false, error: 'Roulette item not found' },
        { status: 404 }
      )
    }
    
    // Check if campaign is published and inventory is being decreased
    if (existingItem.roulette_sets.campaigns.status === 'published' && 
        existingItem.inventory !== null && 
        validationResult.data.inventory !== null &&
        validationResult.data.inventory < existingItem.inventory) {
      return NextResponse.json(
        { success: false, error: 'Cannot decrease inventory of roulette items in published campaigns' },
        { status: 400 }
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
    
    // Update roulette item
    const { data: item, error } = await supabase
      .from('roulette_items')
      .update({
        ...validationResult.data,
        updated_at: new Date().toISOString()
      })
      .eq('id', params.id)
      .eq('set_id', params.setId)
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
      console.error('Error updating roulette item:', error)
      return NextResponse.json(
        { success: false, error: 'Failed to update roulette item' },
        { status: 500 }
      )
    }
    
    // Create audit log
    await supabase
      .from('audit_logs')
      .insert([{
        action: 'ROULETTE_ITEM_UPDATE',
        entity: 'roulette_item',
        entity_id: item.id,
        details: {
          campaign_id: params.campaignId,
          organization_id: existingItem.roulette_sets.campaigns.organization_id,
          set_id: params.setId,
          title: item.title,
          old_weight: existingItem.weight,
          new_weight: item.weight,
          old_inventory: existingItem.inventory,
          new_inventory: item.inventory
        }
      }])
    
    return NextResponse.json({
      success: true,
      data: item,
      message: 'Roulette item updated successfully'
    })
    
  } catch (error) {
    console.error('Roulette item PUT error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// DELETE /api/admin/campaigns/[campaignId]/roulette-sets/[setId]/items/[id] - Delete roulette item
export async function DELETE(
  request: NextRequest,
  { params }: { params: { campaignId: string; setId: string; id: string } }
) {
  try {
    const supabase = createSupabaseAdminClient()
    
    // Get item and verify it belongs to the campaign
    const { data: item } = await supabase
      .from('roulette_items')
      .select(`
        *,
        roulette_sets!inner (
          id,
          campaign_id,
          campaigns (
            id,
            organization_id,
            status
          )
        )
      `)
      .eq('id', params.id)
      .eq('set_id', params.setId)
      .eq('roulette_sets.campaign_id', params.campaignId)
      .single()
    
    if (!item) {
      return NextResponse.json(
        { success: false, error: 'Roulette item not found' },
        { status: 404 }
      )
    }
    
    // Check if item has been won in spins
    const { data: spins, count } = await supabase
      .from('roulette_spins')
      .select('id', { count: 'exact' })
      .eq('won_item_id', params.id)
    
    if (count && count > 0) {
      return NextResponse.json(
        { 
          success: false, 
          error: `Cannot delete roulette item. It has been won ${count} times` 
        },
        { status: 400 }
      )
    }
    
    // Delete roulette item
    const { error } = await supabase
      .from('roulette_items')
      .delete()
      .eq('id', params.id)
      .eq('set_id', params.setId)
    
    if (error) {
      console.error('Error deleting roulette item:', error)
      return NextResponse.json(
        { success: false, error: 'Failed to delete roulette item' },
        { status: 500 }
      )
    }
    
    // Create audit log
    await supabase
      .from('audit_logs')
      .insert([{
        action: 'ROULETTE_ITEM_DELETE',
        entity: 'roulette_item',
        entity_id: params.id,
        details: {
          campaign_id: params.campaignId,
          organization_id: item.roulette_sets.campaigns.organization_id,
          set_id: params.setId,
          title: item.title,
          weight: item.weight,
          inventory: item.inventory
        }
      }])
    
    return NextResponse.json({
      success: true,
      message: 'Roulette item deleted successfully'
    })
    
  } catch (error) {
    console.error('Roulette item DELETE error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}