import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseAdminClient } from '@/lib/supabase'
import { CreateOrganizationSchema, Organization } from '@/lib/types'
import { isValidSubdomain } from '@/lib/utils'
import { z } from 'zod'

// GET /api/admin/organizations - List all organizations
export async function GET(request: NextRequest) {
  try {
    const supabase = createSupabaseAdminClient()
    
    // Get query parameters for pagination and filtering
    const { searchParams } = new URL(request.url)
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '10')
    const search = searchParams.get('search') || ''
    
    const offset = (page - 1) * limit
    
    // Build query with optional search
    let query = supabase
      .from('organizations')
      .select(`
        *,
        org_contacts!inner(
          id,
          name,
          email,
          role,
          is_primary
        )
      `)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1)
    
    if (search) {
      query = query.or(`name.ilike.%${search}%,subdomain.ilike.%${search}%`)
    }
    
    const { data: organizations, error, count } = await query
    
    if (error) {
      console.error('Error fetching organizations:', error)
      return NextResponse.json(
        { success: false, error: 'Failed to fetch organizations' },
        { status: 500 }
      )
    }
    
    // Get total count for pagination
    const { count: totalCount } = await supabase
      .from('organizations')
      .select('*', { count: 'exact', head: true })
    
    return NextResponse.json({
      success: true,
      data: {
        organizations,
        pagination: {
          page,
          limit,
          total: totalCount || 0,
          totalPages: Math.ceil((totalCount || 0) / limit)
        }
      }
    })
  } catch (error) {
    console.error('Organizations GET error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// POST /api/admin/organizations - Create new organization
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    
    // Validate input data
    const validationResult = CreateOrganizationSchema.safeParse(body)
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
    
    const organizationData = validationResult.data
    
    // Additional subdomain validation
    if (!isValidSubdomain(organizationData.subdomain)) {
      return NextResponse.json(
        { 
          success: false, 
          error: 'Invalid subdomain format' 
        },
        { status: 400 }
      )
    }
    
    const supabase = createSupabaseAdminClient()
    
    // Check if subdomain already exists
    const { data: existingOrg } = await supabase
      .from('organizations')
      .select('id')
      .eq('subdomain', organizationData.subdomain)
      .single()
    
    if (existingOrg) {
      return NextResponse.json(
        { 
          success: false, 
          error: 'Subdomain already exists' 
        },
        { status: 409 }
      )
    }
    
    // Create organization
    const { data: organization, error } = await supabase
      .from('organizations')
      .insert([organizationData])
      .select()
      .single()
    
    if (error) {
      console.error('Error creating organization:', error)
      return NextResponse.json(
        { success: false, error: 'Failed to create organization' },
        { status: 500 }
      )
    }
    
    // Create audit log
    await supabase
      .from('audit_logs')
      .insert([{
        action: 'ORG_CREATE',
        entity: 'organization',
        entity_id: organization.id,
        details: {
          name: organization.name,
          subdomain: organization.subdomain
        }
      }])
    
    return NextResponse.json({
      success: true,
      data: organization,
      message: 'Organization created successfully'
    }, { status: 201 })
    
  } catch (error) {
    console.error('Organizations POST error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}