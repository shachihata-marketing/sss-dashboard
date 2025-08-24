import { NextRequest, NextResponse } from 'next/server'
import { createSupabasePublicClient } from '@/lib/supabase'
import { z } from 'zod'

// Request validation schema
const StampCollectionSchema = z.object({
  anon_id: z.string().min(1),
  checkpoint_id: z.string().uuid(),
  verification_data: z.record(z.any()).optional()
})

// POST /api/public/campaigns/[slug]/collect-stamp - Collect a stamp for anonymous user
export async function POST(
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

    const body = await request.json()
    const validationResult = StampCollectionSchema.safeParse(body)
    
    if (!validationResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid request data',
          details: validationResult.error.issues
        },
        { status: 400 }
      )
    }

    const { anon_id, checkpoint_id, verification_data } = validationResult.data
    const supabase = createSupabasePublicClient()

    // Get campaign and verify it's published and active
    const { data: campaign, error: campaignError } = await supabase
      .from('campaigns')
      .select('id, status, period, completion_policy')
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
              { status: 400 }
            )
          }
        }
      } catch {
        return NextResponse.json(
          { success: false, error: 'Invalid campaign period' },
          { status: 400 }
        )
      }
    }

    // Verify checkpoint exists and belongs to this campaign
    const { data: checkpoint, error: checkpointError } = await supabase
      .from('checkpoints')
      .select('id, title, type, meta')
      .eq('id', checkpoint_id)
      .eq('campaign_id', campaign.id)
      .single()

    if (checkpointError || !checkpoint) {
      return NextResponse.json(
        { success: false, error: 'Checkpoint not found' },
        { status: 404 }
      )
    }

    // Check if stamp already collected
    const { data: existingStamp } = await supabase
      .from('stamp_collections')
      .select('id')
      .eq('anon_id', anon_id)
      .eq('checkpoint_id', checkpoint_id)
      .single()

    if (existingStamp) {
      return NextResponse.json(
        { success: false, error: 'Stamp already collected' },
        { status: 400 }
      )
    }

    // Insert stamp collection
    const { data: stamp, error: stampError } = await supabase
      .from('stamp_collections')
      .insert([{
        anon_id,
        checkpoint_id,
        verification_data,
        collected_at: new Date().toISOString()
      }])
      .select()
      .single()

    if (stampError) {
      console.error('Error collecting stamp:', stampError)
      return NextResponse.json(
        { success: false, error: 'Failed to collect stamp' },
        { status: 500 }
      )
    }

    // Get user's current stamp count
    const { data: userStamps, error: stampsError } = await supabase
      .from('stamp_collections')
      .select('checkpoint_id, checkpoints(category)')
      .eq('anon_id', anon_id)
      .eq('checkpoints.campaign_id', campaign.id)

    if (stampsError) {
      console.error('Error fetching user stamps:', stampsError)
    }

    const stampCount = userStamps?.length || 0
    const stampsByCategory = userStamps?.reduce((acc, stamp) => {
      const category = stamp.checkpoints?.category || 'default'
      acc[category] = (acc[category] || 0) + 1
      return acc
    }, {} as Record<string, number>) || {}

    return NextResponse.json({
      success: true,
      data: {
        stamp,
        progress: {
          total_stamps: stampCount,
          stamps_by_category: stampsByCategory
        }
      },
      message: 'Stamp collected successfully'
    })

  } catch (error) {
    console.error('Stamp collection error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// GET /api/public/campaigns/[slug]/collect-stamp?anon_id=xxx - Get user's stamp progress
export async function GET(
  request: NextRequest,
  { params }: { params: { slug: string } }
) {
  try {
    const organizationId = request.headers.get('x-organization-id')
    const { slug } = params
    const { searchParams } = new URL(request.url)
    const anonId = searchParams.get('anon_id')
    
    if (!organizationId) {
      return NextResponse.json(
        { success: false, error: 'Organization context required' },
        { status: 400 }
      )
    }

    if (!slug || !anonId) {
      return NextResponse.json(
        { success: false, error: 'Campaign slug and anon_id required' },
        { status: 400 }
      )
    }

    const supabase = createSupabasePublicClient()

    // Get campaign
    const { data: campaign, error: campaignError } = await supabase
      .from('campaigns')
      .select('id, completion_policy')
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

    // Get user's stamps
    const { data: userStamps, error: stampsError } = await supabase
      .from('stamp_collections')
      .select(`
        id,
        checkpoint_id,
        collected_at,
        checkpoints (
          id,
          title,
          type,
          category,
          sort_order
        )
      `)
      .eq('anon_id', anonId)
      .eq('checkpoints.campaign_id', campaign.id)
      .order('collected_at')

    if (stampsError) {
      console.error('Error fetching user stamps:', stampsError)
      return NextResponse.json(
        { success: false, error: 'Failed to fetch stamps' },
        { status: 500 }
      )
    }

    // Get all campaign checkpoints
    const { data: allCheckpoints, error: checkpointsError } = await supabase
      .from('checkpoints')
      .select('id, title, type, category, sort_order')
      .eq('campaign_id', campaign.id)
      .order('sort_order')

    if (checkpointsError) {
      console.error('Error fetching checkpoints:', checkpointsError)
      return NextResponse.json(
        { success: false, error: 'Failed to fetch checkpoints' },
        { status: 500 }
      )
    }

    // Calculate progress
    const collectedCheckpointIds = new Set(userStamps?.map(s => s.checkpoint_id) || [])
    const totalCheckpoints = allCheckpoints?.length || 0
    const collectedCount = userStamps?.length || 0
    
    const stampsByCategory = userStamps?.reduce((acc, stamp) => {
      const category = stamp.checkpoints?.category || 'default'
      acc[category] = (acc[category] || 0) + 1
      return acc
    }, {} as Record<string, number>) || {}

    const remainingCheckpoints = allCheckpoints?.filter(cp => 
      !collectedCheckpointIds.has(cp.id)
    ) || []

    return NextResponse.json({
      success: true,
      data: {
        stamps: userStamps || [],
        progress: {
          collected_count: collectedCount,
          total_count: totalCheckpoints,
          percentage: totalCheckpoints > 0 ? Math.round((collectedCount / totalCheckpoints) * 100) : 0,
          stamps_by_category: stampsByCategory,
          remaining_checkpoints: remainingCheckpoints
        }
      }
    })

  } catch (error) {
    console.error('Stamp progress GET error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}