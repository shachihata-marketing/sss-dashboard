import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseAdminClient } from '@/lib/supabase'

// GET /api/health - System health endpoint for monitoring
export async function GET(request: NextRequest) {
  const startTime = Date.now()
  const checks: Record<string, any> = {}

  try {
    // Check 1: Database connectivity
    try {
      const supabase = createSupabaseAdminClient()
      const { data, error } = await supabase
        .from('organizations')
        .select('count', { count: 'exact', head: true })

      checks.database = {
        status: error ? 'FAIL' : 'PASS',
        message: error ? `Database error: ${error.message}` : 'Database connection successful',
        response_time: Date.now() - startTime
      }
    } catch (error) {
      checks.database = {
        status: 'FAIL',
        message: `Database connection failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        response_time: Date.now() - startTime
      }
    }

    // Check 2: Environment variables
    const requiredEnvVars = [
      'NEXT_PUBLIC_SUPABASE_URL',
      'SUPABASE_SERVICE_ROLE_KEY',
      'NEXT_PUBLIC_APP_URL'
    ]

    const missingEnvVars = requiredEnvVars.filter(env => !process.env[env])
    checks.environment = {
      status: missingEnvVars.length === 0 ? 'PASS' : 'FAIL',
      message: missingEnvVars.length === 0 
        ? 'All required environment variables are set'
        : `Missing environment variables: ${missingEnvVars.join(', ')}`,
      missing_vars: missingEnvVars
    }

    // Check 3: Memory usage
    const memUsage = process.memoryUsage()
    const memUsageMB = {
      rss: Math.round(memUsage.rss / 1024 / 1024),
      heapTotal: Math.round(memUsage.heapTotal / 1024 / 1024),
      heapUsed: Math.round(memUsage.heapUsed / 1024 / 1024),
      external: Math.round(memUsage.external / 1024 / 1024)
    }

    checks.memory = {
      status: memUsageMB.heapUsed < 512 ? 'PASS' : memUsageMB.heapUsed < 1024 ? 'WARNING' : 'FAIL',
      message: `Heap used: ${memUsageMB.heapUsed}MB`,
      usage: memUsageMB
    }

    // Check 4: Uptime
    const uptimeSeconds = process.uptime()
    const uptimeHours = Math.floor(uptimeSeconds / 3600)
    const uptimeMinutes = Math.floor((uptimeSeconds % 3600) / 60)

    checks.uptime = {
      status: uptimeSeconds > 60 ? 'PASS' : 'WARNING',
      message: `${uptimeHours}h ${uptimeMinutes}m`,
      seconds: uptimeSeconds
    }

    // Calculate overall status
    const allChecks = Object.values(checks)
    const failedChecks = allChecks.filter((check: any) => check.status === 'FAIL')
    const warningChecks = allChecks.filter((check: any) => check.status === 'WARNING')

    let overallStatus = 'HEALTHY'
    if (failedChecks.length > 0) {
      overallStatus = 'UNHEALTHY'
    } else if (warningChecks.length > 0) {
      overallStatus = 'DEGRADED'
    }

    const responseTime = Date.now() - startTime

    const healthData = {
      status: overallStatus,
      timestamp: new Date().toISOString(),
      response_time: responseTime,
      version: process.env.npm_package_version || 'unknown',
      environment: process.env.NODE_ENV || 'unknown',
      checks
    }

    // Return appropriate status code based on health
    const statusCode = overallStatus === 'HEALTHY' ? 200 : overallStatus === 'DEGRADED' ? 200 : 503

    return NextResponse.json(healthData, { status: statusCode })

  } catch (error) {
    console.error('Health check error:', error)
    
    return NextResponse.json({
      status: 'UNHEALTHY',
      timestamp: new Date().toISOString(),
      response_time: Date.now() - startTime,
      error: error instanceof Error ? error.message : 'Unknown error',
      checks
    }, { status: 503 })
  }
}