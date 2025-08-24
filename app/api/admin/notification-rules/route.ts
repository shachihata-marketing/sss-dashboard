import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseAdminClient } from '@/lib/supabase'
import { z } from 'zod'

const NotificationRuleSchema = z.object({
  organization_id: z.string().uuid(),
  type: z.enum(['INVENTORY_LOW', 'INVENTORY_EMPTY', 'CAMPAIGN_EXPIRING', 'CAMPAIGN_EXPIRED']),
  enabled: z.boolean(),
  conditions: z.object({
    threshold: z.number().optional(),
    percentage_threshold: z.number().min(0).max(100).optional(),
    days_before: z.number().min(1).optional()
  }),
  channels: z.array(z.enum(['EMAIL', 'WEBHOOK', 'DASHBOARD'])),
  recipients: z.array(z.string())
})

// GET /api/admin/notification-rules - Get notification rules for organization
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

    const supabase = createSupabaseAdminClient()

    const { data: rules, error } = await supabase
      .from('notification_rules')
      .select('*')
      .eq('organization_id', organizationId)
      .order('type')

    if (error) {
      console.error('Error fetching notification rules:', error)
      return NextResponse.json(
        { success: false, error: 'Failed to fetch notification rules' },
        { status: 500 }
      )
    }

    return NextResponse.json({
      success: true,
      data: rules || []
    })

  } catch (error) {
    console.error('Error in notification rules GET:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// POST /api/admin/notification-rules - Create notification rule
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    
    const validation = NotificationRuleSchema.safeParse(body)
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

    const ruleData = validation.data
    const supabase = createSupabaseAdminClient()

    // Check if rule of this type already exists for the organization
    const { data: existingRule } = await supabase
      .from('notification_rules')
      .select('id')
      .eq('organization_id', ruleData.organization_id)
      .eq('type', ruleData.type)
      .single()

    if (existingRule) {
      return NextResponse.json(
        { success: false, error: 'Notification rule of this type already exists' },
        { status: 409 }
      )
    }

    // Validate conditions based on type
    if ((ruleData.type === 'INVENTORY_LOW' || ruleData.type === 'INVENTORY_EMPTY') && 
        !ruleData.conditions.threshold && !ruleData.conditions.percentage_threshold) {
      return NextResponse.json(
        { success: false, error: 'Inventory alerts require threshold or percentage_threshold' },
        { status: 400 }
      )
    }

    if ((ruleData.type === 'CAMPAIGN_EXPIRING') && !ruleData.conditions.days_before) {
      return NextResponse.json(
        { success: false, error: 'Campaign expiring alerts require days_before' },
        { status: 400 }
      )
    }

    const { data: rule, error } = await supabase
      .from('notification_rules')
      .insert([{
        ...ruleData,
        id: crypto.randomUUID(),
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      }])
      .select()
      .single()

    if (error) {
      console.error('Error creating notification rule:', error)
      return NextResponse.json(
        { success: false, error: 'Failed to create notification rule' },
        { status: 500 }
      )
    }

    return NextResponse.json({
      success: true,
      data: rule
    }, { status: 201 })

  } catch (error) {
    console.error('Error in notification rules POST:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}