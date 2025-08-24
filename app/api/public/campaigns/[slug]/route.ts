import { NextRequest, NextResponse } from 'next/server'
import { createSupabasePublicClient } from '@/lib/supabase'

// GET /api/public/campaigns/[slug] - Get specific campaign by slug
export async function GET(
  request: NextRequest,
  { params }: { params: { slug: string } }
) {
  try {
    const organizationId = request.headers.get('x-organization-id')
    const { slug } = params
    
    if (!organizationId) {
      return NextResponse.json(
        { success: false, error: 'Organization context required' },
        { status: 400 }
      )
    }

    if (!slug) {
      return NextResponse.json(
        { success: false, error: 'Campaign slug required' },
        { status: 400 }
      )
    }

    const supabase = createSupabasePublicClient()

    // Get campaign with related data
    // RLS policies will automatically filter by organization_id
    const { data: campaign, error } = await supabase
      .from('campaigns')
      .select(`
        id,
        title,
        slug,
        description,
        hero_image_url,
        rules_markdown,
        period,
        created_at,
        updated_at,
        completion_policy,
        reward_policy,
        status,
        checkpoints (
          id,
          title,
          description,
          type,
          meta,
          category,
          image_url,
          sort_order
        ),
        pages (
          id,
          title,
          slug,
          content,
          settings,
          status
        ),
        coupons (
          id,
          title,
          description,
          image_url,
          total_quantity,
          used_quantity
        ),
        roulette_sets (
          id,
          title,
          description,
          roulette_items (
            id,
            title,
            description,
            image_url,
            weight,
            total_quantity,
            used_quantity,
            type
          )
        )
      `)
      .eq('slug', slug)
      .eq('status', 'published')
      .eq('organization_id', organizationId)
      .single()

    if (error || !campaign) {
      return NextResponse.json(
        { success: false, error: 'Campaign not found' },
        { status: 404 }
      )
    }

    // Check if campaign is currently active
    const now = new Date()
    let isActive = true
    let campaignStatus = 'active'

    if (campaign.period) {
      try {
        // Parse PostgreSQL tsrange format: '[start,end)'
        const periodMatch = campaign.period.match(/\[([^,]+),([^)]+)\)/)
        if (periodMatch) {
          const start = new Date(periodMatch[1])
          const end = new Date(periodMatch[2])
          
          if (now < start) {
            isActive = false
            campaignStatus = 'not_started'
          } else if (now >= end) {
            isActive = false
            campaignStatus = 'ended'
          }
        }
      } catch {
        isActive = false
        campaignStatus = 'invalid_period'
      }
    }

    // Add computed fields
    const enrichedCampaign = {
      ...campaign,
      is_active: isActive,
      campaign_status: campaignStatus,
      // Sort checkpoints by sort_order
      checkpoints: campaign.checkpoints?.sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0)) || [],
      // Filter published pages only
      pages: campaign.pages?.filter(page => page.status === 'published') || [],
      // Add available coupon count
      coupons: campaign.coupons?.map(coupon => ({
        ...coupon,
        available_quantity: coupon.total_quantity - coupon.used_quantity
      })) || [],
      // Add available roulette item counts
      roulette_sets: campaign.roulette_sets?.map(set => ({
        ...set,
        roulette_items: set.roulette_items?.map(item => ({
          ...item,
          available_quantity: item.total_quantity - item.used_quantity
        })) || []
      })) || []
    }

    return NextResponse.json({
      success: true,
      data: enrichedCampaign
    })

  } catch (error) {
    console.error('Public campaign GET error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}