'use client'

import React from 'react'
import { Trophy } from 'lucide-react'
import { OrganizationBrand } from '@/lib/types/enhanced'
import { BrandedCard } from '@/components/ui/branded-card'

interface CampaignRewardsProps {
  brand: OrganizationBrand
  isCompleted?: boolean
  rewardDetails?: {
    title: string
    description: string
    image?: string
  }
}

export const CampaignRewards = React.memo<CampaignRewardsProps>(function CampaignRewards({ 
  brand, 
  isCompleted = false, 
  rewardDetails 
}) {
  return (
    <BrandedCard brand={brand}>
      <h3 className="text-lg font-semibold text-gray-900 mb-4">Campaign Rewards</h3>
      <div className="text-center py-6">
        <Trophy className="w-12 h-12 mx-auto mb-3 text-yellow-500" />
        
        {isCompleted && rewardDetails ? (
          <div className="space-y-3">
            <h4 className="text-lg font-semibold text-gray-900">{rewardDetails.title}</h4>
            <p className="text-gray-600">{rewardDetails.description}</p>
            {rewardDetails.image && (
              <div className="mt-4">
                <img
                  src={rewardDetails.image}
                  alt={rewardDetails.title}
                  className="max-w-xs mx-auto rounded-lg"
                />
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            <p className="text-gray-600">
              Complete the campaign to unlock your rewards!
            </p>
            <p className="text-sm text-gray-500">
              Reward details will be revealed upon completion.
            </p>
          </div>
        )}
      </div>
    </BrandedCard>
  )
})