import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseAdminClient } from '@/lib/supabase'
import { RewardExecutionRequestSchema, RewardExecutionResult } from '@/lib/types'

// POST /api/admin/campaigns/[campaignId]/execute-reward - Execute campaign rewards atomically
export async function POST(
  request: NextRequest,
  { params }: { params: { campaignId: string } }
) {
  try {
    const body = await request.json()
    const requestData = { ...body, campaign_id: params.campaignId }
    
    // Validate request body
    const validationResult = RewardExecutionRequestSchema.safeParse(requestData)
    if (!validationResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid reward execution request',
          details: validationResult.error.issues
        },
        { status: 400 }
      )
    }

    const { campaign_id, anon_id, user_id, trigger_type, stamps_count } = validationResult.data

    // Validate that either anon_id or user_id is provided
    if (!anon_id && !user_id) {
      return NextResponse.json(
        { success: false, error: 'Either anon_id or user_id must be provided' },
        { status: 400 }
      )
    }

    // Validate stamps_count for STAMP trigger
    if (trigger_type === 'STAMP' && (stamps_count === undefined || stamps_count < 1)) {
      return NextResponse.json(
        { success: false, error: 'stamps_count is required for STAMP trigger type' },
        { status: 400 }
      )
    }

    const supabase = createSupabaseAdminClient()

    // Get campaign with reward policy
    const { data: campaign, error: campaignError } = await supabase
      .from('campaigns')
      .select(`
        id,
        organization_id,
        title,
        status,
        reward_policy
      `)
      .eq('id', campaign_id)
      .single()

    if (campaignError || !campaign) {
      return NextResponse.json(
        { success: false, error: 'Campaign not found' },
        { status: 404 }
      )
    }

    if (campaign.status !== 'published') {
      return NextResponse.json(
        { success: false, error: 'Campaign is not published' },
        { status: 400 }
      )
    }

    const result = await executeReward(
      supabase,
      campaign,
      trigger_type,
      anon_id,
      user_id,
      stamps_count
    )

    return NextResponse.json(result)

  } catch (error) {
    console.error('Reward execution error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// Core reward execution logic with idempotency
async function executeReward(
  supabase: any,
  campaign: any,
  triggerType: 'COMPLETION' | 'STAMP',
  anonId?: string,
  userId?: string,
  stampsCount?: number
): Promise<RewardExecutionResult> {
  
  const rewardPolicy = campaign.reward_policy

  if (triggerType === 'COMPLETION') {
    return await executeCompletionReward(supabase, campaign, rewardPolicy, anonId, userId)
  } else {
    return await executeStampReward(supabase, campaign, rewardPolicy, anonId, userId, stampsCount!)
  }
}

// Handle completion rewards
async function executeCompletionReward(
  supabase: any,
  campaign: any,
  rewardPolicy: any,
  anonId?: string,
  userId?: string
): Promise<RewardExecutionResult> {
  
  const completionReward = rewardPolicy.on_complete
  
  if (!completionReward || completionReward.type === 'NONE') {
    return {
      success: true,
      reward_type: 'NONE',
      message: 'No completion reward configured',
      already_executed: false
    }
  }

  // Check if completion reward already executed (idempotency)
  const whereClause = userId ? { campaign_id: campaign.id, user_id: userId } : { campaign_id: campaign.id, anon_id: anonId }
  
  const { data: existingCompletion } = await supabase
    .from('campaign_completions')
    .select('id, reward_issued')
    .match(whereClause)
    .single()

  if (existingCompletion?.reward_issued) {
    return {
      success: true,
      reward_type: completionReward.type,
      message: 'Completion reward already issued',
      already_executed: true
    }
  }

  // Check per-user limits
  const { count: completionCount } = await supabase
    .from('campaign_completions')
    .select('id', { count: 'exact' })
    .match(whereClause)

  if (completionCount && completionCount >= completionReward.limits.per_user) {
    return {
      success: false,
      reward_type: 'NONE',
      message: `Completion reward limit reached (${completionReward.limits.per_user} per user)`,
      already_executed: false
    }
  }

  // Execute reward atomically using transaction
  const { data, error } = await supabase.rpc('execute_completion_reward', {
    p_campaign_id: campaign.id,
    p_anon_id: anonId,
    p_user_id: userId,
    p_reward_type: completionReward.type,
    p_coupon_id: completionReward.coupon_id,
    p_roulette_set_id: completionReward.roulette_set_id,
    p_organization_id: campaign.organization_id
  })

  if (error) {
    console.error('Completion reward execution failed:', error)
    return {
      success: false,
      reward_type: 'NONE',
      message: 'Failed to execute completion reward',
      already_executed: false
    }
  }

  // Return result based on reward type
  if (completionReward.type === 'COUPON') {
    return {
      success: true,
      reward_type: 'COUPON',
      coupon_id: completionReward.coupon_id,
      message: 'Completion coupon reward issued successfully',
      already_executed: false
    }
  } else if (completionReward.type === 'ROULETTE') {
    return {
      success: true,
      reward_type: 'ROULETTE',
      roulette_result: {
        set_id: data.roulette_set_id,
        won_item_id: data.won_item_id,
        spin_id: data.spin_id
      },
      message: 'Completion roulette reward issued successfully',
      already_executed: false
    }
  }

  return {
    success: false,
    reward_type: 'NONE',
    message: 'Unknown reward type',
    already_executed: false
  }
}

// Handle stamp-based rewards
async function executeStampReward(
  supabase: any,
  campaign: any,
  rewardPolicy: any,
  anonId: string | undefined,
  userId: string | undefined,
  stampsCount: number
): Promise<RewardExecutionResult> {
  
  const stampReward = rewardPolicy.on_stamp
  
  if (!stampReward?.enabled || stampReward.type === 'NONE') {
    return {
      success: true,
      reward_type: 'NONE',
      message: 'No stamp reward configured',
      already_executed: false
    }
  }

  // Check if stamps count qualifies for reward
  if (stampsCount < stampReward.every_n || stampsCount % stampReward.every_n !== 0) {
    return {
      success: true,
      reward_type: 'NONE',
      message: `Stamp reward not triggered (need multiple of ${stampReward.every_n})`,
      already_executed: false
    }
  }

  // Check if reward already executed for this stamp count today (idempotency)
  const whereClause = userId 
    ? { campaign_id: campaign.id, user_id: userId, stamps_count: stampsCount, execution_date: new Date().toISOString().split('T')[0] }
    : { campaign_id: campaign.id, anon_id: anonId, stamps_count: stampsCount, execution_date: new Date().toISOString().split('T')[0] }
  
  const { data: existingExecution } = await supabase
    .from('stamp_reward_executions')
    .select('id')
    .match(whereClause)
    .single()

  if (existingExecution) {
    return {
      success: true,
      reward_type: stampReward.type,
      message: 'Stamp reward already issued for this count today',
      already_executed: true
    }
  }

  // Check daily limits
  const todayStart = new Date().toISOString().split('T')[0]
  const dailyWhereClause = userId 
    ? { campaign_id: campaign.id, user_id: userId, execution_date: todayStart }
    : { campaign_id: campaign.id, anon_id: anonId, execution_date: todayStart }

  const { count: dailyCount } = await supabase
    .from('stamp_reward_executions')
    .select('id', { count: 'exact' })
    .match(dailyWhereClause)

  if (dailyCount && dailyCount >= stampReward.limits.per_user_per_day) {
    return {
      success: false,
      reward_type: 'NONE',
      message: `Daily stamp reward limit reached (${stampReward.limits.per_user_per_day} per day)`,
      already_executed: false
    }
  }

  // Execute stamp reward atomically using transaction
  const { data, error } = await supabase.rpc('execute_stamp_reward', {
    p_campaign_id: campaign.id,
    p_anon_id: anonId,
    p_user_id: userId,
    p_stamps_count: stampsCount,
    p_reward_type: stampReward.type,
    p_coupon_id: stampReward.coupon_id,
    p_roulette_set_id: stampReward.roulette_set_id,
    p_organization_id: campaign.organization_id
  })

  if (error) {
    console.error('Stamp reward execution failed:', error)
    return {
      success: false,
      reward_type: 'NONE',
      message: 'Failed to execute stamp reward',
      already_executed: false
    }
  }

  // Return result based on reward type
  if (stampReward.type === 'COUPON') {
    return {
      success: true,
      reward_type: 'COUPON',
      coupon_id: stampReward.coupon_id,
      message: 'Stamp coupon reward issued successfully',
      already_executed: false
    }
  } else if (stampReward.type === 'ROULETTE') {
    return {
      success: true,
      reward_type: 'ROULETTE',
      roulette_result: {
        set_id: data.roulette_set_id,
        won_item_id: data.won_item_id,
        spin_id: data.spin_id
      },
      message: 'Stamp roulette reward issued successfully',
      already_executed: false
    }
  }

  return {
    success: false,
    reward_type: 'NONE',
    message: 'Unknown reward type',
    already_executed: false
  }
}