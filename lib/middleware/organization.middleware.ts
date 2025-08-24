import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { OrganizationAccessDeniedError, OrganizationNotFoundError } from '@/lib/errors/app-error'
import { getAuthContext } from './auth.middleware'

interface OrganizationContext {
  organizationId: string
  organizationSlug: string
  subdomain: string
  userRole: string
  isOwner: boolean
  permissions: string[]
}

export interface OrganizationRequest extends NextRequest {
  organization: OrganizationContext
}

/**
 * Organization context middleware for multi-tenant API routes
 */
export async function organizationMiddleware(
  request: NextRequest,
  options: {
    required?: boolean
    ownerOnly?: boolean
    paramName?: string // URL parameter name for organization ID/slug
  } = {}
): Promise<NextResponse | null> {
  const { required = true, ownerOnly = false, paramName = 'organizationId' } = options

  try {
    // Get auth context from previous middleware
    const auth = getAuthContext(request)
    if (!auth && required) {
      return NextResponse.json(
        {
          success: false,
          error: 'Authentication required',
          code: 'AUTHENTICATION_REQUIRED'
        },
        { status: 401 }
      )
    }

    // Extract organization identifier from URL params or auth context
    const url = new URL(request.url)
    const pathSegments = url.pathname.split('/').filter(Boolean)
    
    let organizationIdentifier: string | null = null
    
    // Try to get from URL parameters first
    if (paramName === 'organizationId' && pathSegments.includes('admin')) {
      // For admin routes, look for organization ID in path: /api/admin/organizations/[id]/...
      const orgIndex = pathSegments.findIndex(segment => segment === 'organizations')
      if (orgIndex !== -1 && pathSegments[orgIndex + 1]) {
        organizationIdentifier = pathSegments[orgIndex + 1]
      }
    } else {
      // Try to get from query parameters
      organizationIdentifier = url.searchParams.get(paramName)
    }
    
    // Fallback to auth context organization
    if (!organizationIdentifier && auth?.organizationId) {
      organizationIdentifier = auth.organizationId
    }
    
    // Check subdomain for public routes
    if (!organizationIdentifier) {
      const host = request.headers.get('host') || ''
      const subdomain = host.split('.')[0]
      if (subdomain && subdomain !== 'www' && subdomain !== 'localhost') {
        organizationIdentifier = subdomain
      }
    }

    if (!organizationIdentifier && required) {
      throw new OrganizationNotFoundError('Organization context not found')
    }

    if (!organizationIdentifier) {
      return null // Not required, continue
    }

    // Initialize Supabase client
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    // Fetch organization details
    const { data: organization, error: orgError } = await supabase
      .from('organizations')
      .select(`
        id,
        name,
        subdomain,
        org_contacts (
          id,
          role,
          user_id,
          is_primary
        )
      `)
      .or(`id.eq.${organizationIdentifier},subdomain.eq.${organizationIdentifier}`)
      .single()

    if (orgError || !organization) {
      throw new OrganizationNotFoundError('Organization not found')
    }

    // Verify user has access to this organization
    if (auth) {
      const userContact = organization.org_contacts?.find((contact: any) => 
        contact.user_id === auth.userId
      )

      // Super admins can access any organization
      const isSuperAdmin = auth.userRole === 'super_admin'
      
      // Check if user is member of this organization
      const isMember = !!userContact || auth.organizationId === organization.id
      
      if (!isSuperAdmin && !isMember) {
        throw new OrganizationAccessDeniedError('Access denied to this organization')
      }

      // Check owner requirement
      if (ownerOnly && !isSuperAdmin && userContact?.role !== 'owner') {
        throw new OrganizationAccessDeniedError('Owner access required')
      }

      // Build organization context
      const orgContext: OrganizationContext = {
        organizationId: organization.id,
        organizationSlug: organization.subdomain,
        subdomain: organization.subdomain,
        userRole: userContact?.role || auth.userRole,
        isOwner: userContact?.role === 'owner' || isSuperAdmin,
        permissions: auth.permissions
      }

      // Add organization context to request headers
      const requestHeaders = new Headers(request.headers)
      requestHeaders.set('x-org-context', JSON.stringify(orgContext))

      // Create new request with organization headers
      const orgRequest = new NextRequest(request.url, {
        method: request.method,
        headers: requestHeaders,
        body: request.body
      })

      // Attach organization context to request object
      ;(orgRequest as any).organization = orgContext

      return null // Continue to next middleware
    }

    return null

  } catch (error) {
    if (error instanceof OrganizationNotFoundError || error instanceof OrganizationAccessDeniedError) {
      return NextResponse.json(
        {
          success: false,
          error: error.message,
          code: error.code
        },
        { status: error.statusCode }
      )
    }

    return NextResponse.json(
      {
        success: false,
        error: 'Organization context failed',
        code: 'ORGANIZATION_CONTEXT_ERROR'
      },
      { status: 500 }
    )
  }
}

/**
 * Helper function to extract organization context from request
 */
export function getOrganizationContext(request: NextRequest): OrganizationContext | null {
  try {
    const orgHeader = request.headers.get('x-org-context')
    if (!orgHeader) return null
    
    return JSON.parse(orgHeader) as OrganizationContext
  } catch {
    return null
  }
}

/**
 * Organization owner requirement middleware
 */
export function requireOrganizationOwner(request: NextRequest): Promise<NextResponse | null> {
  return organizationMiddleware(request, {
    required: true,
    ownerOnly: true
  })
}

/**
 * Organization member requirement middleware
 */
export function requireOrganizationAccess(request: NextRequest): Promise<NextResponse | null> {
  return organizationMiddleware(request, {
    required: true,
    ownerOnly: false
  })
}