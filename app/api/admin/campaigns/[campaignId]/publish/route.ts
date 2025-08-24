import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseAdminClient } from '@/lib/supabase'
import { Campaign, ValidationResult } from '@/lib/types'
import { validateCompletionPolicy } from '@/lib/completion'
import { publishCampaign, unpublishCampaign } from '@/lib/publish'
import { validateFpDbUrlDomain } from '@/lib/security'

// Comprehensive validation for campaign publishing
async function validateCampaignForPublishing(campaignId: string): Promise<ValidationResult> {
  const supabase = createSupabaseAdminClient()
  const errors: string[] = []

  try {
    // Get campaign with related data
    const { data: campaign, error: campaignError } = await supabase
      .from('campaigns')
      .select(`
        *,
        checkpoints (
          id,
          title,
          type,
          meta,
          category
        ),
        organizations (
          id,
          name,
          subdomain
        )
      `)
      .eq('id', campaignId)
      .single()

    if (campaignError || !campaign) {
      return {
        valid: false,
        errors: ['Campaign not found']
      }
    }

    // 1. Basic required fields validation
    if (!campaign.title?.trim()) {
      errors.push('Campaign title is required')
    }

    if (!campaign.slug?.trim()) {
      errors.push('Campaign slug is required')
    }

    if (!campaign.fp_db_url?.trim()) {
      errors.push('EFP2Kit packed.db URL is required')
    } else {
      // Validate fp_db_url format and domain allowlist
      const domainValidation = validateFpDbUrlDomain(campaign.fp_db_url)
      if (!domainValidation.valid) {
        errors.push(domainValidation.error || 'Invalid fp_db_url domain')
      } else {
        // Test fp_db_url accessibility
        try {
          const response = await fetch(campaign.fp_db_url, { 
            method: 'HEAD',
            signal: AbortSignal.timeout(5000)
          })
          if (!response.ok) {
            errors.push(`packed.db URL is not accessible (${response.status})`)
          }
        } catch (error) {
          errors.push('packed.db URL is not accessible or timed out')
        }
      }
    }

    // 2. Checkpoints validation
    const checkpoints = campaign.checkpoints || []
    
    if (checkpoints.length === 0) {
      errors.push('At least one checkpoint is required')
    }

    // Validate SOUND checkpoints have unique meta values
    const soundCheckpoints = checkpoints.filter(cp => cp.type === 'SOUND')
    const metaValues = soundCheckpoints.map(cp => cp.meta).filter(Boolean)
    const uniqueMetaValues = new Set(metaValues)
    
    if (metaValues.length !== uniqueMetaValues.size) {
      errors.push('SOUND checkpoints must have unique meta values')
    }

    // Check for missing required fields in checkpoints
    checkpoints.forEach((checkpoint, index) => {
      if (!checkpoint.title?.trim()) {
        errors.push(`Checkpoint ${index + 1} is missing a title`)
      }

      if (checkpoint.type === 'SOUND' && !checkpoint.meta?.trim()) {
        errors.push(`SOUND checkpoint "${checkpoint.title}" is missing meta value`)
      }
    })

    // 3. Completion policy validation
    const completionPolicy = campaign.completion_policy

    if (!completionPolicy || !completionPolicy.mode) {
      errors.push('Completion policy is required')
    } else {
      // Use centralized validation logic
      const policyValidation = validateCompletionPolicy(completionPolicy, checkpoints)
      if (!policyValidation.valid) {
        errors.push(...policyValidation.errors)
      }

      // Additional validation for PER_CATEGORY_AT_LEAST mode
      if (completionPolicy.mode === 'PER_CATEGORY_AT_LEAST' && completionPolicy.per_category) {
        for (const [category, required] of Object.entries(completionPolicy.per_category)) {
          const categoryCheckpoints = checkpoints.filter(cp => 
            (cp.category || 'default') === category
          )
          if (categoryCheckpoints.length < required) {
            errors.push(
              `Category '${category}' requires ${required} stamps but only has ${categoryCheckpoints.length} checkpoints`
            )
          }
        }
      }

      // Validate SOUND checkpoints have valid meta values
      if (completionPolicy.mode === 'SPECIFIC_SET' && completionPolicy.required_checkpoint_ids) {
        const requiredSoundCheckpoints = checkpoints.filter(cp => 
          completionPolicy.required_checkpoint_ids.includes(cp.id) && cp.type === 'SOUND'
        )
        const invalidSoundCheckpoints = requiredSoundCheckpoints.filter(cp => !cp.meta || cp.meta.trim() === '')
        if (invalidSoundCheckpoints.length > 0) {
          errors.push(
            `Required SOUND checkpoints must have valid meta values: ${invalidSoundCheckpoints.map(cp => cp.title).join(', ')}`
          )
        }
      }

      // Validate SEQUENCE checkpoints have valid meta values for SOUND types
      if (completionPolicy.mode === 'SEQUENCE' && completionPolicy.sequence_ids) {
        const sequenceSoundCheckpoints = checkpoints.filter(cp => 
          completionPolicy.sequence_ids.includes(cp.id) && cp.type === 'SOUND'
        )
        const invalidSequenceCheckpoints = sequenceSoundCheckpoints.filter(cp => !cp.meta || cp.meta.trim() === '')
        if (invalidSequenceCheckpoints.length > 0) {
          errors.push(
            `SEQUENCE SOUND checkpoints must have valid meta values: ${invalidSequenceCheckpoints.map(cp => cp.title).join(', ')}`
          )
        }
      }

      // Additional practical validation checks
      if (completionPolicy.mode === 'AT_LEAST' && completionPolicy.n === checkpoints.length) {
        errors.push(
          'AT_LEAST completion policy requiring all checkpoints should use ALL mode instead for clarity'
        )
      }

      if (completionPolicy.mode === 'SPECIFIC_SET' && 
          completionPolicy.required_checkpoint_ids && 
          completionPolicy.required_checkpoint_ids.length === checkpoints.length) {
        errors.push(
          'SPECIFIC_SET completion policy requiring all checkpoints should use ALL mode instead for clarity'
        )
      }

      // Warn about single checkpoint campaigns with complex policies
      if (checkpoints.length === 1 && 
          !['ALL', 'AT_LEAST'].includes(completionPolicy.mode)) {
        errors.push(
          `${completionPolicy.mode} completion policy is unnecessarily complex for a single checkpoint campaign`
        )
      }
    }

    // 4. Reward policy validation
    const rewardPolicy = campaign.reward_policy

    if (rewardPolicy?.on_complete?.type === 'COUPON' && !rewardPolicy.on_complete.coupon_id) {
      errors.push('Completion reward is set to COUPON but no coupon is selected')
    }

    if (rewardPolicy?.on_complete?.type === 'ROULETTE' && !rewardPolicy.on_complete.roulette_set_id) {
      errors.push('Completion reward is set to ROULETTE but no roulette set is selected')
    }

    if (rewardPolicy?.on_stamp?.enabled) {
      if (rewardPolicy.on_stamp.type === 'COUPON' && !rewardPolicy.on_stamp.coupon_id) {
        errors.push('Stamp reward is set to COUPON but no coupon is selected')
      }

      if (rewardPolicy.on_stamp.type === 'ROULETTE' && !rewardPolicy.on_stamp.roulette_set_id) {
        errors.push('Stamp reward is set to ROULETTE but no roulette set is selected')
      }

      if (!rewardPolicy.on_stamp.every_n || rewardPolicy.on_stamp.every_n < 1) {
        errors.push('Stamp reward requires every_n to be at least 1')
      }
    }

    // 5. Organization validation
    if (!campaign.organizations) {
      errors.push('Campaign must belong to a valid organization')
    }

    return {
      valid: errors.length === 0,
      errors
    }

  } catch (error) {
    console.error('Validation error:', error)
    return {
      valid: false,
      errors: ['An error occurred during validation']
    }
  }
}

// POST /api/admin/campaigns/[campaignId]/publish - Publish campaign
export async function POST(
  request: NextRequest,
  { params }: { params: { campaignId: string } }
) {
  try {
    const campaignId = params.campaignId

    // Use the publish utility with ISR revalidation
    const result = await publishCampaign(campaignId, { revalidateCache: true })

    if (!result.success) {
      return NextResponse.json(
        {
          success: false,
          error: result.error,
          details: result.details
        },
        { status: result.error === 'Campaign not found' ? 404 : 400 }
      )
    }

    return NextResponse.json({
      success: true,
      data: {
        status: 'published',
        revalidated_paths: result.revalidatedPaths,
        revalidated_tags: result.revalidatedTags
      },
      message: 'Campaign published successfully'
    })

  } catch (error) {
    console.error('Publish error:', error)
    return NextResponse.json(
      {
        success: false,
        error: 'Internal server error'
      },
      { status: 500 }
    )
  }
}

// DELETE /api/admin/campaigns/[campaignId]/publish - Unpublish campaign (set to draft)
export async function DELETE(
  request: NextRequest,
  { params }: { params: { campaignId: string } }
) {
  try {
    const campaignId = params.campaignId

    // Use the unpublish utility with ISR revalidation
    const result = await unpublishCampaign(campaignId, { revalidateCache: true })

    if (!result.success) {
      return NextResponse.json(
        {
          success: false,
          error: result.error
        },
        { status: result.error === 'Campaign not found' ? 404 : 400 }
      )
    }

    return NextResponse.json({
      success: true,
      data: {
        status: 'draft',
        revalidated_paths: result.revalidatedPaths,
        revalidated_tags: result.revalidatedTags
      },
      message: 'Campaign unpublished successfully'
    })

  } catch (error) {
    console.error('Unpublish error:', error)
    return NextResponse.json(
      {
        success: false,
        error: 'Internal server error'
      },
      { status: 500 }
    )
  }
}

// GET /api/admin/campaigns/[campaignId]/publish/validate - Validate campaign for publishing
export async function GET(
  request: NextRequest,
  { params }: { params: { campaignId: string } }
) {
  try {
    const campaignId = params.campaignId
    const validation = await validateCampaignForPublishing(campaignId)

    return NextResponse.json({
      success: true,
      data: validation
    })

  } catch (error) {
    console.error('Validation check error:', error)
    return NextResponse.json(
      {
        success: false,
        error: 'Internal server error'
      },
      { status: 500 }
    )
  }
}