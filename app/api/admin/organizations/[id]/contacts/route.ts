import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseAdminClient } from '@/lib/supabase'
import { CreateOrgContactSchema } from '@/lib/types'

// GET /api/admin/organizations/[id]/contacts - Get organization contacts
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const supabase = createSupabaseAdminClient()
    
    const { data: contacts, error } = await supabase
      .from('org_contacts')
      .select('*')
      .eq('organization_id', params.id)
      .order('is_primary', { ascending: false })
      .order('created_at', { ascending: true })
    
    if (error) {
      console.error('Error fetching contacts:', error)
      return NextResponse.json(
        { success: false, error: 'Failed to fetch contacts' },
        { status: 500 }
      )
    }
    
    return NextResponse.json({
      success: true,
      data: contacts
    })
  } catch (error) {
    console.error('Contacts GET error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// POST /api/admin/organizations/[id]/contacts - Create organization contact
export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json()
    
    // Validate input data
    const validationResult = CreateOrgContactSchema.safeParse({
      ...body,
      organization_id: params.id
    })
    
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
    
    const contactData = validationResult.data
    const supabase = createSupabaseAdminClient()
    
    // Verify organization exists
    const { data: organization } = await supabase
      .from('organizations')
      .select('id')
      .eq('id', params.id)
      .single()
    
    if (!organization) {
      return NextResponse.json(
        { success: false, error: 'Organization not found' },
        { status: 404 }
      )
    }
    
    // If setting as primary, unset other primary contacts
    if (contactData.is_primary) {
      await supabase
        .from('org_contacts')
        .update({ is_primary: false })
        .eq('organization_id', params.id)
    }
    
    // Create contact
    const { data: contact, error } = await supabase
      .from('org_contacts')
      .insert([contactData])
      .select()
      .single()
    
    if (error) {
      console.error('Error creating contact:', error)
      return NextResponse.json(
        { success: false, error: 'Failed to create contact' },
        { status: 500 }
      )
    }
    
    // Create audit log
    await supabase
      .from('audit_logs')
      .insert([{
        action: 'CONTACT_CREATE',
        entity: 'org_contact',
        entity_id: contact.id,
        details: {
          organization_id: params.id,
          name: contact.name,
          role: contact.role,
          is_primary: contact.is_primary
        }
      }])
    
    return NextResponse.json({
      success: true,
      data: contact,
      message: 'Contact created successfully'
    }, { status: 201 })
    
  } catch (error) {
    console.error('Contact POST error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}