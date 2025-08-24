import { NextRequest, NextResponse } from 'next/server'
import { createSupabasePublicClient } from '@/lib/supabase'

// GET /api/public/pages/[slug] - Get specific page by slug
export async function GET(
  request: NextRequest,
  { params }: { params: { slug: string } }
) {
  try {
    const organizationId = request.headers.get('x-organization-id')
    const { slug } = params
    const { searchParams } = new URL(request.url)
    const campaignSlug = searchParams.get('campaign')
    
    if (!organizationId) {
      return NextResponse.json(
        { success: false, error: 'Organization context required' },
        { status: 400 }
      )
    }

    if (!slug) {
      return NextResponse.json(
        { success: false, error: 'Page slug required' },
        { status: 400 }
      )
    }

    const supabase = createSupabasePublicClient()

    let query = supabase
      .from('pages')
      .select(`
        id,
        title,
        slug,
        content,
        settings,
        meta_title,
        meta_description,
        created_at,
        updated_at,
        campaign_id,
        campaigns (
          id,
          title,
          slug,
          status,
          period
        )
      `)
      .eq('slug', slug)
      .eq('status', 'published')
      .eq('organization_id', organizationId)

    // If campaign slug is provided, filter by campaign
    if (campaignSlug) {
      query = query.eq('campaigns.slug', campaignSlug)
    }

    const { data: pages, error } = await query

    if (error) {
      console.error('Error fetching page:', error)
      return NextResponse.json(
        { success: false, error: 'Failed to fetch page' },
        { status: 500 }
      )
    }

    if (!pages || pages.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Page not found' },
        { status: 404 }
      )
    }

    const page = pages[0]

    // If page belongs to a campaign, check if campaign is active
    if (page.campaigns) {
      const campaign = page.campaigns
      const now = new Date()
      
      // Check campaign status
      if (campaign.status !== 'published') {
        return NextResponse.json(
          { success: false, error: 'Campaign not published' },
          { status: 404 }
        )
      }

      // Check campaign period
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
    }

    return NextResponse.json({
      success: true,
      data: page
    })

  } catch (error) {
    console.error('Public page GET error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}