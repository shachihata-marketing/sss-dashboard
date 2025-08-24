import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseAdminClient } from '@/lib/supabase'

// GET /api/public/organizations/by-subdomain/[subdomain] - Get organization by subdomain
export async function GET(
  request: NextRequest,
  { params }: { params: { subdomain: string } }
) {
  try {
    const { subdomain } = params
    
    if (!subdomain) {
      return NextResponse.json(
        { success: false, error: 'Subdomain required' },
        { status: 400 }
      )
    }

    // Validate subdomain format
    if (!/^[a-z0-9-]+$/.test(subdomain) || subdomain.length < 3 || subdomain.length > 63) {
      return NextResponse.json(
        { success: false, error: 'Invalid subdomain format' },
        { status: 400 }
      )
    }

    const supabase = createSupabaseAdminClient()

    // Get organization by subdomain
    const { data: organization, error } = await supabase
      .from('organizations')
      .select(`
        id,
        name,
        subdomain,
        brand,
        options,
        created_at,
        updated_at
      `)
      .eq('subdomain', subdomain)
      .single()

    if (error || !organization) {
      return NextResponse.json(
        { success: false, error: 'Organization not found' },
        { status: 404 }
      )
    }

    // Return organization data for middleware
    return NextResponse.json({
      success: true,
      data: organization
    })

  } catch (error) {
    console.error('Organization lookup error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// HEAD /api/public/organizations/by-subdomain/[subdomain] - Check if organization exists (for faster lookup)
export async function HEAD(
  request: NextRequest,
  { params }: { params: { subdomain: string } }
) {
  try {
    const { subdomain } = params
    
    if (!subdomain || !/^[a-z0-9-]+$/.test(subdomain)) {
      return new NextResponse(null, { status: 400 })
    }

    const supabase = createSupabaseAdminClient()

    const { data, error } = await supabase
      .from('organizations')
      .select('id')
      .eq('subdomain', subdomain)
      .single()

    if (error || !data) {
      return new NextResponse(null, { status: 404 })
    }

    return new NextResponse(null, { status: 200 })

  } catch (error) {
    console.error('Organization HEAD error:', error)
    return new NextResponse(null, { status: 500 })
  }
}