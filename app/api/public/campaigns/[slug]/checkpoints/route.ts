import { NextRequest, NextResponse } from 'next/server'
import { createSupabasePublicClient } from '@/lib/supabase'

// GET /api/public/campaigns/[slug]/checkpoints - Get checkpoints for a campaign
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

    // First, get the campaign to verify it exists and is published
    const { data: campaign, error: campaignError } = await supabase
      .from('campaigns')
      .select('id, status, period')
      .eq('slug', slug)
      .eq('status', 'published')
      .eq('organization_id', organizationId)
      .single()

    if (campaignError || !campaign) {
      return NextResponse.json(
        { success: false, error: 'Campaign not found' },
        { status: 404 }
      )
    }

    // Check if campaign is currently active
    const now = new Date()
    if (campaign.period) {
      try {
        const periodMatch = campaign.period.match(/\[([^,]+),([^)]+)\)/)
        if (periodMatch) {
          const start = new Date(periodMatch[1])
          const end = new Date(periodMatch[2])
          
          if (now < start || now >= end) {
            return NextResponse.json(
              { success: false, error: 'Campaign not active' },
              { status: 404 }
            )
          }
        }
      } catch {
        return NextResponse.json(
          { success: false, error: 'Invalid campaign period' },
          { status: 404 }
        )
      }
    }

    // Get checkpoints for the campaign
    const { data: checkpoints, error } = await supabase
      .from('checkpoints')
      .select(`
        id,
        title,
        description,
        type,
        meta,
        category,
        image_url,
        sort_order
      `)
      .eq('campaign_id', campaign.id)
      .order('sort_order')

    if (error) {
      console.error('Error fetching checkpoints:', error)
      return NextResponse.json(
        { success: false, error: 'Failed to fetch checkpoints' },
        { status: 500 }
      )
    }

    // Group checkpoints by category
    const checkpointsByCategory = checkpoints?.reduce((acc, checkpoint) => {
      const category = checkpoint.category || 'default'
      if (!acc[category]) {
        acc[category] = []
      }
      acc[category].push(checkpoint)
      return acc
    }, {} as Record<string, typeof checkpoints>) || {}

    return NextResponse.json({
      success: true,
      data: {
        checkpoints: checkpoints || [],
        by_category: checkpointsByCategory,
        total_count: checkpoints?.length || 0
      }
    })

  } catch (error) {
    console.error('Public checkpoints GET error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}