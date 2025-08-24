import { NextRequest, NextResponse } from 'next/server'
import { checkInventoryLevels, checkCampaignExpiry } from '@/lib/notifications'

// GET /api/admin/monitoring/inventory - Get inventory status for organization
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

    const inventoryStatuses = await checkInventoryLevels(organizationId)

    // Group by status for summary
    const summary = inventoryStatuses.reduce((acc, item) => {
      acc[item.status] = (acc[item.status] || 0) + 1
      return acc
    }, {} as Record<string, number>)

    return NextResponse.json({
      success: true,
      data: {
        items: inventoryStatuses,
        summary: {
          total: inventoryStatuses.length,
          healthy: summary.HEALTHY || 0,
          low: summary.LOW || 0,
          critical: summary.CRITICAL || 0,
          empty: summary.EMPTY || 0
        }
      }
    })

  } catch (error) {
    console.error('Error fetching inventory status:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}