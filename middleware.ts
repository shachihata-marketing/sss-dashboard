import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseAdminClient } from '@/lib/supabase'
import { securityMiddleware, applySecurityHeaders } from '@/lib/security'

// Configuration for subdomain routing
const MAIN_DOMAIN = process.env.NEXT_PUBLIC_MAIN_DOMAIN || 'localhost:3000'
const ADMIN_SUBDOMAIN = 'admin'
const API_PREFIX = '/api'

// Extract subdomain from hostname
function extractSubdomain(hostname: string): string | null {
  const parts = hostname.split('.')
  
  // For localhost development (e.g., admin.localhost:3000)
  if (hostname.includes('localhost')) {
    const localhostParts = hostname.split('.')
    if (localhostParts.length >= 2 && localhostParts[0] !== 'localhost') {
      return localhostParts[0]
    }
    return null
  }
  
  // For production domains (e.g., acme.company.com)
  if (parts.length >= 3) {
    return parts[0]
  }
  
  return null
}

// Check if organization exists by subdomain
async function getOrganizationBySubdomain(subdomain: string) {
  try {
    const supabase = createSupabaseAdminClient()
    
    const { data: organization, error } = await supabase
      .from('organizations')
      .select('id, name, subdomain, brand, options')
      .eq('subdomain', subdomain)
      .single()
    
    if (error || !organization) {
      return null
    }
    
    return organization
  } catch (error) {
    console.error('Error fetching organization:', error)
    return null
  }
}

export async function middleware(request: NextRequest) {
  const { pathname, hostname } = request.nextUrl
  const subdomain = extractSubdomain(hostname)
  
  // Apply security middleware first
  const securityResponse = await securityMiddleware(request)
  if (securityResponse) {
    return applySecurityHeaders(securityResponse)
  }
  
  // Skip middleware for API routes, static files, and Next.js internals
  if (
    pathname.startsWith(API_PREFIX) ||
    pathname.startsWith('/_next') ||
    pathname.startsWith('/favicon.ico') ||
    pathname.includes('.')
  ) {
    const response = NextResponse.next()
    return applySecurityHeaders(response)
  }
  
  // Handle admin subdomain
  if (subdomain === ADMIN_SUBDOMAIN) {
    // Rewrite to admin routes
    if (!pathname.startsWith('/admin')) {
      const url = request.nextUrl.clone()
      url.pathname = `/admin${pathname}`
      return NextResponse.rewrite(url)
    }
    return NextResponse.next()
  }
  
  // Handle organization subdomains
  if (subdomain) {
    // Get organization data
    const organization = await getOrganizationBySubdomain(subdomain)
    
    if (!organization) {
      // Organization not found - show 404
      const url = request.nextUrl.clone()
      url.pathname = '/404'
      return NextResponse.rewrite(url)
    }
    
    // Create response with organization context
    const response = NextResponse.next()
    
    // Set organization context headers for the application
    response.headers.set('x-organization-id', organization.id)
    response.headers.set('x-organization-subdomain', organization.subdomain)
    response.headers.set('x-organization-name', organization.name)
    response.headers.set('x-organization-brand', JSON.stringify(organization.brand))
    response.headers.set('x-organization-options', JSON.stringify(organization.options))
    
    // Rewrite to tenant-specific routes
    const url = request.nextUrl.clone()
    
    // Handle root path - redirect to main page or campaign
    if (pathname === '/') {
      url.pathname = '/site'
      return NextResponse.rewrite(url)
    }
    
    // Handle campaign routes
    if (pathname.startsWith('/campaign/')) {
      url.pathname = `/site${pathname}`
      return NextResponse.rewrite(url)
    }
    
    // Handle page routes
    if (!pathname.startsWith('/site')) {
      url.pathname = `/site${pathname}`
      return NextResponse.rewrite(url)
    }
    
    return NextResponse.rewrite(url, {
      headers: response.headers
    })
  }
  
  // Main domain without subdomain - redirect to admin or landing page
  if (hostname === MAIN_DOMAIN || hostname.startsWith('www.')) {
    if (pathname === '/') {
      const url = request.nextUrl.clone()
      url.hostname = `${ADMIN_SUBDOMAIN}.${MAIN_DOMAIN}`
      url.pathname = '/admin'
      const redirectResponse = NextResponse.redirect(url)
      return applySecurityHeaders(redirectResponse)
    }
  }
  
  const finalResponse = NextResponse.next()
  return applySecurityHeaders(finalResponse)
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api (API routes)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public folder files
     */
    '/((?!api|_next/static|_next/image|favicon.ico|public).*)',
  ],
}