import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseAdminClient } from '@/lib/supabase'

interface HealthCheckResult {
  status: 'healthy' | 'warning' | 'error'
  checks: {
    dns_resolution: boolean
    ssl_certificate: boolean
    response_status: boolean
    response_time: number | null
  }
  errors: string[]
  recommendations: string[]
}

// GET /api/admin/organizations/[id]/health-check
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const supabase = createSupabaseAdminClient()
    
    // Get organization details
    const { data: organization, error } = await supabase
      .from('organizations')
      .select('subdomain, name')
      .eq('id', params.id)
      .single()
    
    if (error || !organization) {
      return NextResponse.json(
        { success: false, error: 'Organization not found' },
        { status: 404 }
      )
    }
    
    const subdomain = organization.subdomain
    const rootDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN || 'company.com'
    const fullDomain = `${subdomain}.${rootDomain}`
    const url = `https://${fullDomain}`
    
    const result: HealthCheckResult = {
      status: 'healthy',
      checks: {
        dns_resolution: false,
        ssl_certificate: false,
        response_status: false,
        response_time: null
      },
      errors: [],
      recommendations: []
    }
    
    try {
      // DNS Resolution Check
      const startTime = Date.now()
      
      // Use a HEAD request to minimize data transfer
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), 10000) // 10 second timeout
      
      const response = await fetch(url, {
        method: 'HEAD',
        signal: controller.signal,
        headers: {
          'User-Agent': 'Marketing-CMS-Health-Check/1.0'
        }
      })
      
      clearTimeout(timeoutId)
      const endTime = Date.now()
      result.checks.response_time = endTime - startTime
      
      // DNS resolved if we got any response
      result.checks.dns_resolution = true
      
      // SSL Certificate check (if we got here via HTTPS, SSL is working)
      if (url.startsWith('https://')) {
        result.checks.ssl_certificate = true
      }
      
      // Response status check
      if (response.ok) {
        result.checks.response_status = true
      } else {
        result.errors.push(`HTTP ${response.status}: ${response.statusText}`)
        if (response.status >= 500) {
          result.recommendations.push('Server error detected. Check application deployment.')
        } else if (response.status === 404) {
          result.recommendations.push('Domain may not be properly configured or deployed.')
        }
      }
      
      // Performance recommendations
      if (result.checks.response_time > 3000) {
        result.recommendations.push('Response time is slow (>3s). Consider optimizing server performance.')
      }
      
    } catch (error) {
      if (error instanceof Error) {
        if (error.name === 'AbortError') {
          result.errors.push('Request timeout (>10s)')
          result.recommendations.push('Check network connectivity and server responsiveness.')
        } else if (error.message.includes('ENOTFOUND')) {
          result.errors.push('DNS resolution failed')
          result.recommendations.push('Verify DNS records are correctly configured.')
        } else if (error.message.includes('CERT')) {
          result.errors.push('SSL certificate error')
          result.recommendations.push('Check SSL certificate configuration.')
        } else {
          result.errors.push(`Network error: ${error.message}`)
          result.recommendations.push('Check network connectivity and domain configuration.')
        }
      }
    }
    
    // Additional DNS checks using alternative methods
    if (!result.checks.dns_resolution) {
      try {
        // Try to resolve using a different approach
        const dnsResponse = await fetch(`https://dns.google/resolve?name=${fullDomain}&type=A`)
        const dnsData = await dnsResponse.json()
        
        if (dnsData.Answer && dnsData.Answer.length > 0) {
          result.checks.dns_resolution = true
          result.recommendations.push('DNS records exist but website may not be responding.')
        } else {
          result.recommendations.push('No DNS A records found. Configure DNS to point to your server.')
        }
      } catch {
        // DNS API failed, stick with original result
      }
    }
    
    // Determine overall status
    const errorCount = result.errors.length
    const checksPassedCount = Object.values(result.checks).filter(check => 
      typeof check === 'boolean' ? check : check !== null
    ).length
    
    if (errorCount === 0 && checksPassedCount >= 3) {
      result.status = 'healthy'
    } else if (errorCount > 0 && checksPassedCount >= 2) {
      result.status = 'warning'
    } else {
      result.status = 'error'
    }
    
    // Create audit log for health check
    await supabase
      .from('audit_logs')
      .insert([{
        action: 'HEALTH_CHECK',
        entity: 'organization',
        entity_id: params.id,
        details: {
          subdomain,
          status: result.status,
          response_time: result.checks.response_time,
          errors: result.errors
        }
      }])
    
    return NextResponse.json({
      success: true,
      data: {
        organization: {
          id: params.id,
          name: organization.name,
          subdomain,
          url
        },
        health: result,
        checked_at: new Date().toISOString()
      }
    })
    
  } catch (error) {
    console.error('Health check error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}"