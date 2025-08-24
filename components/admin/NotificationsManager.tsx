'use client'

import React, { useState, useEffect } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { 
  Bell, 
  AlertTriangle, 
  AlertCircle, 
  Clock, 
  Package, 
  Calendar,
  X,
  RefreshCw,
  Settings,
  Eye,
  EyeOff
} from 'lucide-react'
import { format } from 'date-fns'

interface NotificationAlert {
  id: string
  organization_id: string
  rule_id: string
  type: 'INVENTORY_LOW' | 'INVENTORY_EMPTY' | 'CAMPAIGN_EXPIRING' | 'CAMPAIGN_EXPIRED'
  title: string
  message: string
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'
  entity_type: 'campaign' | 'coupon' | 'roulette_item'
  entity_id: string
  entity_name: string
  data: Record<string, any>
  status: 'PENDING' | 'SENT' | 'FAILED' | 'DISMISSED'
  triggered_at: string
  sent_at?: string
  dismissed_at?: string
}

interface InventoryStatus {
  type: 'coupon' | 'roulette_item'
  id: string
  name: string
  current_inventory: number
  initial_inventory: number
  percentage_remaining: number
  status: 'HEALTHY' | 'LOW' | 'CRITICAL' | 'EMPTY'
  campaigns_using: string[]
}

interface CampaignExpiryStatus {
  id: string
  title: string
  slug: string
  status: 'published' | 'draft'
  expires_at: string
  days_until_expiry: number
  urgency: 'NONE' | 'LOW' | 'MEDIUM' | 'HIGH' | 'EXPIRED'
  total_stamps: number
  active_users: number
}

interface NotificationsManagerProps {
  organizationId: string
  className?: string
}

export function NotificationsManager({ organizationId, className }: NotificationsManagerProps) {
  const [notifications, setNotifications] = useState<NotificationAlert[]>([])
  const [inventoryStatus, setInventoryStatus] = useState<InventoryStatus[]>([])
  const [campaignStatus, setCampaignStatus] = useState<CampaignExpiryStatus[]>([])
  const [activeTab, setActiveTab] = useState('alerts')
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Fetch data
  const fetchData = async () => {
    setIsLoading(true)
    setError(null)

    try {
      const [notificationsRes, inventoryRes, campaignsRes] = await Promise.all([
        fetch(`/api/admin/notifications?organization_id=${organizationId}&limit=100`),
        fetch(`/api/admin/monitoring/inventory?organization_id=${organizationId}`),
        fetch(`/api/admin/monitoring/campaigns?organization_id=${organizationId}`)
      ])

      if (!notificationsRes.ok || !inventoryRes.ok || !campaignsRes.ok) {
        throw new Error('Failed to fetch data')
      }

      const [notificationsData, inventoryData, campaignsData] = await Promise.all([
        notificationsRes.json(),
        inventoryRes.json(),
        campaignsRes.json()
      ])

      setNotifications(notificationsData.data?.notifications || [])
      setInventoryStatus(inventoryData.data?.items || [])
      setCampaignStatus(campaignsData.data?.campaigns || [])

    } catch (error) {
      console.error('Error fetching notifications data:', error)
      setError('Failed to load notifications data')
    } finally {
      setIsLoading(false)
    }
  }

  // Dismiss notification
  const dismissNotification = async (notificationId: string) => {
    try {
      const response = await fetch(`/api/admin/notifications/${notificationId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'dismiss',
          organization_id: organizationId
        })
      })

      if (!response.ok) {
        throw new Error('Failed to dismiss notification')
      }

      // Update local state
      setNotifications(prev => 
        prev.map(n => n.id === notificationId 
          ? { ...n, status: 'DISMISSED' as const, dismissed_at: new Date().toISOString() }
          : n
        )
      )

    } catch (error) {
      console.error('Error dismissing notification:', error)
    }
  }

  // Run notification cycle
  const runNotificationCycle = async () => {
    try {
      setIsLoading(true)
      
      const response = await fetch('/api/admin/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          organization_id: organizationId,
          action: 'run_cycle'
        })
      })

      if (!response.ok) {
        throw new Error('Failed to run notification cycle')
      }

      // Refresh data
      await fetchData()

    } catch (error) {
      console.error('Error running notification cycle:', error)
      setError('Failed to run notification cycle')
    }
  }

  useEffect(() => {
    fetchData()
  }, [organizationId])

  // Get severity icon and color
  const getSeverityDisplay = (severity: string) => {
    switch (severity) {
      case 'CRITICAL':
        return { icon: AlertCircle, color: 'text-red-500', badge: 'destructive' as const }
      case 'HIGH':
        return { icon: AlertTriangle, color: 'text-orange-500', badge: 'destructive' as const }
      case 'MEDIUM':
        return { icon: AlertTriangle, color: 'text-yellow-500', badge: 'default' as const }
      case 'LOW':
        return { icon: Bell, color: 'text-blue-500', badge: 'secondary' as const }
      default:
        return { icon: Bell, color: 'text-gray-500', badge: 'secondary' as const }
    }
  }

  // Get status badge color
  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'PENDING':
        return 'default'
      case 'SENT':
        return 'secondary'
      case 'FAILED':
        return 'destructive'
      case 'DISMISSED':
        return 'outline'
      default:
        return 'secondary'
    }
  }

  // Get inventory status color
  const getInventoryStatusColor = (status: string) => {
    switch (status) {
      case 'EMPTY':
        return 'text-red-500'
      case 'CRITICAL':
        return 'text-orange-500'
      case 'LOW':
        return 'text-yellow-500'
      case 'HEALTHY':
        return 'text-green-500'
      default:
        return 'text-gray-500'
    }
  }

  // Get campaign urgency color
  const getCampaignUrgencyColor = (urgency: string) => {
    switch (urgency) {
      case 'EXPIRED':
        return 'text-red-500'
      case 'HIGH':
        return 'text-orange-500'
      case 'MEDIUM':
        return 'text-yellow-500'
      case 'LOW':
        return 'text-blue-500'
      case 'NONE':
        return 'text-green-500'
      default:
        return 'text-gray-500'
    }
  }

  if (isLoading) {
    return (
      <Card className={className}>
        <CardHeader>
          <CardTitle>Notifications & Monitoring</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center h-40">
            <RefreshCw className="w-6 h-6 animate-spin" />
            <span className="ml-2">Loading...</span>
          </div>
        </CardContent>
      </Card>
    )
  }

  const pendingAlerts = notifications.filter(n => n.status === 'PENDING').length
  const criticalIssues = [
    ...inventoryStatus.filter(i => i.status === 'EMPTY' || i.status === 'CRITICAL'),
    ...campaignStatus.filter(c => c.urgency === 'EXPIRED' || c.urgency === 'HIGH')
  ].length

  return (
    <div className={className}>
      {error && (
        <Alert variant="destructive" className="mb-4">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center">
                <Bell className="w-5 h-5 mr-2" />
                Notifications & Monitoring
              </CardTitle>
              <CardDescription>
                Monitor inventory levels, campaign expiry, and system alerts
              </CardDescription>
            </div>
            <div className="flex items-center space-x-2">
              {pendingAlerts > 0 && (
                <Badge variant="destructive">
                  {pendingAlerts} pending
                </Badge>
              )}
              {criticalIssues > 0 && (
                <Badge variant="destructive">
                  {criticalIssues} critical
                </Badge>
              )}
              <Button 
                variant="outline" 
                size="sm" 
                onClick={fetchData}
                disabled={isLoading}
              >
                <RefreshCw className={`w-4 h-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
                Refresh
              </Button>
              <Button 
                variant="default" 
                size="sm" 
                onClick={runNotificationCycle}
                disabled={isLoading}
              >
                <Bell className="w-4 h-4 mr-2" />
                Check Now
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent>
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="alerts" className="flex items-center">
                <Bell className="w-4 h-4 mr-2" />
                Alerts
                {pendingAlerts > 0 && (
                  <Badge variant="destructive" className="ml-2 h-5 px-1 text-xs">
                    {pendingAlerts}
                  </Badge>
                )}
              </TabsTrigger>
              <TabsTrigger value="inventory" className="flex items-center">
                <Package className="w-4 h-4 mr-2" />
                Inventory
              </TabsTrigger>
              <TabsTrigger value="campaigns" className="flex items-center">
                <Calendar className="w-4 h-4 mr-2" />
                Campaigns
              </TabsTrigger>
            </TabsList>

            <TabsContent value="alerts" className="mt-4">
              <div className="space-y-4">
                {notifications.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <Bell className="w-12 h-12 mx-auto mb-4 opacity-50" />
                    <p>No notifications found</p>
                  </div>
                ) : (
                  notifications.map((notification) => {
                    const { icon: SeverityIcon, color, badge } = getSeverityDisplay(notification.severity)
                    
                    return (
                      <Card key={notification.id} className={notification.status === 'DISMISSED' ? 'opacity-60' : ''}>
                        <CardContent className="p-4">
                          <div className="flex items-start justify-between">
                            <div className="flex items-start space-x-3">
                              <SeverityIcon className={`w-5 h-5 mt-0.5 ${color}`} />
                              <div className="flex-1">
                                <div className="flex items-center space-x-2 mb-1">
                                  <h4 className="font-medium">{notification.title}</h4>
                                  <Badge variant={badge}>{notification.severity}</Badge>
                                  <Badge variant={getStatusBadge(notification.status)}>{notification.status}</Badge>
                                </div>
                                <p className="text-sm text-muted-foreground mb-2">
                                  {notification.message}
                                </p>
                                <div className="flex items-center text-xs text-muted-foreground space-x-4">
                                  <span className="flex items-center">
                                    <Clock className="w-3 h-3 mr-1" />
                                    {format(new Date(notification.triggered_at), 'MMM d, HH:mm')}
                                  </span>
                                  <span>Entity: {notification.entity_name}</span>
                                  <span>Type: {notification.type}</span>
                                </div>
                              </div>
                            </div>
                            
                            {notification.status === 'PENDING' && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => dismissNotification(notification.id)}
                              >
                                <X className="w-4 h-4" />
                              </Button>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    )
                  })
                )}
              </div>
            </TabsContent>

            <TabsContent value="inventory" className="mt-4">
              <div className="space-y-4">
                {inventoryStatus.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <Package className="w-12 h-12 mx-auto mb-4 opacity-50" />
                    <p>No inventory items found</p>
                  </div>
                ) : (
                  inventoryStatus.map((item) => (
                    <Card key={item.id}>
                      <CardContent className="p-4">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-3">
                            <Package className={`w-5 h-5 ${getInventoryStatusColor(item.status)}`} />
                            <div>
                              <h4 className="font-medium">{item.name}</h4>
                              <p className="text-sm text-muted-foreground">
                                {item.type === 'coupon' ? 'Coupon' : 'Roulette Item'}
                              </p>
                            </div>
                          </div>
                          
                          <div className="text-right">
                            <div className="flex items-center space-x-2">
                              <Badge variant={item.status === 'HEALTHY' ? 'secondary' : 'destructive'}>
                                {item.status}
                              </Badge>
                              <span className="text-sm font-medium">
                                {item.current_inventory} / {item.initial_inventory}
                              </span>
                            </div>
                            <p className="text-xs text-muted-foreground mt-1">
                              {item.percentage_remaining.toFixed(1)}% remaining
                            </p>
                            {item.campaigns_using.length > 0 && (
                              <p className="text-xs text-muted-foreground">
                                Used in: {item.campaigns_using.join(', ')}
                              </p>
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))
                )}
              </div>
            </TabsContent>

            <TabsContent value="campaigns" className="mt-4">
              <div className="space-y-4">
                {campaignStatus.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <Calendar className="w-12 h-12 mx-auto mb-4 opacity-50" />
                    <p>No campaigns found</p>
                  </div>
                ) : (
                  campaignStatus.map((campaign) => (
                    <Card key={campaign.id}>
                      <CardContent className="p-4">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-3">
                            <Calendar className={`w-5 h-5 ${getCampaignUrgencyColor(campaign.urgency)}`} />
                            <div>
                              <h4 className="font-medium">{campaign.title}</h4>
                              <p className="text-sm text-muted-foreground">
                                {campaign.slug} • {campaign.status}
                              </p>
                            </div>
                          </div>
                          
                          <div className="text-right">
                            <div className="flex items-center space-x-2">
                              <Badge variant={campaign.urgency === 'NONE' ? 'secondary' : 'destructive'}>
                                {campaign.urgency}
                              </Badge>
                              <span className="text-sm font-medium">
                                {campaign.days_until_expiry < 0 
                                  ? 'Expired' 
                                  : `${campaign.days_until_expiry} days`
                                }
                              </span>
                            </div>
                            <p className="text-xs text-muted-foreground mt-1">
                              Expires: {format(new Date(campaign.expires_at), 'MMM d, yyyy')}
                            </p>
                            <div className="flex items-center space-x-4 text-xs text-muted-foreground mt-1">
                              <span>{campaign.total_stamps} stamps</span>
                              <span>{campaign.active_users} users</span>
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))
                )}
              </div>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  )
}