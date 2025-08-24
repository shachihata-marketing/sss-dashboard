'use client'

import React, { useState, useEffect } from 'react'
import { BrandedButton, BrandedCard } from '@/components/site/BrandedLayout'
import { StampCollection } from '@/components/site/StampCollection'
import { PrivacyConsent } from '@/components/site/PrivacyConsent'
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

  // Parse campaign period
  let startDate: Date | null = null
  let endDate: Date | null = null
  
  if (campaign.period) {
    try {
      const periodMatch = campaign.period.match(/\[([^,]+),([^)]+)\)/)
      if (periodMatch) {
        startDate = new Date(periodMatch[1])
        endDate = new Date(periodMatch[2])
      }
    } catch {
      // Ignore parsing errors
    }
  }

  const handleAcceptTerms = () => {
    localStorage.setItem(`campaign_${campaign.id}_terms_accepted`, 'true')
    setHasAcceptedTerms(true)
  }

  const handleStampCollected = (stamp: any) => {
    console.log('Stamp collected:', stamp)
    // Could show a toast notification or animation here
  }

  const handleCompletionDetected = (completion: any) => {
    console.log('Campaign completed:', completion)
    // Redirect to completion screen or show completion modal
    setActiveTab('rewards')
  }

  const soundCheckpoints = campaign.checkpoints.filter(cp => cp.type === 'SOUND')
  const otherCheckpoints = campaign.checkpoints.filter(cp => cp.type !== 'SOUND')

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
              <Calendar className="w-6 h-6 mx-auto mb-2" style={{ color: organization.brand?.colors?.primary || '#3b82f6' }} />
              <div className="text-sm font-medium text-gray-900">Campaign Period</div>
              <div className="text-xs text-gray-600">
                {startDate && format(startDate, 'MMM d')} - {endDate && format(endDate, 'MMM d, yyyy')}
              </div>
            </BrandedCard>
          )}

          <BrandedCard brand={organization.brand} className="text-center">
            <MapPin className="w-6 h-6 mx-auto mb-2" style={{ color: organization.brand?.colors?.primary || '#3b82f6' }} />
            <div className="text-sm font-medium text-gray-900">Checkpoints</div>
            <div className="text-xs text-gray-600">
              {campaign.checkpoints.length} locations to visit
            </div>
          </BrandedCard>

          <BrandedCard brand={organization.brand} className="text-center">
            <Trophy className="w-6 h-6 mx-auto mb-2" style={{ color: organization.brand?.colors?.primary || '#3b82f6' }} />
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
            <BrandedCard brand={organization.brand}>
              <h2 className="text-xl font-bold text-gray-900 mb-4">About This Campaign</h2>
              {campaign.rules_markdown ? (
                <div className="prose prose-sm max-w-none">
                  {/* In a real app, you'd use a markdown parser like react-markdown */}
                  <div dangerouslySetInnerHTML={{ __html: campaign.rules_markdown.replace(/\n/g, '<br/>') }} />
                </div>
              ) : (
                <p className="text-gray-600">
                  Join the {campaign.title} campaign and collect stamps by visiting designated locations. 
                  Complete the campaign to win exciting rewards!
                </p>
              )}
            </BrandedCard>

            <BrandedCard brand={organization.brand}>
              <h3 className="text-lg font-semibold text-gray-900 mb-3">How to Participate</h3>
              <div className="space-y-3">
                <div className="flex items-start">
                  <div className="w-6 h-6 rounded-full bg-blue-100 flex items-center justify-center mr-3 mt-0.5">
                    <span className="text-xs font-bold text-blue-600">1</span>
                  </div>
                  <div>
                    <div className="font-medium">Enable Sound Detection</div>
                    <div className="text-sm text-gray-600">Allow microphone access to automatically detect sounds at checkpoints</div>
                  </div>
                </div>
                <div className="flex items-start">
                  <div className="w-6 h-6 rounded-full bg-blue-100 flex items-center justify-center mr-3 mt-0.5">
                    <span className="text-xs font-bold text-blue-600">2</span>
                  </div>
                  <div>
                    <div className="font-medium">Visit Checkpoints</div>
                    <div className="text-sm text-gray-600">Go to the designated locations and listen for the unique sounds</div>
                  </div>
                </div>
                <div className="flex items-start">
                  <div className="w-6 h-6 rounded-full bg-blue-100 flex items-center justify-center mr-3 mt-0.5">
                    <span className="text-xs font-bold text-blue-600">3</span>
                  </div>
                  <div>
                    <div className="font-medium">Collect Stamps</div>
                    <div className="text-sm text-gray-600">Stamps are automatically collected when sounds are detected</div>
                  </div>
                </div>
                <div className="flex items-start">
                  <div className="w-6 h-6 rounded-full bg-blue-100 flex items-center justify-center mr-3 mt-0.5">
                    <span className="text-xs font-bold text-blue-600">4</span>
                  </div>
                  <div>
                    <div className="font-medium">Win Rewards</div>
                    <div className="text-sm text-gray-600">Complete the campaign requirements to claim your rewards</div>
                  </div>
                </div>
              </div>
            </BrandedCard>
          </TabsContent>

          <TabsContent value="collect">
            {isPreview ? (
              <BrandedCard brand={organization.brand}>
                <div className="text-center py-8">
                  <div className="text-4xl mb-4">🎯</div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">Stamp Collection Preview</h3>
                  <p className="text-gray-600 mb-4">
                    In the live campaign, users would interact with the stamp collection interface here.
                  </p>
                  <p className="text-sm text-gray-500">
                    Features include sound recognition, progress tracking, and automatic completion detection.
                  </p>
                </div>
              </BrandedCard>
            ) : (
              <StampCollection
                campaign={campaign}
                organization={organization}
                anonId={anonymousId}
                onStampCollected={handleStampCollected}
                onCompletionDetected={handleCompletionDetected}
              />
            )}
          </TabsContent>

          <TabsContent value="checkpoints" className="space-y-4">
            {soundCheckpoints.length > 0 && (
              <BrandedCard brand={organization.brand}>
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Sound Checkpoints</h3>
                <div className="space-y-3">
                  {soundCheckpoints.map((checkpoint) => (
                    <div key={checkpoint.id} className="flex items-start p-3 border rounded-lg">
                      <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center mr-3">
                        <MapPin className="w-6 h-6 text-blue-600" />
                      </div>
                      <div className="flex-1">
                        <div className="font-medium text-gray-900">{checkpoint.title}</div>
                        {checkpoint.description && (
                          <div className="text-sm text-gray-600 mt-1">{checkpoint.description}</div>
                        )}
                        {checkpoint.category && (
                          <div className="text-xs text-blue-600 mt-1 capitalize">
                            {checkpoint.category === 'default' ? 'General' : checkpoint.category}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </BrandedCard>
            )}

            {otherCheckpoints.length > 0 && (
              <BrandedCard brand={organization.brand}>
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Other Checkpoints</h3>
                <div className="space-y-3">
                  {otherCheckpoints.map((checkpoint) => (
                    <div key={checkpoint.id} className="flex items-start p-3 border rounded-lg">
                      <div className="w-12 h-12 bg-gray-100 rounded-lg flex items-center justify-center mr-3">
                        <MapPin className="w-6 h-6 text-gray-600" />
                      </div>
                      <div className="flex-1">
                        <div className="font-medium text-gray-900">{checkpoint.title}</div>
                        {checkpoint.description && (
                          <div className="text-sm text-gray-600 mt-1">{checkpoint.description}</div>
                        )}
                        <div className="text-xs text-gray-500 mt-1">
                          Type: {checkpoint.type}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </BrandedCard>
            )}
          </TabsContent>

          <TabsContent value="rewards">
            <BrandedCard brand={organization.brand}>
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Campaign Rewards</h3>
              <div className="text-center py-6">
                <Trophy className="w-12 h-12 mx-auto mb-3 text-yellow-500" />
                <p className="text-gray-600">
                  Complete the campaign to unlock your rewards!
                </p>
                <p className="text-sm text-gray-500 mt-2">
                  Reward details will be revealed upon completion.
                </p>
              </div>
            </BrandedCard>
          </TabsContent>
        </Tabs>
      )}
    </div>
  )
}