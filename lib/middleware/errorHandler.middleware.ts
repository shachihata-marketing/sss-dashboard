import { NextRequest, NextResponse } from 'next/server'
import { AppError, ErrorCode } from '@/lib/errors/app-error'
import { z } from 'zod'

interface ErrorResponse {
  success: false
  error: string
  code: string
  statusCode: number
  timestamp: string
  requestId?: string
  details?: any
  stack?: string
}

/**
 * Error handling middleware for API routes
 */
export function errorHandlerMiddleware(
  error: unknown,
  request: NextRequest,
  context?: {
    requestId?: string
    operation?: string
    userId?: string
  }
): NextResponse {
  const timestamp = new Date().toISOString()
  const requestId = context?.requestId || generateRequestId()

  // Log error for monitoring
  logError(error, {
    requestId,
    url: request.url,
    method: request.method,
    userAgent: request.headers.get('user-agent'),
    ...context
  })

  // Handle different error types
  if (error instanceof AppError) {
    return handleAppError(error, requestId, timestamp)
  }

  if (error instanceof z.ZodError) {
    return handleZodError(error, requestId, timestamp)
  }

  if (error instanceof TypeError && error.message.includes('fetch')) {
    return handleFetchError(error, requestId, timestamp)
  }

  if (error instanceof SyntaxError && error.message.includes('JSON')) {
    return handleJSONError(error, requestId, timestamp)
  }

  // Handle unknown errors
  return handleUnknownError(error, requestId, timestamp)
}

/**
 * Handle AppError instances
 */
function handleAppError(error: AppError, requestId: string, timestamp: string): NextResponse {
  const response: ErrorResponse = {
    success: false,
    error: error.message,
    code: error.code,
    statusCode: error.statusCode,
    timestamp,
    requestId
  }

  // Add context if available
  if (error.context) {
    response.details = error.context
  }

  // Add stack trace in development
  if (process.env.NODE_ENV === 'development') {
    response.stack = error.stack
  }

  return NextResponse.json(response, { 
    status: error.statusCode,
    headers: {
      'X-Request-ID': requestId,
      'X-Error-Code': error.code
    }
  })
}

/**
 * Handle Zod validation errors
 */
function handleZodError(error: z.ZodError, requestId: string, timestamp: string): NextResponse {
  const validationErrors = error.errors.map(err => ({
    field: err.path.join('.'),
    message: err.message,
    code: err.code
  }))

  const response: ErrorResponse = {
    success: false,
    error: 'Validation failed',
    code: ErrorCode.VALIDATION_ERROR,
    statusCode: 400,
    timestamp,
    requestId,
    details: {
      validationErrors,
      message: 'Please check your request data'
    }
  }

  return NextResponse.json(response, { 
    status: 400,
    headers: {
      'X-Request-ID': requestId,
      'X-Error-Code': ErrorCode.VALIDATION_ERROR
    }
  })
}

/**
 * Handle fetch/network errors
 */
function handleFetchError(error: TypeError, requestId: string, timestamp: string): NextResponse {
  const response: ErrorResponse = {
    success: false,
    error: 'External service unavailable',
    code: ErrorCode.EXTERNAL_SERVICE_ERROR,
    statusCode: 502,
    timestamp,
    requestId,
    details: process.env.NODE_ENV === 'development' ? {
      originalError: error.message
    } : undefined
  }

  return NextResponse.json(response, { 
    status: 502,
    headers: {
      'X-Request-ID': requestId,
      'X-Error-Code': ErrorCode.EXTERNAL_SERVICE_ERROR
    }
  })
}

/**
 * Handle JSON parsing errors
 */
function handleJSONError(error: SyntaxError, requestId: string, timestamp: string): NextResponse {
  const response: ErrorResponse = {
    success: false,
    error: 'Invalid JSON in request body',
    code: ErrorCode.INVALID_INPUT,
    statusCode: 400,
    timestamp,
    requestId,
    details: {
      message: 'Request body must be valid JSON'
    }
  }

  return NextResponse.json(response, { 
    status: 400,
    headers: {
      'X-Request-ID': requestId,
      'X-Error-Code': ErrorCode.INVALID_INPUT
    }
  })
}

/**
 * Handle unknown errors
 */
function handleUnknownError(error: unknown, requestId: string, timestamp: string): NextResponse {
  const response: ErrorResponse = {
    success: false,
    error: 'Internal server error',
    code: ErrorCode.INTERNAL_SERVER_ERROR,
    statusCode: 500,
    timestamp,
    requestId
  }

  // Add error details in development
  if (process.env.NODE_ENV === 'development') {
    response.details = {
      originalError: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined
    }
  }

  return NextResponse.json(response, { 
    status: 500,
    headers: {
      'X-Request-ID': requestId,
      'X-Error-Code': ErrorCode.INTERNAL_SERVER_ERROR
    }
  })
}

/**
 * Log errors for monitoring and debugging
 */
function logError(error: unknown, context: Record<string, any>): void {
  const errorInfo = {
    timestamp: new Date().toISOString(),
    error: {
      name: error instanceof Error ? error.name : 'UnknownError',
      message: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
      code: error instanceof AppError ? error.code : undefined,
      statusCode: error instanceof AppError ? error.statusCode : undefined
    },
    context
  }

  if (process.env.NODE_ENV === 'development') {
    console.error('API Error:', JSON.stringify(errorInfo, null, 2))
  } else {
    // In production, send to logging service
    console.error('API Error:', JSON.stringify(errorInfo))
    
    // Here you could send to external logging service like:
    // - Sentry
    // - LogRocket
    // - DataDog
    // - CloudWatch
  }
}

/**
 * Generate unique request ID
 */
function generateRequestId(): string {
  return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
}

/**
 * Async error handler wrapper for API routes
 */
export function withErrorHandler<T extends any[], R>(
  handler: (...args: T) => Promise<R>,
  context?: { operation?: string }
) {
  return async (...args: T): Promise<R | NextResponse> => {
    try {
      return await handler(...args)
    } catch (error) {
      // Assume first argument is NextRequest for API routes
      const request = args[0] as NextRequest
      const requestId = request.headers.get('x-request-id') || generateRequestId()
      
      return errorHandlerMiddleware(error, request, {
        requestId,
        ...context
      })
    }
  }
}

/**
 * Success response helper
 */
export function successResponse<T>(
  data: T,
  options?: {
    message?: string
    statusCode?: number
    requestId?: string
    meta?: any
  }
): NextResponse {
  const { message, statusCode = 200, requestId, meta } = options || {}

  const response = {
    success: true as const,
    data,
    ...(message && { message }),
    ...(meta && { meta }),
    timestamp: new Date().toISOString()
  }

  const headers: Record<string, string> = {}
  if (requestId) {
    headers['X-Request-ID'] = requestId
  }

  return NextResponse.json(response, { 
    status: statusCode,
    headers
  })
}