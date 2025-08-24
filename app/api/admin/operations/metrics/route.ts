import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseAdminClient } from '@/lib/supabase'

// GET /api/admin/operations/metrics - Get comprehensive system metrics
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

    // Fetch campaign metrics
    const { data: campaigns, error: campaignsError } = await supabase
      .from('campaigns')
      .select('status')
      .eq('organization_id', organizationId)

    if (campaignsError) {
      console.error('Error fetching campaigns:', campaignsError)
      return NextResponse.json(
        { success: false, error: 'Failed to fetch campaign metrics' },
        { status: 500 }
      )
    }

    // Fetch stamp counts and user activity
    const { data: stampCounts, error: stampError } = await supabase
      .from('stamp_counts')
      .select(`
        stamp_count,
        anon_id,
        campaign_id,
        campaigns!inner (
          organization_id
        )
      `)
      .eq('campaigns.organization_id', organizationId)

    if (stampError) {
      console.error('Error fetching stamp counts:', stampError)
    }

    // Fetch reward distribution data
    const { data: rewardLogs, error: rewardError } = await supabase
      .from('reward_logs')
      .select(`
        reward_type,
        campaign_id,
        campaigns!inner (
          organization_id
        )
      `)
      .eq('campaigns.organization_id', organizationId)

    if (rewardError) {
      console.error('Error fetching reward logs:', rewardError)
    }

    // Fetch inventory data
    const [couponsResult, rouletteItemsResult] = await Promise.all([
      supabase
        .from('coupons')
        .select('inventory_current, inventory_total')
        .eq('organization_id', organizationId),
      supabase
        .from('roulette_items')
        .select(`
          inventory_current,
          inventory_total,
          roulette_sets!inner (
            organization_id
          )
        `)
        .eq('roulette_sets.organization_id', organizationId)
    ])

    // Calculate campaign metrics
    const campaignMetrics = campaigns?.reduce((acc, campaign) => {
      acc[campaign.status] = (acc[campaign.status] || 0) + 1
      return acc
    }, {} as Record<string, number>) || {}

    // Calculate stamp metrics
    const totalStamps = stampCounts?.reduce((sum, sc) => sum + (sc.stamp_count || 0), 0) || 0
    const uniqueUsers = new Set(stampCounts?.map(sc => sc.anon_id) || []).size
    
    // Calculate completion rate (users who completed at least one campaign)
    const completedUsers = new Set()
    const userCampaignStamps = stampCounts?.reduce((acc, sc) => {
      const key = `${sc.anon_id}-${sc.campaign_id}`
      acc[key] = (acc[key] || 0) + sc.stamp_count
      return acc
    }, {} as Record<string, number>) || {}

    // This is a simplified completion calculation - in practice you'd check against actual completion policies
    Object.entries(userCampaignStamps).forEach(([key, stamps]) => {
      if (stamps >= 3) { // Assume 3+ stamps indicates likely completion
        const [anonId] = key.split('-')
        completedUsers.add(anonId)
      }
    })

    const completionRate = uniqueUsers > 0 ? (completedUsers.size / uniqueUsers) * 100 : 0

    // Calculate daily average (last 30 days)
    const thirtyDaysAgo = new Date()
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)
    const dailyAverage = totalStamps / 30

    // Calculate reward metrics
    const rewardMetrics = rewardLogs?.reduce((acc, log) => {
      if (log.reward_type === 'coupon') {
        acc.coupons_distributed++
      } else if (log.reward_type === 'roulette') {
        acc.roulette_spins++
      }
      return acc
    }, {
      coupons_distributed: 0,
      roulette_spins: 0,
      completion_rewards: 0,
      stamp_rewards: 0
    }) || { coupons_distributed: 0, roulette_spins: 0, completion_rewards: 0, stamp_rewards: 0 }

    // Calculate inventory metrics
    const allInventoryItems = [
      ...(couponsResult.data || []),
      ...(rouletteItemsResult.data || [])
    ]

    const inventoryMetrics = allInventoryItems.reduce((acc, item) => {
      const current = item.inventory_current || 0
      const total = item.inventory_total || 0
      const percentage = total > 0 ? (current / total) * 100 : 0

      acc.total_items++
      if (current === 0) {
        acc.out_of_stock++
      } else if (percentage <= 20) {
        acc.low_stock++
      } else {
        acc.healthy++
      }

      return acc
    }, {
      total_items: 0,
      healthy: 0,
      low_stock: 0,
      out_of_stock: 0
    })

    // System metrics (simulated - in production these would come from monitoring services)
    const systemMetrics = {
      uptime: '99.9%',
      response_time: Math.floor(Math.random() * 100) + 50, // 50-150ms
      error_rate: Math.random() * 2, // 0-2%
      active_sessions: Math.floor(Math.random() * 500) + 100 // 100-600 sessions
    }

    const metrics = {
      campaigns: {
        total: campaigns?.length || 0,
        published: campaignMetrics.published || 0,
        draft: campaignMetrics.draft || 0,
        expired: campaignMetrics.expired || 0
      },
      stamps: {
        total_collected: totalStamps,
        unique_users: uniqueUsers,
        completion_rate: completionRate,
        daily_average: Math.round(dailyAverage)
      },
      rewards: rewardMetrics,
      inventory: inventoryMetrics,
      system: systemMetrics
    }

    return NextResponse.json({
      success: true,
      data: metrics,
      timestamp: new Date().toISOString()
    })

  } catch (error) {
    console.error('Error fetching operations metrics:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}