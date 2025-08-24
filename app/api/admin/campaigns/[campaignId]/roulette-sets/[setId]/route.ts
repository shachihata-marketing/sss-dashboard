import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseAdminClient } from '@/lib/supabase'
import { CreateRouletteSetSchema } from '@/lib/types'

// GET /api/admin/campaigns/[campaignId]/roulette-sets/[setId] - Get single roulette set with items
export async function GET(
  request: NextRequest,
  { params }: { params: { campaignId: string; setId: string } }
) {
  try {
    const supabase = createSupabaseAdminClient()
    
    const { data: rouletteSet, error } = await supabase
      .from('roulette_sets')
      .select(`
        *,
        roulette_items (
          id,
          title,
          image,
          weight,
          inventory,
          coupon_id,
          coupons (
            id,
            title,
            type
          ),
          created_at
        )
      `)
      .eq('id', params.setId)
      .eq('campaign_id', params.campaignId)
      .single()
    
    if (error || !rouletteSet) {
      return NextResponse.json(
        { success: false, error: 'Roulette set not found' },
        { status: 404 }
      )
    }
    
    return NextResponse.json({
      success: true,
      data: rouletteSet
    })
  } catch (error) {
    console.error('Roulette set GET error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// PUT /api/admin/campaigns/[campaignId]/roulette-sets/[setId] - Update roulette set
export async function PUT(
  request: NextRequest,
  { params }: { params: { campaignId: string; setId: string } }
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
    
    // Get existing roulette set and campaign info
    const { data: existingSet } = await supabase
      .from('roulette_sets')
      .select(`
        *,
        campaigns (id, organization_id, status, title)
      `)
      .eq('id', params.setId)
      .eq('campaign_id', params.campaignId)
      .single()
    
    if (!existingSet) {
      return NextResponse.json(
        { success: false, error: 'Roulette set not found' },
        { status: 404 }
      )
    }
    
    // Update roulette set
    const { data: rouletteSet, error } = await supabase
      .from('roulette_sets')
      .update({
        ...validationResult.data,
        updated_at: new Date().toISOString()
      })
      .eq('id', params.setId)
      .eq('campaign_id', params.campaignId)
      .select()
      .single()
    
    if (error) {
      console.error('Error updating roulette set:', error)
      return NextResponse.json(
        { success: false, error: 'Failed to update roulette set' },
        { status: 500 }
      )
    }
    
    // Create audit log
    await supabase
      .from('audit_logs')
      .insert([{
        action: 'ROULETTE_SET_UPDATE',
        entity: 'roulette_set',
        entity_id: rouletteSet.id,
        details: {
          campaign_id: params.campaignId,
          organization_id: existingSet.campaigns.organization_id,
          title: rouletteSet.title,
          old_spins_per_user: existingSet.spins_per_user,
          new_spins_per_user: rouletteSet.spins_per_user
        }
      }])
    
    return NextResponse.json({
      success: true,
      data: rouletteSet,
      message: 'Roulette set updated successfully'
    })
    
  } catch (error) {
    console.error('Roulette set PUT error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// DELETE /api/admin/campaigns/[campaignId]/roulette-sets/[setId] - Delete roulette set
export async function DELETE(
  request: NextRequest,
  { params }: { params: { campaignId: string; setId: string } }
) {
  try {
    const supabase = createSupabaseAdminClient()
    
    // Get roulette set and campaign info
    const { data: rouletteSet } = await supabase
      .from('roulette_sets')
      .select(`
        *,
        campaigns (id, organization_id, status, title),
        roulette_items (id)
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
    
    // Check if roulette set is being used in reward policies
    const { data: campaignsUsingRoulette } = await supabase
      .from('campaigns')
      .select('id, title')
      .or(`reward_policy->>on_complete->>'roulette_set_id'.eq.${params.setId},reward_policy->>on_stamp->>'roulette_set_id'.eq.${params.setId}`)
    
    if (campaignsUsingRoulette && campaignsUsingRoulette.length > 0) {
      const campaignTitles = campaignsUsingRoulette.map(c => c.title).join(', ')
      return NextResponse.json(
        { 
          success: false, 
          error: `Cannot delete roulette set. It is being used in reward policies of: ${campaignTitles}` 
        },
        { status: 400 }
      )
    }
    
    // Check if roulette set has been spun
    const { data: spins, count } = await supabase
      .from('roulette_spins')
      .select('id', { count: 'exact' })
      .eq('set_id', params.setId)
    
    if (count && count > 0) {
      return NextResponse.json(
        { 
          success: false, 
          error: `Cannot delete roulette set. It has been spun ${count} times` 
        },
        { status: 400 }
      )
    }
    
    // Delete all roulette items first (cascade)
    const { error: itemsError } = await supabase
      .from('roulette_items')
      .delete()
      .eq('set_id', params.setId)
    
    if (itemsError) {
      console.error('Error deleting roulette items:', itemsError)
      return NextResponse.json(
        { success: false, error: 'Failed to delete roulette items' },
        { status: 500 }
      )
    }
    
    // Delete roulette set
    const { error } = await supabase
      .from('roulette_sets')
      .delete()
      .eq('id', params.setId)
      .eq('campaign_id', params.campaignId)
    
    if (error) {
      console.error('Error deleting roulette set:', error)
      return NextResponse.json(
        { success: false, error: 'Failed to delete roulette set' },
        { status: 500 }
      )
    }
    
    // Create audit log
    await supabase
      .from('audit_logs')
      .insert([{
        action: 'ROULETTE_SET_DELETE',
        entity: 'roulette_set',
        entity_id: params.setId,
        details: {
          campaign_id: params.campaignId,
          organization_id: rouletteSet.campaigns.organization_id,
          title: rouletteSet.title,
          items_count: rouletteSet.roulette_items?.length || 0
        }
      }])
    
    return NextResponse.json({
      success: true,
      message: 'Roulette set deleted successfully'
    })
    
  } catch (error) {
    console.error('Roulette set DELETE error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}