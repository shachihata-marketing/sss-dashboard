import React from 'react'
import { headers } from 'next/headers'
import { getOrganizationContext } from '@/lib/organization'
import { createOrgScopedSupabaseClient } from '@/lib/supabase'
import { RewardsContent } from '@/components/site/RewardsContent'
import { CampaignEndedPage } from '@/components/site/CampaignEndedPage'
import { redirect } from 'next/navigation'

interface RewardsPageProps {
  params: { slug: string }
  searchParams: { anon_id?: string }
}

async function getCampaignWithRewards(organizationId: string, slug: string) {
  const supabase = createOrgScopedSupabaseClient(organizationId)
  
  const { data: campaign, error } = await supabase
    .from('campaigns')
    .select(`
      id,
      title,
      slug,
      description,
      hero_image_url,
      status,
      period,
      reward_policy,
      coupons (
        id,
        title,
        description,
        image_url,
        code,
        terms,
        valid_until,
        total_quantity,
        used_quantity
      ),
      roulette_sets (
        id,
        title,
        description,
        roulette_items (
          id,
          title,
          description,
          image_url,
          weight,
          total_quantity,
          used_quantity,
          type
        )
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

async function getUserCompletion(campaignId: string, anonId: string) {
  const supabase = createOrgScopedSupabaseClient()
  
  const { data: completion, error } = await supabase
    .from('campaign_completions')
    .select(`
      id,
      completed_at,
      completion_data,
      coupon_redemptions (
        id,
        redeemed_at,
        coupons (
          id,
          title,
          description,
          code,
          image_url
        )
      ),
      roulette_spins (
        id,
        spin_date,
        result_item_id,
        roulette_items (
          id,
          title,
          description,
          image_url,
          type
        )
      )
    `)
    .eq('campaign_id', campaignId)
    .eq('anon_id', anonId)
    .single()

  if (error) {
    console.error('Error fetching completion:', error)
    return null
  }

  return completion
}

export default async function RewardsPage({ params, searchParams }: RewardsPageProps) {
  const { slug } = params
  const { anon_id } = searchParams
  const orgContext = getOrganizationContext()

  if (!orgContext) {
    redirect('/')
  }

  if (!anon_id) {
    redirect(`/campaign/${slug}`)
  }

  const campaign = await getCampaignWithRewards(orgContext.id, slug)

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

  const completion = await getUserCompletion(campaign.id, anon_id)

  if (!completion) {
    // User hasn't completed the campaign yet
    redirect(`/campaign/${slug}`)
  }

  return (
    <RewardsContent
      campaign={campaign}
      organization={orgContext}
      completion={completion}
      anonId={anon_id}
    />
  )
}

export async function generateMetadata({ params }: { params: { slug: string } }) {
  const { slug } = params
  const orgContext = getOrganizationContext()

  if (!orgContext) {
    return {
      title: 'Rewards - Campaign Not Found',
      description: 'The requested campaign could not be found.'
    }
  }

  const campaign = await getCampaignWithRewards(orgContext.id, slug)

  if (!campaign) {
    return {
      title: 'Rewards - Campaign Not Found',
      description: 'The requested campaign could not be found.'
    }
  }

  return {
    title: `Rewards - ${campaign.title} - ${orgContext.name}`,
    description: `View your rewards for completing the ${campaign.title} campaign.`,
    openGraph: {
      title: `Rewards - ${campaign.title} - ${orgContext.name}`,
      description: `View your rewards for completing the ${campaign.title} campaign.`,
      images: campaign.hero_image_url ? [campaign.hero_image_url] : undefined,
    }
  }
}