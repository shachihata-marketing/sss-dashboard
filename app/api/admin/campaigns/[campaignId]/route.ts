import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseAdminClient } from '@/lib/supabase'
import { UpdateCampaignSchema } from '@/lib/types'
import { handleContentUpdate } from '@/lib/isr-management'

// GET /api/admin/campaigns/[campaignId] - Get single campaign
export async function GET(
  request: NextRequest,
  { params }: { params: { campaignId: string } }
) {
  try {
    const supabase = createSupabaseAdminClient()
    
    const { data: campaign, error } = await supabase
      .from('campaigns')
      .select(`
        *,
        organizations (
          id,
          name,
          subdomain,
          brand
        ),
        checkpoints (
          id,
          title,
          description,
          type,
          meta,
          category,
          sort_order
        )
      `)
      .eq('id', params.campaignId)
      .single()
    
    if (error || !campaign) {
      return NextResponse.json(
        { success: false, error: 'Campaign not found' },
        { status: 404 }
      )
    }
    
    return NextResponse.json({
      success: true,
      data: campaign
    })
  } catch (error) {
    console.error('Campaign GET error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// PUT /api/admin/campaigns/[campaignId] - Update campaign
export async function PUT(
  request: NextRequest,
  { params }: { params: { campaignId: string } }
) {
  try {
    const body = await request.json()
    
    // Validate input data
    const validationResult = UpdateCampaignSchema.safeParse(body)
    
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
    
    // Get existing campaign
    const { data: existingCampaign } = await supabase
      .from('campaigns')
      .select('*')
      .eq('id', params.campaignId)
      .single()
    
    if (!existingCampaign) {
      return NextResponse.json(
        { success: false, error: 'Campaign not found' },
        { status: 404 }
      )
    }
    
    // Check slug uniqueness if slug is being changed
    if (updateData.slug && updateData.slug !== existingCampaign.slug) {
      const { data: conflictCampaign } = await supabase
        .from('campaigns')
        .select('id')
        .eq('organization_id', existingCampaign.organization_id)
        .eq('slug', updateData.slug)
        .neq('id', params.campaignId)
        .single()
      
      if (conflictCampaign) {
        return NextResponse.json(
          { success: false, error: 'Campaign slug already exists in this organization' },
          { status: 409 }
        )
      }
    }
    
    // Update campaign
    const { data: campaign, error } = await supabase
      .from('campaigns')
      .update(updateData)
      .eq('id', params.campaignId)
      .select()
      .single()
    
    if (error) {
      console.error('Error updating campaign:', error)
      return NextResponse.json(
        { success: false, error: 'Failed to update campaign' },
        { status: 500 }
      )
    }
    
    // Create audit log
    await supabase
      .from('audit_logs')
      .insert([{
        action: 'CAMP_UPDATE',
        entity: 'campaign',
        entity_id: campaign.id,
        details: {
          updated_fields: Object.keys(updateData),
          changes: updateData
        }
      }])

    // Trigger ISR revalidation for content updates
    handleContentUpdate({
      table: 'campaigns',
      action: 'UPDATE',
      old_record: existingCampaign,
      new_record: campaign,
      organization_id: campaign.organization_id
    }).catch(error => {
      console.error('ISR revalidation failed:', error)
      // Don't fail the main operation if ISR fails
    })
    
    return NextResponse.json({
      success: true,
      data: campaign,
      message: 'Campaign updated successfully'
    })
    
  } catch (error) {
    console.error('Campaign PUT error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// DELETE /api/admin/campaigns/[campaignId] - Delete campaign
export async function DELETE(
  request: NextRequest,
  { params }: { params: { campaignId: string } }
) {
  try {
    const supabase = createSupabaseAdminClient()
    
    // Check if campaign exists
    const { data: campaign } = await supabase
      .from('campaigns')
      .select('id, title, status')
      .eq('id', params.campaignId)
      .single()
    
    if (!campaign) {
      return NextResponse.json(
        { success: false, error: 'Campaign not found' },
        { status: 404 }
      )
    }
    
    // Prevent deletion of published campaigns
    if (campaign.status === 'published') {
      return NextResponse.json(
        { success: false, error: 'Cannot delete published campaigns. Set to draft first.' },
        { status: 400 }
      )
    }
    
    // Delete campaign (cascades to checkpoints, pages, etc.)
    const { error } = await supabase
      .from('campaigns')
      .delete()
      .eq('id', params.campaignId)
    
    if (error) {
      console.error('Error deleting campaign:', error)
      return NextResponse.json(
        { success: false, error: 'Failed to delete campaign' },
        { status: 500 }
      )
    }
    
    // Create audit log
    await supabase
      .from('audit_logs')
      .insert([{
        action: 'CAMP_DELETE',
        entity: 'campaign',
        entity_id: params.campaignId,
        details: {
          title: campaign.title,
          status: campaign.status
        }
      }])
    
    return NextResponse.json({
      success: true,
      message: 'Campaign deleted successfully'
    })
    
  } catch (error) {
    console.error('Campaign DELETE error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}