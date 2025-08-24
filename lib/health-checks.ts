import { createSupabaseAdminClient } from '@/lib/supabase'
import { validateFpDbUrlDomain } from '@/lib/security'
import { logAuditEvent } from '@/lib/audit'

export interface HealthCheckResult {
  url: string
  status: 'HEALTHY' | 'WARNING' | 'CRITICAL' | 'UNKNOWN'
  checks: {
    accessibility: HealthCheck
    domain_validation: HealthCheck
    response_time: HealthCheck
    file_size: HealthCheck
    content_type: HealthCheck
  }
  overall_score: number
  last_checked: string
  next_check: string
}

export interface HealthCheck {
  status: 'PASS' | 'FAIL' | 'WARNING'
  value?: any
  message: string
  timestamp: string
}

export interface CampaignHealthSummary {
  campaign_id: string
  campaign_title: string
  campaign_slug: string
  fp_db_url: string
  health_status: 'HEALTHY' | 'WARNING' | 'CRITICAL' | 'UNKNOWN'
  last_checked: string
  issues: string[]
}

/**
 * Perform comprehensive health check on a fp_db_url
 */
export async function performHealthCheck(url: string): Promise<HealthCheckResult> {
  const timestamp = new Date().toISOString()
  const checks: HealthCheckResult['checks'] = {
    accessibility: {
      status: 'FAIL',
      message: 'Not checked',
      timestamp
    },
    domain_validation: {
      status: 'FAIL',
      message: 'Not checked',
      timestamp
    },
    response_time: {
      status: 'FAIL',
      message: 'Not checked',
      timestamp
    },
    file_size: {
      status: 'FAIL',
      message: 'Not checked',
      timestamp
    },
    content_type: {
      status: 'FAIL',
      message: 'Not checked',
      timestamp
    }
  }

  try {
    // Check 1: Domain validation
    const domainValidation = validateFpDbUrlDomain(url)
    checks.domain_validation = {
      status: domainValidation.valid ? 'PASS' : 'FAIL',
      message: domainValidation.valid ? 'Domain is in allowlist' : (domainValidation.error || 'Domain not allowed'),
      timestamp
    }

    // Check 2: Accessibility and response time
    const startTime = Date.now()
    try {
      const response = await fetch(url, {
        method: 'HEAD',
        signal: AbortSignal.timeout(10000) // 10 second timeout
      })

      const responseTime = Date.now() - startTime
      
      // Accessibility check
      checks.accessibility = {
        status: response.ok ? 'PASS' : 'FAIL',
        value: response.status,
        message: response.ok ? 'URL is accessible' : `HTTP ${response.status}: ${response.statusText}`,
        timestamp
      }

      // Response time check
      checks.response_time = {
        status: responseTime < 5000 ? 'PASS' : responseTime < 10000 ? 'WARNING' : 'FAIL',
        value: responseTime,
        message: `Response time: ${responseTime}ms`,
        timestamp
      }

      // Check 3: Content type
      const contentType = response.headers.get('content-type') || ''
      const isValidContentType = contentType.includes('application/octet-stream') || 
                                contentType.includes('application/x-sqlite3') ||
                                contentType.includes('application/vnd.sqlite3') ||
                                contentType === '' // Some servers don't set content-type for .db files

      checks.content_type = {
        status: isValidContentType ? 'PASS' : 'WARNING',
        value: contentType,
        message: isValidContentType ? 'Content type is valid for database file' : `Unexpected content type: ${contentType}`,
        timestamp
      }

      // Check 4: File size (if response includes content-length)
      const contentLength = response.headers.get('content-length')
      if (contentLength) {
        const sizeBytes = parseInt(contentLength)
        const sizeMB = sizeBytes / (1024 * 1024)
        
        checks.file_size = {
          status: sizeMB > 0.1 && sizeMB < 100 ? 'PASS' : sizeMB <= 0.1 ? 'WARNING' : 'FAIL',
          value: sizeMB,
          message: `File size: ${sizeMB.toFixed(2)} MB`,
          timestamp
        }
      } else {
        checks.file_size = {
          status: 'WARNING',
          message: 'File size could not be determined (no Content-Length header)',
          timestamp
        }
      }

    } catch (fetchError) {
      const responseTime = Date.now() - startTime
      
      checks.accessibility = {
        status: 'FAIL',
        message: `Request failed: ${fetchError instanceof Error ? fetchError.message : 'Unknown error'}`,
        timestamp
      }

      checks.response_time = {
        status: 'FAIL',
        value: responseTime,
        message: `Request timed out or failed after ${responseTime}ms`,
        timestamp
      }
    }

  } catch (error) {
    console.error('Health check error:', error)
  }

  // Calculate overall score and status
  const checkResults = Object.values(checks)
  const passCount = checkResults.filter(c => c.status === 'PASS').length
  const warningCount = checkResults.filter(c => c.status === 'WARNING').length
  const failCount = checkResults.filter(c => c.status === 'FAIL').length

  const overallScore = Math.round((passCount * 100 + warningCount * 50) / checkResults.length)
  
  let status: HealthCheckResult['status'] = 'UNKNOWN'
  if (failCount === 0 && warningCount === 0) {
    status = 'HEALTHY'
  } else if (failCount === 0 && warningCount > 0) {
    status = 'WARNING'
  } else if (checks.accessibility.status === 'FAIL' || checks.domain_validation.status === 'FAIL') {
    status = 'CRITICAL'
  } else {
    status = 'WARNING'
  }

  return {
    url,
    status,
    checks,
    overall_score: overallScore,
    last_checked: timestamp,
    next_check: new Date(Date.now() + 15 * 60 * 1000).toISOString() // Next check in 15 minutes
  }
}

/**
 * Check health of all fp_db_urls for an organization
 */
export async function checkOrganizationUrls(organizationId: string): Promise<CampaignHealthSummary[]> {
  const supabase = createSupabaseAdminClient()

  try {
    // Get all campaigns with fp_db_url for this organization
    const { data: campaigns, error } = await supabase
      .from('campaigns')
      .select('id, title, slug, fp_db_url, status')
      .eq('organization_id', organizationId)
      .not('fp_db_url', 'is', null)

    if (error) {
      console.error('Error fetching campaigns:', error)
      return []
    }

    const healthSummaries: CampaignHealthSummary[] = []

    // Check each campaign's fp_db_url
    for (const campaign of campaigns || []) {
      try {
        const healthResult = await performHealthCheck(campaign.fp_db_url)
        
        const issues: string[] = []
        Object.entries(healthResult.checks).forEach(([checkName, check]) => {
          if (check.status === 'FAIL') {
            issues.push(`${checkName}: ${check.message}`)
          } else if (check.status === 'WARNING') {
            issues.push(`${checkName}: ${check.message}`)
          }
        })

        healthSummaries.push({
          campaign_id: campaign.id,
          campaign_title: campaign.title,
          campaign_slug: campaign.slug,
          fp_db_url: campaign.fp_db_url,
          health_status: healthResult.status,
          last_checked: healthResult.last_checked,
          issues
        })

      } catch (error) {
        console.error(`Error checking health for campaign ${campaign.id}:`, error)
        
        healthSummaries.push({
          campaign_id: campaign.id,
          campaign_title: campaign.title,
          campaign_slug: campaign.slug,
          fp_db_url: campaign.fp_db_url,
          health_status: 'UNKNOWN',
          last_checked: new Date().toISOString(),
          issues: ['Health check failed to execute']
        })
      }
    }

    return healthSummaries

  } catch (error) {
    console.error('Error in checkOrganizationUrls:', error)
    return []
  }
}

/**
 * Store health check results in database
 */
export async function storeHealthCheckResult(
  campaignId: string, 
  healthResult: HealthCheckResult
): Promise<void> {
  const supabase = createSupabaseAdminClient()

  try {
    // Store or update health check record
    const { error } = await supabase
      .from('health_checks')
      .upsert([{
        campaign_id: campaignId,
        url: healthResult.url,
        status: healthResult.status,
        checks: healthResult.checks,
        overall_score: healthResult.overall_score,
        checked_at: healthResult.last_checked,
        next_check_at: healthResult.next_check
      }], {
        onConflict: 'campaign_id'
      })

    if (error) {
      console.error('Error storing health check result:', error)
    }

  } catch (error) {
    console.error('Error in storeHealthCheckResult:', error)
  }
}

/**
 * Get stored health check results for organization
 */
export async function getStoredHealthChecks(organizationId: string): Promise<any[]> {
  const supabase = createSupabaseAdminClient()

  try {
    const { data: healthChecks, error } = await supabase
      .from('health_checks')
      .select(`
        *,
        campaigns!inner (
          organization_id,
          title,
          slug
        )
      `)
      .eq('campaigns.organization_id', organizationId)
      .order('checked_at', { ascending: false })

    if (error) {
      console.error('Error fetching stored health checks:', error)
      return []
    }

    return healthChecks || []

  } catch (error) {
    console.error('Error in getStoredHealthChecks:', error)
    return []
  }
}

/**
 * Run scheduled health checks for all organizations
 */
export async function runScheduledHealthChecks(): Promise<void> {
  const supabase = createSupabaseAdminClient()

  try {
    console.log('Starting scheduled health checks...')

    // Get all campaigns that need health checks
    const { data: campaigns, error } = await supabase
      .from('campaigns')
      .select(`
        id,
        title,
        fp_db_url,
        organization_id,
        organizations (
          name
        )
      `)
      .not('fp_db_url', 'is', null)
      .eq('status', 'published')

    if (error) {
      console.error('Error fetching campaigns for health checks:', error)
      return
    }

    let checkedCount = 0
    let failedCount = 0

    for (const campaign of campaigns || []) {
      try {
        console.log(`Checking health for campaign: ${campaign.title}`)
        
        const healthResult = await performHealthCheck(campaign.fp_db_url)
        await storeHealthCheckResult(campaign.id, healthResult)
        
        // Log critical issues
        if (healthResult.status === 'CRITICAL') {
          await logAuditEvent({
            action: 'HEALTH_CHECK_CRITICAL',
            entity: 'campaign',
            entity_id: campaign.id,
            details: {
              organization_id: campaign.organization_id,
              url: campaign.fp_db_url,
              status: healthResult.status,
              score: healthResult.overall_score,
              issues: Object.entries(healthResult.checks)
                .filter(([_, check]) => check.status === 'FAIL')
                .map(([name, check]) => `${name}: ${check.message}`)
            }
          })

          failedCount++
        }

        checkedCount++

        // Add small delay to avoid overwhelming servers
        await new Promise(resolve => setTimeout(resolve, 1000))

      } catch (error) {
        console.error(`Error checking campaign ${campaign.id}:`, error)
        failedCount++
      }
    }

    console.log(`Health check completed: ${checkedCount} checked, ${failedCount} failed`)

    // Log overall health check completion
    await logAuditEvent({
      action: 'HEALTH_CHECK_BATCH',
      entity: 'system',
      entity_id: 'health_check_service',
      details: {
        campaigns_checked: checkedCount,
        campaigns_failed: failedCount,
        success_rate: checkedCount > 0 ? ((checkedCount - failedCount) / checkedCount * 100).toFixed(1) + '%' : '0%'
      }
    })

  } catch (error) {
    console.error('Error in runScheduledHealthChecks:', error)
  }
}

/**
 * Get health check statistics for organization
 */
export async function getHealthCheckStats(organizationId: string): Promise<{
  total_campaigns: number
  healthy: number
  warning: number
  critical: number
  unknown: number
  last_check: string | null
}> {
  const supabase = createSupabaseAdminClient()

  try {
    const { data: stats, error } = await supabase
      .from('health_checks')
      .select(`
        status,
        checked_at,
        campaigns!inner (
          organization_id
        )
      `)
      .eq('campaigns.organization_id', organizationId)

    if (error) {
      console.error('Error fetching health check stats:', error)
      return {
        total_campaigns: 0,
        healthy: 0,
        warning: 0,
        critical: 0,
        unknown: 0,
        last_check: null
      }
    }

    const statusCounts = stats?.reduce((acc, check) => {
      acc[check.status.toLowerCase()] = (acc[check.status.toLowerCase()] || 0) + 1
      return acc
    }, {} as Record<string, number>) || {}

    const lastCheck = stats?.length > 0 
      ? stats.reduce((latest, check) => 
          new Date(check.checked_at) > new Date(latest) ? check.checked_at : latest, 
          stats[0].checked_at
        )
      : null

    return {
      total_campaigns: stats?.length || 0,
      healthy: statusCounts.healthy || 0,
      warning: statusCounts.warning || 0,
      critical: statusCounts.critical || 0,
      unknown: statusCounts.unknown || 0,
      last_check: lastCheck
    }

  } catch (error) {
    console.error('Error in getHealthCheckStats:', error)
    return {
      total_campaigns: 0,
      healthy: 0,
      warning: 0,
      critical: 0,
      unknown: 0,
      last_check: null
    }
  }
}