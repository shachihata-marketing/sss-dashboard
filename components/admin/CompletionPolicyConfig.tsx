'use client'

import React, { useState, useEffect } from 'react'
import { CompletionPolicy, Checkpoint } from '@/lib/types'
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
import { CompletionSimulator } from './CompletionSimulator'
import { 
  Target,
  CheckSquare,
  Hash,
  Tags,
  ArrowRight,
  Info,
  AlertCircle,
  Save,
  RotateCcw
} from 'lucide-react'

interface CompletionPolicyConfigProps {
  campaignId: string
  checkpoints: Checkpoint[]
  initialPolicy?: CompletionPolicy
  onPolicyChange?: (policy: CompletionPolicy) => void
  onSave?: (policy: CompletionPolicy) => void
  disabled?: boolean
}

type PolicyMode = 'ALL' | 'AT_LEAST' | 'SPECIFIC_SET' | 'PER_CATEGORY_AT_LEAST' | 'SEQUENCE'

export function CompletionPolicyConfig({
  campaignId,
  checkpoints,
  initialPolicy,
  onPolicyChange,
  onSave,
  disabled = false
}: CompletionPolicyConfigProps) {
  const [policy, setPolicy] = useState<CompletionPolicy>(
    initialPolicy || { mode: 'ALL' }
  )
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  // Update policy when initialPolicy changes
  useEffect(() => {
    if (initialPolicy) {
      setPolicy(initialPolicy)
    }
  }, [initialPolicy])

  // Get unique categories from checkpoints
  const getCategories = () => {
    const categories = new Set<string>()
    checkpoints.forEach(checkpoint => {
      if (checkpoint.category) {
        categories.add(checkpoint.category)
      }
    })
    return Array.from(categories).sort()
  }

  // Get checkpoints by category
  const getCheckpointsByCategory = () => {
    const byCategory: Record<string, Checkpoint[]> = {}
    checkpoints.forEach(checkpoint => {
      const category = checkpoint.category || 'Uncategorized'
      if (!byCategory[category]) {
        byCategory[category] = []
      }
      byCategory[category].push(checkpoint)
    })
    return byCategory
  }

  const handlePolicyChange = (newPolicy: CompletionPolicy) => {
    setPolicy(newPolicy)
    onPolicyChange?.(newPolicy)
    setError('')
  }

  const handleSave = async () => {
    if (!onSave) return

    // Validate policy before saving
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
      setError('Failed to save completion policy')
    } finally {
      setLoading(false)
    }
  }

  const validatePolicy = (policy: CompletionPolicy): { valid: boolean; error: string } => {
    switch (policy.mode) {
      case 'ALL':
        return { valid: true, error: '' }
      
      case 'AT_LEAST':
        if (!policy.n || policy.n < 1) {
          return { valid: false, error: 'AT_LEAST requires n to be at least 1' }
        }
        if (policy.n > checkpoints.length) {
          return { valid: false, error: `Cannot require more stamps (${policy.n}) than available checkpoints (${checkpoints.length})` }
        }
        return { valid: true, error: '' }
      
      case 'SPECIFIC_SET':
        if (!policy.required_checkpoint_ids || policy.required_checkpoint_ids.length === 0) {
          return { valid: false, error: 'SPECIFIC_SET requires at least one checkpoint to be selected' }
        }
        return { valid: true, error: '' }
      
      case 'PER_CATEGORY_AT_LEAST':
        if (!policy.per_category || Object.keys(policy.per_category).length === 0) {
          return { valid: false, error: 'PER_CATEGORY_AT_LEAST requires at least one category requirement' }
        }
        const categories = getCategories()
        const invalidCategories = Object.keys(policy.per_category).filter(cat => !categories.includes(cat))
        if (invalidCategories.length > 0) {
          return { valid: false, error: `Invalid categories: ${invalidCategories.join(', ')}` }
        }
        return { valid: true, error: '' }
      
      case 'SEQUENCE':
        if (!policy.sequence_ids || policy.sequence_ids.length === 0) {
          return { valid: false, error: 'SEQUENCE requires at least one checkpoint in the sequence' }
        }
        return { valid: true, error: '' }
      
      default:
        return { valid: false, error: 'Invalid policy mode' }
    }
  }

  const getPolicyIcon = (mode: PolicyMode) => {
    switch (mode) {
      case 'ALL': return <CheckSquare className="w-4 h-4" />
      case 'AT_LEAST': return <Hash className="w-4 h-4" />
      case 'SPECIFIC_SET': return <Target className="w-4 h-4" />
      case 'PER_CATEGORY_AT_LEAST': return <Tags className="w-4 h-4" />
      case 'SEQUENCE': return <ArrowRight className="w-4 h-4" />
    }
  }

  const getPolicyDescription = (mode: PolicyMode) => {
    switch (mode) {
      case 'ALL': return 'Users must collect stamps from all checkpoints to complete the campaign'
      case 'AT_LEAST': return 'Users must collect a minimum number of stamps to complete the campaign'
      case 'SPECIFIC_SET': return 'Users must collect stamps from specific required checkpoints'
      case 'PER_CATEGORY_AT_LEAST': return 'Users must collect a minimum number of stamps from each category'
      case 'SEQUENCE': return 'Users must collect stamps in a specific order/sequence'
    }
  }

  const renderPolicyConfiguration = () => {
    switch (policy.mode) {
      case 'ALL':
        return (
          <Alert>
            <Info className="h-4 w-4" />
            <AlertDescription>
              All {checkpoints.length} checkpoints must be completed. No additional configuration needed.
            </AlertDescription>
          </Alert>
        )

      case 'AT_LEAST':
        return (
          <div className="space-y-4">
            <div>
              <Label htmlFor="at-least-n">Minimum Stamps Required</Label>
              <Input
                id="at-least-n"
                type="number"
                min="1"
                max={checkpoints.length}
                value={policy.n || ''}
                onChange={(e) => handlePolicyChange({
                  mode: 'AT_LEAST',
                  n: parseInt(e.target.value) || 1
                })}
                placeholder="Enter minimum number of stamps"
                disabled={disabled}
              />
              <p className="text-sm text-gray-600 mt-1">
                Out of {checkpoints.length} total checkpoints
              </p>
            </div>
          </div>
        )

      case 'SPECIFIC_SET':
        return (
          <div className="space-y-4">
            <div>
              <Label>Required Checkpoints</Label>
              <p className="text-sm text-gray-600 mb-3">
                Select which checkpoints users must complete:
              </p>
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {checkpoints.map(checkpoint => (
                  <div key={checkpoint.id} className="flex items-center gap-3 p-2 border rounded">
                    <input
                      type="checkbox"
                      checked={policy.required_checkpoint_ids?.includes(checkpoint.id) || false}
                      onChange={(e) => {
                        const currentIds = policy.required_checkpoint_ids || []
                        const newIds = e.target.checked
                          ? [...currentIds, checkpoint.id]
                          : currentIds.filter(id => id !== checkpoint.id)
                        handlePolicyChange({
                          mode: 'SPECIFIC_SET',
                          required_checkpoint_ids: newIds
                        })
                      }}
                      disabled={disabled}
                      className="w-4 h-4"
                    />
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{checkpoint.title}</span>
                        <Badge variant="outline" className="text-xs">
                          {checkpoint.type}
                        </Badge>
                        {checkpoint.category && (
                          <Badge variant="outline" className="text-xs bg-blue-100 text-blue-800">
                            {checkpoint.category}
                          </Badge>
                        )}
                      </div>
                      {checkpoint.description && (
                        <p className="text-sm text-gray-600 mt-1 line-clamp-1">
                          {checkpoint.description}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              <p className="text-sm text-gray-600 mt-2">
                Selected: {policy.required_checkpoint_ids?.length || 0} checkpoint(s)
              </p>
            </div>
          </div>
        )

      case 'PER_CATEGORY_AT_LEAST':
        const categories = getCategories()
        const checkpointsByCategory = getCheckpointsByCategory()
        
        return (
          <div className="space-y-4">
            <div>
              <Label>Category Requirements</Label>
              <p className="text-sm text-gray-600 mb-3">
                Set minimum stamps required from each category:
              </p>
              
              {categories.length === 0 ? (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    No categories found. You need to assign categories to checkpoints first.
                  </AlertDescription>
                </Alert>
              ) : (
                <div className="space-y-3">
                  {categories.map(category => {
                    const categoryCheckpoints = checkpointsByCategory[category] || []
                    const currentRequirement = policy.per_category?.[category] || 0
                    
                    return (
                      <div key={category} className="border rounded p-3">
                        <div className="flex items-center justify-between mb-2">
                          <div>
                            <span className="font-medium">{category}</span>
                            <span className="text-sm text-gray-600 ml-2">
                              ({categoryCheckpoints.length} checkpoints)
                            </span>
                          </div>
                          <Input
                            type="number"
                            min="0"
                            max={categoryCheckpoints.length}
                            value={currentRequirement}
                            onChange={(e) => {
                              const newRequirement = parseInt(e.target.value) || 0
                              handlePolicyChange({
                                mode: 'PER_CATEGORY_AT_LEAST',
                                per_category: {
                                  ...policy.per_category,
                                  [category]: newRequirement
                                }
                              })
                            }}
                            className="w-20"
                            disabled={disabled}
                          />
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {categoryCheckpoints.map(cp => (
                            <Badge key={cp.id} variant="outline" className="text-xs">
                              {cp.title}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        )

      case 'SEQUENCE':
        return (
          <div className="space-y-4">
            <div>
              <Label>Sequence Order</Label>
              <p className="text-sm text-gray-600 mb-3">
                Define the order in which stamps must be collected:
              </p>
              
              <div className="space-y-2">
                {/* Selected sequence */}
                {policy.sequence_ids && policy.sequence_ids.length > 0 && (
                  <div className="border rounded p-3">
                    <h4 className="font-medium mb-2">Current Sequence:</h4>
                    <div className="space-y-2">
                      {policy.sequence_ids.map((checkpointId, index) => {
                        const checkpoint = checkpoints.find(cp => cp.id === checkpointId)
                        if (!checkpoint) return null
                        
                        return (
                          <div key={checkpointId} className="flex items-center gap-3 p-2 bg-gray-50 rounded">
                            <span className="w-6 h-6 bg-blue-600 text-white rounded-full flex items-center justify-center text-sm font-medium">
                              {index + 1}
                            </span>
                            <span className="font-medium">{checkpoint.title}</span>
                            <Badge variant="outline" className="text-xs">
                              {checkpoint.type}
                            </Badge>
                            {!disabled && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  const newSequence = policy.sequence_ids?.filter(id => id !== checkpointId) || []
                                  handlePolicyChange({
                                    mode: 'SEQUENCE',
                                    sequence_ids: newSequence
                                  })
                                }}
                                className="ml-auto"
                              >
                                Remove
                              </Button>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}
                
                {/* Available checkpoints */}
                <div>
                  <h4 className="font-medium mb-2">Add to Sequence:</h4>
                  <div className="space-y-1 max-h-48 overflow-y-auto">
                    {checkpoints
                      .filter(cp => !policy.sequence_ids?.includes(cp.id))
                      .map(checkpoint => (
                        <div key={checkpoint.id} className="flex items-center justify-between p-2 border rounded">
                          <div className="flex items-center gap-2">
                            <span className="font-medium">{checkpoint.title}</span>
                            <Badge variant="outline" className="text-xs">
                              {checkpoint.type}
                            </Badge>
                          </div>
                          {!disabled && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                const currentSequence = policy.sequence_ids || []
                                handlePolicyChange({
                                  mode: 'SEQUENCE',
                                  sequence_ids: [...currentSequence, checkpoint.id]
                                })
                              }}
                            >
                              Add
                            </Button>
                          )}
                        </div>
                      ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )

      default:
        return null
    }
  }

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

      {/* Policy Mode Selection */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Target className="w-5 h-5" />
            Completion Policy
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="policy-mode">Policy Mode</Label>
            <Select
              value={policy.mode}
              onValueChange={(value: PolicyMode) => {
                // Reset to basic policy when mode changes
                const newPolicy: CompletionPolicy = { mode: value } as CompletionPolicy
                handlePolicyChange(newPolicy)
              }}
              disabled={disabled}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select completion policy" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">
                  <div className="flex items-center gap-2">
                    <CheckSquare className="w-4 h-4" />
                    <span>ALL - Complete Everything</span>
                  </div>
                </SelectItem>
                <SelectItem value="AT_LEAST">
                  <div className="flex items-center gap-2">
                    <Hash className="w-4 h-4" />
                    <span>AT_LEAST - Minimum Count</span>
                  </div>
                </SelectItem>
                <SelectItem value="SPECIFIC_SET">
                  <div className="flex items-center gap-2">
                    <Target className="w-4 h-4" />
                    <span>SPECIFIC_SET - Required Checkpoints</span>
                  </div>
                </SelectItem>
                <SelectItem value="PER_CATEGORY_AT_LEAST">
                  <div className="flex items-center gap-2">
                    <Tags className="w-4 h-4" />
                    <span>PER_CATEGORY_AT_LEAST - Per Category</span>
                  </div>
                </SelectItem>
                <SelectItem value="SEQUENCE">
                  <div className="flex items-center gap-2">
                    <ArrowRight className="w-4 h-4" />
                    <span>SEQUENCE - Specific Order</span>
                  </div>
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Policy Description */}
          <Alert>
            <Info className="h-4 w-4" />
            <AlertDescription>
              <div className="flex items-center gap-2 mb-2">
                {getPolicyIcon(policy.mode)}
                <strong>{policy.mode} Policy</strong>
              </div>
              {getPolicyDescription(policy.mode)}
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>

      {/* Policy Configuration */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            {getPolicyIcon(policy.mode)}
            {policy.mode} Configuration
          </CardTitle>
        </CardHeader>
        <CardContent>
          {renderPolicyConfiguration()}
        </CardContent>
      </Card>

      {/* Validation Status */}
      {!validation.valid && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{validation.error}</AlertDescription>
        </Alert>
      )}

      {/* Completion Simulator */}
      {checkpoints.length > 0 && (
        <CompletionSimulator
          campaign={{
            id: campaignId,
            title: 'Current Campaign',
            completion_policy: policy
          }}
          checkpoints={checkpoints}
        />
      )}

      {/* Actions */}
      {onSave && (
        <div className="flex justify-end gap-4">
          <Button
            variant="outline"
            onClick={() => handlePolicyChange(initialPolicy || { mode: 'ALL' })}
            disabled={loading || disabled}
          >
            <RotateCcw className="w-4 h-4 mr-2" />
            Reset
          </Button>
          <Button
            onClick={handleSave}
            disabled={loading || !validation.valid || disabled}
          >
            {loading && <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>}
            <Save className="w-4 h-4 mr-2" />
            Save Policy
          </Button>
        </div>
      )}
    </div>
  )
}