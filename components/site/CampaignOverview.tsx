'use client'

import React from 'react'
import { Campaign } from '@/lib/types'
import { OrganizationBrand } from '@/lib/types/enhanced'
import { BrandedCard } from '@/components/ui/branded-card'

interface CampaignOverviewProps {
  campaign: Campaign
  brand: OrganizationBrand
}

export const CampaignOverview = React.memo<CampaignOverviewProps>(function CampaignOverview({ 
  campaign, 
  brand 
}) {
  return (
    <div className="space-y-6">
      <BrandedCard brand={brand}>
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

      <HowToParticipate brand={brand} />
    </div>
  )
}))

interface HowToParticipateProps {
  brand: OrganizationBrand
}

const HowToParticipate = React.memo<HowToParticipateProps>(function HowToParticipate({ brand }) {
  const steps = [
    {
      number: '1',
      title: 'Enable Sound Detection',
      description: 'Allow microphone access to automatically detect sounds at checkpoints'
    },
    {
      number: '2', 
      title: 'Visit Checkpoints',
      description: 'Go to the designated locations and listen for the unique sounds'
    },
    {
      number: '3',
      title: 'Collect Stamps', 
      description: 'Stamps are automatically collected when sounds are detected'
    },
    {
      number: '4',
      title: 'Win Rewards',
      description: 'Complete the campaign requirements to claim your rewards'
    }
  ]

  return (
    <BrandedCard brand={brand}>
      <h3 className="text-lg font-semibold text-gray-900 mb-3">How to Participate</h3>
      <div className="space-y-3">
        {steps.map((step) => (
          <ParticipationStep
            key={step.number}
            number={step.number}
            title={step.title}
            description={step.description}
          />
        ))}
      </div>
    </BrandedCard>
  )
}))

interface ParticipationStepProps {
  number: string
  title: string
  description: string
}

const ParticipationStep = React.memo<ParticipationStepProps>(function ParticipationStep({ 
  number, 
  title, 
  description 
}) {
  return (
    <div className="flex items-start">
      <div className="w-6 h-6 rounded-full bg-blue-100 flex items-center justify-center mr-3 mt-0.5">
        <span className="text-xs font-bold text-blue-600">{number}</span>
      </div>
      <div>
        <div className="font-medium">{title}</div>
        <div className="text-sm text-gray-600">{description}</div>
      </div>
    </div>
  )
})