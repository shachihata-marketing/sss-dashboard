import { NextRequest, NextResponse } from 'next/server'
import { z, ZodSchema, ZodError } from 'zod'
import { ValidationError, InvalidInputError } from '@/lib/errors/app-error'

interface ValidationOptions {
  body?: ZodSchema
  query?: ZodSchema
  params?: ZodSchema
  headers?: ZodSchema
}

export interface ValidatedRequest extends NextRequest {
  validatedData: {
    body?: any
    query?: any
    params?: any
    headers?: any
  }
}

/**
 * Validation middleware for API requests
 */
export async function validationMiddleware(
  request: NextRequest,
  schemas: ValidationOptions
): Promise<NextResponse | null> {
  try {
    const validatedData: any = {}

    // Validate request body
    if (schemas.body) {
      let body: any = null
      
      try {
        const text = await request.text()
        if (text) {
          const contentType = request.headers.get('content-type') || ''
          
          if (contentType.includes('application/json')) {
            body = JSON.parse(text)
          } else if (contentType.includes('application/x-www-form-urlencoded')) {
            body = Object.fromEntries(new URLSearchParams(text))
          } else {
            body = text
          }
        }
      } catch (error) {
        throw new InvalidInputError('Invalid request body format')
      }

      try {
        validatedData.body = await schemas.body.parseAsync(body)
      } catch (error) {
        if (error instanceof ZodError) {
          const errorMessages = error.errors.map(err => 
            `${err.path.join('.')}: ${err.message}`
          )
          throw new ValidationError(`Body validation failed: ${errorMessages.join(', ')}`)
        }
        throw error
      }
    }

    // Validate query parameters
    if (schemas.query) {
      const url = new URL(request.url)
      const queryParams = Object.fromEntries(url.searchParams.entries())
      
      try {
        validatedData.query = await schemas.query.parseAsync(queryParams)
      } catch (error) {
        if (error instanceof ZodError) {
          const errorMessages = error.errors.map(err => 
            `${err.path.join('.')}: ${err.message}`
          )
          throw new ValidationError(`Query validation failed: ${errorMessages.join(', ')}`)
        }
        throw error
      }
    }

    // Validate URL parameters
    if (schemas.params) {
      const url = new URL(request.url)
      const pathSegments = url.pathname.split('/').filter(Boolean)
      
      // Extract dynamic parameters based on route pattern
      // This is a simplified version - in a real app you'd want more sophisticated param extraction
      const params: Record<string, string> = {}
      
      // For admin routes like /api/admin/organizations/[id]
      if (pathSegments.includes('organizations') && pathSegments.length > 3) {
        const orgIndex = pathSegments.findIndex(segment => segment === 'organizations')
        if (pathSegments[orgIndex + 1]) {
          params.id = pathSegments[orgIndex + 1]
          params.organizationId = pathSegments[orgIndex + 1]
        }
      }
      
      // For campaigns routes like /api/admin/organizations/[orgId]/campaigns/[campaignId]
      if (pathSegments.includes('campaigns') && pathSegments.length > 5) {
        const campaignIndex = pathSegments.findIndex(segment => segment === 'campaigns')
        if (pathSegments[campaignIndex + 1]) {
          params.campaignId = pathSegments[campaignIndex + 1]
        }
      }

      try {
        validatedData.params = await schemas.params.parseAsync(params)
      } catch (error) {
        if (error instanceof ZodError) {
          const errorMessages = error.errors.map(err => 
            `${err.path.join('.')}: ${err.message}`
          )
          throw new ValidationError(`Parameters validation failed: ${errorMessages.join(', ')}`)
        }
        throw error
      }
    }

    // Validate headers
    if (schemas.headers) {
      const headers = Object.fromEntries(request.headers.entries())
      
      try {
        validatedData.headers = await schemas.headers.parseAsync(headers)
      } catch (error) {
        if (error instanceof ZodError) {
          const errorMessages = error.errors.map(err => 
            `${err.path.join('.')}: ${err.message}`
          )
          throw new ValidationError(`Headers validation failed: ${errorMessages.join(', ')}`)
        }
        throw error
      }
    }

    // Add validated data to request headers for downstream access
    const requestHeaders = new Headers(request.headers)
    requestHeaders.set('x-validated-data', JSON.stringify(validatedData))

    // Create new request with validated data
    const validatedRequest = new NextRequest(request.url, {
      method: request.method,
      headers: requestHeaders,
      body: validatedData.body ? JSON.stringify(validatedData.body) : null
    })

    // Attach validated data to request object
    ;(validatedRequest as any).validatedData = validatedData

    return null // Continue to next middleware

  } catch (error) {
    if (error instanceof ValidationError || error instanceof InvalidInputError) {
      return NextResponse.json(
        {
          success: false,
          error: error.message,
          code: error.code,
          details: error instanceof ValidationError ? 'Check request format and required fields' : undefined
        },
        { status: error.statusCode }
      )
    }

    return NextResponse.json(
      {
        success: false,
        error: 'Validation failed',
        code: 'VALIDATION_ERROR'
      },
      { status: 400 }
    )
  }
}

/**
 * Helper function to extract validated data from request
 */
export function getValidatedData(request: NextRequest): any {
  try {
    const dataHeader = request.headers.get('x-validated-data')
    if (!dataHeader) return {}
    
    return JSON.parse(dataHeader)
  } catch {
    return {}
  }
}

/**
 * Common validation schemas
 */
export const CommonSchemas = {
  // UUID parameter validation
  uuidParam: z.object({
    id: z.string().uuid('Invalid UUID format')
  }),

  // Organization ID parameter
  organizationParam: z.object({
    organizationId: z.string().uuid('Invalid organization ID')
  }),

  // Campaign ID parameter
  campaignParam: z.object({
    campaignId: z.string().uuid('Invalid campaign ID')
  }),

  // Pagination query parameters
  paginationQuery: z.object({
    page: z.string().regex(/^\d+$/).transform(Number).optional(),
    limit: z.string().regex(/^\d+$/).transform(Number).optional(),
    offset: z.string().regex(/^\d+$/).transform(Number).optional()
  }).refine(data => {
    if (data.limit && (data.limit < 1 || data.limit > 100)) {
      throw new Error('Limit must be between 1 and 100')
    }
    return true
  }),

  // Search query parameters
  searchQuery: z.object({
    q: z.string().min(1, 'Search query is required').optional(),
    sort: z.enum(['asc', 'desc']).optional(),
    sortBy: z.string().optional()
  }),

  // Content-Type headers
  jsonHeaders: z.object({
    'content-type': z.string().includes('application/json')
  }),

  // Authorization headers
  authHeaders: z.object({
    authorization: z.string().startsWith('Bearer ')
  })
} as const

/**
 * Validation middleware factories for common use cases
 */
export function validateBody<T>(schema: ZodSchema<T>) {
  return (request: NextRequest) => validationMiddleware(request, { body: schema })
}

export function validateQuery<T>(schema: ZodSchema<T>) {
  return (request: NextRequest) => validationMiddleware(request, { query: schema })
}

export function validateParams<T>(schema: ZodSchema<T>) {
  return (request: NextRequest) => validationMiddleware(request, { params: schema })
}

export function validateAll<T>(schemas: {
  body?: ZodSchema<any>
  query?: ZodSchema<any>
  params?: ZodSchema<any>
  headers?: ZodSchema<any>
}) {
  return (request: NextRequest) => validationMiddleware(request, schemas)
}