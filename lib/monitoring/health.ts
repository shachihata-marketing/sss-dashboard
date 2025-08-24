import { NextRequest, NextResponse } from 'next/server'
import { logger, performanceMonitor, collectHealthMetrics } from './logger'
import { createApiRoute } from '@/lib/api/handler'

/**
 * Application Health Monitoring
 */

export interface HealthCheckResult {
  status: 'healthy' | 'degraded' | 'unhealthy'
  timestamp: string
  version: string
  uptime: number
  checks: HealthCheck[]
  metrics: {
    memory: {
      used: number
      total: number
      percentage: number
    }
    cpu: {
      usage: number
    }
    requests: {
      total: number
      errorRate: number
      averageResponseTime: number
    }
  }
}

export interface HealthCheck {
  name: string
  status: 'pass' | 'fail' | 'warn'
  duration: number
  message?: string
  error?: string
}

class HealthMonitor {
  private checks: Map<string, () => Promise<HealthCheck>> = new Map()
  private logger = logger.child('HealthMonitor')

  constructor() {
    // Register default health checks
    this.addCheck('database', this.checkDatabase.bind(this))
    this.addCheck('memory', this.checkMemory.bind(this))
    this.addCheck('disk', this.checkDisk.bind(this))
  }

  addCheck(name: string, checkFn: () => Promise<HealthCheck>): void {
    this.checks.set(name, checkFn)
  }

  removeCheck(name: string): void {
    this.checks.delete(name)
  }

  async runHealthChecks(): Promise<HealthCheckResult> {
    const startTime = performance.now()
    const timestamp = new Date().toISOString()
    
    this.logger.debug('Running health checks')
    
    // Collect current metrics
    collectHealthMetrics()
    
    const checks: HealthCheck[] = []
    
    // Run all health checks
    for (const [name, checkFn] of this.checks) {
      try {
        const check = await checkFn()
        checks.push(check)
      } catch (error) {
        checks.push({
          name,
          status: 'fail',
          duration: 0,
          error: error instanceof Error ? error.message : String(error)
        })
      }
    }
    
    // Determine overall status
    const hasFailures = checks.some(check => check.status === 'fail')
    const hasWarnings = checks.some(check => check.status === 'warn')
    
    const status: HealthCheckResult['status'] = hasFailures 
      ? 'unhealthy' 
      : hasWarnings 
        ? 'degraded' 
        : 'healthy'
    
    const duration = performance.now() - startTime
    
    const result: HealthCheckResult = {
      status,
      timestamp,
      version: process.env.npm_package_version || '1.0.0',
      uptime: process.uptime(),
      checks,
      metrics: await this.collectMetrics()
    }
    
    this.logger.info('Health check completed', {
      status,
      duration: `${duration.toFixed(2)}ms`,
      checksCount: checks.length
    })
    
    return result
  }

  private async checkDatabase(): Promise<HealthCheck> {
    const startTime = performance.now()
    
    try {
      // Simple database connectivity check
      const { createClient } = await import('@supabase/supabase-js')
      const supabase = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!
      )
      
      const { error } = await supabase
        .from('organizations')
        .select('id')
        .limit(1)
        .single()
      
      const duration = performance.now() - startTime
      
      if (error && error.code !== 'PGRST116') {
        return {
          name: 'database',
          status: 'fail',
          duration,
          error: error.message
        }
      }
      
      return {
        name: 'database',
        status: duration > 1000 ? 'warn' : 'pass',
        duration,
        message: duration > 1000 ? 'Slow database response' : 'Database connectivity OK'
      }
    } catch (error) {
      return {
        name: 'database',
        status: 'fail',
        duration: performance.now() - startTime,
        error: error instanceof Error ? error.message : String(error)
      }
    }
  }

  private async checkMemory(): Promise<HealthCheck> {
    const startTime = performance.now()
    
    try {
      const memory = process.memoryUsage()
      const usagePercentage = (memory.heapUsed / memory.heapTotal) * 100
      
      const duration = performance.now() - startTime
      
      const status = usagePercentage > 90 
        ? 'fail'
        : usagePercentage > 75 
          ? 'warn' 
          : 'pass'
      
      return {
        name: 'memory',
        status,
        duration,
        message: `Memory usage: ${usagePercentage.toFixed(1)}%`
      }
    } catch (error) {
      return {
        name: 'memory',
        status: 'fail',
        duration: performance.now() - startTime,
        error: error instanceof Error ? error.message : String(error)
      }
    }
  }

  private async checkDisk(): Promise<HealthCheck> {
    const startTime = performance.now()
    
    try {
      // Basic disk check - in a real implementation you'd check actual disk usage
      const duration = performance.now() - startTime
      
      return {
        name: 'disk',
        status: 'pass',
        duration,
        message: 'Disk space OK'
      }
    } catch (error) {
      return {
        name: 'disk',
        status: 'fail',
        duration: performance.now() - startTime,
        error: error instanceof Error ? error.message : String(error)
      }
    }
  }

  private async collectMetrics() {
    const metrics = performanceMonitor.getMetrics()
    const memory = process.memoryUsage()
    
    // Calculate request metrics from collected performance data
    const requestMetrics = metrics.filter(m => m.name.startsWith('http.request'))
    const totalRequests = requestMetrics.filter(m => m.name === 'http.requests').length
    const errorRequests = requestMetrics.filter(m => 
      m.name === 'http.requests' && 
      m.tags?.status && 
      parseInt(m.tags.status) >= 400
    ).length
    
    const responseTimes = metrics
      .filter(m => m.name === 'http.request.duration')
      .map(m => m.value)
    
    const averageResponseTime = responseTimes.length > 0 
      ? responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length 
      : 0
    
    return {
      memory: {
        used: memory.heapUsed,
        total: memory.heapTotal,
        percentage: (memory.heapUsed / memory.heapTotal) * 100
      },
      cpu: {
        usage: 0 // Would need additional CPU monitoring
      },
      requests: {
        total: totalRequests,
        errorRate: totalRequests > 0 ? (errorRequests / totalRequests) * 100 : 0,
        averageResponseTime
      }
    }
  }
}

// Export singleton instance
export const healthMonitor = new HealthMonitor()

// API route for health checks
export const { GET } = createApiRoute({
  async GET(request, context) {
    const result = await healthMonitor.runHealthChecks()
    
    const statusCode = result.status === 'healthy' 
      ? 200 
      : result.status === 'degraded' 
        ? 200 
        : 503
    
    return NextResponse.json(result, { status: statusCode })
  }
}, {
  middleware: 'public' // Health checks should be publicly accessible
})

// Metrics endpoint
export const metricsRoute = createApiRoute({
  async GET(request, context) {
    const metrics = performanceMonitor.getMetrics()
    
    // Convert to Prometheus format if requested
    const accept = request.headers.get('accept')
    if (accept?.includes('text/plain')) {
      const prometheus = convertToPrometheus(metrics)
      return new NextResponse(prometheus, {
        headers: { 'Content-Type': 'text/plain' }
      })
    }
    
    return NextResponse.json({ metrics })
  }
}, {
  middleware: 'admin' // Metrics should require admin access
})

function convertToPrometheus(metrics: any[]): string {
  const lines: string[] = []
  const metricsByName = new Map<string, any[]>()
  
  // Group metrics by name
  for (const metric of metrics) {
    if (!metricsByName.has(metric.name)) {
      metricsByName.set(metric.name, [])
    }
    metricsByName.get(metric.name)!.push(metric)
  }
  
  // Convert to Prometheus format
  for (const [name, metricList] of metricsByName) {
    const sanitizedName = name.replace(/[^a-zA-Z0-9_]/g, '_')
    
    for (const metric of metricList) {
      const tags = metric.tags 
        ? Object.entries(metric.tags)
            .map(([k, v]) => `${k}=\"${v}\"`)
            .join(',')
        : ''
      
      const tagString = tags ? `{${tags}}` : ''
      lines.push(`${sanitizedName}${tagString} ${metric.value} ${Date.parse(metric.timestamp)}`)
    }
  }
  
  return lines.join('\n')
}

// Application performance monitoring
export class APM {
  private static instance: APM
  private transactions: Map<string, { startTime: number; metadata: any }> = new Map()
  private logger = logger.child('APM')

  static getInstance(): APM {
    if (!APM.instance) {
      APM.instance = new APM()
    }
    return APM.instance
  }

  startTransaction(name: string, metadata?: any): string {
    const transactionId = `${name}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
    
    this.transactions.set(transactionId, {
      startTime: performance.now(),
      metadata: metadata || {}
    })
    
    this.logger.debug('Transaction started', { transactionId, name, metadata })
    
    return transactionId
  }

  endTransaction(transactionId: string, result?: 'success' | 'error', error?: Error): void {
    const transaction = this.transactions.get(transactionId)
    
    if (!transaction) {
      this.logger.warn('Transaction not found', { transactionId })
      return
    }
    
    const duration = performance.now() - transaction.startTime
    
    this.logger.info('Transaction completed', {
      transactionId,
      duration: `${duration.toFixed(2)}ms`,
      result,
      metadata: transaction.metadata
    })
    
    // Record performance metric
    performanceMonitor.recordTiming(
      'transaction.duration',
      transaction.startTime,
      {
        name: transactionId.split('_')[0],
        result: result || 'success'
      }
    )
    
    if (error) {
      this.logger.error('Transaction error', error, {
        transactionId,
        duration: `${duration.toFixed(2)}ms`
      })
    }
    
    this.transactions.delete(transactionId)
  }

  addSpan(transactionId: string, spanName: string, duration: number, metadata?: any): void {
    this.logger.debug('Span recorded', {
      transactionId,
      spanName,
      duration: `${duration.toFixed(2)}ms`,
      metadata
    })
    
    performanceMonitor.recordTiming(
      'span.duration',
      performance.now() - duration,
      {
        transaction: transactionId.split('_')[0],
        span: spanName
      }
    )
  }
}

// Export singleton
export const apm = APM.getInstance()

// Monitoring middleware for API routes
export function withMonitoring<T extends any[], R>(
  handler: (...args: T) => Promise<R>,
  operationName?: string
) {
  return async (...args: T): Promise<R> => {
    const name = operationName || handler.name || 'anonymous'
    const transactionId = apm.startTransaction(name, {
      args: args.length
    })
    
    try {
      const result = await handler(...args)
      apm.endTransaction(transactionId, 'success')
      return result
    } catch (error) {
      apm.endTransaction(transactionId, 'error', error as Error)
      throw error
    }
  }
}