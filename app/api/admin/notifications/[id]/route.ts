import { NextRequest, NextResponse } from 'next/server'
import { dismissNotification } from '@/lib/notifications'

// PATCH /api/admin/notifications/[id] - Update notification status
export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const notificationId = params.id
    const body = await request.json()
    const { action, organization_id } = body

    if (!organization_id) {
      return NextResponse.json(
        { success: false, error: 'Organization ID is required' },
        { status: 400 }
      )
    }

    if (action === 'dismiss') {
      const success = await dismissNotification(notificationId, organization_id)
      
      if (!success) {
        return NextResponse.json(
          { success: false, error: 'Failed to dismiss notification' },
          { status: 500 }
        )
      }

      return NextResponse.json({
        success: true,
        message: 'Notification dismissed'
      })

    } else {
      return NextResponse.json(
        { success: false, error: 'Invalid action. Use "dismiss"' },
        { status: 400 }
      )
    }

  } catch (error) {
    console.error('Error updating notification:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}