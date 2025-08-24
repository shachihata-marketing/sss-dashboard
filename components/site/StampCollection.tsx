'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { BrandedButton, BrandedCard } from '@/components/site/BrandedLayout'
import { useEFP2Kit } from '@/hooks/useEFP2Kit'
import { useCompletionDetection } from '@/hooks/useCompletionDetection'
import { Progress } from '@/components/ui/progress'
import { Badge } from '@/components/ui/badge'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { 
  Mic, 
  MicOff, 
  Volume2, 
  CheckCircle, 
  Circle, 
  Trophy, 
  MapPin,
  Clock,
  Loader2,
  AlertCircle,
  Gift
} from 'lucide-react'
import Image from 'next/image'
import { cn } from '@/lib/utils'

interface StampCollectionProps {
  campaign: {
    id: string
    title: string
    slug: string
    description?: string
    completion_policy: any
    reward_policy: any
  }
  organization: {
    id: string
    name: string
    subdomain: string
    brand: any
  }
  anonId: string
  onStampCollected?: (checkpoint: any) => void
  onCompletionDetected?: (completion: any) => void
}

interface StampProgress {
  collected_count: number
  total_count: number
  percentage: number
  stamps_by_category: Record<string, number>
  remaining_checkpoints: any[]
  stamps: any[]
}

export function StampCollection({
  campaign,
  organization,
  anonId,
  onStampCollected,
  onCompletionDetected
}: StampCollectionProps) {
  const [efp2kitConfig, setEfp2kitConfig] = useState<any>(null)
  const [stampProgress, setStampProgress] = useState<StampProgress | null>(null)
  const [isLoadingProgress, setIsLoadingProgress] = useState(true)
  const [lastDetectedSound, setLastDetectedSound] = useState<string | null>(null)
  const [isCollectingStamp, setIsCollectingStamp] = useState(false)

  // EFP2Kit integration
  const {
    status: efp2kitStatus,
    initialize,
    startListening,
    stopListening,
    toggleListening,
    error: efp2kitError
  } = useEFP2Kit(efp2kitConfig, {
    onSoundDetected: handleSoundDetected,
    onError: (error) => console.error('EFP2Kit error:', error)
  })

  // Completion detection
  const {
    status: completionStatus,
    checkCompletion,
    isCompleted,
    rewardResult
  } = useCompletionDetection({
    campaignSlug: campaign.slug,
    anonId,
    autoCheck: true,
    onCompletion: (completion) => {
      console.log('Campaign completed!', completion)
      onCompletionDetected?.(completion)
    },
    onReward: (reward) => {
      console.log('Reward received!', reward)
    }
  })

  // Load EFP2Kit configuration
  useEffect(() => {
    async function loadEfp2kitConfig() {
      try {
        const response = await fetch(`/api/public/campaigns/${campaign.slug}/efp2kit-config`)
        const result = await response.json()
        
        if (result.success) {
          setEfp2kitConfig(result.data)
        } else {
          console.error('Failed to load EFP2Kit config:', result.error)
        }
      } catch (error) {
        console.error('Error loading EFP2Kit config:', error)
      }
    }

    loadEfp2kitConfig()
  }, [campaign.slug])

  // Load stamp progress
  const loadStampProgress = useCallback(async () => {
    try {
      setIsLoadingProgress(true)
      const response = await fetch(
        `/api/public/campaigns/${campaign.slug}/collect-stamp?anon_id=${anonId}`
      )
      const result = await response.json()
      
      if (result.success) {
        setStampProgress(result.data.progress)
      } else {
        console.error('Failed to load stamp progress:', result.error)
      }
    } catch (error) {
      console.error('Error loading stamp progress:', error)
    } finally {
      setIsLoadingProgress(false)
    }
  }, [campaign.slug, anonId])

  useEffect(() => {
    loadStampProgress()
  }, [loadStampProgress])

  // Handle sound detection
  async function handleSoundDetected(result: any) {
    if (!result.success || !result.checkpoint_id) {
      console.log('Sound detected but no matching checkpoint:', result)
      return
    }

    setLastDetectedSound(result.sound_id)
    setIsCollectingStamp(true)

    try {
      // Collect the stamp
      const response = await fetch(`/api/public/campaigns/${campaign.slug}/collect-stamp`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          anon_id: anonId,
          checkpoint_id: result.checkpoint_id,
          verification_data: {
            sound_id: result.sound_id,
            confidence: result.confidence,
            timestamp: new Date().toISOString()
          }
        })
      })

      const collectResult = await response.json()
      
      if (collectResult.success) {
        // Update progress
        await loadStampProgress()
        
        // Notify parent
        onStampCollected?.(collectResult.data.stamp)
        
        // Check for completion after stamp collection
        setTimeout(() => {
          checkCompletion()
        }, 1000) // Small delay to ensure data is consistent
      } else {
        console.error('Failed to collect stamp:', collectResult.error)
      }
    } catch (error) {
      console.error('Error collecting stamp:', error)
    } finally {
      setIsCollectingStamp(false)
      
      // Clear the last detected sound after 3 seconds
      setTimeout(() => {
        setLastDetectedSound(null)
      }, 3000)
    }
  }

  if (isLoadingProgress) {
    return (
      <BrandedCard brand={organization.brand} className="text-center py-8">
        <Loader2 className="w-8 h-8 mx-auto mb-4 animate-spin" />
        <p className="text-gray-600">Loading your progress...</p>
      </BrandedCard>
    )
  }

  return (
    <div className="space-y-6">
      {/* Progress Overview */}
      <BrandedCard brand={organization.brand}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold text-gray-900">Your Progress</h2>
          <Badge variant="outline" className="text-sm">
            {stampProgress?.collected_count || 0} / {stampProgress?.total_count || 0} stamps
          </Badge>
        </div>

        <div className="space-y-4">
          <div>
            <div className="flex justify-between text-sm text-gray-600 mb-1">
              <span>Overall Progress</span>
              <span>{stampProgress?.percentage || 0}%</span>
            </div>
            <Progress 
              value={stampProgress?.percentage || 0} 
              className="h-3"
              style={{
                background: `${organization.brand?.colors?.primary}20` || '#e5e7eb'
              }}
            />
          </div>

          {stampProgress && stampProgress.stamps_by_category && 
           Object.keys(stampProgress.stamps_by_category).length > 1 && (
            <div className="grid grid-cols-2 gap-4">
              {Object.entries(stampProgress.stamps_by_category).map(([category, count]) => (
                <div key={category} className="text-center">
                  <div className="text-lg font-bold" style={{ color: organization.brand?.colors?.primary || '#3b82f6' }}>
                    {count}
                  </div>
                  <div className="text-xs text-gray-600 capitalize">
                    {category === 'default' ? 'General' : category}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </BrandedCard>

      {/* Sound Detection Control */}
      <BrandedCard brand={organization.brand}>
        <div className="text-center">
          <h3 className="text-lg font-semibold text-gray-900 mb-2">Sound Detection</h3>
          <p className="text-gray-600 text-sm mb-4">
            Listen for sounds to collect stamps automatically
          </p>

          {efp2kitError && (
            <Alert variant="destructive" className="mb-4">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                Sound detection error: {efp2kitError}
              </AlertDescription>
            </Alert>
          )}

          {!efp2kitStatus.isSupported && (
            <Alert className="mb-4">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                Your browser doesn't support sound detection. You can still collect stamps manually.
              </AlertDescription>
            </Alert>
          )}

          <div className="flex justify-center mb-4">
            <div 
              className={cn(
                "relative w-20 h-20 rounded-full flex items-center justify-center transition-all",
                efp2kitStatus.isListening 
                  ? "bg-red-100 animate-pulse" 
                  : "bg-gray-100",
                isCollectingStamp && "animate-bounce"
              )}
              style={{
                backgroundColor: efp2kitStatus.isListening 
                  ? `${organization.brand?.colors?.primary}20` 
                  : '#f3f4f6'
              }}
            >
              {efp2kitStatus.isLoading ? (
                <Loader2 className="w-8 h-8 animate-spin text-gray-600" />
              ) : efp2kitStatus.isListening ? (
                <Volume2 
                  className="w-8 h-8" 
                  style={{ color: organization.brand?.colors?.primary || '#3b82f6' }}
                />
              ) : (
                <MicOff className="w-8 h-8 text-gray-600" />
              )}

              {lastDetectedSound && (
                <div className="absolute -top-2 -right-2 w-6 h-6 bg-green-500 rounded-full flex items-center justify-center">
                  <CheckCircle className="w-4 h-4 text-white" />
                </div>
              )}
            </div>
          </div>

          <div className="space-y-2">
            {efp2kitStatus.isSupported && efp2kitStatus.isInitialized && (
              <BrandedButton
                variant={efp2kitStatus.isListening ? "outline" : "primary"}
                size="md"
                brand={organization.brand}
                onClick={toggleListening}
                disabled={efp2kitStatus.isLoading || isCollectingStamp}
                className="w-full"
              >
                {efp2kitStatus.isListening ? (
                  <>
                    <MicOff className="w-4 h-4 mr-2" />
                    Stop Listening
                  </>
                ) : (
                  <>
                    <Mic className="w-4 h-4 mr-2" />
                    Start Listening
                  </>
                )}
              </BrandedButton>
            )}

            {efp2kitStatus.isListening && (
              <p className="text-xs text-gray-500">
                Listening for sounds... Visit checkpoints to collect stamps
              </p>
            )}

            {lastDetectedSound && (
              <p className="text-xs text-green-600">
                Sound detected: {lastDetectedSound}
              </p>
            )}
          </div>
        </div>
      </BrandedCard>

      {/* Collected Stamps */}
      <BrandedCard brand={organization.brand}>
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Collected Stamps</h3>
        
        {!stampProgress?.stamps || stampProgress.stamps.length === 0 ? (
          <div className="text-center py-6">
            <Circle className="w-12 h-12 mx-auto mb-3 text-gray-400" />
            <p className="text-gray-600">No stamps collected yet</p>
            <p className="text-sm text-gray-500">Start listening for sounds to collect your first stamp!</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {stampProgress.stamps.map((stamp: any) => (
              <div
                key={stamp.id}
                className="flex flex-col items-center p-3 border rounded-lg bg-green-50"
                style={{ 
                  borderColor: `${organization.brand?.colors?.primary}30`,
                  backgroundColor: `${organization.brand?.colors?.primary}10`
                }}
              >
                <CheckCircle 
                  className="w-6 h-6 mb-2" 
                  style={{ color: organization.brand?.colors?.primary || '#22c55e' }}
                />
                <span className="text-sm font-medium text-center">
                  {stamp.checkpoints?.title || 'Checkpoint'}
                </span>
                <span className="text-xs text-gray-500">
                  {new Date(stamp.collected_at).toLocaleDateString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </BrandedCard>

      {/* Remaining Checkpoints */}
      {stampProgress?.remaining_checkpoints && stampProgress.remaining_checkpoints.length > 0 && (
        <BrandedCard brand={organization.brand}>
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Remaining Checkpoints</h3>
          <div className="space-y-3">
            {stampProgress.remaining_checkpoints.map((checkpoint: any) => (
              <div
                key={checkpoint.id}
                className="flex items-center p-3 border rounded-lg"
              >
                <Circle className="w-6 h-6 mr-3 text-gray-400" />
                <div className="flex-1">
                  <div className="font-medium text-gray-900">{checkpoint.title}</div>
                  {checkpoint.category && (
                    <div className="text-sm text-gray-500 capitalize">
                      {checkpoint.category === 'default' ? 'General' : checkpoint.category}
                    </div>
                  )}
                </div>
                <MapPin className="w-4 h-4 text-gray-400" />
              </div>
            ))}
          </div>
        </BrandedCard>
      )}

      {/* Completion Status */}
      {isCompleted && (
        <BrandedCard brand={organization.brand} className="border-green-200 bg-green-50">
          <div className="text-center">
            <Trophy className="w-12 h-12 mx-auto mb-3 text-yellow-500" />
            <h3 className="text-lg font-bold text-green-800 mb-2">
              Congratulations! 🎉
            </h3>
            <p className="text-green-700 mb-4">
              You've completed the {campaign.title} campaign!
            </p>
            {completionStatus.completionDate && (
              <p className="text-sm text-green-600 mb-4">
                Completed on {new Date(completionStatus.completionDate).toLocaleDateString()}
              </p>
            )}
            {rewardResult && (
              <div className="mb-4 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                <p className="text-sm text-yellow-800">
                  🎁 Reward: {rewardResult.type === 'COUPON' ? 'Coupon awarded!' : 'Roulette spin available!'}
                </p>
              </div>
            )}
            <BrandedButton
              variant="primary"
              brand={organization.brand}
              className="w-full"
              onClick={() => {
                // Navigate to rewards page or show reward modal
                window.location.href = `/campaign/${campaign.slug}/rewards`
              }}
            >
              <Gift className="w-4 h-4 mr-2" />
              {rewardResult ? 'View Your Reward' : 'Claim Your Reward'}
            </BrandedButton>
          </div>
        </BrandedCard>
      )}
    </div>
  )
}