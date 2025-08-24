import { NextRequest, NextResponse } from 'next/server'
import { logSecurityEvent, logAuditEvent } from '@/lib/audit'

// Security configuration
const SECURITY_CONFIG = {
  rateLimit: {
    windowMs: 15 * 60 * 1000, // 15 minutes
    maxRequests: 100, // per window
    maxAuthAttempts: 5, // per window for auth endpoints
    maxUploadRequests: 20 // per window for upload endpoints
  },
  contentSecurityPolicy: {
    // Allow self, data URLs for images, and specific external domains
    defaultSrc: ["'self'"],
    scriptSrc: [
      "'self'",
      "'unsafe-inline'", // Required for Next.js
      "'unsafe-eval'", // Required for development
      "*.vercel.app",
      "*.nextjs.org"
    ],
    styleSrc: [
      "'self'",
      "'unsafe-inline'", // Required for CSS-in-JS
      "fonts.googleapis.com"
    ],
    imgSrc: [
      "'self'",
      "data:",
      "blob:",
      "*.supabase.co", // Supabase storage
      "*.githubusercontent.com",
      "*.unsplash.com",
      "*.pexels.com"
    ],
    fontSrc: [
      "'self'",
      "fonts.googleapis.com",
      "fonts.gstatic.com"
    ],
    connectSrc: [
      "'self'",
      "*.supabase.co", // Supabase API
      "vitals.vercel-insights.com",
      "wss:", // WebSocket connections
      "https:" // HTTPS connections for fp_db_url
    ],
    mediaSrc: [
      "'self'",
      "*.supabase.co",
      "data:",
      "blob:"
    ],
    objectSrc: ["'none'"],
    frameSrc: ["'none'"],
    upgradeInsecureRequests: true
  },
  allowedHosts: [
    'localhost',
    '.vercel.app',
    '.company.com', // Production domain
    process.env.NEXT_PUBLIC_MAIN_DOMAIN?.replace(/:\d+$/, '') // Remove port if present
  ].filter(Boolean),
  blockedUserAgents: [
    /bot/i,
    /crawler/i,
    /scraper/i,
    /spider/i
  ] // Can be configured to allow specific bots
}

// Rate limiting store (in production, use Redis or similar)
const rateLimitStore = new Map<string, { count: number; resetTime: number }>()

/**
 * Generate Content Security Policy header value
 */
function generateCSPHeader(): string {
  const { contentSecurityPolicy } = SECURITY_CONFIG
  
  const directives = Object.entries(contentSecurityPolicy).map(([key, values]) => {
    if (key === 'upgradeInsecureRequests') {
      return values ? 'upgrade-insecure-requests' : null
    }
    
    const directiveName = key.replace(/([A-Z])/g, '-$1').toLowerCase()
    const directiveValues = Array.isArray(values) ? values.join(' ') : values
    
    return `${directiveName} ${directiveValues}`
  }).filter(Boolean)
  
  return directives.join('; ')
}

/**
 * Check rate limiting for an IP/endpoint combination
 */
function checkRateLimit(ip: string, endpoint: string): { allowed: boolean; remaining: number } {
  const key = `${ip}:${endpoint}`
  const now = Date.now()
  const { windowMs, maxRequests, maxAuthAttempts, maxUploadRequests } = SECURITY_CONFIG.rateLimit
  
  // Determine max requests based on endpoint type
  let maxRequestsForEndpoint = maxRequests
  if (endpoint.includes('/auth/')) {
    maxRequestsForEndpoint = maxAuthAttempts
  } else if (endpoint.includes('/upload')) {
    maxRequestsForEndpoint = maxUploadRequests
  }
  
  const record = rateLimitStore.get(key)
  
  if (!record || now > record.resetTime) {
    // Reset or create new record
    rateLimitStore.set(key, {
      count: 1,
      resetTime: now + windowMs
    })
    return { allowed: true, remaining: maxRequestsForEndpoint - 1 }
  }
  
  if (record.count >= maxRequestsForEndpoint) {
    return { allowed: false, remaining: 0 }
  }
  
  record.count++
  rateLimitStore.set(key, record)
  
  return { allowed: true, remaining: maxRequestsForEndpoint - record.count }
}

/**
 * Validate request host
 */
function validateHost(host: string): boolean {
  if (!host) return false
  
  // Remove port for comparison
  const hostWithoutPort = host.replace(/:\d+$/, '')
  
  return SECURITY_CONFIG.allowedHosts.some(allowedHost => {
    if (allowedHost === 'localhost') {
      return hostWithoutPort === 'localhost' || host.startsWith('localhost:')
    }
    if (allowedHost.startsWith('.')) {
      return hostWithoutPort.endsWith(allowedHost) || hostWithoutPort === allowedHost.slice(1)
    }
    return hostWithoutPort === allowedHost
  })
}

/**
 * Check if user agent is blocked
 */
function isBlockedUserAgent(userAgent: string): boolean {
  if (!userAgent) return false
  
  return SECURITY_CONFIG.blockedUserAgents.some(pattern => pattern.test(userAgent))
}

/**
 * Get client IP address from request
 */
function getClientIP(request: NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-for')
  const realIP = request.headers.get('x-real-ip')
  const remoteAddr = request.headers.get('remote-addr')
  
  if (forwarded) {
    return forwarded.split(',')[0].trim()
  }
  
  return realIP || remoteAddr || 'unknown'
}

/**
 * Main security middleware
 */
export async function securityMiddleware(request: NextRequest): Promise<NextResponse | null> {
  const { pathname, hostname } = request.nextUrl
  const userAgent = request.headers.get('user-agent') || ''
  const ip = getClientIP(request)
  
  try {
    // 1. Host validation
    if (!validateHost(hostname)) {
      await logSecurityEvent('SECURITY_BREACH_ATTEMPT', {
        attempted_action: 'invalid_host_access',
        blocked_reason: `Invalid host: ${hostname}`,
        endpoint: pathname
      }, 'high')
      
      return new NextResponse('Forbidden', { 
        status: 403,
        headers: {
          'X-Content-Type-Options': 'nosniff',
          'X-Frame-Options': 'DENY',
          'X-XSS-Protection': '1; mode=block'
        }
      })
    }
    
    // 2. User agent blocking (for non-legitimate bots)
    if (isBlockedUserAgent(userAgent) && !pathname.startsWith('/api/public/')) {
      await logSecurityEvent('SECURITY_BREACH_ATTEMPT', {
        attempted_action: 'blocked_user_agent',
        blocked_reason: `Blocked user agent: ${userAgent}`,
        endpoint: pathname
      }, 'medium')
      
      return new NextResponse('Forbidden', { status: 403 })
    }
    
    // 3. Rate limiting (skip for static assets)
    if (!pathname.startsWith('/_next/') && !pathname.includes('.')) {
      const rateLimitResult = checkRateLimit(ip, pathname)
      
      if (!rateLimitResult.allowed) {
        await logSecurityEvent('RATE_LIMIT_EXCEEDED', {
          endpoint: pathname,
          ip_address: ip,
          user_agent: userAgent
        }, 'medium')
        
        return new NextResponse('Too Many Requests', {
          status: 429,
          headers: {
            'Retry-After': '900', // 15 minutes
            'X-RateLimit-Limit': SECURITY_CONFIG.rateLimit.maxRequests.toString(),
            'X-RateLimit-Remaining': '0'
          }
        })
      }
      
      // Add rate limit headers to response
      request.headers.set('x-ratelimit-remaining', rateLimitResult.remaining.toString())
    }
    
    // 4. API security checks
    if (pathname.startsWith('/api/')) {
      // Check for suspicious patterns in API requests
      const suspiciousPatterns = [
        /\/\.{2,}/, // Path traversal
        /[<>\"'%;()&+]/, // XSS/Injection attempts
        /union.*select/i, // SQL injection
        /script/i // Script injection
      ]
      
      for (const pattern of suspiciousPatterns) {
        if (pattern.test(pathname) || pattern.test(request.url)) {
          await logSecurityEvent('SECURITY_BREACH_ATTEMPT', {
            attempted_action: 'suspicious_api_request',
            blocked_reason: `Suspicious pattern detected: ${pattern}`,
            endpoint: pathname
          }, 'high')
          
          return new NextResponse('Bad Request', { status: 400 })
        }
      }
      
      // Admin API additional security
      if (pathname.startsWith('/api/admin/')) {
        // TODO: Add authentication check here when auth is implemented
        // const authResult = await validateAuthToken(request)
        // if (!authResult.valid) {
        //   await logSecurityEvent('INVALID_TOKEN', {
        //     token_type: 'admin_api',
        //     endpoint: pathname
        //   })
        //   return new NextResponse('Unauthorized', { status: 401 })
        // }
      }
    }
    
    return null // Continue with request
    
  } catch (error) {
    console.error('Security middleware error:', error)
    
    await logAuditEvent({
      action: 'SECURITY_BREACH_ATTEMPT',
      entity: 'system',
      details: {
        error: error instanceof Error ? error.message : 'Unknown error',
        endpoint: pathname,
        ip_address: ip
      },
      severity: 'critical',
      success: false
    })
    
    // Return generic error to avoid information disclosure
    return new NextResponse('Internal Server Error', { status: 500 })
  }
}

/**
 * Apply security headers to response
 */
export function applySecurityHeaders(response: NextResponse): NextResponse {
  const headers = {
    // Content Security Policy
    'Content-Security-Policy': generateCSPHeader(),
    
    // Prevent MIME type sniffing
    'X-Content-Type-Options': 'nosniff',
    
    // Prevent clickjacking
    'X-Frame-Options': 'DENY',
    
    // XSS Protection (legacy, but still useful)
    'X-XSS-Protection': '1; mode=block',
    
    // Force HTTPS
    'Strict-Transport-Security': 'max-age=31536000; includeSubDomains; preload',
    
    // Referrer Policy
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    
    // Permissions Policy (formerly Feature Policy)
    'Permissions-Policy': [
      'geolocation=(self)',
      'microphone=(self)', // Required for EFP2Kit
      'camera=()',
      'payment=()',
      'usb=()',
      'magnetometer=()',
      'accelerometer=()',
      'gyroscope=()'
    ].join(', ')
  }
  
  Object.entries(headers).forEach(([key, value]) => {
    response.headers.set(key, value)
  })
  
  return response
}

/**
 * Clean up expired rate limit entries
 */
export function cleanupRateLimitStore(): void {
  const now = Date.now()
  const expiredKeys: string[] = []
  
  for (const [key, record] of rateLimitStore.entries()) {
    if (now > record.resetTime) {
      expiredKeys.push(key)
    }
  }
  
  expiredKeys.forEach(key => rateLimitStore.delete(key))
}

// Clean up rate limit store every 5 minutes
setInterval(cleanupRateLimitStore, 5 * 60 * 1000)

/**
 * Validate fp_db_url domain against allowlist
 */
export function validateFpDbUrlDomain(url: string): { valid: boolean; error?: string } {
  try {
    const parsedUrl = new URL(url)
    
    // Must be HTTPS
    if (parsedUrl.protocol !== 'https:') {
      return { valid: false, error: 'fp_db_url must use HTTPS protocol' }
    }
    
    // Must end with /packed.db
    if (!parsedUrl.pathname.endsWith('/packed.db')) {
      return { valid: false, error: 'fp_db_url must end with /packed.db' }
    }
    
    // Domain allowlist (configurable)
    const allowedDomains = [
      'cdn.example.com',
      's3.amazonaws.com',
      'storage.googleapis.com',
      'blob.core.windows.net',
      // Add more trusted domains as needed
    ]
    
    // Allow any domain in development
    if (process.env.NODE_ENV === 'development') {
      return { valid: true }
    }
    
    const isAllowed = allowedDomains.some(domain => 
      parsedUrl.hostname === domain || 
      parsedUrl.hostname.endsWith(`.${domain}`)
    )
    
    if (!isAllowed) {
      return { 
        valid: false, 
        error: `Domain ${parsedUrl.hostname} is not in the allowlist for fp_db_url` 
      }
    }
    
    return { valid: true }
    
  } catch (error) {
    return { valid: false, error: 'Invalid URL format' }
  }
}

/**
 * Security headers for API responses
 */
export function getAPISecurityHeaders(): Record<string, string> {
  return {
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'X-XSS-Protection': '1; mode=block',
    'Cache-Control': 'no-store, no-cache, must-revalidate, private',
    'Pragma': 'no-cache',
    'Expires': '0'
  }
}