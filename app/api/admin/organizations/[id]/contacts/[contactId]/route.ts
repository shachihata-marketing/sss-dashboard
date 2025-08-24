import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseAdminClient } from '@/lib/supabase'
import { CreateOrgContactSchema } from '@/lib/types'

// PUT /api/admin/organizations/[orgId]/contacts/[contactId] - Update contact
export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string; contactId: string } }
) {
  try {
    const body = await request.json()
    
    // Create partial schema for updates
    const UpdateContactSchema = CreateOrgContactSchema.partial()
    
    const validationResult = UpdateContactSchema.safeParse(body)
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
    
    // Get current contact for validation and audit
    const { data: currentContact } = await supabase
      .from('org_contacts')
      .select('*')
      .eq('id', params.contactId)
      .eq('organization_id', params.id)
      .single()
    
    if (!currentContact) {
      return NextResponse.json(
        { success: false, error: 'Contact not found' },
        { status: 404 }
      )
    }
    
    // If setting as primary, unset other primary contacts
    if (updateData.is_primary && !currentContact.is_primary) {
      await supabase
        .from('org_contacts')
        .update({ is_primary: false })
        .eq('organization_id', params.id)
        .neq('id', params.contactId)
    }
    
    // Update contact
    const { data: contact, error } = await supabase
      .from('org_contacts')
      .update(updateData)
      .eq('id', params.contactId)
      .eq('organization_id', params.id)
      .select()
      .single()
    
    if (error) {
      console.error('Error updating contact:', error)
      return NextResponse.json(
        { success: false, error: 'Failed to update contact' },
        { status: 500 }
      )
    }
    
    // Create audit log for changes
    const changes: Record<string, any> = {}
    for (const [key, value] of Object.entries(updateData)) {
      if (JSON.stringify(currentContact[key as keyof typeof currentContact]) !== JSON.stringify(value)) {
        changes[key] = {
          from: currentContact[key as keyof typeof currentContact],
          to: value
        }
      }
    }
    
    if (Object.keys(changes).length > 0) {
      await supabase
        .from('audit_logs')
        .insert([{
          action: 'CONTACT_UPDATE',
          entity: 'org_contact',
          entity_id: params.contactId,
          details: { 
            organization_id: params.id,
            changes 
          }
        }])
    }
    
    return NextResponse.json({
      success: true,
      data: contact,
      message: 'Contact updated successfully'
    })
    
  } catch (error) {
    console.error('Contact PUT error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// DELETE /api/admin/organizations/[orgId]/contacts/[contactId] - Delete contact
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string; contactId: string } }
) {
  try {
    const supabase = createSupabaseAdminClient()
    
    // Get contact details for audit logging
    const { data: contact } = await supabase
      .from('org_contacts')
      .select('*')
      .eq('id', params.contactId)
      .eq('organization_id', params.id)
      .single()
    
    if (!contact) {
      return NextResponse.json(
        { success: false, error: 'Contact not found' },
        { status: 404 }
      )
    }
    
    // Prevent deletion of primary contact if it's the only contact
    if (contact.is_primary) {
      const { data: otherContacts } = await supabase
        .from('org_contacts')
        .select('id')
        .eq('organization_id', params.id)
        .neq('id', params.contactId)
      
      if (!otherContacts || otherContacts.length === 0) {
        return NextResponse.json(
          { 
            success: false, 
            error: 'Cannot delete the only contact. Please add another contact first.' 
          },
          { status: 409 }
        )
      }
      
      // If deleting primary contact, promote another contact to primary
      if (otherContacts.length > 0) {
        await supabase
          .from('org_contacts')
          .update({ is_primary: true })
          .eq('id', otherContacts[0].id)
      }
    }
    
    // Delete contact
    const { error } = await supabase
      .from('org_contacts')
      .delete()
      .eq('id', params.contactId)
      .eq('organization_id', params.id)
    
    if (error) {
      console.error('Error deleting contact:', error)
      return NextResponse.json(
        { success: false, error: 'Failed to delete contact' },
        { status: 500 }
      )
    }
    
    // Create audit log
    await supabase
      .from('audit_logs')
      .insert([{
        action: 'CONTACT_DELETE',
        entity: 'org_contact',
        entity_id: params.contactId,
        details: {
          organization_id: params.id,
          name: contact.name,
          role: contact.role,
          was_primary: contact.is_primary
        }
      }])
    
    return NextResponse.json({
      success: true,
      message: 'Contact deleted successfully'
    })
    
  } catch (error) {
    console.error('Contact DELETE error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}