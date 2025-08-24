import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseAdminClient } from '@/lib/supabase'
import { CreateCheckpointSchema } from '@/lib/types'

// GET /api/admin/campaigns/[campaignId]/checkpoints/[id] - Get single checkpoint
export async function GET(
  request: NextRequest,
  { params }: { params: { campaignId: string; id: string } }
) {
  try {
    const supabase = createSupabaseAdminClient()
    
    const { data: checkpoint, error } = await supabase
      .from('checkpoints')
      .select(`
        *,
        campaigns (
          id,
          title,
          status,
          organization_id
        )
      `)
      .eq('id', params.id)
      .eq('campaign_id', params.campaignId)
      .single()
    
    if (error || !checkpoint) {
      return NextResponse.json(
        { success: false, error: 'Checkpoint not found' },
        { status: 404 }
      )
    }
    
    return NextResponse.json({
      success: true,
      data: checkpoint
    })
  } catch (error) {
    console.error('Checkpoint GET error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// PUT /api/admin/campaigns/[campaignId]/checkpoints/[id] - Update checkpoint
export async function PUT(
  request: NextRequest,
  { params }: { params: { campaignId: string; id: string } }
) {
  try {
    const body = await request.json()
    
    // Validate input data (use partial schema for updates)
    const UpdateCheckpointSchema = CreateCheckpointSchema.partial().omit({ campaign_id: true })
    const validationResult = UpdateCheckpointSchema.safeParse(body)
    
    if (!validationResult.success) {
      return NextResponse.json(
        { 
          success: false, 
          error: 'Validation failed',
          details: validationResult.error.issues
        },
        { status: 400 }
      )
    }
    
    const updateData = validationResult.data
    const supabase = createSupabaseAdminClient()
    
    // Get existing checkpoint and verify campaign
    const { data: existingCheckpoint } = await supabase
      .from('checkpoints')
      .select(`
        *,
        campaigns (
          id,
          status,
          organization_id
        )
      `)
      .eq('id', params.id)
      .eq('campaign_id', params.campaignId)
      .single()
    
    if (!existingCheckpoint) {
      return NextResponse.json(
        { success: false, error: 'Checkpoint not found' },
        { status: 404 }
      )
    }
    
    // Check if campaign is published
    if (existingCheckpoint.campaigns.status === 'published') {
      return NextResponse.json(
        { success: false, error: 'Cannot modify checkpoints of published campaigns' },
        { status: 400 }
      )
    }
    
    // For SOUND checkpoints, check meta uniqueness if meta is being changed
    if (updateData.meta && 
        (updateData.type === 'SOUND' || existingCheckpoint.type === 'SOUND') &&
        updateData.meta !== existingCheckpoint.meta) {
      const { data: conflictCheckpoint } = await supabase
        .from('checkpoints')
        .select('id')
        .eq('campaign_id', params.campaignId)
        .eq('meta', updateData.meta)
        .neq('id', params.id)
        .single()
      
      if (conflictCheckpoint) {
        return NextResponse.json(
          { success: false, error: 'SOUND checkpoint meta value must be unique within campaign' },
          { status: 409 }
        )
      }
    }
    
    // Type-specific validation for updates
    const finalData = { ...existingCheckpoint, ...updateData }
    
    // Re-validate the complete checkpoint with type-specific rules
    const fullValidation = CreateCheckpointSchema.omit({ campaign_id: true }).safeParse(finalData)
    if (!fullValidation.success) {
      return NextResponse.json(
        { 
          success: false, 
          error: 'Updated checkpoint fails validation',
          details: fullValidation.error.issues
        },
        { status: 400 }
      )
    }
    
    // Update checkpoint
    const { data: checkpoint, error } = await supabase
      .from('checkpoints')
      .update(updateData)
      .eq('id', params.id)
      .eq('campaign_id', params.campaignId)
      .select()
      .single()
    
    if (error) {
      console.error('Error updating checkpoint:', error)
      return NextResponse.json(
        { success: false, error: 'Failed to update checkpoint' },
        { status: 500 }
      )
    }
    
    // Create audit log
    await supabase
      .from('audit_logs')
      .insert([{
        action: 'CHECKPOINT_UPDATE',
        entity: 'checkpoint',
        entity_id: checkpoint.id,
        details: {
          campaign_id: params.campaignId,
          organization_id: existingCheckpoint.campaigns.organization_id,
          updated_fields: Object.keys(updateData),
          changes: updateData
        }
      }])
    
    return NextResponse.json({
      success: true,
      data: checkpoint,
      message: 'Checkpoint updated successfully'
    })
    
  } catch (error) {
    console.error('Checkpoint PUT error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// DELETE /api/admin/campaigns/[campaignId]/checkpoints/[id] - Delete checkpoint
export async function DELETE(
  request: NextRequest,
  { params }: { params: { campaignId: string; id: string } }
) {
  try {
    const supabase = createSupabaseAdminClient()
    
    // Check if checkpoint exists and get campaign info
    const { data: checkpoint } = await supabase
      .from('checkpoints')
      .select(`
        *,
        campaigns (
          id,
          status,
          organization_id,
          title
        )
      `)
      .eq('id', params.id)
      .eq('campaign_id', params.campaignId)
      .single()
    
    if (!checkpoint) {
      return NextResponse.json(
        { success: false, error: 'Checkpoint not found' },
        { status: 404 }
      )
    }
    
    // Prevent deletion if campaign is published
    if (checkpoint.campaigns.status === 'published') {
      return NextResponse.json(
        { success: false, error: 'Cannot delete checkpoints from published campaigns' },
        { status: 400 }
      )
    }
    
    // Delete checkpoint
    const { error } = await supabase
      .from('checkpoints')
      .delete()
      .eq('id', params.id)
      .eq('campaign_id', params.campaignId)
    
    if (error) {
      console.error('Error deleting checkpoint:', error)
      return NextResponse.json(
        { success: false, error: 'Failed to delete checkpoint' },
        { status: 500 }
      )
    }
    
    // Create audit log
    await supabase
      .from('audit_logs')
      .insert([{
        action: 'CHECKPOINT_DELETE',
        entity: 'checkpoint',
        entity_id: params.id,
        details: {
          campaign_id: params.campaignId,
          organization_id: checkpoint.campaigns.organization_id,
          title: checkpoint.title,
          type: checkpoint.type,
          meta: checkpoint.meta
        }
      }])
    
    return NextResponse.json({
      success: true,
      message: 'Checkpoint deleted successfully'
    })
    
  } catch (error) {
    console.error('Checkpoint DELETE error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// PATCH /api/admin/campaigns/[campaignId]/checkpoints/[id] - Update checkpoint sort order
export async function PATCH(
  request: NextRequest,
  { params }: { params: { campaignId: string; id: string } }
) {
  try {
    const { sort_order } = await request.json()
    
    if (typeof sort_order !== 'number') {
      return NextResponse.json(
        { success: false, error: 'sort_order must be a number' },
        { status: 400 }
      )
    }
    
    const supabase = createSupabaseAdminClient()
    
    // Verify checkpoint exists and campaign is not published
    const { data: checkpoint } = await supabase
      .from('checkpoints')
      .select(`
        id,
        campaigns (
          status,
          organization_id
        )
      `)
      .eq('id', params.id)
      .eq('campaign_id', params.campaignId)
      .single()
    
    if (!checkpoint) {
      return NextResponse.json(
        { success: false, error: 'Checkpoint not found' },
        { status: 404 }
      )
    }
    
    if (checkpoint.campaigns.status === 'published') {
      return NextResponse.json(
        { success: false, error: 'Cannot reorder checkpoints of published campaigns' },
        { status: 400 }
      )
    }
    
    // Update sort order
    const { data: updatedCheckpoint, error } = await supabase
      .from('checkpoints')
      .update({ sort_order })
      .eq('id', params.id)
      .eq('campaign_id', params.campaignId)
      .select()
      .single()
    
    if (error) {
      console.error('Error updating checkpoint sort order:', error)
      return NextResponse.json(
        { success: false, error: 'Failed to update sort order' },
        { status: 500 }
      )
    }
    
    // Create audit log
    await supabase
      .from('audit_logs')
      .insert([{
        action: 'CHECKPOINT_REORDER',
        entity: 'checkpoint',
        entity_id: params.id,
        details: {
          campaign_id: params.campaignId,
          organization_id: checkpoint.campaigns.organization_id,
          new_sort_order: sort_order
        }
      }])
    
    return NextResponse.json({
      success: true,
      data: updatedCheckpoint,
      message: 'Checkpoint order updated successfully'
    })
    
  } catch (error) {
    console.error('Checkpoint PATCH error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}