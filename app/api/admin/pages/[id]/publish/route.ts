import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseAdminClient } from '@/lib/supabase'
import { publishPage, unpublishPage } from '@/lib/publish'

// Basic page validation for publishing
async function validatePageForPublishing(pageId: string) {
  const supabase = createSupabaseAdminClient()
  const errors: string[] = []

  try {
    // Get page data
    const { data: page, error: pageError } = await supabase
      .from('pages')
      .select(`
        *,
        organizations (
          id,
          name,
          subdomain
        ),
        campaigns (
          id,
          title,
          slug
        )
      `)
      .eq('id', pageId)
      .single()

    if (pageError || !page) {
      return {
        valid: false,
        errors: ['Page not found']
      }
    }

    // Basic required fields validation
    if (!page.title?.trim()) {
      errors.push('Page title is required')
    }

    if (!page.slug?.trim()) {
      errors.push('Page slug is required')
    }

    // Validate slug format
    const slugRegex = /^[a-z0-9-]+$/
    if (page.slug && !slugRegex.test(page.slug)) {
      errors.push('Page slug can only contain lowercase letters, numbers, and hyphens')
    }

    // Check if content exists
    let blocks = []
    try {
      blocks = JSON.parse(page.content || '[]')
    } catch (error) {
      errors.push('Invalid page content format')
    }

    if (blocks.length === 0) {
      errors.push('Page must have at least one content block')
    }

    // Organization validation
    if (!page.organizations) {
      errors.push('Page must belong to a valid organization')
    }

    return {
      valid: errors.length === 0,
      errors
    }

  } catch (error) {
    console.error('Page validation error:', error)
    return {
      valid: false,
      errors: ['An error occurred during validation']
    }
  }
}

// POST /api/admin/pages/[id]/publish - Publish page
export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const pageId = params.id

    // Validate page before publishing
    const validation = await validatePageForPublishing(pageId)

    if (!validation.valid) {
      return NextResponse.json(
        {
          success: false,
          error: 'Page validation failed',
          details: {
            errors: validation.errors
          }
        },
        { status: 400 }
      )
    }

    // Use the publish utility with ISR revalidation
    const result = await publishPage(pageId, { revalidateCache: true })

    if (!result.success) {
      return NextResponse.json(
        {
          success: false,
          error: result.error
        },
        { status: result.error === 'Page not found' ? 404 : 400 }
      )
    }

    return NextResponse.json({
      success: true,
      data: {
        status: 'published',
        revalidated_paths: result.revalidatedPaths,
        revalidated_tags: result.revalidatedTags
      },
      message: 'Page published successfully'
    })

  } catch (error) {
    console.error('Page publish error:', error)
    return NextResponse.json(
      {
        success: false,
        error: 'Internal server error'
      },
      { status: 500 }
    )
  }
}

// DELETE /api/admin/pages/[id]/publish - Unpublish page
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const pageId = params.id

    // Use the unpublish utility with ISR revalidation
    const result = await unpublishPage(pageId, { revalidateCache: true })

    if (!result.success) {
      return NextResponse.json(
        {
          success: false,
          error: result.error
        },
        { status: result.error === 'Page not found' ? 404 : 400 }
      )
    }

    return NextResponse.json({
      success: true,
      data: {
        status: 'draft',
        revalidated_paths: result.revalidatedPaths,
        revalidated_tags: result.revalidatedTags
      },
      message: 'Page unpublished successfully'
    })

  } catch (error) {
    console.error('Page unpublish error:', error)
    return NextResponse.json(
      {
        success: false,
        error: 'Internal server error'
      },
      { status: 500 }
    )
  }
}

// GET /api/admin/pages/[id]/publish/validate - Validate page for publishing
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const pageId = params.id
    const validation = await validatePageForPublishing(pageId)

    return NextResponse.json({
      success: true,
      data: validation
    })

  } catch (error) {
    console.error('Page validation check error:', error)
    return NextResponse.json(
      {
        success: false,
        error: 'Internal server error'
      },
      { status: 500 }
    )
  }
}