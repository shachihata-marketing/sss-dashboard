'use client'

import React, { useState, useEffect } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { 
  Activity,
  AlertCircle,
  AlertTriangle,
  CheckCircle,
  Clock,
  Globe,
  RefreshCw,
  Server,
  Zap,
  Database,
  Timer,
  FileCheck,
  Shield
} from 'lucide-react'
import { format } from 'date-fns'

interface HealthCheckResult {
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
}

interface HealthCheck {
  status: 'PASS' | 'FAIL' | 'WARNING'
  value?: any
  message: string
  timestamp: string
}

interface CampaignHealthSummary {
  campaign_id: string
  campaign_title: string
  campaign_slug: string
  fp_db_url: string
  health_status: 'HEALTHY' | 'WARNING' | 'CRITICAL' | 'UNKNOWN'
  last_checked: string
  issues: string[]
}

interface HealthStats {
  total_campaigns: number
  healthy: number
  warning: number
  critical: number
  unknown: number
  last_check: string | null
}

interface HealthMonitorProps {
  organizationId: string
  className?: string
}

export function HealthMonitor({ organizationId, className }: HealthMonitorProps) {
  const [healthSummaries, setHealthSummaries] = useState<CampaignHealthSummary[]>([])
  const [healthStats, setHealthStats] = useState<HealthStats | null>(null)
  const [selectedCampaign, setSelectedCampaign] = useState<string | null>(null)
  const [detailedResults, setDetailedResults] = useState<HealthCheckResult | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isChecking, setIsChecking] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Fetch health data
  const fetchHealthData = async () => {
    setIsLoading(true)
    setError(null)

    try {
      const [summariesRes, statsRes] = await Promise.all([
        fetch(`/api/admin/health-checks?organization_id=${organizationId}&action=list`),
        fetch(`/api/admin/health-checks?organization_id=${organizationId}&action=stats`)
      ])

      if (!summariesRes.ok || !statsRes.ok) {
        throw new Error('Failed to fetch health data')
      }

      const [summariesData, statsData] = await Promise.all([
        summariesRes.json(),
        statsRes.json()
      ])

      setHealthSummaries(summariesData.data || [])
      setHealthStats(statsData.data || null)

    } catch (error) {
      console.error('Error fetching health data:', error)
      setError('Failed to load health monitoring data')
    } finally {
      setIsLoading(false)
    }
  }

  // Run health checks for all campaigns
  const runHealthChecks = async () => {
    setIsChecking(true)
    setError(null)

    try {
      const response = await fetch('/api/admin/health-checks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          organization_id: organizationId,
          action: 'check_all'
        })
      })

      if (!response.ok) {
        throw new Error('Failed to run health checks')
      }

      const data = await response.json()
      
      // Refresh data
      await fetchHealthData()

    } catch (error) {
      console.error('Error running health checks:', error)
      setError('Failed to run health checks')
    } finally {
      setIsChecking(false)
    }
  }

  // Check specific campaign
  const checkCampaignHealth = async (campaignId: string) => {
    setIsChecking(true)
    setError(null)

    try {
      const response = await fetch('/api/admin/health-checks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          organization_id: organizationId,
          action: 'check_single',
          campaign_id: campaignId
        })
      })

      if (!response.ok) {
        throw new Error('Failed to check campaign health')
      }

      const data = await response.json()
      setDetailedResults(data.data)
      setSelectedCampaign(campaignId)
      
      // Refresh summary data
      await fetchHealthData()

    } catch (error) {
      console.error('Error checking campaign health:', error)
      setError('Failed to check campaign health')
    } finally {
      setIsChecking(false)
    }
  }

  useEffect(() => {
    fetchHealthData()
    
    // Auto-refresh every 5 minutes
    const interval = setInterval(fetchHealthData, 5 * 60 * 1000)
    return () => clearInterval(interval)
  }, [organizationId])

  // Get status display props
  const getStatusDisplay = (status: string) => {
    switch (status) {
      case 'HEALTHY':
        return { icon: CheckCircle, color: 'text-green-500', badge: 'secondary' as const }
      case 'WARNING':
        return { icon: AlertTriangle, color: 'text-yellow-500', badge: 'default' as const }
      case 'CRITICAL':
        return { icon: AlertCircle, color: 'text-red-500', badge: 'destructive' as const }
      default:
        return { icon: Server, color: 'text-gray-500', badge: 'outline' as const }
    }
  }

  // Get check status display
  const getCheckStatusDisplay = (status: string) => {
    switch (status) {
      case 'PASS':
        return { icon: CheckCircle, color: 'text-green-500' }
      case 'WARNING':
        return { icon: AlertTriangle, color: 'text-yellow-500' }
      case 'FAIL':
        return { icon: AlertCircle, color: 'text-red-500' }
      default:
        return { icon: Server, color: 'text-gray-500' }
    }
  }

  if (isLoading) {
    return (
      <Card className={className}>
        <CardHeader>
          <CardTitle>Health Monitor</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center h-40">
            <RefreshCw className="w-6 h-6 animate-spin" />
            <span className="ml-2">Loading health data...</span>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className={className}>
      {error && (
        <Alert variant="destructive" className="mb-4">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="space-y-4">
        {/* Health Overview */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center">
                  <Activity className="w-5 h-5 mr-2" />
                  fp_db_url Health Monitor
                </CardTitle>
                <CardDescription>
                  Monitor accessibility and performance of EFP2Kit database files
                  {healthStats?.last_check && (
                    <span className="ml-2 text-xs">
                      Last checked: {format(new Date(healthStats.last_check), 'MMM d, HH:mm')}
                    </span>
                  )}
                </CardDescription>
              </div>
              <div className="flex items-center space-x-2">
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={fetchHealthData}
                  disabled={isLoading}
                >
                  <RefreshCw className={`w-4 h-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
                  Refresh
                </Button>
                <Button 
                  variant="default" 
                  size="sm" 
                  onClick={runHealthChecks}
                  disabled={isChecking}
                >
                  <Zap className={`w-4 h-4 mr-2 ${isChecking ? 'animate-spin' : ''}`} />
                  Check All
                </Button>
              </div>
            </div>
          </CardHeader>

          <CardContent>
            {healthStats && (
              <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
                <div className="text-center">
                  <p className="text-2xl font-bold">{healthStats.total_campaigns}</p>
                  <p className="text-sm text-muted-foreground">Total URLs</p>
                </div>
                <div className="text-center">
                  <p className="text-2xl font-bold text-green-500">{healthStats.healthy}</p>
                  <p className="text-sm text-muted-foreground">Healthy</p>
                </div>
                <div className="text-center">
                  <p className="text-2xl font-bold text-yellow-500">{healthStats.warning}</p>
                  <p className="text-sm text-muted-foreground">Warning</p>
                </div>
                <div className="text-center">
                  <p className="text-2xl font-bold text-red-500">{healthStats.critical}</p>
                  <p className="text-sm text-muted-foreground">Critical</p>
                </div>
                <div className="text-center">
                  <p className="text-2xl font-bold text-gray-500">{healthStats.unknown}</p>
                  <p className="text-sm text-muted-foreground">Unknown</p>
                </div>
              </div>
            )}

            {/* Campaign Health List */}
            <div className="space-y-3">
              {healthSummaries.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Globe className="w-12 h-12 mx-auto mb-4 opacity-50" />
                  <p>No campaigns with fp_db_url found</p>
                </div>
              ) : (
                healthSummaries.map((summary) => {
                  const { icon: StatusIcon, color, badge } = getStatusDisplay(summary.health_status)
                  
                  return (
                    <Card key={summary.campaign_id} className="cursor-pointer hover:shadow-md transition-shadow">
                      <CardContent className="p-4">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-3">
                            <StatusIcon className={`w-5 h-5 ${color}`} />
                            <div>
                              <h4 className="font-medium">{summary.campaign_title}</h4>
                              <p className="text-sm text-muted-foreground">
                                {summary.campaign_slug}
                              </p>
                              <p className="text-xs text-muted-foreground truncate max-w-md">
                                {summary.fp_db_url}
                              </p>
                            </div>
                          </div>
                          
                          <div className="text-right">
                            <div className="flex items-center space-x-2 mb-1">
                              <Badge variant={badge}>{summary.health_status}</Badge>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => checkCampaignHealth(summary.campaign_id)}
                                disabled={isChecking}
                              >
                                <RefreshCw className={`w-3 h-3 mr-1 ${isChecking ? 'animate-spin' : ''}`} />
                                Check
                              </Button>
                            </div>
                            <p className="text-xs text-muted-foreground">
                              {format(new Date(summary.last_checked), 'MMM d, HH:mm')}
                            </p>
                            {summary.issues.length > 0 && (
                              <p className="text-xs text-red-500 mt-1">
                                {summary.issues.length} issue{summary.issues.length !== 1 ? 's' : ''}
                              </p>
                            )}
                          </div>
                        </div>
                        
                        {summary.issues.length > 0 && (
                          <div className="mt-3 pt-3 border-t">
                            <div className="space-y-1">
                              {summary.issues.slice(0, 3).map((issue, index) => (
                                <p key={index} className="text-xs text-red-600">• {issue}</p>
                              ))}
                              {summary.issues.length > 3 && (
                                <p className="text-xs text-muted-foreground">
                                  +{summary.issues.length - 3} more issues
                                </p>
                              )}
                            </div>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  )
                })
              )}
            </div>
          </CardContent>
        </Card>

        {/* Detailed Results */}
        {detailedResults && selectedCampaign && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <FileCheck className="w-5 h-5 mr-2" />
                Detailed Health Check Results
              </CardTitle>
              <CardDescription>
                Comprehensive check results for selected campaign
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 bg-muted rounded-lg">
                  <div>
                    <p className="font-medium">Overall Score</p>
                    <p className="text-sm text-muted-foreground">{detailedResults.url}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-2xl font-bold">{detailedResults.overall_score}%</p>
                    <Badge variant={getStatusDisplay(detailedResults.status).badge}>
                      {detailedResults.status}
                    </Badge>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {Object.entries(detailedResults.checks).map(([checkName, check]) => {
                    const { icon: CheckIcon, color } = getCheckStatusDisplay(check.status)
                    
                    return (
                      <Card key={checkName}>
                        <CardContent className="p-4">
                          <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center space-x-2">
                              <CheckIcon className={`w-4 h-4 ${color}`} />
                              <span className="font-medium capitalize">
                                {checkName.replace('_', ' ')}
                              </span>
                            </div>
                            <Badge variant={check.status === 'PASS' ? 'secondary' : check.status === 'WARNING' ? 'default' : 'destructive'}>
                              {check.status}
                            </Badge>
                          </div>
                          <p className="text-sm text-muted-foreground">{check.message}</p>
                          {check.value !== undefined && (
                            <p className="text-xs text-muted-foreground mt-1">
                              Value: {typeof check.value === 'number' ? check.value.toLocaleString() : check.value}
                            </p>
                          )}
                        </CardContent>
                      </Card>
                    )
                  })}
                </div>

                <div className="text-center">
                  <Button 
                    variant="outline" 
                    onClick={() => {
                      setDetailedResults(null)
                      setSelectedCampaign(null)
                    }}
                  >
                    Close Details
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}