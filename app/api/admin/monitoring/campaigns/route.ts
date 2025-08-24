import { NextRequest, NextResponse } from 'next/server'
import { checkCampaignExpiry } from '@/lib/notifications'

// GET /api/admin/monitoring/campaigns - Get campaign expiry status for organization
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const organizationId = searchParams.get('organization_id')

    if (!organizationId) {
      return NextResponse.json(
        { success: false, error: 'Organization ID is required' },
        { status: 400 }
      )
    }

    const campaignStatuses = await checkCampaignExpiry(organizationId)

    // Group by urgency for summary
    const summary = campaignStatuses.reduce((acc, campaign) => {
      acc[campaign.urgency] = (acc[campaign.urgency] || 0) + 1
      return acc
    }, {} as Record<string, number>)

    return NextResponse.json({
      success: true,
      data: {
        campaigns: campaignStatuses,
        summary: {
          total: campaignStatuses.length,
          none: summary.NONE || 0,
          low: summary.LOW || 0,
          medium: summary.MEDIUM || 0,
          high: summary.HIGH || 0,
          expired: summary.EXPIRED || 0
        }
      }
    })

  } catch (error) {
    console.error('Error fetching campaign expiry status:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}