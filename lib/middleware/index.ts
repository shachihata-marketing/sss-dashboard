// Middleware exports
export { authMiddleware, requireAdmin, requireOrganizationMember, requirePermissions, getAuthContext } from './auth.middleware'
export { organizationMiddleware, requireOrganizationOwner, requireOrganizationAccess, getOrganizationContext } from './organization.middleware'
export { rateLimitMiddleware, RateLimitPresets, rateLimitByUser, rateLimitByIP, rateLimitByOrganization } from './rateLimit.middleware'
export { validationMiddleware, validateBody, validateQuery, validateParams, validateAll, CommonSchemas, getValidatedData } from './validation.middleware'
export { errorHandlerMiddleware, withErrorHandler, successResponse } from './errorHandler.middleware'
export { MiddlewareComposer, createMiddlewareChain, composeMiddleware, conditionalMiddleware, methodMiddleware, pathMiddleware } from './composer'

// Preset middleware chains for common API patterns
import { authMiddleware, requireAdmin } from './auth.middleware'
import { organizationMiddleware, requireOrganizationAccess } from './organization.middleware'
import { rateLimitMiddleware, RateLimitPresets } from './rateLimit.middleware'
import { errorHandlerMiddleware } from './errorHandler.middleware'
import { composeMiddleware } from './composer'

/**
 * Preset middleware chains for different API route types
 */
export const MiddlewarePresets = {
  /**
   * Public API routes (no authentication required)
   */
  public: composeMiddleware(
    (request) => rateLimitMiddleware(request, RateLimitPresets.PUBLIC)
  ),

  /**
   * Authenticated API routes
   */
  authenticated: composeMiddleware(
    (request) => rateLimitMiddleware(request, RateLimitPresets.API),
    authMiddleware
  ),

  /**
   * Admin-only API routes
   */
  admin: composeMiddleware(
    (request) => rateLimitMiddleware(request, RateLimitPresets.ADMIN),
    requireAdmin
  ),

  /**
   * Organization-scoped API routes
   */
  organization: composeMiddleware(
    (request) => rateLimitMiddleware(request, RateLimitPresets.API),
    authMiddleware,
    requireOrganizationAccess
  ),

  /**
   * File upload routes
   */
  upload: composeMiddleware(
    (request) => rateLimitMiddleware(request, RateLimitPresets.UPLOAD),
    authMiddleware,
    organizationMiddleware
  ),

  /**
   * Authentication routes (login, register, etc.)
   */
  auth: composeMiddleware(
    (request) => rateLimitMiddleware(request, RateLimitPresets.AUTH)
  )
} as const

/**
 * Helper function to create API route handler with middleware
 */
export function createAPIHandler<T extends Record<string, any>>(handlers: T) {
  return handlers
}

/**
 * Helper function to apply middleware to a specific HTTP method handler
 */
export function withMiddleware<T extends any[], R>(
  middleware: (request: NextRequest) => Promise<NextResponse | null>,
  handler: (...args: T) => Promise<R>
) {
  return async (...args: T): Promise<R | NextResponse> => {
    const request = args[0] as NextRequest
    
    try {
      // Apply middleware
      const middlewareResult = await middleware(request)
      if (middlewareResult instanceof NextResponse) {
        return middlewareResult
      }
      
      // Continue to handler
      return await handler(...args)
    } catch (error) {
      // Handle errors
      return errorHandlerMiddleware(error, request, {
        operation: handler.name || 'API Handler'
      })
    }
  }
}

/**
 * Type-safe middleware chain builder
 */
export class MiddlewareChainBuilder {
  private middlewares: ((request: NextRequest) => Promise<NextResponse | null>)[] = []

  /**
   * Add rate limiting
   */
  rateLimit(preset: keyof typeof RateLimitPresets | { windowMs: number; maxRequests: number; message?: string }) {
    if (typeof preset === 'string') {
      this.middlewares.push((request) => rateLimitMiddleware(request, RateLimitPresets[preset]))
    } else {
      this.middlewares.push((request) => rateLimitMiddleware(request, preset))
    }
    return this
  }

  /**
   * Add authentication
   */
  auth(options?: { required?: boolean; roles?: string[]; permissions?: string[] }) {
    this.middlewares.push((request) => authMiddleware(request, options))
    return this
  }

  /**
   * Add organization context
   */
  organization(options?: { required?: boolean; ownerOnly?: boolean }) {
    this.middlewares.push((request) => organizationMiddleware(request, options))
    return this
  }

  /**
   * Add request validation
   */
  validate(schemas: {
    body?: any
    query?: any
    params?: any
    headers?: any
  }) {
    this.middlewares.push((request) => validationMiddleware(request, schemas))
    return this
  }

  /**
   * Add custom middleware
   */
  custom(middleware: (request: NextRequest) => Promise<NextResponse | null>) {
    this.middlewares.push(middleware)
    return this
  }

  /**
   * Build the middleware chain
   */
  build() {
    return composeMiddleware(...this.middlewares)
  }
}

/**
 * Create a new middleware chain builder
 */
export function middleware() {
  return new MiddlewareChainBuilder()
}

// Re-export types
export type { AuthenticatedRequest } from './auth.middleware'
export type { OrganizationRequest } from './organization.middleware'
export type { ValidatedRequest } from './validation.middleware'