import React from 'react'
import { headers } from 'next/headers'
import { getOrganizationContext } from '@/lib/organization'
import { createOrgScopedSupabaseClient } from '@/lib/supabase'
import { CampaignEndedPage } from '@/components/site/CampaignEndedPage'
import { CampaignContent } from '@/components/site/CampaignContent'
import { redirect } from 'next/navigation'

interface CampaignPageProps {
  params: { slug: string }
}

async function getCampaign(organizationId: string, slug: string) {
  const supabase = createOrgScopedSupabaseClient(organizationId)
  
  const { data: campaign, error } = await supabase
    .from('campaigns')
    .select(`
      id,
      title,
      slug,
      description,
      hero_image_url,
      rules_markdown,
      period,
      status,
      completion_policy,
      reward_policy,
      fp_db_url,
      checkpoints (
        id,
        title,
        description,
        type,
        meta,
        category,
        image_url,
        sort_order
      )
    `)
    .eq('slug', slug)
    .eq('organization_id', organizationId)
    .single()

  if (error) {
    console.error('Error fetching campaign:', error)
    return null
  }

  return campaign
}

export default async function CampaignPage({ params }: CampaignPageProps) {
  const { slug } = params
  const orgContext = getOrganizationContext()

  if (!orgContext) {
    redirect('/')
  }

  const campaign = await getCampaign(orgContext.id, slug)

  if (!campaign) {
    return (
      <CampaignEndedPage
        organization={orgContext}
        reason="invalid"
      />
    )
  }

  // Check campaign status
  if (campaign.status !== 'published') {
    return (
      <CampaignEndedPage
        organization={orgContext}
        campaign={campaign}
        reason="invalid"
      />
    )
  }

  // Check campaign period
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

  if (campaignStatus !== 'active') {
    return (
      <CampaignEndedPage
        organization={orgContext}
        campaign={campaign}
        reason={campaignStatus}
      />
    )
  }

  return (
    <CampaignContent
      campaign={campaign}
      organization={orgContext}
    />
  )
}

export async function generateMetadata({ params }: CampaignPageProps) {
  const { slug } = params
  const orgContext = getOrganizationContext()

  if (!orgContext) {
    return {
      title: 'Campaign Not Found',
      description: 'The requested campaign could not be found.'
    }
  }

  const campaign = await getCampaign(orgContext.id, slug)

  if (!campaign) {
    return {
      title: 'Campaign Not Found',
      description: 'The requested campaign could not be found.'
    }
  }

  return {
    title: `${campaign.title} - ${orgContext.name}`,
    description: campaign.description || `Join the ${campaign.title} campaign and collect stamps to win rewards!`,
    openGraph: {
      title: `${campaign.title} - ${orgContext.name}`,
      description: campaign.description || `Join the ${campaign.title} campaign and collect stamps to win rewards!`,
      images: campaign.hero_image_url ? [campaign.hero_image_url] : undefined,
    }
  }
}