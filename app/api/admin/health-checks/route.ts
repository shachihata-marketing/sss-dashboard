import { NextRequest, NextResponse } from 'next/server'
import {
  performHealthCheck,
  checkOrganizationUrls,
  getStoredHealthChecks,
  getHealthCheckStats,
  storeHealthCheckResult
} from '@/lib/health-checks'
import { createSupabaseAdminClient } from '@/lib/supabase'

// GET /api/admin/health-checks - Get health check results for organization
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const organizationId = searchParams.get('organization_id')
    const action = searchParams.get('action') || 'list'

    if (!organizationId) {
      return NextResponse.json(
        { success: false, error: 'Organization ID is required' },
        { status: 400 }
      )
    }

    if (action === 'stats') {
      // Get health check statistics
      const stats = await getHealthCheckStats(organizationId)
      
      return NextResponse.json({
        success: true,
        data: stats
      })

    } else if (action === 'list') {
      // Get stored health check results
      const healthChecks = await getStoredHealthChecks(organizationId)
      
      return NextResponse.json({
        success: true,
        data: healthChecks
      })

    } else {
      return NextResponse.json(
        { success: false, error: 'Invalid action. Use "stats" or "list"' },
        { status: 400 }
      )
    }

  } catch (error) {
    console.error('Error in health checks GET:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// POST /api/admin/health-checks - Run health checks
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { organization_id, action, campaign_id, url } = body

    if (!organization_id) {
      return NextResponse.json(
        { success: false, error: 'Organization ID is required' },
        { status: 400 }
      )
    }

    if (action === 'check_all') {
      // Check all campaigns for the organization
      const healthSummaries = await checkOrganizationUrls(organization_id)
      
      return NextResponse.json({
        success: true,
        data: {
          campaigns_checked: healthSummaries.length,
          summaries: healthSummaries
        }
      })

    } else if (action === 'check_single') {
      // Check a single URL or campaign
      if (!url && !campaign_id) {
        return NextResponse.json(
          { success: false, error: 'Either url or campaign_id is required for single check' },
          { status: 400 }
        )
      }

      let checkUrl = url
      
      // If campaign_id provided, get the fp_db_url from database
      if (campaign_id && !url) {
        const supabase = createSupabaseAdminClient()
        const { data: campaign, error } = await supabase
          .from('campaigns')
          .select('fp_db_url')
          .eq('id', campaign_id)
          .eq('organization_id', organization_id)
          .single()

        if (error || !campaign?.fp_db_url) {
          return NextResponse.json(
            { success: false, error: 'Campaign not found or missing fp_db_url' },
            { status: 404 }
          )
        }

        checkUrl = campaign.fp_db_url
      }

      const healthResult = await performHealthCheck(checkUrl)
      
      // Store result if campaign_id provided
      if (campaign_id) {
        await storeHealthCheckResult(campaign_id, healthResult)
      }
      
      return NextResponse.json({
        success: true,
        data: healthResult
      })

    } else {
      return NextResponse.json(
        { success: false, error: 'Invalid action. Use "check_all" or "check_single"' },
        { status: 400 }
      )
    }

  } catch (error) {
    console.error('Error in health checks POST:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}