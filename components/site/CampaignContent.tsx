'use client'

import React, { useState, useEffect, useMemo, useCallback } from 'react'
import { BrandedButton, BrandedCard } from '@/components/site/BrandedLayout'
import { StampCollection } from '@/components/site/StampCollection'
import { PrivacyConsent } from '@/components/site/PrivacyConsent'
import { CampaignOverview } from './CampaignOverview'
import { CampaignCollectionTab } from './CampaignCollectionTab'
import { CheckpointList } from './CheckpointList'
import { CampaignRewards } from './CampaignRewards'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useAnonymousTracking } from '@/hooks/useAnonymousTracking'
import { Calendar, MapPin, Trophy, Users, Clock, Info } from 'lucide-react'
import Image from 'next/image'
import { format } from 'date-fns'

interface CampaignContentProps {
  campaign: {
    id: string
    title: string
    slug: string
    description?: string
    hero_image_url?: string
    rules_markdown?: string
    period?: string
    completion_policy: any
    reward_policy: any
    fp_db_url?: string
    checkpoints: any[]
  }
  organization: {
    id: string
    name: string
    subdomain: string
    brand: any
  }
  isPreview?: boolean
}

export function CampaignContent({ campaign, organization, isPreview = false }: CampaignContentProps) {
  const [hasAcceptedTerms, setHasAcceptedTerms] = useState(false)
  const [activeTab, setActiveTab] = useState('overview')

  // Anonymous user tracking
  const {
    anonymousId,
    isReady: trackingReady,
    hasConsent,
    addCampaignParticipation
  } = useAnonymousTracking({
    autoInitialize: false, // Wait for privacy consent
    trackCampaign: campaign.slug
  })

  // Check if user has accepted terms
  useEffect(() => {
    const acceptedTerms = localStorage.getItem(`campaign_${campaign.id}_terms_accepted`)
    setHasAcceptedTerms(!!acceptedTerms)
  }, [campaign.id])

  // Track campaign participation when tracking is ready
  useEffect(() => {
    if (trackingReady && anonymousId) {
      addCampaignParticipation(campaign.slug)
    }
  }, [trackingReady, anonymousId, campaign.slug, addCampaignParticipation])

  // Parse campaign period with useMemo
  const { startDate, endDate } = useMemo(() => {
    let start: Date | null = null
    let end: Date | null = null
    
    if (campaign.period) {
      try {
        const periodMatch = campaign.period.match(/\[([^,]+),([^)]+)\)/)
        if (periodMatch) {
          start = new Date(periodMatch[1])
          end = new Date(periodMatch[2])
        }
      } catch {
        // Ignore parsing errors
      }
    }
    
    return { startDate: start, endDate: end }
  }, [campaign.period])

  const handleAcceptTerms = useCallback(() => {
    localStorage.setItem(`campaign_${campaign.id}_terms_accepted`, 'true')
    setHasAcceptedTerms(true)
  }, [campaign.id])

  const handleStampCollected = useCallback((stamp: any) => {
    console.log('Stamp collected:', stamp)
    // Could show a toast notification or animation here
  }, [])

  const handleCompletionDetected = useCallback((completion: any) => {
    console.log('Campaign completed:', completion)
    // Redirect to completion screen or show completion modal
    setActiveTab('rewards')
  }, [])

  // Memoize checkpoint filtering
  const { soundCheckpoints, otherCheckpoints } = useMemo(() => {
    const sound = campaign.checkpoints.filter(cp => cp.type === 'SOUND')
    const other = campaign.checkpoints.filter(cp => cp.type !== 'SOUND')
    return { soundCheckpoints: sound, otherCheckpoints: other }
  }, [campaign.checkpoints])

  // Memoize brand color for performance
  const primaryColor = useMemo(() => 
    organization.brand?.colors?.primary || '#3b82f6', 
    [organization.brand?.colors?.primary]
  )

  return (
    <div className="container mx-auto px-4 py-8">
      {/* Hero Section */}
      <div className="mb-8">
        {campaign.hero_image_url && (
          <div className="relative w-full h-64 md:h-80 mb-6 rounded-lg overflow-hidden">
            <Image
              src={campaign.hero_image_url}
              alt={campaign.title}
              fill
              className="object-cover"
            />
            <div className="absolute inset-0 bg-black bg-opacity-40 flex items-end">
              <div className="p-6 text-white">
                <h1 className="text-3xl md:text-4xl font-bold mb-2">{campaign.title}</h1>
                {campaign.description && (
                  <p className="text-lg opacity-90">{campaign.description}</p>
                )}
              </div>
            </div>
          </div>
        )}

        {!campaign.hero_image_url && (
          <div className="text-center mb-6">
            <h1 className="text-3xl md:text-4xl font-bold text-gray-900 mb-2">
              {campaign.title}
            </h1>
            {campaign.description && (
              <p className="text-lg text-gray-600">{campaign.description}</p>
            )}
          </div>
        )}

        {/* Campaign Info */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {(startDate || endDate) && (
            <BrandedCard brand={organization.brand} className="text-center">
              <Calendar className="w-6 h-6 mx-auto mb-2" style={{ color: primaryColor }} />
              <div className="text-sm font-medium text-gray-900">Campaign Period</div>
              <div className="text-xs text-gray-600">
                {startDate && format(startDate, 'MMM d')} - {endDate && format(endDate, 'MMM d, yyyy')}
              </div>
            </BrandedCard>
          )}

          <BrandedCard brand={organization.brand} className="text-center">
            <MapPin className="w-6 h-6 mx-auto mb-2" style={{ color: primaryColor }} />
            <div className="text-sm font-medium text-gray-900">Checkpoints</div>
            <div className="text-xs text-gray-600">
              {campaign.checkpoints.length} locations to visit
            </div>
          </BrandedCard>

          <BrandedCard brand={organization.brand} className="text-center">
            <Trophy className="w-6 h-6 mx-auto mb-2" style={{ color: primaryColor }} />
            <div className="text-sm font-medium text-gray-900">Rewards</div>
            <div className="text-xs text-gray-600">
              Collect stamps to win prizes
            </div>
          </BrandedCard>
        </div>
      </div>

      {/* Privacy Consent */}
      {!isPreview && (
        <PrivacyConsent
          organization={organization}
          campaignSlug={campaign.slug}
          onConsentGranted={() => {
            // Tracking will be initialized automatically
          }}
          onConsentDenied={() => {
            // User declined tracking, but can still participate with limited features
          }}
        />
      )}

      {/* Terms Acceptance */}
      {!isPreview && !hasAcceptedTerms && hasConsent && (
        <Alert className="mb-6">
          <Info className="h-4 w-4" />
          <AlertDescription>
            <div className="flex items-center justify-between">
              <span>
                By participating in this campaign, you agree to the terms and conditions.
              </span>
              <BrandedButton
                variant="primary"
                size="sm"
                brand={organization.brand}
                onClick={handleAcceptTerms}
              >
                Accept & Start
              </BrandedButton>
            </div>
          </AlertDescription>
        </Alert>
      )}

      {/* Preview Notice */}
      {isPreview && (
        <Alert className="mb-6 border-blue-200 bg-blue-50">
          <Info className="h-4 w-4 text-blue-600" />
          <AlertDescription className="text-blue-800">
            <strong>Preview Mode:</strong> This is a preview of how the campaign will appear to users. 
            Stamp collection and tracking features are disabled in preview mode.
          </AlertDescription>
        </Alert>
      )}

      {/* Main Content */}
      {(isPreview || (hasAcceptedTerms && hasConsent && anonymousId)) && (
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="collect" disabled={isPreview}>Collect</TabsTrigger>
            <TabsTrigger value="checkpoints">Locations</TabsTrigger>
            <TabsTrigger value="rewards">Rewards</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-6">
            <CampaignOverview campaign={campaign} brand={organization.brand} />
          </TabsContent>

          <TabsContent value="collect">
            <CampaignCollectionTab
              isPreview={isPreview}
              campaign={campaign}
              organization={organization}
              anonymousId={anonymousId}
              onStampCollected={handleStampCollected}
              onCompletionDetected={handleCompletionDetected}
            />
          </TabsContent>

          <TabsContent value="checkpoints" className="space-y-4">
            <CheckpointList
              checkpoints={soundCheckpoints}
              title="Sound Checkpoints"
              brand={organization.brand}
              variant="sound"
            />
            <CheckpointList
              checkpoints={otherCheckpoints}
              title="Other Checkpoints"
              brand={organization.brand}
              variant="other"
            />
          </TabsContent>

          <TabsContent value="rewards">
            <CampaignRewards brand={organization.brand} />
          </TabsContent>
        </Tabs>
      )}
    </div>
  )
}