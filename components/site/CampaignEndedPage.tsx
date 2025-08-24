import React from 'react'
import { BrandedLayout, BrandedButton, BrandedCard } from '@/components/site/BrandedLayout'
import { Clock, Calendar, Home } from 'lucide-react'
import Link from 'next/link'
import { format } from 'date-fns'

interface CampaignEndedPageProps {
  organization: {
    id: string
    name: string
    subdomain: string
    brand: any
  }
  campaign?: {
    id: string
    title: string
    description?: string
    period?: string
  }
  reason?: 'ended' | 'not_started' | 'invalid'
}

export function CampaignEndedPage({ 
  organization, 
  campaign, 
  reason = 'ended' 
}: CampaignEndedPageProps) {
  // Parse campaign period if available
  let startDate: Date | null = null
  let endDate: Date | null = null
  
  if (campaign?.period) {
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

  const getStatusMessage = () => {
    switch (reason) {
      case 'not_started':
        return {
          title: 'Campaign Coming Soon',
          message: campaign 
            ? `The campaign "${campaign.title}" hasn't started yet.`
            : 'This campaign hasn\'t started yet.',
          icon: <Calendar className="w-12 h-12 mx-auto mb-4" style={{ color: organization.brand?.colors?.primary || '#3b82f6' }} />
        }
      case 'ended':
        return {
          title: 'Campaign Ended',
          message: campaign 
            ? `The campaign "${campaign.title}" has ended.`
            : 'This campaign has ended.',
          icon: <Clock className="w-12 h-12 mx-auto mb-4" style={{ color: organization.brand?.colors?.primary || '#3b82f6' }} />
        }
      case 'invalid':
        return {
          title: 'Campaign Unavailable',
          message: 'This campaign is currently unavailable.',
          icon: <Clock className="w-12 h-12 mx-auto mb-4" style={{ color: organization.brand?.colors?.primary || '#3b82f6' }} />
        }
      default:
        return {
          title: 'Campaign Not Available',
          message: 'This campaign is not currently available.',
          icon: <Clock className="w-12 h-12 mx-auto mb-4" style={{ color: organization.brand?.colors?.primary || '#3b82f6' }} />
        }
    }
  }

  const status = getStatusMessage()

  return (
    <BrandedLayout organization={organization}>
      <div className="min-h-[calc(100vh-200px)] flex items-center justify-center px-4">
        <div className="max-w-lg w-full text-center">
          <BrandedCard brand={organization.brand}>
            {/* Status Icon */}
            <div className="mb-6">
              {status.icon}
              <div className="w-16 h-1 mx-auto rounded-full" style={{ backgroundColor: organization.brand?.colors?.primary || '#3b82f6' }}></div>
            </div>

            {/* Content */}
            <h1 className="text-2xl font-bold text-gray-900 mb-3">
              {status.title}
            </h1>
            
            <p className="text-gray-600 mb-4">
              {status.message}
            </p>

            {/* Campaign Details */}
            {campaign && (
              <div className="bg-gray-50 rounded-lg p-4 mb-6 text-left">
                <h3 className="font-semibold text-gray-900 mb-2">{campaign.title}</h3>
                {campaign.description && (
                  <p className="text-sm text-gray-600 mb-3">{campaign.description}</p>
                )}
                
                {(startDate || endDate) && (
                  <div className="space-y-2 text-sm">
                    {startDate && (
                      <div className="flex items-center text-gray-600">
                        <Calendar className="w-4 h-4 mr-2" />
                        <span>Started: {format(startDate, 'PPP')}</span>
                      </div>
                    )}
                    {endDate && (
                      <div className="flex items-center text-gray-600">
                        <Clock className="w-4 h-4 mr-2" />
                        <span>
                          {reason === 'ended' ? 'Ended' : 'Ends'}: {format(endDate, 'PPP')}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Action Buttons */}
            <div className="space-y-3">
              <Link href="/" className="block">
                <BrandedButton
                  variant="primary"
                  size="md"
                  brand={organization.brand}
                  className="w-full"
                >
                  <Home className="w-4 h-4 mr-2" />
                  Go to Homepage
                </BrandedButton>
              </Link>

              <Link href="/campaigns" className="block">
                <BrandedButton
                  variant="outline"
                  size="md"
                  brand={organization.brand}
                  className="w-full"
                >
                  View Other Campaigns
                </BrandedButton>
              </Link>
            </div>

            {/* Additional Info */}
            {reason === 'not_started' && startDate && (
              <div className="mt-6 pt-6 border-t border-gray-200">
                <p className="text-sm text-gray-500">
                  Check back on {format(startDate, 'PPP')} when the campaign begins!
                </p>
              </div>
            )}

            {reason === 'ended' && (
              <div className="mt-6 pt-6 border-t border-gray-200">
                <p className="text-sm text-gray-500">
                  Thank you for participating! Stay tuned for future campaigns.
                </p>
              </div>
            )}
          </BrandedCard>
        </div>
      </div>
    </BrandedLayout>
  )
}

// Page component that can be used directly in Next.js pages
export default function CampaignEndedPageWrapper() {
  // This would typically receive props from getServerSideProps or similar
  // For now, showing a generic message
  const defaultOrg = {
    id: '1',
    name: 'Organization',
    subdomain: 'org',
    brand: {}
  }

  return (
    <CampaignEndedPage 
      organization={defaultOrg}
      reason="ended"
    />
  )
}