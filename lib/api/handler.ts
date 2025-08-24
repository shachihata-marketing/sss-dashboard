import { NextRequest, NextResponse } from 'next/server'
import { z, ZodSchema } from 'zod'
import { MiddlewarePresets, withMiddleware } from '@/lib/middleware'
import { createSuccessResponse, createErrorResponse, ApiResponses, extractQueryOptions } from './response'
import { AppError } from '@/lib/errors/app-error'

export interface ApiRouteConfig {
  middleware?: 'public' | 'authenticated' | 'admin' | 'organization' | 'upload' | 'auth' | ((req: NextRequest) => Promise<NextResponse | null>)
  validation?: {
    body?: ZodSchema
    query?: ZodSchema
    params?: ZodSchema
  }
  rateLimit?: {
    windowMs: number
    maxRequests: number
  }
  permissions?: string[]
  roles?: string[]
}

export interface ApiContext {
  params?: any
  searchParams?: URLSearchParams
  auth?: {
    userId: string
    userRole: string
    organizationId?: string
    permissions: string[]
  }
  organization?: {
    organizationId: string
    organizationSlug: string
    subdomain: string
    userRole: string
    isOwner: boolean
    permissions: string[]
  }
  validatedData?: {
    body?: any
    query?: any
    params?: any
  }
  requestId: string
}

export type ApiHandler<T = any> = (
  request: NextRequest,
  context: ApiContext
) => Promise<T | NextResponse>

export interface ApiRouteHandlers {
  GET?: ApiHandler
  POST?: ApiHandler
  PUT?: ApiHandler
  PATCH?: ApiHandler
  DELETE?: ApiHandler
  HEAD?: ApiHandler
  OPTIONS?: ApiHandler
}

/**
 * Create a standardized API route with automatic middleware, validation, and error handling
 */
export function createApiRoute(
  handlers: ApiRouteHandlers,
  config: ApiRouteConfig = {}
) {
  const {
    middleware,
    validation,
    rateLimit,
    permissions = [],
    roles = []
  } = config

  return {
    async GET(request: NextRequest, params: any) {
      return await handleRequest('GET', handlers.GET, request, params, config)
    },
    async POST(request: NextRequest, params: any) {
      return await handleRequest('POST', handlers.POST, request, params, config)
    },
    async PUT(request: NextRequest, params: any) {
      return await handleRequest('PUT', handlers.PUT, request, params, config)
    },
    async PATCH(request: NextRequest, params: any) {
      return await handleRequest('PATCH', handlers.PATCH, request, params, config)
    },
    async DELETE(request: NextRequest, params: any) {
      return await handleRequest('DELETE', handlers.DELETE, request, params, config)
    },
    async HEAD(request: NextRequest, params: any) {
      return await handleRequest('HEAD', handlers.HEAD, request, params, config)
    },
    async OPTIONS(request: NextRequest, params: any) {
      return await handleRequest('OPTIONS', handlers.OPTIONS, request, params, config)
    }
  }
}

async function handleRequest(
  method: string,
  handler: ApiHandler | undefined,
  request: NextRequest,
  params: any,
  config: ApiRouteConfig
): Promise<NextResponse> {
  const requestId = generateRequestId()

  try {
    // Check if handler exists for this method
    if (!handler) {
      return ApiResponses.badRequest(`Method ${method} not allowed`)
    }

    // Apply middleware if specified
    if (config.middleware) {
      let middlewareResult: NextResponse | null = null

      if (typeof config.middleware === 'function') {
        middlewareResult = await config.middleware(request)
      } else if (typeof config.middleware === 'string') {
        const preset = MiddlewarePresets[config.middleware]
        if (preset) {
          middlewareResult = await preset(request)
        }
      }

      if (middlewareResult instanceof NextResponse) {
        return middlewareResult
      }
    }

    // Extract context from request
    const context = await buildApiContext(request, params, config, requestId)

    // Additional permission checks
    if (config.permissions?.length && context.auth) {
      const hasPermissions = config.permissions.every(permission =>
        context.auth!.permissions.includes(permission)
      )
      if (!hasPermissions) {
        return ApiResponses.forbidden(`Missing required permissions: ${config.permissions.join(', ')}`)
      }
    }

    if (config.roles?.length && context.auth) {
      if (!config.roles.includes(context.auth.userRole)) {
        return ApiResponses.forbidden(`Required role: ${config.roles.join(', ')}`)
      }
    }

    // Execute handler
    const result = await handler(request, context)

    // If handler returns NextResponse, return it directly
    if (result instanceof NextResponse) {
      return result
    }

    // Otherwise, wrap in standard success response
    return createSuccessResponse(result, { requestId })

  } catch (error) {
    // Handle different error types
    if (error instanceof AppError) {
      return createErrorResponse(error.message, {
        code: error.code,
        statusCode: error.statusCode,
        requestId,
        details: error.context,
        stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
      })
    }

    if (error instanceof z.ZodError) {
      return createErrorResponse('Validation failed', {
        code: 'VALIDATION_ERROR',
        statusCode: 400,
        requestId,
        details: error.errors.map(err => ({
          field: err.path.join('.'),
          message: err.message,
          code: err.code
        }))
      })
    }

    // Log unknown errors
    console.error('API Error:', {
      requestId,
      method,
      url: request.url,
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined
    })

    return createErrorResponse('Internal server error', {
      code: 'INTERNAL_SERVER_ERROR',
      statusCode: 500,
      requestId,
      stack: process.env.NODE_ENV === 'development' && error instanceof Error ? error.stack : undefined
    })
  }
}

async function buildApiContext(
  request: NextRequest,
  params: any,
  config: ApiRouteConfig,
  requestId: string
): Promise<ApiContext> {
  const url = new URL(request.url)
  const searchParams = url.searchParams

  // Extract auth context if available
  let auth: ApiContext['auth']
  try {
    const authHeader = request.headers.get('x-auth-context')
    if (authHeader) {
      auth = JSON.parse(authHeader)
    }
  } catch {
    // Ignore auth parsing errors
  }

  // Extract organization context if available
  let organization: ApiContext['organization']
  try {
    const orgHeader = request.headers.get('x-org-context')
    if (orgHeader) {
      organization = JSON.parse(orgHeader)
    }
  } catch {
    // Ignore org parsing errors
  }

  // Extract validated data if available
  let validatedData: ApiContext['validatedData']
  try {
    const dataHeader = request.headers.get('x-validated-data')
    if (dataHeader) {
      validatedData = JSON.parse(dataHeader)
    }
  } catch {
    // Ignore validation data parsing errors
  }

  // Perform validation if specified
  if (config.validation && !validatedData) {
    validatedData = {}

    // Validate body
    if (config.validation.body) {
      try {
        const text = await request.text()
        const body = text ? JSON.parse(text) : null
        validatedData.body = await config.validation.body.parseAsync(body)
      } catch (error) {
        throw error // Let the main error handler deal with validation errors
      }
    }

    // Validate query
    if (config.validation.query) {
      const queryParams = Object.fromEntries(searchParams.entries())
      validatedData.query = await config.validation.query.parseAsync(queryParams)
    }

    // Validate params
    if (config.validation.params) {
      validatedData.params = await config.validation.params.parseAsync(params)
    }
  }

  return {
    params,
    searchParams,
    auth,
    organization,
    validatedData,
    requestId
  }
}

function generateRequestId(): string {
  return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
}

/**
 * Helper function to create CRUD API routes
 */
export function createCrudApiRoute<T>(
  service: {
    findMany?: (options?: any) => Promise<{ data: T[]; total: number }>
    findById?: (id: string) => Promise<T | null>
    create?: (data: any) => Promise<T>
    update?: (id: string, data: any) => Promise<T>
    delete?: (id: string) => Promise<void>
  },
  options: {
    middleware?: ApiRouteConfig['middleware']
    validation?: {
      create?: ZodSchema
      update?: ZodSchema
      query?: ZodSchema
    }
    permissions?: {
      read?: string[]
      create?: string[]
      update?: string[]
      delete?: string[]
    }
  } = {}
) {
  return createApiRoute({
    // List/Search
    async GET(request, context) {
      if (!service.findMany) {
        return ApiResponses.badRequest('Read operation not supported')
      }

      const queryOptions = extractQueryOptions(context.searchParams!)
      const result = await service.findMany(queryOptions)

      if (queryOptions.pagination) {
        const { page = 1, limit = 10 } = queryOptions.pagination
        const pagination = {
          page,
          limit,
          total: result.total,
          totalPages: Math.ceil(result.total / limit),
          hasNext: page * limit < result.total,
          hasPrev: page > 1
        }

        return createSuccessResponse(result.data, {
          requestId: context.requestId,
          pagination
        })
      }

      return createSuccessResponse(result.data, { requestId: context.requestId })
    },

    // Create
    async POST(request, context) {
      if (!service.create) {
        return ApiResponses.badRequest('Create operation not supported')
      }

      const data = context.validatedData?.body
      const result = await service.create(data)

      return createSuccessResponse(result, {
        statusCode: 201,
        requestId: context.requestId,
        message: 'Resource created successfully'
      })
    },

    // Update
    async PUT(request, context) {
      if (!service.update) {
        return ApiResponses.badRequest('Update operation not supported')
      }

      const id = context.params?.id
      if (!id) {
        return ApiResponses.badRequest('Resource ID is required')
      }

      const data = context.validatedData?.body
      const result = await service.update(id, data)

      return createSuccessResponse(result, {
        requestId: context.requestId,
        message: 'Resource updated successfully'
      })
    },

    // Delete
    async DELETE(request, context) {
      if (!service.delete) {
        return ApiResponses.badRequest('Delete operation not supported')
      }

      const id = context.params?.id
      if (!id) {
        return ApiResponses.badRequest('Resource ID is required')
      }

      await service.delete(id)

      return new NextResponse(null, { status: 204 })
    }
  }, {
    middleware: options.middleware || 'authenticated',
    validation: {
      params: z.object({ id: z.string().uuid() }),
      body: request => {
        const method = request.method
        if (method === 'POST' && options.validation?.create) {
          return options.validation.create
        }
        if ((method === 'PUT' || method === 'PATCH') && options.validation?.update) {
          return options.validation.update
        }
        return undefined
      },
      query: options.validation?.query
    } as any
  })
}