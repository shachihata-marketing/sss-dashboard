import { SupabaseClient } from '@supabase/supabase-js'

export interface CompletionResult {
  isCompleted: boolean
  totalStamps: number
  requiredStamps: number
  missingStamps: number
  collectedCheckpoints: string[]
}

export async function evaluateCompletion(
  supabase: SupabaseClient,
  campaignId: string,
  anonId?: string,
  userId?: string
): Promise<CompletionResult> {
  try {
    // Get campaign details
    const { data: campaign, error: campaignError } = await supabase
      .from('campaigns')
      .select('min_stamps, completion_policy')
      .eq('id', campaignId)
      .single()

    if (campaignError || !campaign) {
      throw new Error('Campaign not found')
    }

    // Get user's stamp collection
    const { data: stamps, error: stampsError } = await supabase
      .from('stamp_collections')
      .select('checkpoint_id, collected_at')
      .eq('campaign_id', campaignId)
      .or(anonId ? `anon_id.eq.${anonId}` : `user_id.eq.${userId}`)

    if (stampsError) {
      throw new Error('Error fetching stamps')
    }

    const totalStamps = stamps?.length || 0
    const requiredStamps = campaign.min_stamps || 0
    const collectedCheckpoints = stamps?.map(s => s.checkpoint_id) || []
    
    const isCompleted = totalStamps >= requiredStamps
    const missingStamps = Math.max(0, requiredStamps - totalStamps)

    return {
      isCompleted,
      totalStamps,
      requiredStamps,
      missingStamps,
      collectedCheckpoints
    }

  } catch (error) {
    console.error('Error evaluating completion:', error)
    throw error
  }
}