import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseAdminClient } from '@/lib/supabase'
import { UpdateOrganizationSchema } from '@/lib/types'
import { isValidSubdomain } from '@/lib/utils'

// GET /api/admin/organizations/[id] - Get single organization
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const supabase = createSupabaseAdminClient()
    
    const { data: organization, error } = await supabase
      .from('organizations')
      .select(`
        *,
        org_contacts(
          id,
          name,
          email,
          phone,
          role,
          dept,
          remarks,
          is_primary,
          created_at
        )
      `)
      .eq('id', params.id)
      .single()
    
    if (error || !organization) {
      return NextResponse.json(
        { success: false, error: 'Organization not found' },
        { status: 404 }
      )
    }
    
    return NextResponse.json({
      success: true,
      data: organization
    })
  } catch (error) {
    console.error('Organization GET error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// PUT /api/admin/organizations/[id] - Update organization
export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json()
    
    // Validate input data
    const validationResult = UpdateOrganizationSchema.safeParse(body)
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
    
    // Additional subdomain validation if subdomain is being updated
    if (updateData.subdomain && !isValidSubdomain(updateData.subdomain)) {
      return NextResponse.json(
        { 
          success: false, 
          error: 'Invalid subdomain format' 
        },
        { status: 400 }
      )
    }
    
    const supabase = createSupabaseAdminClient()
    
    // Get current organization for audit logging
    const { data: currentOrg } = await supabase
      .from('organizations')
      .select('*')
      .eq('id', params.id)
      .single()
    
    if (!currentOrg) {
      return NextResponse.json(
        { success: false, error: 'Organization not found' },
        { status: 404 }
      )
    }
    
    // Check subdomain uniqueness if changing subdomain
    if (updateData.subdomain && updateData.subdomain !== currentOrg.subdomain) {
      const { data: existingOrg } = await supabase
        .from('organizations')
        .select('id')
        .eq('subdomain', updateData.subdomain)
        .neq('id', params.id)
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
    }
    
    // Update organization
    const { data: organization, error } = await supabase
      .from('organizations')
      .update(updateData)
      .eq('id', params.id)
      .select()
      .single()
    
    if (error) {
      console.error('Error updating organization:', error)
      return NextResponse.json(
        { success: false, error: 'Failed to update organization' },
        { status: 500 }
      )
    }
    
    // Create audit log for changes
    const changes: Record<string, any> = {}
    for (const [key, value] of Object.entries(updateData)) {
      if (JSON.stringify(currentOrg[key as keyof typeof currentOrg]) !== JSON.stringify(value)) {
        changes[key] = {
          from: currentOrg[key as keyof typeof currentOrg],
          to: value
        }
      }
    }
    
    if (Object.keys(changes).length > 0) {
      await supabase
        .from('audit_logs')
        .insert([{
          action: 'ORG_UPDATE',
          entity: 'organization',
          entity_id: params.id,
          details: { changes }
        }])
    }
    
    return NextResponse.json({
      success: true,
      data: organization,
      message: 'Organization updated successfully'
    })
    
  } catch (error) {
    console.error('Organization PUT error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// DELETE /api/admin/organizations/[id] - Delete organization
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const supabase = createSupabaseAdminClient()
    
    // Get organization details for audit logging
    const { data: organization } = await supabase
      .from('organizations')
      .select('name, subdomain')
      .eq('id', params.id)
      .single()
    
    if (!organization) {
      return NextResponse.json(
        { success: false, error: 'Organization not found' },
        { status: 404 }
      )
    }
    
    // Check if organization has active campaigns
    const { data: campaigns } = await supabase
      .from('campaigns')
      .select('id')
      .eq('organization_id', params.id)
      .eq('status', 'published')
    
    if (campaigns && campaigns.length > 0) {
      return NextResponse.json(
        { 
          success: false, 
          error: 'Cannot delete organization with active campaigns. Please unpublish campaigns first.' 
        },
        { status: 409 }
      )
    }
    
    // Delete organization (cascade will handle related records)
    const { error } = await supabase
      .from('organizations')
      .delete()
      .eq('id', params.id)
    
    if (error) {
      console.error('Error deleting organization:', error)
      return NextResponse.json(
        { success: false, error: 'Failed to delete organization' },
        { status: 500 }
      )
    }
    
    // Create audit log
    await supabase
      .from('audit_logs')
      .insert([{
        action: 'ORG_DELETE',
        entity: 'organization',
        entity_id: params.id,
        details: {
          name: organization.name,
          subdomain: organization.subdomain
        }
      }])
    
    return NextResponse.json({
      success: true,
      message: 'Organization deleted successfully'
    })
    
  } catch (error) {
    console.error('Organization DELETE error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}