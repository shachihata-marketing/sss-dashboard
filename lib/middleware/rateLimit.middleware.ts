import { NextRequest, NextResponse } from 'next/server'
import { RateLimitExceededError } from '@/lib/errors/app-error'

interface RateLimitConfig {
  windowMs: number // Time window in milliseconds
  maxRequests: number // Maximum requests per window
  keyGenerator?: (request: NextRequest) => string // Custom key generator
  skipSuccessfulRequests?: boolean
  skipFailedRequests?: boolean
  message?: string
}

interface RateLimitEntry {
  count: number
  resetTime: number
  blocked?: boolean
}

// In-memory store (in production, use Redis or similar)
const rateLimitStore = new Map<string, RateLimitEntry>()

/**
 * Rate limiting middleware
 */
export async function rateLimitMiddleware(
  request: NextRequest,
  config: RateLimitConfig
): Promise<NextResponse | null> {
  const {
    windowMs,
    maxRequests,
    keyGenerator,
    skipSuccessfulRequests = false,
    skipFailedRequests = false,
    message = 'Too many requests'
  } = config

  try {
    // Generate rate limit key
    const key = keyGenerator ? keyGenerator(request) : getDefaultKey(request)
    const now = Date.now()

    // Clean up expired entries
    cleanupExpiredEntries(now)

    // Get or create rate limit entry
    let entry = rateLimitStore.get(key)
    
    if (!entry || now >= entry.resetTime) {
      // Create new window
      entry = {
        count: 0,
        resetTime: now + windowMs,
        blocked: false
      }
      rateLimitStore.set(key, entry)
    }

    // Check if already blocked
    if (entry.blocked && now < entry.resetTime) {
      throw new RateLimitExceededError(message)
    }

    // Increment request count
    entry.count++

    // Check if limit exceeded
    if (entry.count > maxRequests) {
      entry.blocked = true
      rateLimitStore.set(key, entry)
      
      const resetTime = new Date(entry.resetTime).toISOString()
      const response = NextResponse.json(
        {
          success: false,
          error: message,
          code: 'RATE_LIMIT_EXCEEDED',
          details: {
            limit: maxRequests,
            window: windowMs,
            resetTime
          }
        },
        { status: 429 }
      )

      // Add rate limit headers
      response.headers.set('X-RateLimit-Limit', maxRequests.toString())
      response.headers.set('X-RateLimit-Remaining', '0')
      response.headers.set('X-RateLimit-Reset', entry.resetTime.toString())
      response.headers.set('Retry-After', Math.ceil((entry.resetTime - now) / 1000).toString())

      return response
    }

    // Add rate limit headers to response
    const response = NextResponse.next()
    response.headers.set('X-RateLimit-Limit', maxRequests.toString())
    response.headers.set('X-RateLimit-Remaining', (maxRequests - entry.count).toString())
    response.headers.set('X-RateLimit-Reset', entry.resetTime.toString())

    return null // Continue to next middleware

  } catch (error) {
    if (error instanceof RateLimitExceededError) {
      const response = NextResponse.json(
        {
          success: false,
          error: error.message,
          code: error.code
        },
        { status: error.statusCode }
      )
      
      response.headers.set('Retry-After', '60') // Default retry after 60 seconds
      return response
    }

    // Don't block on rate limit errors
    return null
  }
}

/**
 * Default key generator based on IP and user agent
 */
function getDefaultKey(request: NextRequest): string {
  const ip = request.ip || 
    request.headers.get('x-forwarded-for')?.split(',')[0] || 
    request.headers.get('x-real-ip') || 
    'unknown'
  
  const userAgent = request.headers.get('user-agent') || 'unknown'
  const authHeader = request.headers.get('x-auth-context')
  
  // If authenticated, use user ID, otherwise use IP + user agent
  if (authHeader) {
    try {
      const auth = JSON.parse(authHeader)
      return `auth:${auth.userId}`
    } catch {
      // Fall through to IP-based key
    }
  }
  
  return `ip:${ip}:${userAgent.substring(0, 50)}`
}

/**
 * Clean up expired rate limit entries
 */
function cleanupExpiredEntries(now: number): void {
  for (const [key, entry] of rateLimitStore.entries()) {
    if (now >= entry.resetTime) {
      rateLimitStore.delete(key)
    }
  }
}

/**
 * Preset rate limit configurations
 */
export const RateLimitPresets = {
  // Very strict for auth endpoints
  AUTH: {
    windowMs: 15 * 60 * 1000, // 15 minutes
    maxRequests: 5,
    message: 'Too many authentication attempts'
  },
  
  // Strict for admin operations
  ADMIN: {
    windowMs: 60 * 1000, // 1 minute
    maxRequests: 30,
    message: 'Too many admin requests'
  },
  
  // Moderate for API operations
  API: {
    windowMs: 60 * 1000, // 1 minute
    maxRequests: 100,
    message: 'Too many API requests'
  },
  
  // Lenient for public endpoints
  PUBLIC: {
    windowMs: 60 * 1000, // 1 minute
    maxRequests: 200,
    message: 'Too many requests'
  },
  
  // Very strict for file uploads
  UPLOAD: {
    windowMs: 60 * 1000, // 1 minute
    maxRequests: 10,
    message: 'Too many upload requests'
  }
} as const

/**
 * Rate limit by user ID
 */
export function rateLimitByUser(config: Omit<RateLimitConfig, 'keyGenerator'>) {
  return (request: NextRequest) => rateLimitMiddleware(request, {
    ...config,
    keyGenerator: (req) => {
      const authHeader = req.headers.get('x-auth-context')
      if (authHeader) {
        try {
          const auth = JSON.parse(authHeader)
          return `user:${auth.userId}`
        } catch {
          // Fall through to default
        }
      }
      return getDefaultKey(req)
    }
  })
}

/**
 * Rate limit by IP address
 */
export function rateLimitByIP(config: Omit<RateLimitConfig, 'keyGenerator'>) {
  return (request: NextRequest) => rateLimitMiddleware(request, {
    ...config,
    keyGenerator: (req) => {
      const ip = req.ip || 
        req.headers.get('x-forwarded-for')?.split(',')[0] || 
        req.headers.get('x-real-ip') || 
        'unknown'
      return `ip:${ip}`
    }
  })
}

/**
 * Rate limit by organization
 */
export function rateLimitByOrganization(config: Omit<RateLimitConfig, 'keyGenerator'>) {
  return (request: NextRequest) => rateLimitMiddleware(request, {
    ...config,
    keyGenerator: (req) => {
      const orgHeader = req.headers.get('x-org-context')
      if (orgHeader) {
        try {
          const org = JSON.parse(orgHeader)
          return `org:${org.organizationId}`
        } catch {
          // Fall through to default
        }
      }
      return getDefaultKey(req)
    }
  })
}