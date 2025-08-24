import { NextRequest, NextResponse } from 'next/server'
import { createSupabasePublicClient } from '@/lib/supabase'
import { evaluateCompletion } from '@/lib/completion-policy'
import { z } from 'zod'

// Request schema
const CheckCompletionSchema = z.object({
  anon_id: z.string().min(1),
  user_id: z.string().uuid().optional()
})

// POST /api/public/campaigns/[slug]/check-completion - Check if user completed campaign
export async function POST(
  request: NextRequest,
  { params }: { params: { slug: string } }
) {
  try {
    const organizationId = request.headers.get('x-organization-id')
    const { slug } = params
    
    if (!organizationId) {
      return NextResponse.json(
        { success: false, error: 'Organization context required' },
        { status: 400 }
      )
    }

    const body = await request.json()
    const validationResult = CheckCompletionSchema.safeParse(body)
    
    if (!validationResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid request data',
          details: validationResult.error.issues
        },
        { status: 400 }
      )
    }

    const { anon_id, user_id } = validationResult.data
    const supabase = createSupabasePublicClient()

    // Get campaign with completion policy
    const { data: campaign, error: campaignError } = await supabase
      .from('campaigns')
      .select(`
        id,
        title,
        completion_policy,
        reward_policy,
        status,
        period,
        checkpoints (
          id,
          title,
          type,
          category,
          meta
        )
      `)
      .eq('slug', slug)
      .eq('status', 'published')
      .eq('organization_id', organizationId)
      .single()

    if (campaignError || !campaign) {
      return NextResponse.json(
        { success: false, error: 'Campaign not found' },
        { status: 404 }
      )
    }

    // Check if campaign is active
    const now = new Date()
    if (campaign.period) {
      try {
        const periodMatch = campaign.period.match(/\[([^,]+),([^)]+)\)/)
        if (periodMatch) {
          const start = new Date(periodMatch[1])
          const end = new Date(periodMatch[2])
          
          if (now < start || now >= end) {
            return NextResponse.json(
              { success: false, error: 'Campaign not active' },
              { status: 400 }
            )
          }
        }
      } catch {
        return NextResponse.json(
          { success: false, error: 'Invalid campaign period' },
          { status: 400 }
        )
      }
    }

    // Get user's stamps
    const { data: userStamps, error: stampsError } = await supabase
      .from('stamp_collections')
      .select(`
        id,
        checkpoint_id,
        collected_at,
        checkpoints (
          id,
          title,
          type,
          category
        )
      `)
      .eq('anon_id', anon_id)
      .eq('checkpoints.campaign_id', campaign.id)

    if (stampsError) {
      console.error('Error fetching user stamps:', stampsError)
      return NextResponse.json(
        { success: false, error: 'Failed to fetch user progress' },
        { status: 500 }
      )
    }

    // Check if already completed
    const { data: existingCompletion } = await supabase
      .from('campaign_completions')
      .select('id, completed_at')
      .eq('campaign_id', campaign.id)
      .eq('anon_id', anon_id)
      .single()

    if (existingCompletion) {
      return NextResponse.json({
        success: true,
        data: {
          is_completed: true,
          already_completed: true,
          completion_date: existingCompletion.completed_at,
          message: 'Campaign already completed'
        }
      })
    }

    // Evaluate completion
    const completionResult = evaluateCompletion(
      campaign.completion_policy,
      userStamps?.map(s => s.checkpoints) || [],
      campaign.checkpoints
    )

    if (!completionResult.isComplete) {
      return NextResponse.json({
        success: true,
        data: {
          is_completed: false,
          progress: completionResult,
          stamps_collected: userStamps?.length || 0,
          total_checkpoints: campaign.checkpoints.length
        }
      })
    }

    // User has completed the campaign - record completion
    const { data: completion, error: completionError } = await supabase
      .from('campaign_completions')
      .insert([{
        campaign_id: campaign.id,
        anon_id,
        user_id,
        completed_at: new Date().toISOString(),
        completion_data: {
          stamps_count: userStamps?.length || 0,
          completion_policy: campaign.completion_policy,
          checkpoints_completed: userStamps?.map(s => s.checkpoint_id) || []
        }
      }])
      .select()
      .single()

    if (completionError) {
      console.error('Error recording completion:', completionError)
      return NextResponse.json(
        { success: false, error: 'Failed to record completion' },
        { status: 500 }
      )
    }

    // Trigger rewards if configured
    let rewardResult = null
    if (campaign.reward_policy?.on_complete) {
      try {
        const rewardResponse = await fetch(
          `/api/admin/campaigns/${campaign.id}/execute-reward`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-organization-id': organizationId
            },
            body: JSON.stringify({
              campaign_id: campaign.id,
              anon_id,
              user_id,
              trigger_type: 'COMPLETION'
            })
          }
        )

        if (rewardResponse.ok) {
          rewardResult = await rewardResponse.json()
        } else {
          console.error('Failed to execute reward:', await rewardResponse.text())
        }
      } catch (error) {
        console.error('Error executing reward:', error)
      }
    }

    return NextResponse.json({
      success: true,
      data: {
        is_completed: true,
        completion_id: completion.id,
        completed_at: completion.completed_at,
        reward_executed: !!rewardResult?.success,
        reward_result: rewardResult?.data,
        message: 'Congratulations! You have completed the campaign!'
      }
    })

  } catch (error) {
    console.error('Completion check error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// GET /api/public/campaigns/[slug]/check-completion?anon_id=xxx - Get completion status
export async function GET(
  request: NextRequest,
  { params }: { params: { slug: string } }
) {
  try {
    const organizationId = request.headers.get('x-organization-id')
    const { slug } = params
    const { searchParams } = new URL(request.url)
    const anonId = searchParams.get('anon_id')
    
    if (!organizationId || !anonId) {
      return NextResponse.json(
        { success: false, error: 'Organization context and anon_id required' },
        { status: 400 }
      )
    }

    const supabase = createSupabasePublicClient()

    // Get campaign
    const { data: campaign, error: campaignError } = await supabase
      .from('campaigns')
      .select('id')
      .eq('slug', slug)
      .eq('status', 'published')
      .eq('organization_id', organizationId)
      .single()

    if (campaignError || !campaign) {
      return NextResponse.json(
        { success: false, error: 'Campaign not found' },
        { status: 404 }
      )
    }

    // Check completion status
    const { data: completion } = await supabase
      .from('campaign_completions')
      .select('id, completed_at, completion_data')
      .eq('campaign_id', campaign.id)
      .eq('anon_id', anonId)
      .single()

    return NextResponse.json({
      success: true,
      data: {
        is_completed: !!completion,
        completion_date: completion?.completed_at,
        completion_data: completion?.completion_data
      }
    })

  } catch (error) {
    console.error('Completion status error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}