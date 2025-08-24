import { NextResponse } from 'next/server'
import { z } from 'zod'

// Standard API response schemas
export const SuccessResponseSchema = z.object({
  success: z.literal(true),
  data: z.any().optional(),
  message: z.string().optional(),
  meta: z.object({
    timestamp: z.string(),
    requestId: z.string().optional(),
    version: z.string().optional(),
    pagination: z.object({
      page: z.number(),
      limit: z.number(),
      total: z.number(),
      totalPages: z.number(),
      hasNext: z.boolean(),
      hasPrev: z.boolean()
    }).optional()
  }).optional()
})

export const ErrorResponseSchema = z.object({
  success: z.literal(false),
  error: z.string(),
  code: z.string(),
  statusCode: z.number(),
  timestamp: z.string(),
  requestId: z.string().optional(),
  details: z.any().optional(),
  stack: z.string().optional()
})

export type SuccessResponse<T = any> = {
  success: true
  data?: T
  message?: string
  meta?: {
    timestamp: string
    requestId?: string
    version?: string
    pagination?: PaginationMeta
  }
}

export type ErrorResponse = {
  success: false
  error: string
  code: string
  statusCode: number
  timestamp: string
  requestId?: string
  details?: any
  stack?: string
}

export type ApiResponse<T = any> = SuccessResponse<T> | ErrorResponse

export interface PaginationMeta {
  page: number
  limit: number
  total: number
  totalPages: number
  hasNext: boolean
  hasPrev: boolean
}

export interface PaginationParams {
  page?: number
  limit?: number
  offset?: number
}

export interface SortParams {
  sortBy?: string
  sortOrder?: 'asc' | 'desc'
}

export interface FilterParams {
  [key: string]: any
}

export interface QueryOptions {
  pagination?: PaginationParams
  sort?: SortParams
  filters?: FilterParams
  include?: string[]
}

/**
 * Create a standardized success response
 */
export function createSuccessResponse<T>(
  data?: T,
  options?: {
    message?: string
    statusCode?: number
    requestId?: string
    pagination?: PaginationMeta
    version?: string
  }
): NextResponse {
  const { 
    message, 
    statusCode = 200, 
    requestId, 
    pagination,
    version = '1.0'
  } = options || {}

  const response: SuccessResponse<T> = {
    success: true,
    ...(data !== undefined && { data }),
    ...(message && { message }),
    meta: {
      timestamp: new Date().toISOString(),
      ...(requestId && { requestId }),
      version,
      ...(pagination && { pagination })
    }
  }

  return NextResponse.json(response, { 
    status: statusCode,
    headers: {
      'Content-Type': 'application/json',
      'X-API-Version': version,
      ...(requestId && { 'X-Request-ID': requestId })
    }
  })
}

/**
 * Create a standardized error response
 */
export function createErrorResponse(
  error: string,
  options?: {
    code?: string
    statusCode?: number
    requestId?: string
    details?: any
    stack?: string
  }
): NextResponse {
  const { 
    code = 'INTERNAL_SERVER_ERROR',
    statusCode = 500,
    requestId,
    details,
    stack
  } = options || {}

  const response: ErrorResponse = {
    success: false,
    error,
    code,
    statusCode,
    timestamp: new Date().toISOString(),
    ...(requestId && { requestId }),
    ...(details && { details }),
    ...(process.env.NODE_ENV === 'development' && stack && { stack })
  }

  return NextResponse.json(response, { 
    status: statusCode,
    headers: {
      'Content-Type': 'application/json',
      ...(requestId && { 'X-Request-ID': requestId }),
      'X-Error-Code': code
    }
  })
}

/**
 * Create paginated response
 */
export function createPaginatedResponse<T>(
  data: T[],
  pagination: PaginationMeta,
  options?: {
    message?: string
    requestId?: string
    version?: string
  }
): NextResponse {
  return createSuccessResponse(data, {
    ...options,
    pagination
  })
}

/**
 * Calculate pagination metadata
 */
export function calculatePagination(
  total: number,
  page: number = 1,
  limit: number = 10
): PaginationMeta {
  const totalPages = Math.ceil(total / limit)
  
  return {
    page,
    limit,
    total,
    totalPages,
    hasNext: page < totalPages,
    hasPrev: page > 1
  }
}

/**
 * Extract pagination parameters from request
 */
export function extractPaginationParams(searchParams: URLSearchParams): PaginationParams {
  const page = searchParams.get('page')
  const limit = searchParams.get('limit')
  const offset = searchParams.get('offset')

  return {
    ...(page && { page: Math.max(1, parseInt(page, 10)) }),
    ...(limit && { limit: Math.min(100, Math.max(1, parseInt(limit, 10))) }), // Max 100 items
    ...(offset && { offset: Math.max(0, parseInt(offset, 10)) })
  }
}

/**
 * Extract sort parameters from request
 */
export function extractSortParams(searchParams: URLSearchParams): SortParams {
  const sortBy = searchParams.get('sortBy') || searchParams.get('sort')
  const sortOrder = searchParams.get('sortOrder') || searchParams.get('order')

  return {
    ...(sortBy && { sortBy }),
    ...(sortOrder && ['asc', 'desc'].includes(sortOrder) && { sortOrder: sortOrder as 'asc' | 'desc' })
  }
}

/**
 * Extract filter parameters from request
 */
export function extractFilterParams(
  searchParams: URLSearchParams,
  allowedFilters: string[] = []
): FilterParams {
  const filters: FilterParams = {}

  for (const [key, value] of searchParams.entries()) {
    // Skip pagination and sort parameters
    if (['page', 'limit', 'offset', 'sortBy', 'sort', 'sortOrder', 'order'].includes(key)) {
      continue
    }

    // Only include allowed filters if specified
    if (allowedFilters.length > 0 && !allowedFilters.includes(key)) {
      continue
    }

    // Handle array values (e.g., ?tags=tag1&tags=tag2)
    if (filters[key]) {
      if (Array.isArray(filters[key])) {
        filters[key].push(value)
      } else {
        filters[key] = [filters[key], value]
      }
    } else {
      filters[key] = value
    }
  }

  return filters
}

/**
 * Create query options from request
 */
export function extractQueryOptions(
  searchParams: URLSearchParams,
  options?: {
    allowedFilters?: string[]
    defaultLimit?: number
    maxLimit?: number
  }
): QueryOptions {
  const { allowedFilters, defaultLimit = 10, maxLimit = 100 } = options || {}

  const pagination = extractPaginationParams(searchParams)
  const sort = extractSortParams(searchParams)
  const filters = extractFilterParams(searchParams, allowedFilters)

  // Apply defaults and limits
  if (!pagination.limit) {
    pagination.limit = defaultLimit
  }
  if (pagination.limit > maxLimit) {
    pagination.limit = maxLimit
  }

  return {
    pagination,
    sort,
    filters
  }
}

/**
 * HTTP status code constants
 */
export const HttpStatus = {
  // Success
  OK: 200,
  CREATED: 201,
  ACCEPTED: 202,
  NO_CONTENT: 204,

  // Redirection
  MOVED_PERMANENTLY: 301,
  FOUND: 302,
  NOT_MODIFIED: 304,

  // Client Errors
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  METHOD_NOT_ALLOWED: 405,
  CONFLICT: 409,
  UNPROCESSABLE_ENTITY: 422,
  TOO_MANY_REQUESTS: 429,

  // Server Errors
  INTERNAL_SERVER_ERROR: 500,
  NOT_IMPLEMENTED: 501,
  BAD_GATEWAY: 502,
  SERVICE_UNAVAILABLE: 503,
  GATEWAY_TIMEOUT: 504
} as const

/**
 * Common success response shortcuts
 */
export const ApiResponses = {
  ok: <T>(data: T, message?: string) => 
    createSuccessResponse(data, { message, statusCode: HttpStatus.OK }),
    
  created: <T>(data: T, message?: string) => 
    createSuccessResponse(data, { message, statusCode: HttpStatus.CREATED }),
    
  accepted: (message?: string) => 
    createSuccessResponse(undefined, { message, statusCode: HttpStatus.ACCEPTED }),
    
  noContent: () => 
    new NextResponse(null, { status: HttpStatus.NO_CONTENT }),

  badRequest: (error: string, details?: any) =>
    createErrorResponse(error, { 
      code: 'BAD_REQUEST', 
      statusCode: HttpStatus.BAD_REQUEST,
      details 
    }),

  unauthorized: (error: string = 'Unauthorized') =>
    createErrorResponse(error, { 
      code: 'UNAUTHORIZED', 
      statusCode: HttpStatus.UNAUTHORIZED 
    }),

  forbidden: (error: string = 'Forbidden') =>
    createErrorResponse(error, { 
      code: 'FORBIDDEN', 
      statusCode: HttpStatus.FORBIDDEN 
    }),

  notFound: (error: string = 'Not found') =>
    createErrorResponse(error, { 
      code: 'NOT_FOUND', 
      statusCode: HttpStatus.NOT_FOUND 
    }),

  conflict: (error: string, details?: any) =>
    createErrorResponse(error, { 
      code: 'CONFLICT', 
      statusCode: HttpStatus.CONFLICT,
      details 
    }),

  unprocessableEntity: (error: string, details?: any) =>
    createErrorResponse(error, { 
      code: 'UNPROCESSABLE_ENTITY', 
      statusCode: HttpStatus.UNPROCESSABLE_ENTITY,
      details 
    }),

  tooManyRequests: (error: string = 'Too many requests') =>
    createErrorResponse(error, { 
      code: 'TOO_MANY_REQUESTS', 
      statusCode: HttpStatus.TOO_MANY_REQUESTS 
    }),

  internalServerError: (error: string = 'Internal server error') =>
    createErrorResponse(error, { 
      code: 'INTERNAL_SERVER_ERROR', 
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR 
    })
} as const