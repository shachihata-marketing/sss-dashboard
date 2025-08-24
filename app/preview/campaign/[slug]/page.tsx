import React from 'react'
import { validatePreviewToken } from '@/lib/preview-tokens'
import { redirect } from 'next/navigation'
import { CampaignContent } from '@/components/site/CampaignContent'
import { CampaignEndedPage } from '@/components/site/CampaignEndedPage'
import { createSupabaseAdminClient } from '@/lib/supabase'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { AlertCircle } from 'lucide-react'

interface PreviewCampaignPageProps {
  params: { slug: string }
  searchParams: { token?: string }
}

async function getOrganization(organizationId: string) {
  const supabase = createSupabaseAdminClient()
  
  const { data: organization, error } = await supabase
    .from('organizations')
    .select('id, name, subdomain, brand, options')
    .eq('id', organizationId)
    .single()

  if (error || !organization) {
    return null
  }

  return {
    id: organization.id,
    name: organization.name,
    subdomain: organization.subdomain,
    brand: organization.brand || {},
    options: organization.options || {}
  }
}

export default async function PreviewCampaignPage({ 
  params, 
  searchParams 
}: PreviewCampaignPageProps) {
  const { slug } = params
  const { token } = searchParams

  if (!token) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            Preview token is required to view this campaign.
          </AlertDescription>
        </Alert>
      </div>
    )
  }

  // Validate preview token
  const validation = await validatePreviewToken(token)

  if (!validation.isValid || validation.token?.type !== 'campaign') {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            Invalid or expired campaign preview token.
          </AlertDescription>
        </Alert>
      </div>
    )
  }

  const campaign = validation.resource

  if (!campaign) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            Campaign not found or has been deleted.
          </AlertDescription>
        </Alert>
      </div>
    )
  }

  // Verify slug matches (optional security check)
  if (campaign.slug !== slug) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            Campaign slug mismatch. Invalid preview URL.
          </AlertDescription>
        </Alert>
      </div>
    )
  }

  // Get organization data
  const organization = await getOrganization(validation.token.organization_id)

  if (!organization) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            Organization not found or has been deleted.
          </AlertDescription>
        </Alert>
      </div>
    )
  }

  // Check campaign period for preview context
  const now = new Date()
  let campaignStatus: 'active' | 'not_started' | 'ended' = 'active'

  if (campaign.period) {
    try {
      const periodMatch = campaign.period.match(/\[([^,]+),([^)]+)\)/)
      if (periodMatch) {
        const start = new Date(periodMatch[1])
        const end = new Date(periodMatch[2])
        
        if (now < start) {
          campaignStatus = 'not_started'
        } else if (now >= end) {
          campaignStatus = 'ended'
        }
      }
    } catch {
      campaignStatus = 'ended'
    }
  }

  // In preview mode, show content regardless of status with a notice
  const showStatusNotice = campaign.status !== 'published' || campaignStatus !== 'active'

  return (
    <div>
      {/* Preview Status Notice */}
      {showStatusNotice && (
        <div className="bg-yellow-50 border-b border-yellow-200 px-4 py-3">
          <div className="container mx-auto">
            <Alert className="border-yellow-300 bg-yellow-50">
              <AlertCircle className="h-4 w-4 text-yellow-600" />
              <AlertDescription className="text-yellow-800">
                <div className="space-y-1">
                  {campaign.status !== 'published' && (
                    <p><strong>Status:</strong> This campaign is currently in {campaign.status} status and not visible to the public.</p>
                  )}
                  {campaignStatus === 'not_started' && (
                    <p><strong>Period:</strong> Campaign has not started yet.</p>
                  )}
                  {campaignStatus === 'ended' && (
                    <p><strong>Period:</strong> Campaign has ended.</p>
                  )}
                  <p className="text-sm">This is a preview - the actual experience may differ.</p>
                </div>
              </AlertDescription>
            </Alert>
          </div>
        </div>
      )}

      {/* Campaign Content */}
      <CampaignContent
        campaign={campaign}
        organization={organization}
        isPreview={true}
      />
    </div>
  )
}

export async function generateMetadata({ params, searchParams }: PreviewCampaignPageProps) {
  const { slug } = params
  const { token } = searchParams

  if (!token) {
    return {
      title: 'Preview - Campaign Not Found',
      description: 'Campaign preview requires a valid token.'
    }
  }

  const validation = await validatePreviewToken(token)

  if (!validation.isValid || !validation.resource) {
    return {
      title: 'Preview - Campaign Not Found',
      description: 'Invalid or expired preview token.'
    }
  }

  const campaign = validation.resource
  const organization = await getOrganization(validation.token!.organization_id)

  return {
    title: `Preview: ${campaign.title} - ${organization?.name || 'Campaign'}`,
    description: `Preview of ${campaign.title} campaign. ${campaign.description || ''}`,
    robots: 'noindex, nofollow' // Prevent indexing of preview pages
  }
}