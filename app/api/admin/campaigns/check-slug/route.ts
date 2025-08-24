import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseAdminClient } from '@/lib/supabase'

// GET /api/admin/campaigns/check-slug - Check campaign slug availability
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const organizationId = searchParams.get('organization_id')
    const slug = searchParams.get('slug')
    const excludeId = searchParams.get('exclude_id') // For edit operations
    
    // Validate required parameters
    if (!organizationId || !slug) {
      return NextResponse.json(
        {
          success: false,
          error: 'Missing required parameters',
          details: {
            message: 'organization_id and slug are required'
          }
        },
        { status: 400 }
      )
    }
    
    // Validate slug format
    const slugRegex = /^[a-z0-9-]+$/
    if (!slugRegex.test(slug)) {
      return NextResponse.json(
        {
          success: false,
          available: false,
          error: 'Invalid slug format',
          details: {
            message: 'Slug must contain only lowercase letters, numbers, and hyphens'
          }
        }
      )
    }
    
    const supabase = createSupabaseAdminClient()
    
    // Check if organization exists
    const { data: organization } = await supabase
      .from('organizations')
      .select('id')
      .eq('id', organizationId)
      .single()
    
    if (!organization) {
      return NextResponse.json(
        {
          success: false,
          error: 'Organization not found'
        },
        { status: 404 }
      )
    }
    
    // Build query to check slug availability
    let query = supabase
      .from('campaigns')
      .select('id')
      .eq('organization_id', organizationId)
      .eq('slug', slug)
    
    // Exclude current campaign if editing
    if (excludeId) {
      query = query.neq('id', excludeId)
    }
    
    const { data: existingCampaign, error } = await query.single()
    
    if (error && error.code !== 'PGRST116') { // PGRST116 is "not found" which is expected
      console.error('Error checking slug availability:', error)
      return NextResponse.json(
        {
          success: false,
          error: 'Database error while checking slug availability'
        },
        { status: 500 }
      )
    }
    
    const available = !existingCampaign
    
    return NextResponse.json({
      success: true,
      available: available,
      slug: slug,
      organization_id: organizationId,
      message: available 
        ? 'Slug is available' 
        : 'Slug is already taken in this organization'
    })
    
  } catch (error) {
    console.error('Slug check error:', error)
    return NextResponse.json(
      {
        success: false,
        error: 'Internal server error'
      },
      { status: 500 }
    )
  }
}