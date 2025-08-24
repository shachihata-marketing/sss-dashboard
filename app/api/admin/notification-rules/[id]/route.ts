import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseAdminClient } from '@/lib/supabase'
import { z } from 'zod'

const UpdateNotificationRuleSchema = z.object({
  enabled: z.boolean().optional(),
  conditions: z.object({
    threshold: z.number().optional(),
    percentage_threshold: z.number().min(0).max(100).optional(),
    days_before: z.number().min(1).optional()
  }).optional(),
  channels: z.array(z.enum(['EMAIL', 'WEBHOOK', 'DASHBOARD'])).optional(),
  recipients: z.array(z.string()).optional()
})

// GET /api/admin/notification-rules/[id] - Get specific notification rule
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const ruleId = params.id
    const supabase = createSupabaseAdminClient()

    const { data: rule, error } = await supabase
      .from('notification_rules')
      .select('*')
      .eq('id', ruleId)
      .single()

    if (error || !rule) {
      return NextResponse.json(
        { success: false, error: 'Notification rule not found' },
        { status: 404 }
      )
    }

    return NextResponse.json({
      success: true,
      data: rule
    })

  } catch (error) {
    console.error('Error fetching notification rule:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// PATCH /api/admin/notification-rules/[id] - Update notification rule
export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const ruleId = params.id
    const body = await request.json()
    
    const validation = UpdateNotificationRuleSchema.safeParse(body)
    if (!validation.success) {
      return NextResponse.json(
        { 
          success: false, 
          error: 'Invalid request data',
          details: validation.error.errors
        },
        { status: 400 }
      )
    }

    const updateData = validation.data
    const supabase = createSupabaseAdminClient()

    // Check if rule exists
    const { data: existingRule, error: fetchError } = await supabase
      .from('notification_rules')
      .select('*')
      .eq('id', ruleId)
      .single()

    if (fetchError || !existingRule) {
      return NextResponse.json(
        { success: false, error: 'Notification rule not found' },
        { status: 404 }
      )
    }

    // Validate conditions if provided
    if (updateData.conditions) {
      const ruleType = existingRule.type
      
      if ((ruleType === 'INVENTORY_LOW' || ruleType === 'INVENTORY_EMPTY') && 
          !updateData.conditions.threshold && !updateData.conditions.percentage_threshold) {
        return NextResponse.json(
          { success: false, error: 'Inventory alerts require threshold or percentage_threshold' },
          { status: 400 }
        )
      }

      if (ruleType === 'CAMPAIGN_EXPIRING' && !updateData.conditions.days_before) {
        return NextResponse.json(
          { success: false, error: 'Campaign expiring alerts require days_before' },
          { status: 400 }
        )
      }
    }

    const { data: rule, error } = await supabase
      .from('notification_rules')
      .update({
        ...updateData,
        updated_at: new Date().toISOString()
      })
      .eq('id', ruleId)
      .select()
      .single()

    if (error) {
      console.error('Error updating notification rule:', error)
      return NextResponse.json(
        { success: false, error: 'Failed to update notification rule' },
        { status: 500 }
      )
    }

    return NextResponse.json({
      success: true,
      data: rule
    })

  } catch (error) {
    console.error('Error updating notification rule:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// DELETE /api/admin/notification-rules/[id] - Delete notification rule
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const ruleId = params.id
    const supabase = createSupabaseAdminClient()

    const { error } = await supabase
      .from('notification_rules')
      .delete()
      .eq('id', ruleId)

    if (error) {
      console.error('Error deleting notification rule:', error)
      return NextResponse.json(
        { success: false, error: 'Failed to delete notification rule' },
        { status: 500 }
      )
    }

    return NextResponse.json({
      success: true,
      message: 'Notification rule deleted successfully'
    })

  } catch (error) {
    console.error('Error deleting notification rule:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}