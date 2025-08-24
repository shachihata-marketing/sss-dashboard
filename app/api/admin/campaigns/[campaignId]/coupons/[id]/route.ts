import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseAdminClient } from '@/lib/supabase'
import { CreateCouponSchema } from '@/lib/types'

// GET /api/admin/campaigns/[campaignId]/coupons/[id] - Get single coupon
export async function GET(
  request: NextRequest,
  { params }: { params: { campaignId: string; id: string } }
) {
  try {
    const supabase = createSupabaseAdminClient()
    
    const { data: coupon, error } = await supabase
      .from('coupons')
      .select('*')
      .eq('id', params.id)
      .eq('campaign_id', params.campaignId)
      .single()
    
    if (error || !coupon) {
      return NextResponse.json(
        { success: false, error: 'Coupon not found' },
        { status: 404 }
      )
    }
    
    // Remove sensitive data from response
    const { staff_pin_hash, ...safeCoupon } = coupon
    
    return NextResponse.json({
      success: true,
      data: safeCoupon
    })
  } catch (error) {
    console.error('Coupon GET error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// PUT /api/admin/campaigns/[campaignId]/coupons/[id] - Update coupon
export async function PUT(
  request: NextRequest,
  { params }: { params: { campaignId: string; id: string } }
) {
  try {
    const body = await request.json()
    const couponData = { ...body, campaign_id: params.campaignId }
    
    // Validate request body
    const validationResult = CreateCouponSchema.safeParse(couponData)
    if (!validationResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid coupon data',
          details: validationResult.error.issues
        },
        { status: 400 }
      )
    }
    
    const supabase = createSupabaseAdminClient()
    
    // Get existing coupon and campaign info
    const { data: existingCoupon } = await supabase
      .from('coupons')
      .select(`
        *,
        campaigns (id, organization_id, status, title)
      `)
      .eq('id', params.id)
      .eq('campaign_id', params.campaignId)
      .single()
    
    if (!existingCoupon) {
      return NextResponse.json(
        { success: false, error: 'Coupon not found' },
        { status: 404 }
      )
    }
    
    // Check if campaign is published and inventory is being changed
    if (existingCoupon.campaigns.status === 'published' && 
        existingCoupon.inventory !== validationResult.data.inventory) {
      // Allow inventory increases but not decreases for published campaigns
      if (validationResult.data.inventory !== null && 
          existingCoupon.inventory !== null &&
          validationResult.data.inventory < existingCoupon.inventory) {
        return NextResponse.json(
          { success: false, error: 'Cannot decrease inventory of coupons in published campaigns' },
          { status: 400 }
        )
      }
    }
    
    // Handle staff pin update
    let updateData = { ...validationResult.data }
    if (validationResult.data.redeem_type === 'pin' && body.staff_pin) {
      const bcrypt = await import('bcryptjs')
      updateData.staff_pin_hash = await bcrypt.hash(body.staff_pin, 10)
    } else if (validationResult.data.redeem_type !== 'pin') {
      updateData.staff_pin_hash = null
    }
    
    // Remove staff_pin from update data (it's not a database column)
    delete updateData.staff_pin
    
    // Update coupon
    const { data: coupon, error } = await supabase
      .from('coupons')
      .update({
        ...updateData,
        updated_at: new Date().toISOString()
      })
      .eq('id', params.id)
      .eq('campaign_id', params.campaignId)
      .select()
      .single()
    
    if (error) {
      console.error('Error updating coupon:', error)
      return NextResponse.json(
        { success: false, error: 'Failed to update coupon' },
        { status: 500 }
      )
    }
    
    // Create audit log
    await supabase
      .from('audit_logs')
      .insert([{
        action: 'COUPON_UPDATE',
        entity: 'coupon',
        entity_id: coupon.id,
        details: {
          campaign_id: params.campaignId,
          organization_id: existingCoupon.campaigns.organization_id,
          title: coupon.title,
          type: coupon.type,
          old_inventory: existingCoupon.inventory,
          new_inventory: coupon.inventory
        }
      }])
    
    // Remove sensitive data from response
    const { staff_pin_hash, ...safeCoupon } = coupon
    
    return NextResponse.json({
      success: true,
      data: safeCoupon,
      message: 'Coupon updated successfully'
    })
    
  } catch (error) {
    console.error('Coupon PUT error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// DELETE /api/admin/campaigns/[campaignId]/coupons/[id] - Delete coupon
export async function DELETE(
  request: NextRequest,
  { params }: { params: { campaignId: string; id: string } }
) {
  try {
    const supabase = createSupabaseAdminClient()
    
    // Get coupon and campaign info
    const { data: coupon } = await supabase
      .from('coupons')
      .select(`
        *,
        campaigns (id, organization_id, status, title)
      `)
      .eq('id', params.id)
      .eq('campaign_id', params.campaignId)
      .single()
    
    if (!coupon) {
      return NextResponse.json(
        { success: false, error: 'Coupon not found' },
        { status: 404 }
      )
    }
    
    // Check if coupon is being used in reward policies
    const { data: campaignsUsingCoupon } = await supabase
      .from('campaigns')
      .select('id, title')
      .or(`reward_policy->>on_complete->>'coupon_id'.eq.${params.id},reward_policy->>on_stamp->>'coupon_id'.eq.${params.id}`)
    
    if (campaignsUsingCoupon && campaignsUsingCoupon.length > 0) {
      const campaignTitles = campaignsUsingCoupon.map(c => c.title).join(', ')
      return NextResponse.json(
        { 
          success: false, 
          error: `Cannot delete coupon. It is being used in reward policies of: ${campaignTitles}` 
        },
        { status: 400 }
      )
    }
    
    // Check if coupon has been redeemed
    const { data: redemptions, count } = await supabase
      .from('coupon_redemptions')
      .select('id', { count: 'exact' })
      .eq('coupon_id', params.id)
    
    if (count && count > 0) {
      return NextResponse.json(
        { 
          success: false, 
          error: `Cannot delete coupon. It has been redeemed ${count} times` 
        },
        { status: 400 }
      )
    }
    
    // Delete coupon
    const { error } = await supabase
      .from('coupons')
      .delete()
      .eq('id', params.id)
      .eq('campaign_id', params.campaignId)
    
    if (error) {
      console.error('Error deleting coupon:', error)
      return NextResponse.json(
        { success: false, error: 'Failed to delete coupon' },
        { status: 500 }
      )
    }
    
    // Create audit log
    await supabase
      .from('audit_logs')
      .insert([{
        action: 'COUPON_DELETE',
        entity: 'coupon',
        entity_id: params.id,
        details: {
          campaign_id: params.campaignId,
          organization_id: coupon.campaigns.organization_id,
          title: coupon.title,
          type: coupon.type,
          inventory: coupon.inventory
        }
      }])
    
    return NextResponse.json({
      success: true,
      message: 'Coupon deleted successfully'
    })
    
  } catch (error) {
    console.error('Coupon DELETE error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}