'use client'

import { useState, useEffect } from 'react'
import { RefreshCw, CheckCircle, AlertTriangle, XCircle, ExternalLink, Clock, Shield, Globe, Server } from 'lucide-react'
import { Button } from '@/components/ui/ui-components'

interface HealthCheckData {
  organization: {
    id: string
    name: string
    subdomain: string
    url: string
  }
  health: {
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
  checked_at: string
}

interface DNSHealthCheckProps {
  organizationId: string
  organizationName: string
  subdomain: string
}

export default function DNSHealthCheck({ organizationId, organizationName, subdomain }: DNSHealthCheckProps) {
  const [healthData, setHealthData] = useState<HealthCheckData | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const fetchHealthData = async () => {
    setLoading(true)
    setError(null)
    
    try {
      const response = await fetch(`/api/admin/organizations/${organizationId}/health-check`)
      const result = await response.json()
      
      if (!result.success) {
        throw new Error(result.error || 'Failed to fetch health data')
      }
      
      setHealthData(result.data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
      console.error('Error fetching health data:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchHealthData()
  }, [organizationId])

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'healthy':
        return <CheckCircle className="h-5 w-5 text-green-500" />
      case 'warning':
        return <AlertTriangle className="h-5 w-5 text-yellow-500" />
      case 'error':
        return <XCircle className="h-5 w-5 text-red-500" />
      default:
        return <Clock className="h-5 w-5 text-gray-400" />
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'healthy':
        return 'text-green-700 bg-green-50 border-green-200'
      case 'warning':
        return 'text-yellow-700 bg-yellow-50 border-yellow-200'
      case 'error':
        return 'text-red-700 bg-red-50 border-red-200'
      default:
        return 'text-gray-700 bg-gray-50 border-gray-200'
    }
  }

  const formatResponseTime = (time: number | null) => {
    if (time === null) return 'N/A'
    if (time < 1000) return `${time}ms`
    return `${(time / 1000).toFixed(1)}s`
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <XCircle className="h-5 w-5 text-red-500" />
            <span className="text-red-700 font-medium">Health Check Failed</span>
          </div>
          <Button variant="outline" size="sm" onClick={fetchHealthData} disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Retry
          </Button>
        </div>
        <p className="text-red-600 text-sm mt-2">{error}</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h3 className="text-lg font-medium text-gray-900">DNS & Health Status</h3>
          <p className="text-gray-600">Monitor subdomain configuration and accessibility</p>
        </div>
        <Button variant="outline" onClick={fetchHealthData} disabled={loading}>
          <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
          Check Now
        </Button>
      </div>

      {healthData && (
        <div className="space-y-4">
          {/* Overall Status */}
          <div className={`border rounded-lg p-4 ${getStatusColor(healthData.health.status)}`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                {getStatusIcon(healthData.health.status)}
                <div>
                  <h4 className="font-medium capitalize">{healthData.health.status}</h4>
                  <p className="text-sm opacity-75">
                    Last checked: {new Date(healthData.checked_at).toLocaleString()}
                  </p>
                </div>
              </div>
              <a
                href={healthData.organization.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center space-x-1 text-sm hover:underline"
              >
                <span>{healthData.organization.url}</span>
                <ExternalLink className="h-4 w-4" />
              </a>
            </div>
          </div>

          {/* Detailed Checks */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border rounded-lg p-4">
              <div className="flex items-center space-x-2 mb-2">
                <Globe className="h-4 w-4 text-blue-500" />
                <span className="font-medium text-sm">DNS Resolution</span>
              </div>
              <div className="flex items-center space-x-2">
                {healthData.health.checks.dns_resolution ? (
                  <CheckCircle className="h-4 w-4 text-green-500" />
                ) : (
                  <XCircle className="h-4 w-4 text-red-500" />
                )}
                <span className="text-sm">
                  {healthData.health.checks.dns_resolution ? 'Resolving' : 'Failed'}
                </span>
              </div>
            </div>

            <div className="bg-white border rounded-lg p-4">
              <div className="flex items-center space-x-2 mb-2">
                <Shield className="h-4 w-4 text-green-500" />
                <span className="font-medium text-sm">SSL Certificate</span>
              </div>
              <div className="flex items-center space-x-2">
                {healthData.health.checks.ssl_certificate ? (
                  <CheckCircle className="h-4 w-4 text-green-500" />
                ) : (
                  <XCircle className="h-4 w-4 text-red-500" />
                )}
                <span className="text-sm">
                  {healthData.health.checks.ssl_certificate ? 'Valid' : 'Invalid'}
                </span>
              </div>
            </div>

            <div className="bg-white border rounded-lg p-4">
              <div className="flex items-center space-x-2 mb-2">
                <Server className="h-4 w-4 text-purple-500" />
                <span className="font-medium text-sm">Response Status</span>
              </div>
              <div className="flex items-center space-x-2">
                {healthData.health.checks.response_status ? (
                  <CheckCircle className="h-4 w-4 text-green-500" />
                ) : (
                  <XCircle className="h-4 w-4 text-red-500" />
                )}
                <span className="text-sm">
                  {healthData.health.checks.response_status ? 'OK' : 'Error'}
                </span>
              </div>
            </div>

            <div className="bg-white border rounded-lg p-4">
              <div className="flex items-center space-x-2 mb-2">
                <Clock className="h-4 w-4 text-orange-500" />
                <span className="font-medium text-sm">Response Time</span>
              </div>
              <div className="flex items-center space-x-2">
                {healthData.health.checks.response_time !== null && healthData.health.checks.response_time < 3000 ? (
                  <CheckCircle className="h-4 w-4 text-green-500" />
                ) : healthData.health.checks.response_time !== null ? (
                  <AlertTriangle className="h-4 w-4 text-yellow-500" />
                ) : (
                  <XCircle className="h-4 w-4 text-red-500" />
                )}
                <span className="text-sm">
                  {formatResponseTime(healthData.health.checks.response_time)}
                </span>
              </div>
            </div>
          </div>

          {/* Errors */}
          {healthData.health.errors.length > 0 && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4">
              <h4 className="font-medium text-red-900 mb-2">Issues Found</h4>
              <ul className="list-disc list-inside space-y-1">
                {healthData.health.errors.map((error, index) => (
                  <li key={index} className="text-red-700 text-sm">{error}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Recommendations */}
          {healthData.health.recommendations.length > 0 && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <h4 className="font-medium text-blue-900 mb-2">Recommendations</h4>
              <ul className="list-disc list-inside space-y-1">
                {healthData.health.recommendations.map((recommendation, index) => (
                  <li key={index} className="text-blue-700 text-sm">{recommendation}</li>
                ))}
              </ul>
            </div>
          )}

          {/* DNS Configuration Help */}
          <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
            <h4 className="font-medium text-gray-900 mb-2">DNS Configuration</h4>
            <div className="text-sm text-gray-600 space-y-2">
              <p>To configure DNS for <code className="bg-gray-200 px-1 rounded">{subdomain}.company.com</code>:</p>
              <ol className="list-decimal list-inside space-y-1 ml-4">
                <li>Add a CNAME record pointing to your deployment (e.g., Vercel)</li>
                <li>Or add an A record pointing to your server IP</li>
                <li>Ensure SSL certificate is configured for HTTPS</li>
                <li>Allow up to 24-48 hours for DNS propagation</li>
              </ol>
            </div>
          </div>
        </div>
      )}

      {loading && !healthData && (
        <div className="flex items-center justify-center h-32">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900"></div>
        </div>
      )}
    </div>
  )
}