import { NextRequest, NextResponse } from 'next/server'
import { createSupabasePublicClient } from '@/lib/supabase'

// GET /api/public/campaigns - List published campaigns for organization
export async function GET(request: NextRequest) {
  try {
    const organizationId = request.headers.get('x-organization-id')
    
    if (!organizationId) {
      return NextResponse.json(
        { success: false, error: 'Organization context required' },
        { status: 400 }
      )
    }

    const supabase = createSupabasePublicClient()

    // Get published campaigns for the organization
    // RLS policies will automatically filter by organization_id via get_current_org_id()
    const { data: campaigns, error } = await supabase
      .from('campaigns')
      .select(`
        id,
        title,
        slug,
        description,
        hero_image_url,
        period,
        created_at,
        updated_at,
        completion_policy,
        reward_policy,
        pages (
          id,
          title,
          slug,
          status
        )
      `)
      .eq('status', 'published')
      .eq('organization_id', organizationId)
      .order('created_at', { ascending: false })

    if (error) {
      console.error('Error fetching campaigns:', error)
      return NextResponse.json(
        { success: false, error: 'Failed to fetch campaigns' },
        { status: 500 }
      )
    }

    // Filter campaigns that are currently active (within period)
    const now = new Date()
    const activeCampaigns = campaigns?.filter(campaign => {
      if (!campaign.period) return true // No period restriction
      
      try {
        // Parse PostgreSQL tsrange format: '[start,end)'
        const periodMatch = campaign.period.match(/\[([^,]+),([^)]+)\)/)
        if (!periodMatch) return false
        
        const start = new Date(periodMatch[1])
        const end = new Date(periodMatch[2])
        
        return now >= start && now < end
      } catch {
        return false
      }
    }) || []

    return NextResponse.json({
      success: true,
      data: activeCampaigns
    })

  } catch (error) {
    console.error('Public campaigns GET error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}