import { createSupabaseAdminClient } from '@/lib/supabase'
import { headers } from 'next/headers'

export type AuditAction = 
  // Organization actions
  | 'ORG_CREATE' | 'ORG_UPDATE' | 'ORG_DELETE' | 'ORG_SUBDOMAIN_CHANGE'
  // Campaign actions
  | 'CAMP_CREATE' | 'CAMP_UPDATE' | 'CAMP_DELETE' | 'CAMP_PUBLISH' | 'CAMP_UNPUBLISH'
  // Page actions
  | 'PAGE_CREATE' | 'PAGE_UPDATE' | 'PAGE_DELETE' | 'PAGE_PUBLISH' | 'PAGE_UNPUBLISH'
  // Checkpoint actions
  | 'CHECKPOINT_CREATE' | 'CHECKPOINT_UPDATE' | 'CHECKPOINT_DELETE' | 'CHECKPOINT_REORDER'
  // Reward actions
  | 'COUPON_CREATE' | 'COUPON_UPDATE' | 'COUPON_DELETE' | 'COUPON_REDEEM'
  | 'ROULETTE_CREATE' | 'ROULETTE_UPDATE' | 'ROULETTE_DELETE' | 'ROULETTE_SPIN'
  // User actions
  | 'USER_STAMP_COLLECT' | 'USER_CAMPAIGN_COMPLETE' | 'USER_REWARD_CLAIM'
  // Authentication & Authorization
  | 'AUTH_LOGIN' | 'AUTH_LOGOUT' | 'AUTH_FAILED' | 'AUTH_ROLE_CHANGE'
  // Security actions
  | 'SECURITY_BREACH_ATTEMPT' | 'INVALID_TOKEN' | 'RATE_LIMIT_EXCEEDED'
  // System actions
  | 'ISR_REVALIDATE' | 'ISR_REVALIDATE_ORG' | 'PREVIEW_TOKEN_CREATE' | 'PREVIEW_TOKEN_USE'
  // File operations
  | 'FILE_UPLOAD' | 'FILE_DELETE' | 'FILE_ACCESS_DENIED'

export type AuditEntity = 
  | 'organization' | 'campaign' | 'page' | 'checkpoint' | 'coupon' | 'roulette_set' 
  | 'roulette_item' | 'user' | 'file' | 'system' | 'preview_token'

export interface AuditLogEntry {
  action: AuditAction
  entity: AuditEntity
  entity_id?: string
  user_id?: string
  ip_address?: string
  user_agent?: string
  organization_id?: string
  details?: Record<string, any>
  severity?: 'low' | 'medium' | 'high' | 'critical'
  success?: boolean
  error_message?: string
}

export interface AuditContext {
  user_id?: string
  organization_id?: string
  ip_address?: string
  user_agent?: string
  request_id?: string
}

/**
 * Extract audit context from request headers
 */
export function getAuditContext(): AuditContext {
  const headersList = headers()
  
  return {
    user_id: headersList.get('x-user-id') || undefined,
    organization_id: headersList.get('x-organization-id') || undefined,
    ip_address: headersList.get('x-forwarded-for') || 
                headersList.get('x-real-ip') || 
                headersList.get('remote-addr') || 
                'unknown',
    user_agent: headersList.get('user-agent') || 'unknown',
    request_id: headersList.get('x-request-id') || undefined
  }
}

/**
 * Log audit event to database
 */
export async function logAuditEvent(entry: AuditLogEntry): Promise<void> {
  try {
    const supabase = createSupabaseAdminClient()
    const context = getAuditContext()
    
    const auditEntry = {
      action: entry.action,
      entity: entry.entity,
      entity_id: entry.entity_id,
      user_id: entry.user_id || context.user_id,
      ip_address: entry.ip_address || context.ip_address,
      user_agent: entry.user_agent || context.user_agent,
      organization_id: entry.organization_id || context.organization_id,
      details: entry.details || {},
      severity: entry.severity || 'low',
      success: entry.success !== undefined ? entry.success : true,
      error_message: entry.error_message,
      created_at: new Date().toISOString()
    }
    
    const { error } = await supabase
      .from('audit_logs')
      .insert([auditEntry])
    
    if (error) {
      console.error('Failed to log audit event:', error)
      // Log to application logs as fallback
      console.log('AUDIT_LOG_FALLBACK:', JSON.stringify(auditEntry))
    }
    
  } catch (error) {
    console.error('Audit logging error:', error)
    // Log to application logs as fallback
    console.log('AUDIT_LOG_ERROR:', JSON.stringify(entry))
  }
}

/**
 * Log authentication events
 */
export async function logAuthEvent(
  action: 'AUTH_LOGIN' | 'AUTH_LOGOUT' | 'AUTH_FAILED' | 'AUTH_ROLE_CHANGE',
  details: {
    user_id?: string
    organization_id?: string
    email?: string
    role?: string
    provider?: string
    reason?: string
  },
  success: boolean = true
): Promise<void> {
  await logAuditEvent({
    action,
    entity: 'user',
    entity_id: details.user_id,
    organization_id: details.organization_id,
    details,
    severity: success ? 'medium' : 'high',
    success
  })
}

/**
 * Log security events
 */
export async function logSecurityEvent(
  action: 'SECURITY_BREACH_ATTEMPT' | 'INVALID_TOKEN' | 'RATE_LIMIT_EXCEEDED',
  details: {
    attempted_action?: string
    blocked_reason?: string
    token_type?: string
    endpoint?: string
    organization_id?: string
  },
  severity: 'medium' | 'high' | 'critical' = 'high'
): Promise<void> {
  await logAuditEvent({
    action,
    entity: 'system',
    details,
    severity,
    success: false
  })
}

/**
 * Log campaign operations
 */
export async function logCampaignEvent(
  action: 'CAMP_CREATE' | 'CAMP_UPDATE' | 'CAMP_DELETE' | 'CAMP_PUBLISH' | 'CAMP_UNPUBLISH',
  campaignId: string,
  details: {
    organization_id: string
    title?: string
    slug?: string
    status?: string
    changes?: Record<string, any>
  }
): Promise<void> {
  await logAuditEvent({
    action,
    entity: 'campaign',
    entity_id: campaignId,
    organization_id: details.organization_id,
    details,
    severity: action.includes('DELETE') ? 'high' : 'medium'
  })
}

/**
 * Log user activity events
 */
export async function logUserActivity(
  action: 'USER_STAMP_COLLECT' | 'USER_CAMPAIGN_COMPLETE' | 'USER_REWARD_CLAIM',
  details: {
    campaign_id?: string
    checkpoint_id?: string
    reward_type?: string
    reward_id?: string
    organization_id: string
    anonymous_id?: string
  }
): Promise<void> {
  await logAuditEvent({
    action,
    entity: 'user',
    organization_id: details.organization_id,
    details,
    severity: 'low'
  })
}

/**
 * Log file operations
 */
export async function logFileOperation(
  action: 'FILE_UPLOAD' | 'FILE_DELETE' | 'FILE_ACCESS_DENIED',
  details: {
    file_path: string
    file_size?: number
    mime_type?: string
    organization_id?: string
    campaign_id?: string
    success?: boolean
    error?: string
  }
): Promise<void> {
  await logAuditEvent({
    action,
    entity: 'file',
    organization_id: details.organization_id,
    details,
    severity: action === 'FILE_ACCESS_DENIED' ? 'medium' : 'low',
    success: details.success !== false,
    error_message: details.error
  })
}

/**
 * Log bulk operations
 */
export async function logBulkOperation(
  action: AuditAction,
  entity: AuditEntity,
  details: {
    items_count: number
    organization_id?: string
    operation_type: string
    success_count?: number
    failure_count?: number
    errors?: string[]
  }
): Promise<void> {
  await logAuditEvent({
    action,
    entity,
    organization_id: details.organization_id,
    details,
    severity: details.failure_count && details.failure_count > 0 ? 'medium' : 'low',
    success: (details.failure_count || 0) === 0
  })
}

/**
 * Search audit logs with filters
 */
export async function searchAuditLogs(filters: {
  organization_id?: string
  user_id?: string
  entity?: AuditEntity
  action?: AuditAction
  start_date?: Date
  end_date?: Date
  severity?: string[]
  success?: boolean
  limit?: number
  offset?: number
}) {
  try {
    const supabase = createSupabaseAdminClient()
    
    let query = supabase
      .from('audit_logs')
      .select('*')
      .order('created_at', { ascending: false })
    
    if (filters.organization_id) {
      query = query.eq('organization_id', filters.organization_id)
    }
    
    if (filters.user_id) {
      query = query.eq('user_id', filters.user_id)
    }
    
    if (filters.entity) {
      query = query.eq('entity', filters.entity)
    }
    
    if (filters.action) {
      query = query.eq('action', filters.action)
    }
    
    if (filters.start_date) {
      query = query.gte('created_at', filters.start_date.toISOString())
    }
    
    if (filters.end_date) {
      query = query.lte('created_at', filters.end_date.toISOString())
    }
    
    if (filters.severity && filters.severity.length > 0) {
      query = query.in('severity', filters.severity)
    }
    
    if (filters.success !== undefined) {
      query = query.eq('success', filters.success)
    }
    
    if (filters.limit) {
      query = query.limit(filters.limit)
    }
    
    if (filters.offset) {
      query = query.range(filters.offset, (filters.offset + (filters.limit || 50)) - 1)
    }
    
    const { data, error } = await query
    
    if (error) {
      console.error('Error searching audit logs:', error)
      return { data: [], error: error.message }
    }
    
    return { data, error: null }
    
  } catch (error) {
    console.error('Audit search error:', error)
    return { data: [], error: 'Failed to search audit logs' }
  }
}

/**
 * Get audit statistics
 */
export async function getAuditStatistics(organizationId?: string) {
  try {
    const supabase = createSupabaseAdminClient()
    
    const last24h = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
    const last7d = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()
    
    let query = supabase
      .from('audit_logs')
      .select('action, severity, success, created_at')
    
    if (organizationId) {
      query = query.eq('organization_id', organizationId)
    }
    
    const { data, error } = await query.gte('created_at', last7d)
    
    if (error) {
      return { data: null, error: error.message }
    }
    
    const stats = {
      total_events: data.length,
      events_24h: data.filter(log => log.created_at >= last24h).length,
      events_7d: data.length,
      security_events: data.filter(log => 
        log.action.includes('SECURITY') || 
        log.action.includes('AUTH_FAILED') ||
        log.severity === 'critical'
      ).length,
      failed_operations: data.filter(log => !log.success).length,
      severity_breakdown: {
        low: data.filter(log => log.severity === 'low').length,
        medium: data.filter(log => log.severity === 'medium').length,
        high: data.filter(log => log.severity === 'high').length,
        critical: data.filter(log => log.severity === 'critical').length
      }
    }
    
    return { data: stats, error: null }
    
  } catch (error) {
    console.error('Audit statistics error:', error)
    return { data: null, error: 'Failed to get audit statistics' }
  }
}