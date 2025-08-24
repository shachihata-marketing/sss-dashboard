'use client'

import React, { useState, useEffect } from 'react'
import { BrandedButton, BrandedCard } from '@/components/site/BrandedLayout'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { 
  Trophy, 
  Gift, 
  Download, 
  Share2, 
  Calendar, 
  Clock,
  CheckCircle,
  Star,
  Sparkles,
  Copy,
  ExternalLink,
  ArrowLeft
} from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { format } from 'date-fns'
import { cn } from '@/lib/utils'

interface RewardsContentProps {
  campaign: {
    id: string
    title: string
    slug: string
    description?: string
    hero_image_url?: string
    reward_policy: any
    coupons: any[]
    roulette_sets: any[]
  }
  organization: {
    id: string
    name: string
    subdomain: string
    brand: any
  }
  completion: {
    id: string
    completed_at: string
    completion_data: any
    coupon_redemptions: any[]
    roulette_spins: any[]
  }
  anonId: string
}

export function RewardsContent({ 
  campaign, 
  organization, 
  completion, 
  anonId 
}: RewardsContentProps) {
  const [isSpinning, setIsSpinning] = useState(false)
  const [copiedCode, setCopiedCode] = useState<string | null>(null)
  const [showConfetti, setShowConfetti] = useState(true)

  // Hide confetti after 5 seconds
  useEffect(() => {
    const timer = setTimeout(() => setShowConfetti(false), 5000)
    return () => clearTimeout(timer)
  }, [])

  const completionDate = new Date(completion.completed_at)
  const hasReceivedCoupons = completion.coupon_redemptions.length > 0
  const hasReceivedRouletteRewards = completion.roulette_spins.length > 0
  const totalStamps = completion.completion_data?.stamps_count || 0

  // Available rewards
  const availableCoupons = campaign.coupons.filter(coupon => 
    coupon.total_quantity > coupon.used_quantity
  )
  const availableRouletteSpins = campaign.roulette_sets.filter(set =>
    set.roulette_items.some((item: any) => item.total_quantity > item.used_quantity)
  )

  const handleCouponCopy = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code)
      setCopiedCode(code)
      setTimeout(() => setCopiedCode(null), 2000)
    } catch (error) {
      console.error('Failed to copy coupon code:', error)
    }
  }

  const handleSpinRoulette = async (setId: string) => {
    if (isSpinning) return

    setIsSpinning(true)
    
    try {
      const response = await fetch(`/api/admin/campaigns/${campaign.id}/roulette-sets/${setId}/spin`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          anon_id: anonId
        })
      })

      const result = await response.json()

      if (result.success) {
        // Refresh the page to show the new reward
        window.location.reload()
      } else {
        console.error('Roulette spin failed:', result.error)
        alert('Failed to spin roulette. Please try again.')
      }
    } catch (error) {
      console.error('Error spinning roulette:', error)
      alert('An error occurred. Please try again.')
    } finally {
      setIsSpinning(false)
    }
  }

  const handleShare = async () => {
    const shareData = {
      title: `I completed the ${campaign.title} campaign!`,
      text: `Just finished collecting ${totalStamps} stamps in the ${campaign.title} campaign by ${organization.name}. Check it out!`,
      url: window.location.origin + `/campaign/${campaign.slug}`
    }

    try {
      if (navigator.share) {
        await navigator.share(shareData)
      } else {
        // Fallback to copying to clipboard
        const shareText = `${shareData.title}\n${shareData.text}\n${shareData.url}`
        await navigator.clipboard.writeText(shareText)
        alert('Share text copied to clipboard!')
      }
    } catch (error) {
      console.error('Error sharing:', error)
    }
  }

  return (
    <div className="container mx-auto px-4 py-8">
      {/* Confetti Effect */}
      {showConfetti && (
        <div className="fixed inset-0 pointer-events-none z-50">
          <div className="absolute inset-0 overflow-hidden">
            {[...Array(50)].map((_, i) => (
              <div
                key={i}
                className="absolute animate-bounce"
                style={{
                  left: `${Math.random() * 100}%`,
                  top: `${Math.random() * 100}%`,
                  animationDelay: `${Math.random() * 2}s`,
                  animationDuration: `${2 + Math.random() * 3}s`
                }}
              >
                <Sparkles 
                  className="w-4 h-4 text-yellow-400" 
                  style={{ 
                    transform: `rotate(${Math.random() * 360}deg)` 
                  }}
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Navigation */}
      <div className="mb-6">
        <Link href={`/campaign/${campaign.slug}`}>
          <BrandedButton variant="outline" size="sm" brand={organization.brand}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Campaign
          </BrandedButton>
        </Link>
      </div>

      {/* Celebration Header */}
      <BrandedCard brand={organization.brand} className="text-center mb-8 border-yellow-200 bg-gradient-to-br from-yellow-50 to-orange-50">
        <div className="relative">
          <Trophy className="w-20 h-20 mx-auto mb-4 text-yellow-500" />
          <div className="absolute -top-2 -right-2">
            <Star className="w-8 h-8 text-yellow-400 animate-pulse" />
          </div>
        </div>
        
        <h1 className="text-3xl font-bold text-gray-900 mb-2">
          🎉 Congratulations! 🎉
        </h1>
        
        <p className="text-lg text-gray-700 mb-4">
          You've successfully completed the <strong>{campaign.title}</strong> campaign!
        </p>

        <div className="flex justify-center items-center space-x-6 mb-6">
          <div className="text-center">
            <div className="text-2xl font-bold" style={{ color: organization.brand?.colors?.primary || '#3b82f6' }}>
              {totalStamps}
            </div>
            <div className="text-sm text-gray-600">Stamps Collected</div>
          </div>
          
          <div className="text-center">
            <div className="text-lg font-semibold text-gray-900">
              {format(completionDate, 'MMM d, yyyy')}
            </div>
            <div className="text-sm text-gray-600">Completion Date</div>
          </div>
        </div>

        <div className="flex justify-center space-x-3">
          <BrandedButton
            variant="outline"
            size="sm"
            brand={organization.brand}
            onClick={handleShare}
          >
            <Share2 className="w-4 h-4 mr-2" />
            Share Achievement
          </BrandedButton>
        </div>
      </BrandedCard>

      {/* Received Coupons */}
      {hasReceivedCoupons && (
        <BrandedCard brand={organization.brand} className="mb-6">
          <h2 className="text-xl font-bold text-gray-900 mb-4 flex items-center">
            <Gift className="w-6 h-6 mr-2" style={{ color: organization.brand?.colors?.primary || '#3b82f6' }} />
            Your Coupons
          </h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {completion.coupon_redemptions.map((redemption: any) => (
              <div
                key={redemption.id}
                className="border-2 border-dashed border-green-300 rounded-lg p-4 bg-green-50"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex-1">
                    <h3 className="font-semibold text-gray-900">
                      {redemption.coupons.title}
                    </h3>
                    {redemption.coupons.description && (
                      <p className="text-sm text-gray-600 mt-1">
                        {redemption.coupons.description}
                      </p>
                    )}
                  </div>
                  
                  {redemption.coupons.image_url && (
                    <div className="w-12 h-12 relative bg-gray-100 rounded">
                      <Image
                        src={redemption.coupons.image_url}
                        alt={redemption.coupons.title}
                        fill
                        className="object-cover rounded"
                      />
                    </div>
                  )}
                </div>

                <div className="bg-white border rounded p-3 mb-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-xs text-gray-500 uppercase tracking-wide">
                        Coupon Code
                      </div>
                      <div className="font-mono text-lg font-bold">
                        {redemption.coupons.code}
                      </div>
                    </div>
                    <BrandedButton
                      variant="outline"
                      size="sm"
                      brand={organization.brand}
                      onClick={() => handleCouponCopy(redemption.coupons.code)}
                    >
                      {copiedCode === redemption.coupons.code ? (
                        <CheckCircle className="w-4 h-4" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                    </BrandedButton>
                  </div>
                </div>

                <div className="text-xs text-gray-500">
                  <Clock className="w-3 h-3 inline mr-1" />
                  Received: {format(new Date(redemption.redeemed_at), 'PPp')}
                </div>
              </div>
            ))}
          </div>
        </BrandedCard>
      )}

      {/* Received Roulette Rewards */}
      {hasReceivedRouletteRewards && (
        <BrandedCard brand={organization.brand} className="mb-6">
          <h2 className="text-xl font-bold text-gray-900 mb-4 flex items-center">
            <Star className="w-6 h-6 mr-2 text-yellow-500" />
            Roulette Rewards
          </h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {completion.roulette_spins.map((spin: any) => (
              <div
                key={spin.id}
                className="border rounded-lg p-4 bg-gradient-to-br from-purple-50 to-pink-50"
                style={{
                  borderColor: `${organization.brand?.colors?.primary}30`
                }}
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex-1">
                    <h3 className="font-semibold text-gray-900">
                      {spin.roulette_items.title}
                    </h3>
                    {spin.roulette_items.description && (
                      <p className="text-sm text-gray-600 mt-1">
                        {spin.roulette_items.description}
                      </p>
                    )}
                  </div>
                  
                  {spin.roulette_items.image_url && (
                    <div className="w-12 h-12 relative bg-gray-100 rounded">
                      <Image
                        src={spin.roulette_items.image_url}
                        alt={spin.roulette_items.title}
                        fill
                        className="object-cover rounded"
                      />
                    </div>
                  )}
                </div>

                <Badge variant="outline" className="mb-2">
                  {spin.roulette_items.type || 'Prize'}
                </Badge>

                <div className="text-xs text-gray-500">
                  <Clock className="w-3 h-3 inline mr-1" />
                  Won: {format(new Date(spin.spin_date), 'PPp')}
                </div>
              </div>
            ))}
          </div>
        </BrandedCard>
      )}

      {/* Available Roulette Spins */}
      {!hasReceivedRouletteRewards && availableRouletteSpins.length > 0 && (
        <BrandedCard brand={organization.brand} className="mb-6">
          <h2 className="text-xl font-bold text-gray-900 mb-4 flex items-center">
            <Star className="w-6 h-6 mr-2 text-yellow-500" />
            Spin for Rewards!
          </h2>
          
          <p className="text-gray-600 mb-4">
            You've earned a chance to spin the roulette! Try your luck and win exciting prizes.
          </p>

          <div className="space-y-4">
            {availableRouletteSpins.map((set: any) => (
              <div key={set.id} className="border rounded-lg p-4">
                <h3 className="font-semibold text-gray-900 mb-2">{set.title}</h3>
                {set.description && (
                  <p className="text-sm text-gray-600 mb-3">{set.description}</p>
                )}
                
                <BrandedButton
                  variant="primary"
                  brand={organization.brand}
                  onClick={() => handleSpinRoulette(set.id)}
                  disabled={isSpinning}
                  className="w-full"
                >
                  {isSpinning ? (
                    <>
                      <div className="animate-spin w-4 h-4 mr-2 border-2 border-white border-t-transparent rounded-full"></div>
                      Spinning...
                    </>
                  ) : (
                    <>
                      <Star className="w-4 h-4 mr-2" />
                      Spin Now!
                    </>
                  )}
                </BrandedButton>
              </div>
            ))}
          </div>
        </BrandedCard>
      )}

      {/* No More Rewards */}
      {!hasReceivedCoupons && !hasReceivedRouletteRewards && availableRouletteSpins.length === 0 && (
        <BrandedCard brand={organization.brand}>
          <div className="text-center py-6">
            <Trophy className="w-12 h-12 mx-auto mb-3 text-yellow-500" />
            <h3 className="text-lg font-semibold text-gray-900 mb-2">
              Achievement Unlocked!
            </h3>
            <p className="text-gray-600">
              You've successfully completed the campaign. While there are no material rewards available right now, 
              your achievement has been recorded. Thank you for participating!
            </p>
          </div>
        </BrandedCard>
      )}

      {/* Call to Action */}
      <div className="mt-8 text-center">
        <Link href="/">
          <BrandedButton variant="outline" brand={organization.brand}>
            Explore More Campaigns
          </BrandedButton>
        </Link>
      </div>
    </div>
  )
}