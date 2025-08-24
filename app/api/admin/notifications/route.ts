import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseAdminClient } from '@/lib/supabase'
import {
  checkInventoryLevels,
  checkCampaignExpiry,
  generateNotifications,
  runNotificationCycle,
  dismissNotification
} from '@/lib/notifications'

// GET /api/admin/notifications - Get notifications for organization
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const organizationId = searchParams.get('organization_id')
    const status = searchParams.get('status') || 'all'
    const type = searchParams.get('type')
    const limit = parseInt(searchParams.get('limit') || '50')
    const offset = parseInt(searchParams.get('offset') || '0')

    if (!organizationId) {
      return NextResponse.json(
        { success: false, error: 'Organization ID is required' },
        { status: 400 }
      )
    }

    const supabase = createSupabaseAdminClient()

    let query = supabase
      .from('notification_alerts')
      .select(`
        *,
        notification_rules (
          type,
          channels
        )
      `)
      .eq('organization_id', organizationId)
      .order('triggered_at', { ascending: false })
      .range(offset, offset + limit - 1)

    if (status !== 'all') {
      query = query.eq('status', status.toUpperCase())
    }

    if (type) {
      query = query.eq('type', type.toUpperCase())
    }

    const { data: notifications, error, count } = await query

    if (error) {
      console.error('Error fetching notifications:', error)
      return NextResponse.json(
        { success: false, error: 'Failed to fetch notifications' },
        { status: 500 }
      )
    }

    return NextResponse.json({
      success: true,
      data: {
        notifications: notifications || [],
        total: count || 0,
        limit,
        offset
      }
    })

  } catch (error) {
    console.error('Error in notifications API:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// POST /api/admin/notifications - Generate and send notifications
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { organization_id, action } = body

    if (!organization_id) {
      return NextResponse.json(
        { success: false, error: 'Organization ID is required' },
        { status: 400 }
      )
    }

    if (action === 'generate') {
      // Generate notifications without sending
      const notifications = await generateNotifications(organization_id)
      
      return NextResponse.json({
        success: true,
        data: {
          notifications_generated: notifications.length,
          notifications
        }
      })

    } else if (action === 'run_cycle') {
      // Run full notification cycle
      await runNotificationCycle(organization_id)
      
      return NextResponse.json({
        success: true,
        message: 'Notification cycle completed'
      })

    } else {
      return NextResponse.json(
        { success: false, error: 'Invalid action. Use "generate" or "run_cycle"' },
        { status: 400 }
      )
    }

  } catch (error) {
    console.error('Error in notifications POST:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}