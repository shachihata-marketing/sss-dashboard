import React from 'react'
import { headers } from 'next/headers'
import { getOrganizationContext } from '@/lib/organization'
import { BrandedButton, BrandedCard } from '@/components/site/BrandedLayout'
import { createOrgScopedSupabaseClient } from '@/lib/supabase'
import { Calendar, MapPin, Gift, Users } from 'lucide-react'
import Link from 'next/link'
import Image from 'next/image'
import { format } from 'date-fns'

async function getActiveCampaigns(organizationId: string) {
  const supabase = createOrgScopedSupabaseClient(organizationId)
  
  const { data: campaigns, error } = await supabase
    .from('campaigns')
    .select(`
      id,
      title,
      slug,
      description,
      hero_image_url,
      period,
      created_at
    `)
    .eq('status', 'published')
    .eq('organization_id', organizationId)
    .order('created_at', { ascending: false })

  if (error) {
    console.error('Error fetching campaigns:', error)
    return []
  }

  // Filter campaigns that are currently active
  const now = new Date()
  return campaigns?.filter(campaign => {
    if (!campaign.period) return true
    
    try {
      const periodMatch = campaign.period.match(/\[([^,]+),([^)]+)\)/)
      if (!periodMatch) return false
      
      const start = new Date(periodMatch[1])
      const end = new Date(periodMatch[2])
      
      return now >= start && now < end
    } catch {
      return false
    }
  }) || []
}

export default async function SitePage() {
  const orgContext = getOrganizationContext()
  
  if (!orgContext) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900 mb-4">Organization Not Found</h1>
          <p className="text-gray-600">The organization you're looking for could not be found.</p>
        </div>
      </div>
    )
  }

  const campaigns = await getActiveCampaigns(orgContext.id)

  return (
    <div className="container mx-auto px-4 py-8">
      {/* Hero Section */}
      <div className="text-center mb-12">
        <h1 className="text-4xl font-bold text-gray-900 mb-4">
          Welcome to {orgContext.name}
        </h1>
        <p className="text-xl text-gray-600 max-w-2xl mx-auto">
          Discover exciting campaigns and collect stamps to win amazing rewards!
        </p>
      </div>

      {/* Active Campaigns */}
      <section className="mb-12">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-bold text-gray-900">Active Campaigns</h2>
          {campaigns.length > 3 && (
            <Link href="/campaigns">
              <BrandedButton
                variant="outline"
                size="sm"
                brand={orgContext.brand}
              >
                View All
              </BrandedButton>
            </Link>
          )}
        </div>

        {campaigns.length === 0 ? (
          <BrandedCard brand={orgContext.brand}>
            <div className="text-center py-8">
              <Gift className="w-12 h-12 mx-auto mb-4 text-gray-400" />
              <h3 className="text-lg font-semibold text-gray-900 mb-2">No Active Campaigns</h3>
              <p className="text-gray-600">
                There are no active campaigns at the moment. Check back soon for new exciting campaigns!
              </p>
            </div>
          </BrandedCard>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {campaigns.slice(0, 6).map((campaign) => (
              <CampaignCard 
                key={campaign.id} 
                campaign={campaign} 
                brand={orgContext.brand}
              />
            ))}
          </div>
        )}
      </section>

      {/* Features Section */}
      <section className="mb-12">
        <h2 className="text-2xl font-bold text-gray-900 mb-6 text-center">How It Works</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <FeatureCard
            icon={<MapPin className="w-8 h-8" />}
            title="Explore Locations"
            description="Visit designated checkpoints around the city to collect stamps."
            brand={orgContext.brand}
          />
          <FeatureCard
            icon={<Users className="w-8 h-8" />}
            title="Collect Stamps"
            description="Use our app to collect stamps at each location you visit."
            brand={orgContext.brand}
          />
          <FeatureCard
            icon={<Gift className="w-8 h-8" />}
            title="Win Rewards"
            description="Complete campaigns to unlock exclusive rewards and prizes."
            brand={orgContext.brand}
          />
        </div>
      </section>
    </div>
  )
}

function CampaignCard({ campaign, brand }: { campaign: any; brand: any }) {
  return (
    <BrandedCard brand={brand} className="overflow-hidden hover:shadow-md transition-shadow">
      {campaign.hero_image_url && (
        <div className="relative w-full h-48 mb-4 -m-6 mt-0">
          <Image
            src={campaign.hero_image_url}
            alt={campaign.title}
            fill
            className="object-cover"
          />
        </div>
      )}
      
      <div className={campaign.hero_image_url ? "px-6 pb-6" : ""}>
        <h3 className="text-lg font-semibold text-gray-900 mb-2">
          {campaign.title}
        </h3>
        
        {campaign.description && (
          <p className="text-gray-600 text-sm mb-4 line-clamp-2">
            {campaign.description}
          </p>
        )}

        {campaign.period && (
          <div className="flex items-center text-sm text-gray-500 mb-4">
            <Calendar className="w-4 h-4 mr-1" />
            <span>Active Campaign</span>
          </div>
        )}

        <Link href={`/campaign/${campaign.slug}`}>
          <BrandedButton
            variant="primary"
            size="sm"
            brand={brand}
            className="w-full"
          >
            Join Campaign
          </BrandedButton>
        </Link>
      </div>
    </BrandedCard>
  )
}

function FeatureCard({ icon, title, description, brand }: { 
  icon: React.ReactNode; 
  title: string; 
  description: string; 
  brand: any 
}) {
  return (
    <BrandedCard brand={brand} className="text-center">
      <div 
        className="mb-4 flex justify-center"
        style={{ color: brand?.colors?.primary || '#3b82f6' }}
      >
        {icon}
      </div>
      <h3 className="text-lg font-semibold text-gray-900 mb-2">{title}</h3>
      <p className="text-gray-600 text-sm">{description}</p>
    </BrandedCard>
  )
}