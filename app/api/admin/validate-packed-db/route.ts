import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { validateFpDbUrlDomain, getAPISecurityHeaders } from '@/lib/security'
import { logAuditEvent, logSecurityEvent } from '@/lib/audit'

// Validation schema for the request
const ValidatePackedDbSchema = z.object({
  url: z.string().url('Must be a valid URL')
})

// POST /api/admin/validate-packed-db - Validate packed.db URL
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    
    // Validate request body
    const validationResult = ValidatePackedDbSchema.safeParse(body)
    if (!validationResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid request format',
          details: validationResult.error.issues
        },
        { 
          status: 400,
          headers: getAPISecurityHeaders()
        }
      )
    }
    
    const { url } = validationResult.data
    
    // Validate URL format and domain allowlist
    const domainValidation = validateFpDbUrlDomain(url)
    if (!domainValidation.valid) {
      await logSecurityEvent('SECURITY_BREACH_ATTEMPT', {
        attempted_action: 'invalid_fp_db_url_domain',
        blocked_reason: domainValidation.error || 'Domain not allowed',
        endpoint: '/api/admin/validate-packed-db'
      }, 'medium')
      
      return NextResponse.json(
        {
          success: false,
          error: domainValidation.error || 'Domain validation failed'
        },
        { 
          status: 400,
          headers: getAPISecurityHeaders()
        }
      )
    }
    
    // Test URL accessibility
    let accessibilityError: string | null = null
    try {
      const response = await fetch(url, { 
        method: 'HEAD',
        signal: AbortSignal.timeout(10000), // 10 second timeout
        headers: {
          'User-Agent': 'Marketing-CMS-Builder/1.0'
        }
      })
      
      if (!response.ok) {
        accessibilityError = `HTTP ${response.status}: ${response.statusText}`
      }
    } catch (error) {
      accessibilityError = error instanceof Error ? error.message : 'Network error'
    }
    
    // Log the validation attempt
    await logAuditEvent({
      action: 'FILE_ACCESS_DENIED',
      entity: 'file',
      details: {
        file_path: url,
        validation_result: {
          domain_valid: domainValidation.valid,
          accessible: !accessibilityError,
          error: accessibilityError
        }
      },
      severity: 'low',
      success: !accessibilityError
    })
    
    if (accessibilityError) {
      return NextResponse.json(
        {
          success: false,
          error: `URL is not accessible: ${accessibilityError}`
        },
        { 
          status: 400,
          headers: getAPISecurityHeaders()
        }
      )
    }
    
    return NextResponse.json(
      {
        success: true,
        message: 'packed.db URL is valid and accessible'
      },
      { headers: getAPISecurityHeaders() }
    )
    
  } catch (error) {
    console.error('Packed.db validation error:', error)
    
    await logAuditEvent({
      action: 'SECURITY_BREACH_ATTEMPT',
      entity: 'system',
      details: {
        error: error instanceof Error ? error.message : 'Unknown error',
        endpoint: '/api/admin/validate-packed-db'
      },
      severity: 'medium',
      success: false
    })
    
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

// Validate packed.db file accessibility
async function validatePackedDbAccess(url: string): Promise<{
  accessible: boolean
  contentType?: string
  contentLength?: number
  lastModified?: string
  error?: string
}> {
  try {
    // Use HEAD request to check without downloading the file
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 10000) // 10 second timeout
    
    const response = await fetch(url, {
      method: 'HEAD',
      signal: controller.signal,
      headers: {
        'User-Agent': 'Marketing-CMS-Builder/1.0'
      }
    })
    
    clearTimeout(timeoutId)
    
    if (!response.ok) {
      return {
        accessible: false,
        error: `HTTP ${response.status}: ${response.statusText}`
      }
    }
    
    const contentType = response.headers.get('content-type')
    const contentLength = response.headers.get('content-length')
    const lastModified = response.headers.get('last-modified')
    
    // Basic validation - packed.db files are typically binary
    if (contentType && contentType.startsWith('text/')) {
      return {
        accessible: false,
        error: 'File appears to be text content, not a binary packed.db file'
      }
    }
    
    // Check if file is too small (likely not a valid packed.db)
    if (contentLength && parseInt(contentLength) < 1024) {
      return {
        accessible: false,
        error: 'File is too small to be a valid packed.db file'
      }
    }
    
    return {
      accessible: true,
      contentType: contentType || undefined,
      contentLength: contentLength ? parseInt(contentLength) : undefined,
      lastModified: lastModified || undefined
    }
    
  } catch (error) {
    if (error instanceof Error) {
      if (error.name === 'AbortError') {
        return {
          accessible: false,
          error: 'Request timeout - file took too long to respond'
        }
      }
      return {
        accessible: false,
        error: `Network error: ${error.message}`
      }
    }
    
    return {
      accessible: false,
      error: 'Unknown error occurred while validating file'
    }
  }
}

// POST /api/admin/validate-packed-db - Validate packed.db URL
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    
    // Validate request body
    const validationResult = ValidatePackedDbSchema.safeParse(body)
    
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
    
    const { url } = validationResult.data
    
    // Check domain allowlist
    if (!isDomainAllowed(url)) {
      return NextResponse.json(
        {
          success: false,
          error: 'Domain not allowed',
          details: {
            message: 'The domain is not in the allowlist of trusted CDN providers',
            allowedDomains: ALLOWED_DOMAINS
          }
        },
        { status: 403 }
      )
    }
    
    // Validate file accessibility
    const accessResult = await validatePackedDbAccess(url)
    
    if (!accessResult.accessible) {
      return NextResponse.json(
        {
          success: false,
          error: 'File not accessible',
          details: {
            message: accessResult.error,
            url: url
          }
        },
        { status: 400 }
      )
    }
    
    // Return successful validation with file metadata
    return NextResponse.json({
      success: true,
      message: 'packed.db URL is valid and accessible',
      data: {
        url: url,
        metadata: {
          contentType: accessResult.contentType,
          contentLength: accessResult.contentLength,
          lastModified: accessResult.lastModified
        }
      }
    })
    
  } catch (error) {
    console.error('Packed DB validation error:', error)
    return NextResponse.json(
      {
        success: false,
        error: 'Internal server error',
        details: {
          message: 'An unexpected error occurred while validating the URL'
        }
      },
      { status: 500 }
    )
  }
}

// GET /api/admin/validate-packed-db/allowed-domains - Get list of allowed domains
export async function GET() {
  return NextResponse.json({
    success: true,
    data: {
      allowedDomains: ALLOWED_DOMAINS,
      message: 'These domains are allowed for packed.db URLs'
    }
  })
}