import { NextRequest, NextResponse } from 'next/server'

type MiddlewareFunction = (request: NextRequest) => Promise<NextResponse | null>
type ErrorHandler = (error: unknown, request: NextRequest) => NextResponse

/**
 * Middleware composer for chaining multiple middleware functions
 */
export class MiddlewareComposer {
  private middlewares: MiddlewareFunction[] = []
  private errorHandler?: ErrorHandler

  /**
   * Add middleware to the chain
   */
  use(middleware: MiddlewareFunction): this {
    this.middlewares.push(middleware)
    return this
  }

  /**
   * Set error handler
   */
  catch(errorHandler: ErrorHandler): this {
    this.errorHandler = errorHandler
    return this
  }

  /**
   * Execute the middleware chain
   */
  async execute(request: NextRequest): Promise<NextResponse> {
    try {
      let currentRequest = request

      for (const middleware of this.middlewares) {
        const result = await middleware(currentRequest)
        
        if (result instanceof NextResponse) {
          // Middleware returned a response, stop execution
          return result
        }
        
        // Continue with potentially modified request
        // Note: In a real implementation, you might want to pass modified request
        // For now, we'll use the original request pattern
      }

      // If we get here, no middleware returned a response
      // This means all middleware passed and we should continue to the handler
      return NextResponse.next()

    } catch (error) {
      if (this.errorHandler) {
        return this.errorHandler(error, request)
      }
      
      // Default error response
      return NextResponse.json(
        {
          success: false,
          error: 'Internal server error',
          code: 'MIDDLEWARE_ERROR'
        },
        { status: 500 }
      )
    }
  }
}

/**
 * Higher-order function to create middleware chains for API routes
 */
export function createMiddlewareChain(
  middlewares: MiddlewareFunction[],
  errorHandler?: ErrorHandler
) {
  return async (request: NextRequest): Promise<NextResponse | null> => {
    const composer = new MiddlewareComposer()
    
    // Add all middleware to the chain
    for (const middleware of middlewares) {
      composer.use(middleware)
    }
    
    // Add error handler if provided
    if (errorHandler) {
      composer.catch(errorHandler)
    }
    
    const result = await composer.execute(request)
    
    // Return null if NextResponse.next() was returned (continue processing)
    if (result.status === 200 && !result.body) {
      return null
    }
    
    return result
  }
}

/**
 * Utility function to compose middleware with common patterns
 */
export function composeMiddleware(...middlewares: MiddlewareFunction[]): MiddlewareFunction {
  return async (request: NextRequest): Promise<NextResponse | null> => {
    for (const middleware of middlewares) {
      const result = await middleware(request)
      if (result instanceof NextResponse) {
        return result
      }
    }
    return null
  }
}

/**
 * Conditional middleware wrapper
 */
export function conditionalMiddleware(
  condition: (request: NextRequest) => boolean,
  middleware: MiddlewareFunction
): MiddlewareFunction {
  return async (request: NextRequest): Promise<NextResponse | null> => {
    if (condition(request)) {
      return await middleware(request)
    }
    return null
  }
}

/**
 * Method-specific middleware wrapper
 */
export function methodMiddleware(
  methods: string[],
  middleware: MiddlewareFunction
): MiddlewareFunction {
  return conditionalMiddleware(
    (request) => methods.includes(request.method),
    middleware
  )
}

/**
 * Path-specific middleware wrapper
 */
export function pathMiddleware(
  pathPattern: string | RegExp,
  middleware: MiddlewareFunction
): MiddlewareFunction {
  return conditionalMiddleware(
    (request) => {
      const url = new URL(request.url)
      const path = url.pathname
      
      if (typeof pathPattern === 'string') {
        return path.includes(pathPattern)
      }
      
      return pathPattern.test(path)
    },
    middleware
  )
}

/**
 * Skip middleware for specific conditions
 */
export function skipMiddleware(
  condition: (request: NextRequest) => boolean,
  middleware: MiddlewareFunction
): MiddlewareFunction {
  return conditionalMiddleware(
    (request) => !condition(request),
    middleware
  )
}

/**
 * Cache middleware results (useful for expensive operations)
 */
export function cacheMiddleware(
  middleware: MiddlewareFunction,
  keyGenerator: (request: NextRequest) => string,
  ttlMs: number = 60000 // 1 minute default
): MiddlewareFunction {
  const cache = new Map<string, { result: NextResponse | null; expires: number }>()
  
  return async (request: NextRequest): Promise<NextResponse | null> => {
    const key = keyGenerator(request)
    const now = Date.now()
    
    // Check cache
    const cached = cache.get(key)
    if (cached && cached.expires > now) {
      return cached.result
    }
    
    // Execute middleware
    const result = await middleware(request)
    
    // Cache result
    cache.set(key, {
      result,
      expires: now + ttlMs
    })
    
    // Cleanup expired entries
    for (const [cacheKey, cacheValue] of cache.entries()) {
      if (cacheValue.expires <= now) {
        cache.delete(cacheKey)
      }
    }
    
    return result
  }
}

/**
 * Retry middleware with exponential backoff
 */
export function retryMiddleware(
  middleware: MiddlewareFunction,
  maxRetries: number = 3,
  baseDelayMs: number = 1000
): MiddlewareFunction {
  return async (request: NextRequest): Promise<NextResponse | null> => {
    let lastError: unknown
    
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        return await middleware(request)
      } catch (error) {
        lastError = error
        
        if (attempt === maxRetries) {
          throw error
        }
        
        // Wait before retry with exponential backoff
        const delay = baseDelayMs * Math.pow(2, attempt)
        await new Promise(resolve => setTimeout(resolve, delay))
      }
    }
    
    throw lastError
  }
}

/**
 * Timeout middleware wrapper
 */
export function timeoutMiddleware(
  middleware: MiddlewareFunction,
  timeoutMs: number = 30000 // 30 seconds default
): MiddlewareFunction {
  return async (request: NextRequest): Promise<NextResponse | null> => {
    return Promise.race([
      middleware(request),
      new Promise<NextResponse>((_, reject) => {
        setTimeout(() => {
          reject(new Error(`Middleware timeout after ${timeoutMs}ms`))
        }, timeoutMs)
      })
    ])
  }
}