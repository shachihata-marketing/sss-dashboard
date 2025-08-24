import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseAdminClient } from '@/lib/supabase'

// GET /api/admin/checkpoints/check-meta - Check SOUND checkpoint meta uniqueness
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const campaignId = searchParams.get('campaign_id')
    const meta = searchParams.get('meta')
    const excludeId = searchParams.get('exclude_id') // For edit operations
    
    // Validate required parameters
    if (!campaignId || !meta) {
      return NextResponse.json(
        {
          success: false,
          error: 'Missing required parameters',
          details: {
            message: 'campaign_id and meta are required'
          }
        },
        { status: 400 }
      )
    }
    
    // Validate meta format (1-256 characters)
    if (meta.length < 1 || meta.length > 256) {
      return NextResponse.json(
        {
          success: false,
          available: false,
          error: 'Invalid meta format',
          details: {
            message: 'Meta must be between 1 and 256 characters'
          }
        }
      )
    }
    
    const supabase = createSupabaseAdminClient()
    
    // Check if campaign exists
    const { data: campaign } = await supabase
      .from('campaigns')
      .select('id')
      .eq('id', campaignId)
      .single()
    
    if (!campaign) {
      return NextResponse.json(
        {
          success: false,
          error: 'Campaign not found'
        },
        { status: 404 }
      )
    }
    
    // Build query to check meta uniqueness
    let query = supabase
      .from('checkpoints')
      .select('id')
      .eq('campaign_id', campaignId)
      .eq('meta', meta)
    
    // Exclude current checkpoint if editing
    if (excludeId) {
      query = query.neq('id', excludeId)
    }
    
    const { data: existingCheckpoint, error } = await query.single()
    
    if (error && error.code !== 'PGRST116') { // PGRST116 is "not found" which is expected
      console.error('Error checking meta uniqueness:', error)
      return NextResponse.json(
        {
          success: false,
          error: 'Database error while checking meta uniqueness'
        },
        { status: 500 }
      )
    }
    
    const available = !existingCheckpoint
    
    return NextResponse.json({
      success: true,
      available: available,
      meta: meta,
      campaign_id: campaignId,
      message: available 
        ? 'Meta value is available' 
        : 'Meta value is already used in this campaign'
    })
    
  } catch (error) {
    console.error('Meta check error:', error)
    return NextResponse.json(
      {
        success: false,
        error: 'Internal server error'
      },
      { status: 500 }
    )
  }
}