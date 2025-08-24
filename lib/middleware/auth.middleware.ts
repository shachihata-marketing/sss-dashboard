import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { AuthenticationError, AuthorizationError, ExpiredTokenError } from '@/lib/errors/app-error'

interface AuthContext {
  userId: string
  userRole: string
  organizationId?: string
  permissions: string[]
}

export interface AuthenticatedRequest extends NextRequest {
  auth: AuthContext
}

/**
 * Authentication middleware for API routes
 */
export async function authMiddleware(
  request: NextRequest,
  options: {
    required?: boolean
    roles?: string[]
    permissions?: string[]
  } = {}
): Promise<NextResponse | null> {
  const { required = true, roles = [], permissions = [] } = options

  try {
    // Extract authorization header
    const authHeader = request.headers.get('authorization')
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      if (required) {
        throw new AuthenticationError('Missing or invalid authorization header')
      }
      return null
    }

    const token = authHeader.substring(7)
    
    // Initialize Supabase client
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    // Verify the JWT token
    const { data: { user }, error } = await supabase.auth.getUser(token)
    
    if (error || !user) {
      if (error?.message?.includes('expired')) {
        throw new ExpiredTokenError('Token has expired')
      }
      throw new AuthenticationError('Invalid token')
    }

    // Get user metadata and organization context
    const { data: userProfile, error: profileError } = await supabase
      .from('user_profiles')
      .select(`
        id,
        role,
        organization_id,
        permissions,
        organizations (
          id,
          name,
          subdomain
        )
      `)
      .eq('id', user.id)
      .single()

    if (profileError || !userProfile) {
      throw new AuthenticationError('User profile not found')
    }

    // Check role requirements
    if (roles.length > 0 && !roles.includes(userProfile.role)) {
      throw new AuthorizationError(`Required role: ${roles.join(', ')}`)
    }

    // Check permission requirements
    if (permissions.length > 0) {
      const userPermissions = userProfile.permissions || []
      const hasRequiredPermissions = permissions.every(permission =>
        userPermissions.includes(permission)
      )
      
      if (!hasRequiredPermissions) {
        throw new AuthorizationError(`Missing required permissions: ${permissions.join(', ')}`)
      }
    }

    // Add auth context to request
    const authContext: AuthContext = {
      userId: user.id,
      userRole: userProfile.role,
      organizationId: userProfile.organization_id,
      permissions: userProfile.permissions || []
    }

    // Store auth context in request headers for downstream middleware
    const requestHeaders = new Headers(request.headers)
    requestHeaders.set('x-auth-context', JSON.stringify(authContext))

    // Create new request with auth headers
    const authenticatedRequest = new NextRequest(request.url, {
      method: request.method,
      headers: requestHeaders,
      body: request.body
    })

    // Attach auth context to request object
    ;(authenticatedRequest as any).auth = authContext

    return null // Continue to next middleware

  } catch (error) {
    if (error instanceof AuthenticationError || error instanceof AuthorizationError) {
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
        error: 'Authentication failed',
        code: 'AUTHENTICATION_FAILED'
      },
      { status: 401 }
    )
  }
}

/**
 * Helper function to extract auth context from request
 */
export function getAuthContext(request: NextRequest): AuthContext | null {
  try {
    const authHeader = request.headers.get('x-auth-context')
    if (!authHeader) return null
    
    return JSON.parse(authHeader) as AuthContext
  } catch {
    return null
  }
}

/**
 * Admin role requirement middleware
 */
export function requireAdmin(request: NextRequest): Promise<NextResponse | null> {
  return authMiddleware(request, {
    required: true,
    roles: ['admin', 'super_admin']
  })
}

/**
 * Organization member requirement middleware
 */
export function requireOrganizationMember(request: NextRequest): Promise<NextResponse | null> {
  return authMiddleware(request, {
    required: true,
    roles: ['admin', 'member', 'super_admin']
  })
}

/**
 * Specific permission requirement middleware
 */
export function requirePermissions(permissions: string[]) {
  return (request: NextRequest): Promise<NextResponse | null> => {
    return authMiddleware(request, {
      required: true,
      permissions
    })
  }
}