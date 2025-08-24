import { createSupabaseAdminClient } from '@/lib/supabase'
import { logAuditEvent } from '@/lib/audit'

export interface NotificationRule {
  id: string
  organization_id: string
  type: 'INVENTORY_LOW' | 'INVENTORY_EMPTY' | 'CAMPAIGN_EXPIRING' | 'CAMPAIGN_EXPIRED'
  enabled: boolean
  conditions: {
    // For inventory alerts
    threshold?: number
    percentage_threshold?: number
    // For campaign expiry
    days_before?: number
  }
  channels: ('EMAIL' | 'WEBHOOK' | 'DASHBOARD')[]
  recipients: string[] // email addresses or webhook URLs
  created_at: string
  updated_at: string
}

export interface NotificationAlert {
  id: string
  organization_id: string
  rule_id: string
  type: 'INVENTORY_LOW' | 'INVENTORY_EMPTY' | 'CAMPAIGN_EXPIRING' | 'CAMPAIGN_EXPIRED'
  title: string
  message: string
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'
  entity_type: 'campaign' | 'coupon' | 'roulette_item'
  entity_id: string
  entity_name: string
  data: Record<string, any>
  status: 'PENDING' | 'SENT' | 'FAILED' | 'DISMISSED'
  triggered_at: string
  sent_at?: string
  dismissed_at?: string
}

export interface InventoryStatus {
  type: 'coupon' | 'roulette_item'
  id: string
  name: string
  current_inventory: number
  initial_inventory: number
  percentage_remaining: number
  status: 'HEALTHY' | 'LOW' | 'CRITICAL' | 'EMPTY'
  campaigns_using: string[]
}

export interface CampaignExpiryStatus {
  id: string
  title: string
  slug: string
  status: 'published' | 'draft'
  period: any
  expires_at: string
  days_until_expiry: number
  urgency: 'NONE' | 'LOW' | 'MEDIUM' | 'HIGH' | 'EXPIRED'
  total_stamps: number
  active_users: number
}

/**
 * Check inventory levels and generate alerts
 */
export async function checkInventoryLevels(organizationId: string): Promise<InventoryStatus[]> {
  const supabase = createSupabaseAdminClient()
  const inventoryStatuses: InventoryStatus[] = []

  try {
    // Check coupon inventory
    const { data: coupons } = await supabase
      .from('coupons')
      .select('*')
      .eq('organization_id', organizationId)

    for (const coupon of coupons || []) {
      const current = coupon.inventory_current || 0
      const initial = coupon.inventory_total || 0
      const percentage = initial > 0 ? (current / initial) * 100 : 0

      let status: InventoryStatus['status'] = 'HEALTHY'
      if (current === 0) status = 'EMPTY'
      else if (percentage <= 5) status = 'CRITICAL'
      else if (percentage <= 20) status = 'LOW'

      // Get campaigns using this coupon
      const { data: campaigns } = await supabase
        .from('campaigns')
        .select('title')
        .eq('organization_id', organizationId)
        .or(`reward_policy->>coupon_id.eq.${coupon.id}`)

      inventoryStatuses.push({
        type: 'coupon',
        id: coupon.id,
        name: coupon.title,
        current_inventory: current,
        initial_inventory: initial,
        percentage_remaining: percentage,
        status,
        campaigns_using: campaigns?.map(c => c.title) || []
      })
    }

    // Check roulette item inventory
    const { data: rouletteItems } = await supabase
      .from('roulette_items')
      .select(`
        *,
        roulette_sets (
          title,
          organization_id
        )
      `)
      .eq('roulette_sets.organization_id', organizationId)

    for (const item of rouletteItems || []) {
      const current = item.inventory_current || 0
      const initial = item.inventory_total || 0
      const percentage = initial > 0 ? (current / initial) * 100 : 0

      let status: InventoryStatus['status'] = 'HEALTHY'
      if (current === 0) status = 'EMPTY'
      else if (percentage <= 5) status = 'CRITICAL'
      else if (percentage <= 20) status = 'LOW'

      // Get campaigns using this roulette set
      const { data: campaigns } = await supabase
        .from('campaigns')
        .select('title')
        .eq('organization_id', organizationId)
        .or(`reward_policy->>roulette_set_id.eq.${item.roulette_set_id}`)

      inventoryStatuses.push({
        type: 'roulette_item',
        id: item.id,
        name: item.title,
        current_inventory: current,
        initial_inventory: initial,
        percentage_remaining: percentage,
        status,
        campaigns_using: campaigns?.map(c => c.title) || []
      })
    }

    return inventoryStatuses

  } catch (error) {
    console.error('Error checking inventory levels:', error)
    return []
  }
}

/**
 * Check campaign expiry status
 */
export async function checkCampaignExpiry(organizationId: string): Promise<CampaignExpiryStatus[]> {
  const supabase = createSupabaseAdminClient()

  try {
    const { data: campaigns } = await supabase
      .from('campaigns')
      .select(`
        id,
        title,
        slug,
        status,
        period,
        stamp_counts (
          stamp_count
        )
      `)
      .eq('organization_id', organizationId)
      .in('status', ['published', 'draft'])

    const expiryStatuses: CampaignExpiryStatus[] = []
    const now = new Date()

    for (const campaign of campaigns || []) {
      let expiresAt: Date | null = null
      
      // Parse period to get expiry date
      if (campaign.period?.end) {
        expiresAt = new Date(campaign.period.end)
      }

      if (!expiresAt) continue

      const daysUntilExpiry = Math.ceil((expiresAt.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
      
      let urgency: CampaignExpiryStatus['urgency'] = 'NONE'
      if (daysUntilExpiry < 0) urgency = 'EXPIRED'
      else if (daysUntilExpiry <= 1) urgency = 'HIGH'
      else if (daysUntilExpiry <= 7) urgency = 'MEDIUM'
      else if (daysUntilExpiry <= 30) urgency = 'LOW'

      // Get activity stats
      const totalStamps = campaign.stamp_counts?.reduce((sum: number, sc: any) => sum + (sc.stamp_count || 0), 0) || 0
      const activeUsers = campaign.stamp_counts?.length || 0

      expiryStatuses.push({
        id: campaign.id,
        title: campaign.title,
        slug: campaign.slug,
        status: campaign.status,
        period: campaign.period,
        expires_at: expiresAt.toISOString(),
        days_until_expiry: daysUntilExpiry,
        urgency,
        total_stamps: totalStamps,
        active_users: activeUsers
      })
    }

    return expiryStatuses.sort((a, b) => a.days_until_expiry - b.days_until_expiry)

  } catch (error) {
    console.error('Error checking campaign expiry:', error)
    return []
  }
}

/**
 * Generate notifications based on rules and current status
 */
export async function generateNotifications(organizationId: string): Promise<NotificationAlert[]> {
  const supabase = createSupabaseAdminClient()
  const notifications: NotificationAlert[] = []

  try {
    // Get notification rules for this organization
    const { data: rules } = await supabase
      .from('notification_rules')
      .select('*')
      .eq('organization_id', organizationId)
      .eq('enabled', true)

    if (!rules || rules.length === 0) {
      return []
    }

    // Check inventory status
    const inventoryStatuses = await checkInventoryLevels(organizationId)
    const campaignStatuses = await checkCampaignExpiry(organizationId)

    // Process inventory rules
    for (const rule of rules) {
      if (rule.type === 'INVENTORY_LOW' || rule.type === 'INVENTORY_EMPTY') {
        for (const item of inventoryStatuses) {
          let shouldAlert = false
          let severity: NotificationAlert['severity'] = 'LOW'

          if (rule.type === 'INVENTORY_EMPTY' && item.status === 'EMPTY') {
            shouldAlert = true
            severity = 'CRITICAL'
          } else if (rule.type === 'INVENTORY_LOW') {
            if (rule.conditions.threshold && item.current_inventory <= rule.conditions.threshold) {
              shouldAlert = true
              severity = item.current_inventory === 0 ? 'CRITICAL' : 'HIGH'
            } else if (rule.conditions.percentage_threshold && item.percentage_remaining <= rule.conditions.percentage_threshold) {
              shouldAlert = true
              severity = item.current_inventory === 0 ? 'CRITICAL' : 'MEDIUM'
            }
          }

          if (shouldAlert) {
            // Check if we already have a recent alert for this item
            const { data: existingAlert } = await supabase
              .from('notification_alerts')
              .select('id')
              .eq('organization_id', organizationId)
              .eq('entity_id', item.id)
              .eq('type', rule.type)
              .gte('triggered_at', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()) // Last 24 hours
              .single()

            if (existingAlert) continue // Skip if already alerted recently

            notifications.push({
              id: crypto.randomUUID(),
              organization_id: organizationId,
              rule_id: rule.id,
              type: rule.type,
              title: rule.type === 'INVENTORY_EMPTY' 
                ? `${item.type === 'coupon' ? 'Coupon' : 'Roulette Item'} Out of Stock`
                : `Low Inventory Alert`,
              message: `${item.name} ${rule.type === 'INVENTORY_EMPTY' ? 'is out of stock' : `has ${item.current_inventory} items remaining (${item.percentage_remaining.toFixed(1)}%)`}. Used in campaigns: ${item.campaigns_using.join(', ') || 'None'}`,
              severity,
              entity_type: item.type,
              entity_id: item.id,
              entity_name: item.name,
              data: {
                current_inventory: item.current_inventory,
                initial_inventory: item.initial_inventory,
                percentage_remaining: item.percentage_remaining,
                campaigns_using: item.campaigns_using
              },
              status: 'PENDING',
              triggered_at: new Date().toISOString()
            })
          }
        }
      }

      // Process campaign expiry rules
      if (rule.type === 'CAMPAIGN_EXPIRING' || rule.type === 'CAMPAIGN_EXPIRED') {
        for (const campaign of campaignStatuses) {
          let shouldAlert = false
          let severity: NotificationAlert['severity'] = 'LOW'

          if (rule.type === 'CAMPAIGN_EXPIRED' && campaign.urgency === 'EXPIRED') {
            shouldAlert = true
            severity = 'HIGH'
          } else if (rule.type === 'CAMPAIGN_EXPIRING' && rule.conditions.days_before) {
            if (campaign.days_until_expiry <= rule.conditions.days_before && campaign.days_until_expiry > 0) {
              shouldAlert = true
              severity = campaign.days_until_expiry <= 1 ? 'HIGH' : 'MEDIUM'
            }
          }

          if (shouldAlert) {
            // Check if we already have a recent alert for this campaign
            const { data: existingAlert } = await supabase
              .from('notification_alerts')
              .select('id')
              .eq('organization_id', organizationId)
              .eq('entity_id', campaign.id)
              .eq('type', rule.type)
              .gte('triggered_at', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString())
              .single()

            if (existingAlert) continue

            notifications.push({
              id: crypto.randomUUID(),
              organization_id: organizationId,
              rule_id: rule.id,
              type: rule.type,
              title: rule.type === 'CAMPAIGN_EXPIRED' 
                ? 'Campaign Expired'
                : 'Campaign Expiring Soon',
              message: rule.type === 'CAMPAIGN_EXPIRED'
                ? `Campaign "${campaign.title}" has expired`
                : `Campaign "${campaign.title}" expires in ${campaign.days_until_expiry} day${campaign.days_until_expiry === 1 ? '' : 's'}`,
              severity,
              entity_type: 'campaign',
              entity_id: campaign.id,
              entity_name: campaign.title,
              data: {
                slug: campaign.slug,
                days_until_expiry: campaign.days_until_expiry,
                expires_at: campaign.expires_at,
                total_stamps: campaign.total_stamps,
                active_users: campaign.active_users
              },
              status: 'PENDING',
              triggered_at: new Date().toISOString()
            })
          }
        }
      }
    }

    return notifications

  } catch (error) {
    console.error('Error generating notifications:', error)
    return []
  }
}

/**
 * Save notifications to database
 */
export async function saveNotifications(notifications: NotificationAlert[]): Promise<void> {
  if (notifications.length === 0) return

  const supabase = createSupabaseAdminClient()

  try {
    const { error } = await supabase
      .from('notification_alerts')
      .insert(notifications)

    if (error) {
      console.error('Error saving notifications:', error)
    } else {
      console.log(`Saved ${notifications.length} notifications`)
    }

  } catch (error) {
    console.error('Error saving notifications:', error)
  }
}

/**
 * Send notifications via configured channels
 */
export async function sendNotifications(organizationId: string): Promise<void> {
  const supabase = createSupabaseAdminClient()

  try {
    // Get pending notifications
    const { data: notifications } = await supabase
      .from('notification_alerts')
      .select(`
        *,
        notification_rules (
          channels,
          recipients
        )
      `)
      .eq('organization_id', organizationId)
      .eq('status', 'PENDING')

    for (const notification of notifications || []) {
      const rule = notification.notification_rules

      try {
        // Send via configured channels
        for (const channel of rule.channels || []) {
          if (channel === 'EMAIL') {
            // Implement email sending logic here
            console.log(`Sending email notification: ${notification.title}`)
          } else if (channel === 'WEBHOOK') {
            // Implement webhook sending logic here
            console.log(`Sending webhook notification: ${notification.title}`)
          }
          // DASHBOARD notifications are handled by UI
        }

        // Mark as sent
        await supabase
          .from('notification_alerts')
          .update({ 
            status: 'SENT',
            sent_at: new Date().toISOString()
          })
          .eq('id', notification.id)

        // Log the notification
        await logAuditEvent({
          action: 'NOTIFICATION_SENT',
          entity: notification.entity_type,
          entity_id: notification.entity_id,
          details: {
            organization_id: organizationId,
            notification_type: notification.type,
            title: notification.title,
            severity: notification.severity,
            channels: rule.channels
          }
        })

      } catch (error) {
        console.error(`Error sending notification ${notification.id}:`, error)
        
        // Mark as failed
        await supabase
          .from('notification_alerts')
          .update({ status: 'FAILED' })
          .eq('id', notification.id)
      }
    }

  } catch (error) {
    console.error('Error sending notifications:', error)
  }
}

/**
 * Run complete notification check and send cycle
 */
export async function runNotificationCycle(organizationId: string): Promise<void> {
  try {
    console.log(`Running notification cycle for organization ${organizationId}`)
    
    // Generate new notifications
    const notifications = await generateNotifications(organizationId)
    
    // Save to database
    await saveNotifications(notifications)
    
    // Send notifications
    await sendNotifications(organizationId)
    
    console.log(`Notification cycle completed for organization ${organizationId}`)
    
  } catch (error) {
    console.error('Error in notification cycle:', error)
  }
}

/**
 * Dismiss a notification
 */
export async function dismissNotification(notificationId: string, organizationId: string): Promise<boolean> {
  const supabase = createSupabaseAdminClient()

  try {
    const { error } = await supabase
      .from('notification_alerts')
      .update({ 
        status: 'DISMISSED',
        dismissed_at: new Date().toISOString()
      })
      .eq('id', notificationId)
      .eq('organization_id', organizationId)

    if (error) {
      console.error('Error dismissing notification:', error)
      return false
    }

    return true

  } catch (error) {
    console.error('Error dismissing notification:', error)
    return false
  }
}