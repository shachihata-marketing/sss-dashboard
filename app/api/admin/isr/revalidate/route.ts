import { NextRequest, NextResponse } from 'next/server'
import { 
  handleContentUpdate, 
  batchRevalidateContent, 
  revalidateOrganization,
  ISRUpdateEvent 
} from '@/lib/isr-management'
import { z } from 'zod'

// Validation schemas
const ContentUpdateSchema = z.object({
  table: z.string(),
  action: z.enum(['INSERT', 'UPDATE', 'DELETE']),
  old_record: z.any().optional(),
  new_record: z.any().optional(),
  organization_id: z.string().optional()
})

const BatchUpdateSchema = z.object({
  events: z.array(ContentUpdateSchema)
})

const OrganizationRevalidateSchema = z.object({
  organization_id: z.string(),
  reason: z.string().optional().default('manual')
})

// POST /api/admin/isr/revalidate - Manual content revalidation
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    
    // Single event revalidation
    if (body.table && body.action) {
      const validation = ContentUpdateSchema.safeParse(body)
      if (!validation.success) {
        return NextResponse.json(
          {
            success: false,
            error: 'Invalid request format',
            details: validation.error.errors
          },
          { status: 400 }
        )
      }

      await handleContentUpdate(validation.data as ISRUpdateEvent)
      
      return NextResponse.json({
        success: true,
        message: 'Content revalidation completed',
        data: {
          table: validation.data.table,
          action: validation.data.action
        }
      })
    }
    
    // Batch events revalidation
    if (body.events && Array.isArray(body.events)) {
      const validation = BatchUpdateSchema.safeParse(body)
      if (!validation.success) {
        return NextResponse.json(
          {
            success: false,
            error: 'Invalid batch format',
            details: validation.error.errors
          },
          { status: 400 }
        )
      }

      await batchRevalidateContent(validation.data.events as ISRUpdateEvent[])
      
      return NextResponse.json({
        success: true,
        message: 'Batch revalidation completed',
        data: {
          events_count: validation.data.events.length
        }
      })
    }
    
    // Organization-wide revalidation
    if (body.organization_id) {
      const validation = OrganizationRevalidateSchema.safeParse(body)
      if (!validation.success) {
        return NextResponse.json(
          {
            success: false,
            error: 'Invalid organization revalidation format',
            details: validation.error.errors
          },
          { status: 400 }
        )
      }

      await revalidateOrganization(validation.data.organization_id, validation.data.reason)
      
      return NextResponse.json({
        success: true,
        message: 'Organization revalidation completed',
        data: {
          organization_id: validation.data.organization_id,
          reason: validation.data.reason
        }
      })
    }
    
    return NextResponse.json(
      {
        success: false,
        error: 'Invalid request format. Provide either single event, batch events, or organization_id'
      },
      { status: 400 }
    )

  } catch (error) {
    console.error('ISR revalidation error:', error)
    return NextResponse.json(
      {
        success: false,
        error: 'Internal server error'
      },
      { status: 500 }
    )
  }
}

// GET /api/admin/isr/status - Get ISR revalidation status and stats
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const organizationId = searchParams.get('organization_id')
    
    // Basic ISR status info
    const status = {
      isr_enabled: true,
      revalidation_available: true,
      last_check: new Date().toISOString()
    }
    
    // If organization ID provided, get organization-specific stats
    if (organizationId) {
      const { createSupabaseAdminClient } = require('@/lib/supabase')
      const supabase = createSupabaseAdminClient()
      
      // Get recent revalidation events for this organization
      const { data: recentEvents } = await supabase
        .from('audit_logs')
        .select('id, action, created_at, details')
        .eq('action', 'ISR_REVALIDATE')
        .eq('details->>organization_id', organizationId)
        .order('created_at', { ascending: false })
        .limit(10)
      
      // Get published content counts
      const [campaignsResult, pagesResult] = await Promise.all([
        supabase
          .from('campaigns')
          .select('id')
          .eq('organization_id', organizationId)
          .eq('status', 'published'),
        supabase
          .from('pages')
          .select('id')
          .eq('organization_id', organizationId)
          .eq('status', 'published')
      ])
      
      status.organization_stats = {
        published_campaigns: campaignsResult.data?.length || 0,
        published_pages: pagesResult.data?.length || 0,
        recent_revalidations: recentEvents?.length || 0,
        last_revalidation: recentEvents?.[0]?.created_at || null
      }
    }
    
    return NextResponse.json({
      success: true,
      data: status
    })

  } catch (error) {
    console.error('ISR status error:', error)
    return NextResponse.json(
      {
        success: false,
        error: 'Internal server error'
      },
      { status: 500 }
    )
  }
}