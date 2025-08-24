/**
 * Structured Logging and Performance Monitoring System
 */

export enum LogLevel {
  TRACE = 0,
  DEBUG = 1,
  INFO = 2,
  WARN = 3,
  ERROR = 4,
  FATAL = 5
}

export interface LogContext {
  requestId?: string
  userId?: string
  organizationId?: string
  sessionId?: string
  traceId?: string
  spanId?: string
  [key: string]: any
}

export interface LogEntry {
  timestamp: string
  level: LogLevel
  message: string
  source: string
  context?: LogContext
  metadata?: Record<string, any>
  error?: {
    name: string
    message: string
    stack?: string
    code?: string
  }
  performance?: {
    duration?: number
    memory?: {
      used: number
      total: number
    }
    cpu?: {
      user: number
      system: number
    }
  }
}

export interface LogTransport {
  log(entry: LogEntry): Promise<void>
}

class ConsoleTransport implements LogTransport {
  async log(entry: LogEntry): Promise<void> {
    const { timestamp, level, message, source, context, metadata, error, performance } = entry
    
    const logData = {
      timestamp,
      level: LogLevel[level],
      source,
      message,
      ...(context && { context }),
      ...(metadata && { metadata }),
      ...(error && { error }),
      ...(performance && { performance })
    }

    const color = this.getLogColor(level)
    const prefix = `${color}[${LogLevel[level]}]\\x1b[0m`
    
    if (process.env.NODE_ENV === 'development') {
      console.log(`${prefix} ${message}`, logData)
    } else {
      console.log(JSON.stringify(logData))
    }
  }

  private getLogColor(level: LogLevel): string {
    switch (level) {
      case LogLevel.TRACE: return '\\x1b[90m' // gray
      case LogLevel.DEBUG: return '\\x1b[36m' // cyan
      case LogLevel.INFO: return '\\x1b[32m'  // green
      case LogLevel.WARN: return '\\x1b[33m'  // yellow
      case LogLevel.ERROR: return '\\x1b[31m' // red
      case LogLevel.FATAL: return '\\x1b[35m' // magenta
      default: return '\\x1b[0m'
    }
  }
}

class FileTransport implements LogTransport {
  constructor(private filename: string) {}

  async log(entry: LogEntry): Promise<void> {
    // In a real implementation, you'd write to a file
    // For now, we'll just use console as a placeholder
    console.log(JSON.stringify(entry))
  }
}

class HttpTransport implements LogTransport {
  constructor(
    private endpoint: string,
    private headers: Record<string, string> = {}
  ) {}

  async log(entry: LogEntry): Promise<void> {
    try {
      await fetch(this.endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...this.headers
        },
        body: JSON.stringify(entry)
      })
    } catch (error) {
      // Fallback to console if HTTP transport fails
      console.error('Failed to send log to HTTP endpoint:', error)
      console.log(JSON.stringify(entry))
    }
  }
}

export class Logger {
  private context: LogContext = {}
  private transports: LogTransport[] = []
  private minLevel: LogLevel = LogLevel.INFO

  constructor(
    private source: string,
    context?: LogContext
  ) {
    if (context) {
      this.context = { ...context }
    }

    // Initialize default transports
    this.addTransport(new ConsoleTransport())

    // Set log level from environment
    const envLevel = process.env.LOG_LEVEL?.toUpperCase()
    if (envLevel && envLevel in LogLevel) {
      this.minLevel = LogLevel[envLevel as keyof typeof LogLevel] as LogLevel
    }

    // Add HTTP transport if configured
    const httpEndpoint = process.env.LOG_HTTP_ENDPOINT
    if (httpEndpoint) {
      const headers: Record<string, string> = {}
      if (process.env.LOG_HTTP_API_KEY) {
        headers['Authorization'] = `Bearer ${process.env.LOG_HTTP_API_KEY}`
      }
      this.addTransport(new HttpTransport(httpEndpoint, headers))
    }
  }

  addTransport(transport: LogTransport): void {
    this.transports.push(transport)
  }

  setContext(context: LogContext): void {
    this.context = { ...this.context, ...context }
  }

  child(source: string, context?: LogContext): Logger {
    return new Logger(`${this.source}.${source}`, {
      ...this.context,
      ...context
    })
  }

  trace(message: string, metadata?: Record<string, any>): void {
    this.log(LogLevel.TRACE, message, metadata)
  }

  debug(message: string, metadata?: Record<string, any>): void {
    this.log(LogLevel.DEBUG, message, metadata)
  }

  info(message: string, metadata?: Record<string, any>): void {
    this.log(LogLevel.INFO, message, metadata)
  }

  warn(message: string, metadata?: Record<string, any>): void {
    this.log(LogLevel.WARN, message, metadata)
  }

  error(message: string, error?: Error, metadata?: Record<string, any>): void {
    const errorData = error ? {
      name: error.name,
      message: error.message,
      stack: error.stack,
      code: (error as any).code
    } : undefined

    this.log(LogLevel.ERROR, message, metadata, errorData)
  }

  fatal(message: string, error?: Error, metadata?: Record<string, any>): void {
    const errorData = error ? {
      name: error.name,
      message: error.message,
      stack: error.stack,
      code: (error as any).code
    } : undefined

    this.log(LogLevel.FATAL, message, metadata, errorData)
  }

  private async log(
    level: LogLevel,
    message: string,
    metadata?: Record<string, any>,
    error?: LogEntry['error']
  ): Promise<void> {
    if (level < this.minLevel) {
      return
    }

    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level,
      message,
      source: this.source,
      context: Object.keys(this.context).length > 0 ? this.context : undefined,
      metadata,
      error,
      performance: this.getPerformanceMetrics()
    }

    // Send to all transports
    await Promise.all(
      this.transports.map(transport => 
        transport.log(entry).catch(err => 
          console.error('Transport error:', err)
        )
      )
    )
  }

  private getPerformanceMetrics(): LogEntry['performance'] {
    if (typeof performance !== 'undefined') {
      return {
        duration: performance.now()
      }
    }

    if (typeof process !== 'undefined' && process.memoryUsage) {
      const memory = process.memoryUsage()
      const cpu = process.cpuUsage()
      
      return {
        memory: {
          used: memory.heapUsed,
          total: memory.heapTotal
        },
        cpu: {
          user: cpu.user,
          system: cpu.system
        }
      }
    }

    return undefined
  }
}

// Performance monitoring
export interface PerformanceMetric {
  name: string
  value: number
  unit: string
  timestamp: string
  tags?: Record<string, string>
}

export interface PerformanceMonitor {
  recordMetric(metric: PerformanceMetric): void
  recordTiming(name: string, startTime: number, tags?: Record<string, string>): void
  recordCounter(name: string, value?: number, tags?: Record<string, string>): void
  recordGauge(name: string, value: number, tags?: Record<string, string>): void
}

class DefaultPerformanceMonitor implements PerformanceMonitor {
  private metrics: PerformanceMetric[] = []
  private logger = new Logger('PerformanceMonitor')

  recordMetric(metric: PerformanceMetric): void {
    this.metrics.push(metric)
    this.logger.debug('Performance metric recorded', { metric })
    
    // In production, you might send to a metrics service
    if (process.env.METRICS_ENDPOINT) {
      this.sendToMetricsService(metric)
    }
  }

  recordTiming(name: string, startTime: number, tags?: Record<string, string>): void {
    const duration = performance.now() - startTime
    this.recordMetric({
      name,
      value: duration,
      unit: 'ms',
      timestamp: new Date().toISOString(),
      tags
    })
  }

  recordCounter(name: string, value: number = 1, tags?: Record<string, string>): void {
    this.recordMetric({
      name,
      value,
      unit: 'count',
      timestamp: new Date().toISOString(),
      tags
    })
  }

  recordGauge(name: string, value: number, tags?: Record<string, string>): void {
    this.recordMetric({
      name,
      value,
      unit: 'gauge',
      timestamp: new Date().toISOString(),
      tags
    })
  }

  getMetrics(): PerformanceMetric[] {
    return [...this.metrics]
  }

  clearMetrics(): void {
    this.metrics = []
  }

  private async sendToMetricsService(metric: PerformanceMetric): Promise<void> {
    try {
      await fetch(process.env.METRICS_ENDPOINT!, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(process.env.METRICS_API_KEY && {
            'Authorization': `Bearer ${process.env.METRICS_API_KEY}`
          })
        },
        body: JSON.stringify(metric)
      })
    } catch (error) {
      this.logger.error('Failed to send metric to service', error)
    }
  }
}

// Singleton instances
export const logger = new Logger('App')
export const performanceMonitor = new DefaultPerformanceMonitor()

// Performance decorators
export function timed(name?: string) {
  return function (target: any, propertyKey: string, descriptor: PropertyDescriptor) {
    const originalMethod = descriptor.value
    const metricName = name || `${target.constructor.name}.${propertyKey}`

    descriptor.value = async function (...args: any[]) {
      const startTime = performance.now()
      
      try {
        const result = await originalMethod.apply(this, args)
        performanceMonitor.recordTiming(metricName, startTime, {
          status: 'success',
          method: propertyKey
        })
        return result
      } catch (error) {
        performanceMonitor.recordTiming(metricName, startTime, {
          status: 'error',
          method: propertyKey
        })
        throw error
      }
    }

    return descriptor
  }
}

export function counted(name?: string) {
  return function (target: any, propertyKey: string, descriptor: PropertyDescriptor) {
    const originalMethod = descriptor.value
    const metricName = name || `${target.constructor.name}.${propertyKey}.calls`

    descriptor.value = function (...args: any[]) {
      performanceMonitor.recordCounter(metricName, 1, {
        method: propertyKey
      })
      return originalMethod.apply(this, args)
    }

    return descriptor
  }
}

// Request tracking middleware
export function createRequestLogger() {
  return function (req: any, res: any, next: any) {
    const requestId = req.headers['x-request-id'] || 
      `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
    
    const requestLogger = logger.child('Request', {
      requestId,
      method: req.method,
      url: req.url,
      userAgent: req.headers['user-agent'],
      ip: req.ip || req.connection.remoteAddress
    })

    const startTime = performance.now()
    
    requestLogger.info('Request started')
    
    // Add logger to request
    req.logger = requestLogger
    
    // Override res.end to log completion
    const originalEnd = res.end
    res.end = function (chunk?: any, encoding?: any) {
      const duration = performance.now() - startTime
      
      requestLogger.info('Request completed', {
        statusCode: res.statusCode,
        duration: `${duration.toFixed(2)}ms`
      })
      
      performanceMonitor.recordTiming('http.request.duration', startTime, {
        method: req.method,
        route: req.route?.path || req.path,
        status: res.statusCode.toString()
      })
      
      performanceMonitor.recordCounter('http.requests', 1, {
        method: req.method,
        status: res.statusCode.toString()
      })
      
      originalEnd.call(this, chunk, encoding)
    }
    
    next()
  }
}

// Health check metrics
export function collectHealthMetrics() {
  if (typeof process !== 'undefined') {
    const memory = process.memoryUsage()
    const cpu = process.cpuUsage()
    
    performanceMonitor.recordGauge('system.memory.heap_used', memory.heapUsed)
    performanceMonitor.recordGauge('system.memory.heap_total', memory.heapTotal)
    performanceMonitor.recordGauge('system.memory.external', memory.external)
    performanceMonitor.recordGauge('system.cpu.user', cpu.user)
    performanceMonitor.recordGauge('system.cpu.system', cpu.system)
    performanceMonitor.recordGauge('system.uptime', process.uptime())
  }
}

// Auto-collect health metrics every minute
if (typeof setInterval !== 'undefined') {
  setInterval(collectHealthMetrics, 60000)
}