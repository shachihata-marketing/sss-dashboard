import { NextRequest, NextResponse } from 'next/server'
import { createSupabasePublicClient } from '@/lib/supabase'

// GET /api/public/campaigns/[slug]/efp2kit-config - Get EFP2Kit configuration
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

    // Get campaign with sound checkpoints
    const { data: campaign, error: campaignError } = await supabase
      .from('campaigns')
      .select(`
        id,
        title,
        fp_db_url,
        status,
        period,
        checkpoints (
          id,
          title,
          type,
          meta
        )
      `)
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

    // Validate fp_db_url
    if (!campaign.fp_db_url) {
      return NextResponse.json(
        { success: false, error: 'Campaign does not have sound recognition configured' },
        { status: 400 }
      )
    }

    // Filter sound checkpoints
    const soundCheckpoints = campaign.checkpoints?.filter(cp => 
      cp.type === 'SOUND' && cp.meta?.sound_id
    ) || []

    if (soundCheckpoints.length === 0) {
      return NextResponse.json(
        { success: false, error: 'No sound checkpoints found for this campaign' },
        { status: 400 }
      )
    }

    // Build EFP2Kit configuration
    const efp2kitConfig = {
      fp_db_url: campaign.fp_db_url,
      campaign_id: campaign.id,
      checkpoints: soundCheckpoints.map(cp => ({
        id: cp.id,
        title: cp.title,
        meta: cp.meta
      }))
    }

    return NextResponse.json({
      success: true,
      data: efp2kitConfig
    })

  } catch (error) {
    console.error('EFP2Kit config error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}