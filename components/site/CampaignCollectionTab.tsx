'use client'

import React from 'react'
import { Campaign, Organization } from '@/lib/types'
import { BrandedCard } from '@/components/ui/branded-card'
import { StampCollection } from '@/components/site/StampCollection'

interface CampaignCollectionTabProps {
  isPreview: boolean
  campaign: Campaign
  organization: Organization
  anonymousId: string | null
  onStampCollected: (checkpoint: any) => void
  onCompletionDetected: () => void
}

export const CampaignCollectionTab = React.memo<CampaignCollectionTabProps>(function CampaignCollectionTab({
  isPreview,
  campaign,
  organization,
  anonymousId,
  onStampCollected,
  onCompletionDetected
}) {
  if (isPreview) {
    return (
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
    )
  }

  return (
    <StampCollection
      campaign={campaign}
      organization={organization}
      anonId={anonymousId}
      onStampCollected={onStampCollected}
      onCompletionDetected={onCompletionDetected}
    />
  )
})