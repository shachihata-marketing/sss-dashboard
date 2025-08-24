import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseAdminClient } from '@/lib/supabase'
import { CreateCouponSchema } from '@/lib/types'

// GET /api/admin/campaigns/[campaignId]/coupons - List coupons for campaign
export async function GET(
  request: NextRequest,
  { params }: { params: { campaignId: string } }
) {
  try {
    const { searchParams } = new URL(request.url)
    const page = Math.max(1, parseInt(searchParams.get('page') || '1'))
    const limit = Math.min(50, Math.max(1, parseInt(searchParams.get('limit') || '10')))
    const search = searchParams.get('search') || ''
    const type = searchParams.get('type')
    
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
      .from('coupons')
      .select(`
        *
      `, { count: 'exact' })
      .eq('campaign_id', params.campaignId)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1)
    
    // Apply filters
    if (type && ['discount', 'free', 'goods', 'lottery'].includes(type)) {
      query = query.eq('type', type)
    }
    
    if (search) {
      query = query.or(`title.ilike.%${search}%,description.ilike.%${search}%`)
    }
    
    const { data: coupons, error, count } = await query
    
    if (error) {
      console.error('Error fetching coupons:', error)
      return NextResponse.json(
        { success: false, error: 'Failed to fetch coupons' },
        { status: 500 }
      )
    }
    
    // Calculate pagination info
    const totalPages = Math.ceil((count || 0) / limit)
    const hasNext = page < totalPages
    const hasPrev = page > 1
    
    return NextResponse.json({
      success: true,
      data: coupons || [],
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
    console.error('Coupons GET error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// POST /api/admin/campaigns/[campaignId]/coupons - Create new coupon
export async function POST(
  request: NextRequest,
  { params }: { params: { campaignId: string } }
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
    
    // Prevent modification of published campaigns with inventory
    if (campaign.status === 'published' && validationResult.data.inventory !== null) {
      return NextResponse.json(
        { success: false, error: 'Cannot modify inventory of coupons in published campaigns' },
        { status: 400 }
      )
    }
    
    // Hash staff pin if provided for pin redemption type
    let staffPinHash = undefined
    if (validationResult.data.redeem_type === 'pin' && body.staff_pin) {
      const bcrypt = await import('bcryptjs')
      staffPinHash = await bcrypt.hash(body.staff_pin, 10)
    }
    
    // Create coupon
    const { data: coupon, error } = await supabase
      .from('coupons')
      .insert([{
        ...validationResult.data,
        staff_pin_hash: staffPinHash
      }])
      .select()
      .single()
    
    if (error) {
      console.error('Error creating coupon:', error)
      return NextResponse.json(
        { success: false, error: 'Failed to create coupon' },
        { status: 500 }
      )
    }
    
    // Create audit log
    await supabase
      .from('audit_logs')
      .insert([{
        action: 'COUPON_CREATE',
        entity: 'coupon',
        entity_id: coupon.id,
        details: {
          campaign_id: params.campaignId,
          organization_id: campaign.organization_id,
          title: coupon.title,
          type: coupon.type,
          inventory: coupon.inventory
        }
      }])
    
    return NextResponse.json({
      success: true,
      data: coupon,
      message: 'Coupon created successfully'
    }, { status: 201 })
    
  } catch (error) {
    console.error('Coupon POST error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}