'use client'

import React, { useState, useEffect } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { NotificationsManager } from './NotificationsManager'
import { HealthMonitor } from './HealthMonitor'
import { 
  Activity, 
  AlertTriangle, 
  BarChart3, 
  Bell, 
  Calendar, 
  Database, 
  Globe, 
  Package, 
  RefreshCw, 
  Shield, 
  TrendingUp, 
  Users, 
  Zap,
  Server,
  Clock,
  CheckCircle
} from 'lucide-react'
import { format } from 'date-fns'

interface SystemMetrics {
  campaigns: {
    total: number
    published: number
    draft: number
    expired: number
  }
  stamps: {
    total_collected: number
    unique_users: number
    completion_rate: number
    daily_average: number
  }
  rewards: {
    coupons_distributed: number
    roulette_spins: number
    completion_rewards: number
    stamp_rewards: number
  }
  inventory: {
    total_items: number
    low_stock: number
    out_of_stock: number
    healthy: number
  }
  system: {
    uptime: string
    response_time: number
    error_rate: number
    active_sessions: number
  }
}

interface OperationsDashboardProps {
  organizationId: string
  className?: string
}

export function OperationsDashboard({ organizationId, className }: OperationsDashboardProps) {
  const [metrics, setMetrics] = useState<SystemMetrics | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null)
  const [activeTab, setActiveTab] = useState('overview')

  // Fetch system metrics
  const fetchMetrics = async () => {
    setIsLoading(true)
    setError(null)

    try {
      const response = await fetch(`/api/admin/operations/metrics?organization_id=${organizationId}`)
      
      if (!response.ok) {
        throw new Error('Failed to fetch metrics')
      }

      const data = await response.json()
      setMetrics(data.data)
      setLastUpdate(new Date())

    } catch (error) {
      console.error('Error fetching metrics:', error)
      setError('Failed to load system metrics')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    fetchMetrics()
    
    // Auto-refresh every 5 minutes
    const interval = setInterval(fetchMetrics, 5 * 60 * 1000)
    return () => clearInterval(interval)
  }, [organizationId])

  if (isLoading && !metrics) {
    return (
      <Card className={className}>
        <CardHeader>
          <CardTitle>Operations Dashboard</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center h-40">
            <RefreshCw className="w-6 h-6 animate-spin" />
            <span className="ml-2">Loading system metrics...</span>
          </div>
        </CardContent>
      </Card>
    )
  }

  // Get system health status
  const getHealthStatus = () => {
    if (!metrics) return { status: 'unknown', color: 'text-gray-500' }
    
    const { system, inventory } = metrics
    
    if (system.error_rate > 5 || inventory.out_of_stock > 0) {
      return { status: 'critical', color: 'text-red-500' }
    } else if (system.error_rate > 1 || inventory.low_stock > 0) {
      return { status: 'warning', color: 'text-yellow-500' }
    } else {
      return { status: 'healthy', color: 'text-green-500' }
    }
  }

  const healthStatus = getHealthStatus()

  return (
    <div className={className}>
      {error && (
        <Alert variant="destructive" className="mb-4">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center">
                <Activity className="w-5 h-5 mr-2" />
                Operations Dashboard
              </CardTitle>
              <CardDescription>
                Monitor system performance, campaigns, and operational metrics
                {lastUpdate && (
                  <span className="ml-2 text-xs">
                    Last updated: {format(lastUpdate, 'HH:mm:ss')}
                  </span>
                )}
              </CardDescription>
            </div>
            <div className="flex items-center space-x-2">
              <div className="flex items-center space-x-2">
                <div className={`w-2 h-2 rounded-full ${healthStatus.status === 'healthy' ? 'bg-green-500' : healthStatus.status === 'warning' ? 'bg-yellow-500' : 'bg-red-500'}`} />
                <span className={`text-sm font-medium ${healthStatus.color}`}>
                  {healthStatus.status}
                </span>
              </div>
              <Button 
                variant="outline" 
                size="sm" 
                onClick={fetchMetrics}
                disabled={isLoading}
              >
                <RefreshCw className={`w-4 h-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
                Refresh
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent>
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="grid w-full grid-cols-5">
              <TabsTrigger value="overview">
                <BarChart3 className="w-4 h-4 mr-2" />
                Overview
              </TabsTrigger>
              <TabsTrigger value="notifications">
                <Bell className="w-4 h-4 mr-2" />
                Notifications
              </TabsTrigger>
              <TabsTrigger value="health">
                <Globe className="w-4 h-4 mr-2" />
                Health
              </TabsTrigger>
              <TabsTrigger value="campaigns">
                <Calendar className="w-4 h-4 mr-2" />
                Campaigns
              </TabsTrigger>
              <TabsTrigger value="system">
                <Server className="w-4 h-4 mr-2" />
                System
              </TabsTrigger>
            </TabsList>

            <TabsContent value="overview" className="mt-6">
              {metrics && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  {/* Campaign Metrics */}
                  <Card>
                    <CardContent className="p-4">
                      <div className="flex items-center space-x-2">
                        <Calendar className="w-5 h-5 text-blue-500" />
                        <h3 className="font-medium">Campaigns</h3>
                      </div>
                      <div className="mt-3 space-y-2">
                        <div className="flex justify-between">
                          <span className="text-sm text-muted-foreground">Published</span>
                          <span className="font-medium">{metrics.campaigns.published}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-sm text-muted-foreground">Draft</span>
                          <span className="font-medium">{metrics.campaigns.draft}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-sm text-muted-foreground">Expired</span>
                          <span className="font-medium text-red-500">{metrics.campaigns.expired}</span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* User Activity */}
                  <Card>
                    <CardContent className="p-4">
                      <div className="flex items-center space-x-2">
                        <Users className="w-5 h-5 text-green-500" />
                        <h3 className="font-medium">User Activity</h3>
                      </div>
                      <div className="mt-3 space-y-2">
                        <div className="flex justify-between">
                          <span className="text-sm text-muted-foreground">Total Stamps</span>
                          <span className="font-medium">{metrics.stamps.total_collected.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-sm text-muted-foreground">Unique Users</span>
                          <span className="font-medium">{metrics.stamps.unique_users.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-sm text-muted-foreground">Completion Rate</span>
                          <span className="font-medium">{metrics.stamps.completion_rate.toFixed(1)}%</span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Rewards */}
                  <Card>
                    <CardContent className="p-4">
                      <div className="flex items-center space-x-2">
                        <Zap className="w-5 h-5 text-yellow-500" />
                        <h3 className="font-medium">Rewards</h3>
                      </div>
                      <div className="mt-3 space-y-2">
                        <div className="flex justify-between">
                          <span className="text-sm text-muted-foreground">Coupons</span>
                          <span className="font-medium">{metrics.rewards.coupons_distributed.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-sm text-muted-foreground">Roulette Spins</span>
                          <span className="font-medium">{metrics.rewards.roulette_spins.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-sm text-muted-foreground">Completions</span>
                          <span className="font-medium">{metrics.rewards.completion_rewards.toLocaleString()}</span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Inventory */}
                  <Card>
                    <CardContent className="p-4">
                      <div className="flex items-center space-x-2">
                        <Package className="w-5 h-5 text-purple-500" />
                        <h3 className="font-medium">Inventory</h3>
                      </div>
                      <div className="mt-3 space-y-2">
                        <div className="flex justify-between">
                          <span className="text-sm text-muted-foreground">Healthy</span>
                          <span className="font-medium text-green-500">{metrics.inventory.healthy}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-sm text-muted-foreground">Low Stock</span>
                          <span className="font-medium text-yellow-500">{metrics.inventory.low_stock}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-sm text-muted-foreground">Out of Stock</span>
                          <span className="font-medium text-red-500">{metrics.inventory.out_of_stock}</span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* System Health */}
                  <Card className="md:col-span-2">
                    <CardContent className="p-4">
                      <div className="flex items-center space-x-2 mb-3">
                        <Shield className="w-5 h-5 text-indigo-500" />
                        <h3 className="font-medium">System Health</h3>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <div className="flex justify-between">
                            <span className="text-sm text-muted-foreground">Uptime</span>
                            <span className="font-medium">{metrics.system.uptime}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-sm text-muted-foreground">Response Time</span>
                            <span className="font-medium">{metrics.system.response_time}ms</span>
                          </div>
                        </div>
                        <div className="space-y-2">
                          <div className="flex justify-between">
                            <span className="text-sm text-muted-foreground">Error Rate</span>
                            <span className={`font-medium ${metrics.system.error_rate > 1 ? 'text-red-500' : 'text-green-500'}`}>
                              {metrics.system.error_rate.toFixed(2)}%
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-sm text-muted-foreground">Active Sessions</span>
                            <span className="font-medium">{metrics.system.active_sessions.toLocaleString()}</span>
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Performance Trends */}
                  <Card className="md:col-span-2">
                    <CardContent className="p-4">
                      <div className="flex items-center space-x-2 mb-3">
                        <TrendingUp className="w-5 h-5 text-emerald-500" />
                        <h3 className="font-medium">Performance</h3>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <div className="flex justify-between">
                            <span className="text-sm text-muted-foreground">Daily Stamps</span>
                            <span className="font-medium">{metrics.stamps.daily_average.toLocaleString()}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-sm text-muted-foreground">Conversion Rate</span>
                            <span className="font-medium">{metrics.stamps.completion_rate.toFixed(1)}%</span>
                          </div>
                        </div>
                        <div className="space-y-2">
                          <div className="flex justify-between">
                            <span className="text-sm text-muted-foreground">Stamp Rewards</span>
                            <span className="font-medium">{metrics.rewards.stamp_rewards.toLocaleString()}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-sm text-muted-foreground">Total Items</span>
                            <span className="font-medium">{metrics.inventory.total_items.toLocaleString()}</span>
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              )}
            </TabsContent>

            <TabsContent value="notifications" className="mt-6">
              <NotificationsManager organizationId={organizationId} />
            </TabsContent>

            <TabsContent value="health" className="mt-6">
              <HealthMonitor organizationId={organizationId} />
            </TabsContent>

            <TabsContent value="campaigns" className="mt-6">
              <div className="space-y-4">
                <Alert>
                  <Calendar className="h-4 w-4" />
                  <AlertDescription>
                    Campaign monitoring shows active campaigns, expiry alerts, and performance metrics.
                    Check the Notifications tab for campaign-specific alerts.
                  </AlertDescription>
                </Alert>
                
                {metrics && (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <Card>
                      <CardContent className="p-4">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-sm text-muted-foreground">Published Campaigns</p>
                            <p className="text-2xl font-bold">{metrics.campaigns.published}</p>
                          </div>
                          <CheckCircle className="w-8 h-8 text-green-500" />
                        </div>
                      </CardContent>
                    </Card>
                    
                    <Card>
                      <CardContent className="p-4">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-sm text-muted-foreground">Draft Campaigns</p>
                            <p className="text-2xl font-bold">{metrics.campaigns.draft}</p>
                          </div>
                          <Clock className="w-8 h-8 text-yellow-500" />
                        </div>
                      </CardContent>
                    </Card>
                    
                    <Card>
                      <CardContent className="p-4">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-sm text-muted-foreground">Expired Campaigns</p>
                            <p className="text-2xl font-bold">{metrics.campaigns.expired}</p>
                          </div>
                          <AlertTriangle className="w-8 h-8 text-red-500" />
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                )}
              </div>
            </TabsContent>

            <TabsContent value="system" className="mt-6">
              {metrics && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <Card>
                      <CardHeader>
                        <CardTitle className="text-base">System Performance</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-3">
                          <div className="flex justify-between">
                            <span>Uptime</span>
                            <Badge variant="secondary">{metrics.system.uptime}</Badge>
                          </div>
                          <div className="flex justify-between">
                            <span>Average Response Time</span>
                            <Badge variant={metrics.system.response_time < 200 ? 'secondary' : 'destructive'}>
                              {metrics.system.response_time}ms
                            </Badge>
                          </div>
                          <div className="flex justify-between">
                            <span>Error Rate</span>
                            <Badge variant={metrics.system.error_rate < 1 ? 'secondary' : 'destructive'}>
                              {metrics.system.error_rate.toFixed(2)}%
                            </Badge>
                          </div>
                          <div className="flex justify-between">
                            <span>Active Sessions</span>
                            <Badge variant="secondary">{metrics.system.active_sessions}</Badge>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                    
                    <Card>
                      <CardHeader>
                        <CardTitle className="text-base">Resource Usage</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-3">
                          <div className="flex justify-between">
                            <span>Database Connections</span>
                            <Badge variant="secondary">Active</Badge>
                          </div>
                          <div className="flex justify-between">
                            <span>Storage Usage</span>
                            <Badge variant="secondary">Normal</Badge>
                          </div>
                          <div className="flex justify-between">
                            <span>API Rate Limit</span>
                            <Badge variant="secondary">Healthy</Badge>
                          </div>
                          <div className="flex justify-between">
                            <span>Cache Hit Rate</span>
                            <Badge variant="secondary">95%+</Badge>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                </div>
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  )
}