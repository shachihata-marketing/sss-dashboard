'use client'

import React, { useState, useEffect } from 'react'
import { Campaign, ValidationResult } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { 
  Globe,
  FileCheck,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Loader2,
  Eye,
  Settings
} from 'lucide-react'

interface CampaignStatusProps {
  campaign: Campaign & {
    organizations?: {
      id: string
      name: string
      subdomain: string
    }
  }
  onStatusChange?: (newStatus: 'draft' | 'published') => void
}

export function CampaignStatus({ campaign, onStatusChange }: CampaignStatusProps) {
  const [validation, setValidation] = useState<ValidationResult | null>(null)
  const [validating, setValidating] = useState(false)
  const [publishing, setPublishing] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    validateCampaign()
  }, [campaign.id])

  const validateCampaign = async () => {
    setValidating(true)
    setError('')

    try {
      const response = await fetch(`/api/admin/campaigns/${campaign.id}/publish/validate`)
      const data = await response.json()

      if (data.success) {
        setValidation(data.data)
      } else {
        setError(data.error || 'Validation failed')
      }
    } catch (error) {
      console.error('Validation error:', error)
      setError('An error occurred during validation')
    } finally {
      setValidating(false)
    }
  }

  const handlePublish = async () => {
    setPublishing(true)
    setError('')

    try {
      const response = await fetch(`/api/admin/campaigns/${campaign.id}/publish`, {
        method: 'POST'
      })

      const data = await response.json()

      if (data.success) {
        onStatusChange?.('published')
        // Re-validate after publishing
        await validateCampaign()
      } else {
        setError(data.error || 'Publishing failed')
        if (data.details?.errors) {
          setValidation({
            valid: false,
            errors: data.details.errors
          })
        }
      }
    } catch (error) {
      console.error('Publishing error:', error)
      setError('An error occurred during publishing')
    } finally {
      setPublishing(false)
    }
  }

  const handleUnpublish = async () => {
    setPublishing(true)
    setError('')

    try {
      const response = await fetch(`/api/admin/campaigns/${campaign.id}/publish`, {
        method: 'DELETE'
      })

      const data = await response.json()

      if (data.success) {
        onStatusChange?.('draft')
        // Re-validate after unpublishing
        await validateCampaign()
      } else {
        setError(data.error || 'Unpublishing failed')
      }
    } catch (error) {
      console.error('Unpublishing error:', error)
      setError('An error occurred during unpublishing')
    } finally {
      setPublishing(false)
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'published':
        return 'bg-green-100 text-green-800 border-green-200'
      case 'draft':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200'
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200'
    }
  }

  const getLiveUrl = () => {
    if (campaign.organizations && campaign.status === 'published') {
      return `https://${campaign.organizations.subdomain}.company.com/${campaign.slug}`
    }
    return null
  }

  const liveUrl = getLiveUrl()

  return (
    <div className="space-y-6">
      {/* Error Alert */}
      {error && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Current Status */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileCheck className="w-5 h-5" />
            Campaign Status
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-2">
              <div className="flex items-center gap-3">
                <Badge 
                  variant="outline" 
                  className={getStatusColor(campaign.status)}
                >
                  {campaign.status.toUpperCase()}
                </Badge>
                <span className="text-sm text-gray-600">
                  {campaign.status === 'published' ? 'Live and accessible to users' : 'Not yet published'}
                </span>
              </div>
              
              {liveUrl && (
                <div className="flex items-center gap-2 text-sm">
                  <Globe className="w-4 h-4 text-gray-500" />
                  <a 
                    href={liveUrl} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="text-blue-600 hover:underline font-mono"
                  >
                    {liveUrl}
                  </a>
                </div>
              )}
            </div>

            <div className="flex gap-2">
              {campaign.status === 'published' && liveUrl && (
                <Button variant="outline" size="sm" asChild>
                  <a href={liveUrl} target="_blank" rel="noopener noreferrer">
                    <Eye className="w-4 h-4 mr-2" />
                    View Live
                  </a>
                </Button>
              )}
              
              {campaign.status === 'draft' ? (
                <Button
                  onClick={handlePublish}
                  disabled={publishing || validating || !validation?.valid}
                  size="sm"
                >
                  {publishing ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Publishing...
                    </>
                  ) : (
                    <>
                      <Globe className="w-4 h-4 mr-2" />
                      Publish Campaign
                    </>
                  )}
                </Button>
              ) : (
                <Button
                  variant="outline"
                  onClick={handleUnpublish}
                  disabled={publishing}
                  size="sm"
                >
                  {publishing ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Unpublishing...
                    </>
                  ) : (
                    <>
                      <Settings className="w-4 h-4 mr-2" />
                      Set to Draft
                    </>
                  )}
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Validation Status */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            {validating ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : validation?.valid ? (
              <CheckCircle className="w-5 h-5 text-green-600" />
            ) : (
              <XCircle className="w-5 h-5 text-red-600" />
            )}
            Publishing Validation
          </CardTitle>
        </CardHeader>
        <CardContent>
          {validating ? (
            <div className="flex items-center gap-2 text-gray-600">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Validating campaign...</span>
            </div>
          ) : validation ? (
            <div className="space-y-4">
              {validation.valid ? (
                <Alert>
                  <CheckCircle className="h-4 w-4" />
                  <AlertTitle>Ready to Publish</AlertTitle>
                  <AlertDescription>
                    All validation checks passed. This campaign is ready to be published and made live.
                  </AlertDescription>
                </Alert>
              ) : (
                <Alert variant="destructive">
                  <XCircle className="h-4 w-4" />
                  <AlertTitle>Validation Issues Found</AlertTitle>
                  <AlertDescription>
                    The following issues must be resolved before publishing:
                  </AlertDescription>
                </Alert>
              )}

              {validation.errors && validation.errors.length > 0 && (
                <div className="space-y-2">
                  <h4 className="font-medium text-sm text-gray-900">Issues to resolve:</h4>
                  <ul className="space-y-1">
                    {validation.errors.map((error, index) => (
                      <li key={index} className="flex items-start gap-2 text-sm text-red-600">
                        <XCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                        <span>{error}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="flex justify-end">
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={validateCampaign}
                  disabled={validating}
                >
                  {validating ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Validating...
                    </>
                  ) : (
                    <>
                      <FileCheck className="w-4 h-4 mr-2" />
                      Re-validate
                    </>
                  )}
                </Button>
              </div>
            </div>
          ) : (
            <p className="text-gray-600">Click re-validate to check campaign status.</p>
          )}
        </CardContent>
      </Card>

      {/* Publishing Guidelines */}
      <Card>
        <CardHeader>
          <CardTitle>Publishing Guidelines</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-3 text-sm">
            <div className="flex items-start gap-3">
              <CheckCircle className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
              <div>
                <p className="font-medium">Before Publishing</p>
                <p className="text-gray-600">Ensure all campaign details, checkpoints, and rewards are configured correctly.</p>
              </div>
            </div>
            
            <div className="flex items-start gap-3">
              <CheckCircle className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
              <div>
                <p className="font-medium">EFP2Kit Setup</p>
                <p className="text-gray-600">Verify the packed.db URL is accessible and contains the correct fingerprint data.</p>
              </div>
            </div>
            
            <div className="flex items-start gap-3">
              <CheckCircle className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
              <div>
                <p className="font-medium">Testing Recommended</p>
                <p className="text-gray-600">Test the campaign flow thoroughly before making it live to users.</p>
              </div>
            </div>
            
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-4 h-4 text-yellow-600 mt-0.5 flex-shrink-0" />
              <div>
                <p className="font-medium">After Publishing</p>
                <p className="text-gray-600">Published campaigns can be unpublished but may affect users currently participating.</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}