import { NextRequest, NextResponse } from 'next/server'
import { searchAuditLogs, getAuditStatistics } from '@/lib/audit'
import { getAPISecurityHeaders } from '@/lib/security'
import { z } from 'zod'

// Search filters schema
const AuditSearchSchema = z.object({
  organization_id: z.string().uuid().optional(),
  user_id: z.string().uuid().optional(),
  entity: z.enum([
    'organization', 'campaign', 'page', 'checkpoint', 'coupon', 'roulette_set',
    'roulette_item', 'user', 'file', 'system', 'preview_token'
  ]).optional(),
  action: z.string().optional(),
  start_date: z.string().datetime().optional(),
  end_date: z.string().datetime().optional(),
  severity: z.array(z.enum(['low', 'medium', 'high', 'critical'])).optional(),
  success: z.boolean().optional(),
  limit: z.number().int().min(1).max(100).default(50),
  offset: z.number().int().min(0).default(0)
})

// GET /api/admin/audit-logs - Search audit logs
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    
    // Parse query parameters
    const filters = {
      organization_id: searchParams.get('organization_id') || undefined,
      user_id: searchParams.get('user_id') || undefined,
      entity: searchParams.get('entity') || undefined,
      action: searchParams.get('action') || undefined,
      start_date: searchParams.get('start_date') ? new Date(searchParams.get('start_date')!) : undefined,
      end_date: searchParams.get('end_date') ? new Date(searchParams.get('end_date')!) : undefined,
      severity: searchParams.get('severity')?.split(',') || undefined,
      success: searchParams.get('success') ? searchParams.get('success') === 'true' : undefined,
      limit: parseInt(searchParams.get('limit') || '50'),
      offset: parseInt(searchParams.get('offset') || '0')
    }
    
    // Validate filters
    const validation = AuditSearchSchema.safeParse(filters)
    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid search parameters',
          details: validation.error.issues
        },
        { 
          status: 400,
          headers: getAPISecurityHeaders()
        }
      )
    }
    
    // Search audit logs
    const result = await searchAuditLogs(validation.data)
    
    if (result.error) {
      return NextResponse.json(
        {
          success: false,
          error: result.error
        },
        { 
          status: 500,
          headers: getAPISecurityHeaders()
        }
      )
    }
    
    return NextResponse.json(
      {
        success: true,
        data: result.data,
        pagination: {
          limit: validation.data.limit,
          offset: validation.data.offset,
          total: result.data.length // In a real implementation, you'd get total count separately
        }
      },
      { headers: getAPISecurityHeaders() }
    )
    
  } catch (error) {
    console.error('Audit logs search error:', error)
    return NextResponse.json(
      {
        success: false,
        error: 'Internal server error'
      },
      { 
        status: 500,
        headers: getAPISecurityHeaders()
      }
    )
  }
}

// POST /api/admin/audit-logs/search - Advanced search with complex filters
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    
    // Validate search request
    const validation = AuditSearchSchema.safeParse(body)
    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid search request',
          details: validation.error.issues
        },
        { 
          status: 400,
          headers: getAPISecurityHeaders()
        }
      )
    }
    
    // Parse date strings to Date objects
    const filters = {
      ...validation.data,
      start_date: validation.data.start_date ? new Date(validation.data.start_date) : undefined,
      end_date: validation.data.end_date ? new Date(validation.data.end_date) : undefined
    }
    
    // Search audit logs
    const result = await searchAuditLogs(filters)
    
    if (result.error) {
      return NextResponse.json(
        {
          success: false,
          error: result.error
        },
        { 
          status: 500,
          headers: getAPISecurityHeaders()
        }
      )
    }
    
    return NextResponse.json(
      {
        success: true,
        data: result.data,
        pagination: {
          limit: filters.limit,
          offset: filters.offset,
          total: result.data.length
        }
      },
      { headers: getAPISecurityHeaders() }
    )
    
  } catch (error) {
    console.error('Audit logs advanced search error:', error)
    return NextResponse.json(
      {
        success: false,
        error: 'Internal server error'
      },
      { 
        status: 500,
        headers: getAPISecurityHeaders()
      }
    )
  }
}