import { NextRequest, NextResponse } from 'next/server'
import { getAuditStatistics } from '@/lib/audit'
import { getAPISecurityHeaders } from '@/lib/security'

// GET /api/admin/audit-logs/stats - Get audit log statistics
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const organizationId = searchParams.get('organization_id') || undefined
    
    // Get audit statistics
    const result = await getAuditStatistics(organizationId)
    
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
        data: result.data
      },
      { headers: getAPISecurityHeaders() }
    )
    
  } catch (error) {
    console.error('Audit statistics error:', error)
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