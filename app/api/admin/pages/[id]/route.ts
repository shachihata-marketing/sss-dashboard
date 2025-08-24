import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseAdminClient } from '@/lib/supabase'
import { CreatePageSchema } from '@/lib/types'
import { handleContentUpdate } from '@/lib/isr-management'

// GET /api/admin/pages/[id] - Get single page
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const supabase = createSupabaseAdminClient()
    
    const { data: page, error } = await supabase
      .from('pages')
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
      .single()
    
    if (error || !page) {
      return NextResponse.json(
        { success: false, error: 'Page not found' },
        { status: 404 }
      )
    }
    
    return NextResponse.json({
      success: true,
      data: page
    })
  } catch (error) {
    console.error('Page GET error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// PUT /api/admin/pages/[id] - Update page
export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json()
    
    // Validate request body
    const validationResult = CreatePageSchema.safeParse(body)
    if (!validationResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid page data',
          details: validationResult.error.issues
        },
        { status: 400 }
      )
    }

    const supabase = createSupabaseAdminClient()

    // Get existing page
    const { data: existingPage } = await supabase
      .from('pages')
      .select('*')
      .eq('id', params.id)
      .single()

    if (!existingPage) {
      return NextResponse.json(
        { success: false, error: 'Page not found' },
        { status: 404 }
      )
    }

    // Check for slug uniqueness if slug changed
    if (validationResult.data.slug !== existingPage.slug) {
      const { data: slugConflict } = await supabase
        .from('pages')
        .select('id')
        .eq('organization_id', validationResult.data.organization_id)
        .eq('campaign_id', validationResult.data.campaign_id)
        .eq('slug', validationResult.data.slug)
        .neq('id', params.id)
        .single()

      if (slugConflict) {
        return NextResponse.json(
          { success: false, error: 'A page with this slug already exists for this campaign' },
          { status: 400 }
        )
      }
    }

    // Update page
    const { data: page, error } = await supabase
      .from('pages')
      .update({
        ...validationResult.data,
        updated_at: new Date().toISOString()
      })
      .eq('id', params.id)
      .select()
      .single()

    if (error) {
      console.error('Error updating page:', error)
      return NextResponse.json(
        { success: false, error: 'Failed to update page' },
        { status: 500 }
      )
    }

    // Create audit log
    await supabase
      .from('audit_logs')
      .insert([{
        action: 'PAGE_UPDATE',
        entity: 'page',
        entity_id: page.id,
        details: {
          organization_id: page.organization_id,
          campaign_id: page.campaign_id,
          title: page.title,
          slug: page.slug,
          status: page.status,
          blocks_count: Array.isArray(page.builder) ? page.builder.length : 0
        }
      }])

    // Trigger ISR revalidation for content updates
    handleContentUpdate({
      table: 'pages',
      action: 'UPDATE',
      old_record: existingPage,
      new_record: page,
      organization_id: page.organization_id
    }).catch(error => {
      console.error('ISR revalidation failed:', error)
      // Don't fail the main operation if ISR fails
    })

    return NextResponse.json({
      success: true,
      data: page,
      message: 'Page updated successfully'
    })

  } catch (error) {
    console.error('Page PUT error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// DELETE /api/admin/pages/[id] - Delete page
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const supabase = createSupabaseAdminClient()

    // Get page info before deletion
    const { data: page } = await supabase
      .from('pages')
      .select('*')
      .eq('id', params.id)
      .single()

    if (!page) {
      return NextResponse.json(
        { success: false, error: 'Page not found' },
        { status: 404 }
      )
    }

    // Prevent deletion of published pages
    if (page.status === 'published') {
      return NextResponse.json(
        { success: false, error: 'Cannot delete published pages. Unpublish first.' },
        { status: 400 }
      )
    }

    // Delete page
    const { error } = await supabase
      .from('pages')
      .delete()
      .eq('id', params.id)

    if (error) {
      console.error('Error deleting page:', error)
      return NextResponse.json(
        { success: false, error: 'Failed to delete page' },
        { status: 500 }
      )
    }

    // Create audit log
    await supabase
      .from('audit_logs')
      .insert([{
        action: 'PAGE_DELETE',
        entity: 'page',
        entity_id: params.id,
        details: {
          organization_id: page.organization_id,
          campaign_id: page.campaign_id,
          title: page.title,
          slug: page.slug
        }
      }])

    return NextResponse.json({
      success: true,
      message: 'Page deleted successfully'
    })

  } catch (error) {
    console.error('Page DELETE error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}