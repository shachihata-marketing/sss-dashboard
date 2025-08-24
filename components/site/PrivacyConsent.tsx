'use client'

import React, { useState } from 'react'
import { BrandedButton, BrandedCard } from '@/components/site/BrandedLayout'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { 
  Shield, 
  Info, 
  CheckCircle, 
  XCircle, 
  Eye, 
  EyeOff,
  Settings,
  Trash2
} from 'lucide-react'
import { useAnonymousTrackingWithPrivacy } from '@/hooks/useAnonymousTracking'

interface PrivacyConsentProps {
  organization: {
    id: string
    name: string
    subdomain: string
    brand: any
  }
  campaignSlug?: string
  onConsentGranted?: () => void
  onConsentDenied?: () => void
}

export function PrivacyConsent({
  organization,
  campaignSlug,
  onConsentGranted,
  onConsentDenied
}: PrivacyConsentProps) {
  const [showDetails, setShowDetails] = useState(false)
  
  const {
    hasConsent,
    needsConsent,
    grantConsent,
    denyConsent,
    revokeConsent,
    getPrivacyInfo,
    anonymousId,
    confidenceScore,
    visitCount,
    campaigns
  } = useAnonymousTrackingWithPrivacy(campaignSlug)

  const privacyInfo = getPrivacyInfo()

  const handleGrantConsent = () => {
    grantConsent()
    onConsentGranted?.()
  }

  const handleDenyConsent = () => {
    denyConsent()
    onConsentDenied?.()
  }

  const handleRevokeConsent = () => {
    revokeConsent()
  }

  // Don't show anything if consent is already handled
  if (hasConsent === true) {
    return null
  }

  return (
    <div className="space-y-4">
      {needsConsent && (
        <BrandedCard brand={organization.brand} className="border-blue-200 bg-blue-50">
          <div className="flex items-start space-x-3">
            <Shield className="w-6 h-6 text-blue-600 mt-1" />
            <div className="flex-1">
              <h3 className="font-semibold text-blue-900 mb-2">
                Privacy & Anonymous Tracking
              </h3>
              <p className="text-blue-800 text-sm mb-3">
                To provide you with the best experience and track your campaign progress, 
                we use anonymous device fingerprinting. No personal information is collected.
              </p>

              <div className="flex items-center space-x-2 mb-4">
                <BrandedButton
                  variant="primary"
                  size="sm"
                  brand={organization.brand}
                  onClick={handleGrantConsent}
                >
                  <CheckCircle className="w-4 h-4 mr-1" />
                  Accept
                </BrandedButton>
                
                <BrandedButton
                  variant="outline"
                  size="sm"
                  brand={organization.brand}
                  onClick={handleDenyConsent}
                >
                  <XCircle className="w-4 h-4 mr-1" />
                  Decline
                </BrandedButton>

                <button
                  onClick={() => setShowDetails(!showDetails)}
                  className="text-blue-600 hover:text-blue-800 text-sm flex items-center"
                >
                  {showDetails ? (
                    <>
                      <EyeOff className="w-4 h-4 mr-1" />
                      Hide Details
                    </>
                  ) : (
                    <>
                      <Eye className="w-4 h-4 mr-1" />
                      Learn More
                    </>
                  )}
                </button>
              </div>

              {showDetails && (
                <div className="border-t border-blue-200 pt-3 space-y-3">
                  <div>
                    <h4 className="font-medium text-blue-900 mb-1">What We Collect:</h4>
                    <ul className="text-xs text-blue-700 space-y-1 ml-4">
                      {privacyInfo.dataCollected.map((item, index) => (
                        <li key={index} className="list-disc">{item}</li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <h4 className="font-medium text-blue-900 mb-1">What We DON'T Collect:</h4>
                    <ul className="text-xs text-blue-700 space-y-1 ml-4">
                      {privacyInfo.dataNotCollected.map((item, index) => (
                        <li key={index} className="list-disc">{item}</li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <h4 className="font-medium text-blue-900 mb-1">Purpose:</h4>
                    <ul className="text-xs text-blue-700 space-y-1 ml-4">
                      {privacyInfo.purpose.map((item, index) => (
                        <li key={index} className="list-disc">{item}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="bg-blue-100 p-2 rounded text-xs text-blue-800">
                    <strong>Your Rights:</strong> {privacyInfo.rights}
                  </div>
                </div>
              )}
            </div>
          </div>
        </BrandedCard>
      )}

      {hasConsent === false && (
        <Alert>
          <Info className="h-4 w-4" />
          <AlertDescription>
            Anonymous tracking is disabled. Some features like progress tracking may not work properly.
            <button
              onClick={handleGrantConsent}
              className="ml-2 text-blue-600 hover:text-blue-800 underline"
            >
              Enable tracking
            </button>
          </AlertDescription>
        </Alert>
      )}
    </div>
  )
}

// Privacy dashboard component for settings
export function PrivacyDashboard({
  organization
}: {
  organization: {
    id: string
    name: string
    subdomain: string
    brand: any
  }
}) {
  const {
    hasConsent,
    anonymousId,
    confidenceScore,
    visitCount,
    campaigns,
    fingerprint,
    firstVisit,
    lastVisit,
    revokeConsent,
    clearTracking,
    getPrivacyInfo
  } = useAnonymousTrackingWithPrivacy()

  const privacyInfo = getPrivacyInfo()

  if (hasConsent !== true) {
    return (
      <BrandedCard brand={organization.brand}>
        <div className="text-center py-6">
          <Shield className="w-12 h-12 mx-auto mb-3 text-gray-400" />
          <h3 className="font-semibold text-gray-900 mb-2">No Tracking Data</h3>
          <p className="text-gray-600 text-sm">
            Anonymous tracking is not enabled, so there's no data to display.
          </p>
        </div>
      </BrandedCard>
    )
  }

  return (
    <div className="space-y-6">
      {/* Status Overview */}
      <BrandedCard brand={organization.brand}>
        <h2 className="text-xl font-bold text-gray-900 mb-4 flex items-center">
          <Settings className="w-6 h-6 mr-2" />
          Privacy & Tracking Status
        </h2>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
          <div className="text-center">
            <div className="text-lg font-bold" style={{ color: organization.brand?.colors?.primary || '#3b82f6' }}>
              {anonymousId?.substring(0, 8)}...
            </div>
            <div className="text-xs text-gray-600">Anonymous ID</div>
          </div>

          <div className="text-center">
            <div className="text-lg font-bold text-gray-900">
              {confidenceScore}%
            </div>
            <div className="text-xs text-gray-600">Confidence</div>
          </div>

          <div className="text-center">
            <div className="text-lg font-bold text-gray-900">
              {visitCount}
            </div>
            <div className="text-xs text-gray-600">Visits</div>
          </div>

          <div className="text-center">
            <div className="text-lg font-bold text-gray-900">
              {campaigns.length}
            </div>
            <div className="text-xs text-gray-600">Campaigns</div>
          </div>
        </div>

        <div className="flex items-center justify-between pt-4 border-t">
          <div className="text-sm text-gray-600">
            Tracking enabled since {firstVisit && new Date(firstVisit).toLocaleDateString()}
          </div>
          
          <div className="space-x-2">
            <BrandedButton
              variant="outline"
              size="sm"
              brand={organization.brand}
              onClick={clearTracking}
            >
              <Trash2 className="w-4 h-4 mr-1" />
              Clear Data
            </BrandedButton>
            
            <BrandedButton
              variant="outline"
              size="sm"
              brand={organization.brand}
              onClick={revokeConsent}
            >
              Disable Tracking
            </BrandedButton>
          </div>
        </div>
      </BrandedCard>

      {/* Campaigns Participated */}
      {campaigns.length > 0 && (
        <BrandedCard brand={organization.brand}>
          <h3 className="font-semibold text-gray-900 mb-3">Campaigns Participated</h3>
          <div className="flex flex-wrap gap-2">
            {campaigns.map((campaign, index) => (
              <Badge key={index} variant="outline">
                {campaign}
              </Badge>
            ))}
          </div>
        </BrandedCard>
      )}

      {/* Device Information */}
      {fingerprint && (
        <BrandedCard brand={organization.brand}>
          <h3 className="font-semibold text-gray-900 mb-3">Device Fingerprint Components</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
            <div>
              <span className="font-medium">Platform:</span> {fingerprint.components.platform}
            </div>
            <div>
              <span className="font-medium">Screen:</span> {fingerprint.components.screenResolution}
            </div>
            <div>
              <span className="font-medium">Timezone:</span> {fingerprint.components.timezone}
            </div>
            <div>
              <span className="font-medium">Language:</span> {fingerprint.components.language}
            </div>
            <div>
              <span className="font-medium">Fonts Available:</span> {fingerprint.components.fonts.length}
            </div>
            <div>
              <span className="font-medium">Plugins:</span> {fingerprint.components.plugins.length}
            </div>
          </div>
        </BrandedCard>
      )}

      {/* Privacy Information */}
      <BrandedCard brand={organization.brand}>
        <h3 className="font-semibold text-gray-900 mb-3">Privacy Information</h3>
        <div className="space-y-3 text-sm">
          <div>
            <h4 className="font-medium text-gray-800">Data Retention:</h4>
            <p className="text-gray-600">{privacyInfo.retention}</p>
          </div>
          <div>
            <h4 className="font-medium text-gray-800">Your Rights:</h4>
            <p className="text-gray-600">{privacyInfo.rights}</p>
          </div>
        </div>
      </BrandedCard>
    </div>
  )
}