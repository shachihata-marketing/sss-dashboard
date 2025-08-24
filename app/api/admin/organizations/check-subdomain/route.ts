import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseAdminClient } from '@/lib/supabase'
import { isValidSubdomain } from '@/lib/utils'

// GET /api/admin/organizations/check-subdomain
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const subdomain = searchParams.get('subdomain')
    
    if (!subdomain) {
      return NextResponse.json(
        { success: false, error: 'Subdomain parameter is required' },
        { status: 400 }
      )
    }
    
    // Validate subdomain format
    if (!isValidSubdomain(subdomain)) {
      return NextResponse.json({
        success: true,
        available: false,
        reason: 'Invalid subdomain format'
      })
    }
    
    const supabase = createSupabaseAdminClient()
    
    // Check if subdomain exists
    const { data: existingOrg, error } = await supabase
      .from('organizations')
      .select('id')
      .eq('subdomain', subdomain)
      .single()
    
    if (error && error.code !== 'PGRST116') { // PGRST116 is "not found" error
      console.error('Error checking subdomain:', error)
      return NextResponse.json(
        { success: false, error: 'Database error' },
        { status: 500 }
      )
    }
    
    const available = !existingOrg
    
    return NextResponse.json({
      success: true,
      available,
      subdomain,
      ...(available && { 
        preview_url: `https://${subdomain}.${process.env.NEXT_PUBLIC_ROOT_DOMAIN || 'company.com'}`
      })
    })
    
  } catch (error) {
    console.error('Subdomain check error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}