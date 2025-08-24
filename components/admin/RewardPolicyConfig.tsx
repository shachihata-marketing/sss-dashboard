'use client'

import React, { useState, useEffect } from 'react'
import { RewardPolicy, Coupon, RouletteSet } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { 
  Trophy,
  Gift,
  Shuffle,
  Star,
  Target,
  Settings,
  AlertCircle,
  Save,
  RotateCcw,
  Info,
  Loader2
} from 'lucide-react'

interface RewardPolicyConfigProps {
  campaignId: string
  initialPolicy?: RewardPolicy
  onPolicyChange?: (policy: RewardPolicy) => void
  onSave?: (policy: RewardPolicy) => void
  disabled?: boolean
}

interface RewardItem {
  id: string
  title: string
  type: string
}

export function RewardPolicyConfig({
  campaignId,
  initialPolicy,
  onPolicyChange,
  onSave,
  disabled = false
}: RewardPolicyConfigProps) {
  const [policy, setPolicy] = useState<RewardPolicy>(
    initialPolicy || {
      on_complete: {
        type: 'NONE',
        coupon_id: null,
        roulette_set_id: null,
        limits: { per_user: 1 }
      },
      on_stamp: {
        enabled: false,
        every_n: 1,
        type: 'NONE',
        coupon_id: null,
        roulette_set_id: null,
        limits: { per_user_per_day: 1 }
      }
    }
  )
  
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [coupons, setCoupons] = useState<Coupon[]>([])
  const [rouletteSets, setRouletteSets] = useState<RouletteSet[]>([])

  // Fetch available rewards
  useEffect(() => {
    const fetchRewards = async () => {
      try {
        // Fetch coupons
        const couponsResponse = await fetch(`/api/admin/campaigns/${campaignId}/coupons`)
        const couponsData = await couponsResponse.json()
        if (couponsData.success) {
          setCoupons(couponsData.data)
        }

        // Fetch roulette sets
        const rouletteResponse = await fetch(`/api/admin/campaigns/${campaignId}/roulette-sets`)
        const rouletteData = await rouletteResponse.json()
        if (rouletteData.success) {
          setRouletteSets(rouletteData.data)
        }
      } catch (error) {
        console.error('Error fetching rewards:', error)
      }
    }

    fetchRewards()
  }, [campaignId])

  // Update policy when initialPolicy changes
  useEffect(() => {
    if (initialPolicy) {
      setPolicy(initialPolicy)
    }
  }, [initialPolicy])

  const handlePolicyChange = (newPolicy: RewardPolicy) => {
    setPolicy(newPolicy)
    onPolicyChange?.(newPolicy)
    setError('')
  }

  const handleSave = async () => {
    if (!onSave) return

    const validation = validatePolicy(policy)
    if (!validation.valid) {
      setError(validation.error)
      return
    }

    setLoading(true)
    setError('')

    try {
      await onSave(policy)
    } catch (error) {
      console.error('Error saving policy:', error)
      setError('Failed to save reward policy')
    } finally {
      setLoading(false)
    }
  }

  const validatePolicy = (policy: RewardPolicy): { valid: boolean; error: string } => {
    // Validate completion reward
    if (policy.on_complete.type === 'COUPON' && !policy.on_complete.coupon_id) {
      return { valid: false, error: 'Completion reward is set to COUPON but no coupon is selected' }
    }
    
    if (policy.on_complete.type === 'ROULETTE' && !policy.on_complete.roulette_set_id) {
      return { valid: false, error: 'Completion reward is set to ROULETTE but no roulette set is selected' }
    }

    // Validate stamp rewards
    if (policy.on_stamp.enabled) {
      if (policy.on_stamp.every_n < 1) {
        return { valid: false, error: 'Stamp reward frequency must be at least 1' }
      }

      if (policy.on_stamp.type === 'COUPON' && !policy.on_stamp.coupon_id) {
        return { valid: false, error: 'Stamp reward is set to COUPON but no coupon is selected' }
      }

      if (policy.on_stamp.type === 'ROULETTE' && !policy.on_stamp.roulette_set_id) {
        return { valid: false, error: 'Stamp reward is set to ROULETTE but no roulette set is selected' }
      }

      if (policy.on_stamp.limits.per_user_per_day < 1) {
        return { valid: false, error: 'Stamp reward daily limit must be at least 1' }
      }
    }

    return { valid: true, error: '' }
  }

  const getRewardDescription = (type: string, couponId: string | null, rouletteSetId: string | null) => {
    switch (type) {
      case 'NONE':
        return 'No reward'
      case 'COUPON':
        const coupon = coupons.find(c => c.id === couponId)
        return coupon ? `Coupon: ${coupon.title}` : 'Coupon not found'
      case 'ROULETTE':
        const roulette = rouletteSets.find(r => r.id === rouletteSetId)
        return roulette ? `Roulette: ${roulette.title}` : 'Roulette set not found'
      default:
        return 'Unknown reward type'
    }
  }

  const renderRewardTypeSelect = (
    value: string,
    onChange: (value: string) => void,
    includeNone: boolean = true
  ) => (
    <Select value={value} onValueChange={onChange} disabled={disabled}>
      <SelectTrigger>
        <SelectValue placeholder="Select reward type" />
      </SelectTrigger>
      <SelectContent>
        {includeNone && (
          <SelectItem value="NONE">
            <div className="flex items-center gap-2">
              <div className="w-4 h-4" />
              <span>No Reward</span>
            </div>
          </SelectItem>
        )}
        <SelectItem value="COUPON">
          <div className="flex items-center gap-2">
            <Gift className="w-4 h-4" />
            <span>Coupon</span>
          </div>
        </SelectItem>
        <SelectItem value="ROULETTE">
          <div className="flex items-center gap-2">
            <Shuffle className="w-4 h-4" />
            <span>Roulette</span>
          </div>
        </SelectItem>
      </SelectContent>
    </Select>
  )

  const renderCouponSelect = (value: string | null, onChange: (value: string | null) => void) => (
    <Select 
      value={value || ''} 
      onValueChange={(val) => onChange(val || null)}
      disabled={disabled}
    >
      <SelectTrigger>
        <SelectValue placeholder="Select a coupon" />
      </SelectTrigger>
      <SelectContent>
        {coupons.length === 0 ? (
          <SelectItem value="" disabled>
            No coupons available
          </SelectItem>
        ) : (
          coupons.map((coupon) => (
            <SelectItem key={coupon.id} value={coupon.id}>
              {coupon.title} ({coupon.type})
            </SelectItem>
          ))
        )}
      </SelectContent>
    </Select>
  )

  const renderRouletteSelect = (value: string | null, onChange: (value: string | null) => void) => (
    <Select 
      value={value || ''} 
      onValueChange={(val) => onChange(val || null)}
      disabled={disabled}
    >
      <SelectTrigger>
        <SelectValue placeholder="Select a roulette set" />
      </SelectTrigger>
      <SelectContent>
        {rouletteSets.length === 0 ? (
          <SelectItem value="" disabled>
            No roulette sets available
          </SelectItem>
        ) : (
          rouletteSets.map((roulette) => (
            <SelectItem key={roulette.id} value={roulette.id}>
              {roulette.title}
            </SelectItem>
          ))
        )}
      </SelectContent>
    </Select>
  )

  const validation = validatePolicy(policy)

  return (
    <div className="space-y-6">
      {/* Error Alert */}
      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Completion Rewards */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Trophy className="w-5 h-5" />
            Completion Rewards
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Alert>
            <Info className="h-4 w-4" />
            <AlertDescription>
              Rewards given when users complete the campaign according to the completion policy.
            </AlertDescription>
          </Alert>

          <div>
            <Label htmlFor="completion-type">Reward Type</Label>
            {renderRewardTypeSelect(
              policy.on_complete.type,
              (value) => handlePolicyChange({
                ...policy,
                on_complete: {
                  ...policy.on_complete,
                  type: value as 'NONE' | 'COUPON' | 'ROULETTE',
                  coupon_id: value === 'COUPON' ? policy.on_complete.coupon_id : null,
                  roulette_set_id: value === 'ROULETTE' ? policy.on_complete.roulette_set_id : null
                }
              })
            )}
          </div>

          {/* Coupon Selection */}
          {policy.on_complete.type === 'COUPON' && (
            <div>
              <Label htmlFor="completion-coupon">Select Coupon</Label>
              {renderCouponSelect(
                policy.on_complete.coupon_id,
                (value) => handlePolicyChange({
                  ...policy,
                  on_complete: { ...policy.on_complete, coupon_id: value }
                })
              )}
              {coupons.length === 0 && (
                <p className="text-sm text-gray-600 mt-1">
                  Create coupons first to use them as completion rewards
                </p>
              )}
            </div>
          )}

          {/* Roulette Selection */}
          {policy.on_complete.type === 'ROULETTE' && (
            <div>
              <Label htmlFor="completion-roulette">Select Roulette Set</Label>
              {renderRouletteSelect(
                policy.on_complete.roulette_set_id,
                (value) => handlePolicyChange({
                  ...policy,
                  on_complete: { ...policy.on_complete, roulette_set_id: value }
                })
              )}
              {rouletteSets.length === 0 && (
                <p className="text-sm text-gray-600 mt-1">
                  Create roulette sets first to use them as completion rewards
                </p>
              )}
            </div>
          )}

          {/* Per User Limit */}
          <div>
            <Label htmlFor="completion-limit">Per User Limit</Label>
            <Input
              id="completion-limit"
              type="number"
              min="1"
              value={policy.on_complete.limits.per_user}
              onChange={(e) => handlePolicyChange({
                ...policy,
                on_complete: {
                  ...policy.on_complete,
                  limits: { per_user: parseInt(e.target.value) || 1 }
                }
              })}
              disabled={disabled}
            />
            <p className="text-sm text-gray-600 mt-1">
              Maximum number of times each user can receive this reward
            </p>
          </div>

          {/* Preview */}
          {policy.on_complete.type !== 'NONE' && (
            <div className="p-3 bg-gray-50 rounded-lg">
              <p className="text-sm font-medium text-gray-700">Preview:</p>
              <p className="text-sm text-gray-600">
                {getRewardDescription(policy.on_complete.type, policy.on_complete.coupon_id, policy.on_complete.roulette_set_id)}
                {' '}(limit: {policy.on_complete.limits.per_user} per user)
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Stamp Rewards */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Star className="w-5 h-5" />
            Stamp Collection Rewards
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Alert>
            <Info className="h-4 w-4" />
            <AlertDescription>
              Optional rewards given during stamp collection to keep users engaged.
            </AlertDescription>
          </Alert>

          {/* Enable/Disable */}
          <div className="flex items-center gap-3">
            <input
              type="checkbox"
              id="stamp-rewards-enabled"
              checked={policy.on_stamp.enabled}
              onChange={(e) => handlePolicyChange({
                ...policy,
                on_stamp: { ...policy.on_stamp, enabled: e.target.checked }
              })}
              disabled={disabled}
              className="w-4 h-4"
            />
            <Label htmlFor="stamp-rewards-enabled">Enable stamp collection rewards</Label>
          </div>

          {policy.on_stamp.enabled && (
            <>
              {/* Frequency */}
              <div>
                <Label htmlFor="stamp-frequency">Reward Every N Stamps</Label>
                <Input
                  id="stamp-frequency"
                  type="number"
                  min="1"
                  value={policy.on_stamp.every_n}
                  onChange={(e) => handlePolicyChange({
                    ...policy,
                    on_stamp: { ...policy.on_stamp, every_n: parseInt(e.target.value) || 1 }
                  })}
                  disabled={disabled}
                />
                <p className="text-sm text-gray-600 mt-1">
                  Users receive a reward after collecting this many stamps
                </p>
              </div>

              {/* Reward Type */}
              <div>
                <Label htmlFor="stamp-type">Reward Type</Label>
                {renderRewardTypeSelect(
                  policy.on_stamp.type,
                  (value) => handlePolicyChange({
                    ...policy,
                    on_stamp: {
                      ...policy.on_stamp,
                      type: value as 'NONE' | 'COUPON' | 'ROULETTE',
                      coupon_id: value === 'COUPON' ? policy.on_stamp.coupon_id : null,
                      roulette_set_id: value === 'ROULETTE' ? policy.on_stamp.roulette_set_id : null
                    }
                  }),
                  false
                )}
              </div>

              {/* Coupon Selection */}
              {policy.on_stamp.type === 'COUPON' && (
                <div>
                  <Label htmlFor="stamp-coupon">Select Coupon</Label>
                  {renderCouponSelect(
                    policy.on_stamp.coupon_id,
                    (value) => handlePolicyChange({
                      ...policy,
                      on_stamp: { ...policy.on_stamp, coupon_id: value }
                    })
                  )}
                </div>
              )}

              {/* Roulette Selection */}
              {policy.on_stamp.type === 'ROULETTE' && (
                <div>
                  <Label htmlFor="stamp-roulette">Select Roulette Set</Label>
                  {renderRouletteSelect(
                    policy.on_stamp.roulette_set_id,
                    (value) => handlePolicyChange({
                      ...policy,
                      on_stamp: { ...policy.on_stamp, roulette_set_id: value }
                    })
                  )}
                </div>
              )}

              {/* Daily Limit */}
              <div>
                <Label htmlFor="stamp-daily-limit">Daily Limit Per User</Label>
                <Input
                  id="stamp-daily-limit"
                  type="number"
                  min="1"
                  value={policy.on_stamp.limits.per_user_per_day}
                  onChange={(e) => handlePolicyChange({
                    ...policy,
                    on_stamp: {
                      ...policy.on_stamp,
                      limits: { per_user_per_day: parseInt(e.target.value) || 1 }
                    }
                  })}
                  disabled={disabled}
                />
                <p className="text-sm text-gray-600 mt-1">
                  Maximum number of stamp rewards per user per day
                </p>
              </div>

              {/* Preview */}
              {policy.on_stamp.type !== 'NONE' && (
                <div className="p-3 bg-gray-50 rounded-lg">
                  <p className="text-sm font-medium text-gray-700">Preview:</p>
                  <p className="text-sm text-gray-600">
                    Every {policy.on_stamp.every_n} stamps → {' '}
                    {getRewardDescription(policy.on_stamp.type, policy.on_stamp.coupon_id, policy.on_stamp.roulette_set_id)}
                    {' '}(limit: {policy.on_stamp.limits.per_user_per_day} per day)
                  </p>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Validation Status */}
      {!validation.valid && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{validation.error}</AlertDescription>
        </Alert>
      )}

      {/* Actions */}
      {onSave && (
        <div className="flex justify-end gap-4">
          <Button
            variant="outline"
            onClick={() => handlePolicyChange(initialPolicy || {
              on_complete: {
                type: 'NONE',
                coupon_id: null,
                roulette_set_id: null,
                limits: { per_user: 1 }
              },
              on_stamp: {
                enabled: false,
                every_n: 1,
                type: 'NONE',
                coupon_id: null,
                roulette_set_id: null,
                limits: { per_user_per_day: 1 }
              }
            })}
            disabled={loading || disabled}
          >
            <RotateCcw className="w-4 h-4 mr-2" />
            Reset
          </Button>
          <Button
            onClick={handleSave}
            disabled={loading || !validation.valid || disabled}
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save className="w-4 h-4 mr-2" />
                Save Policy
              </>
            )}
          </Button>
        </div>
      )}
    </div>
  )
}