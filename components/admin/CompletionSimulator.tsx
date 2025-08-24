'use client'

import React, { useState, useEffect } from 'react'
import { Checkpoint, CompletionPolicy } from '@/lib/types'
import { 
  evaluateCompletion, 
  getCompletionPolicyDescription, 
  getCompletionProgress 
} from '@/lib/completion'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Progress } from '@/components/ui/progress'
import { 
  Play,
  RotateCcw,
  CheckCircle,
  Circle,
  Trophy,
  Target,
  ArrowRight,
  Info,
  AlertCircle
} from 'lucide-react'

interface CompletionSimulatorProps {
  campaign: {
    id: string
    title: string
    completion_policy: CompletionPolicy
  }
  checkpoints: Checkpoint[]
}

interface SimulationState {
  collectedStamps: Set<string>
  isCompleted: boolean
  progress: number
  remainingStamps: number
  missingStamps: string[]
  nextRequired: string[]
  categoryProgress?: Record<string, number>
}

export function CompletionSimulator({ campaign, checkpoints }: CompletionSimulatorProps) {
  const [simulation, setSimulation] = useState<SimulationState>({
    collectedStamps: new Set(),
    isCompleted: false,
    progress: 0,
    remainingStamps: 0,
    missingStamps: [],
    nextRequired: []
  })

  const [autoMode, setAutoMode] = useState(false)
  const [autoSpeed, setAutoSpeed] = useState(1000) // milliseconds

  // Update simulation state when stamps change
  useEffect(() => {
    const result = evaluateCompletion(
      campaign.completion_policy,
      Array.from(simulation.collectedStamps),
      checkpoints
    )

    const progress = getCompletionProgress(
      campaign.completion_policy,
      Array.from(simulation.collectedStamps),
      checkpoints
    )

    setSimulation(prev => ({
      ...prev,
      isCompleted: result.completed,
      progress,
      remainingStamps: result.remaining || 0,
      missingStamps: result.missing_checkpoints || [],
      nextRequired: result.next_required || [],
      categoryProgress: result.progress
    }))
  }, [simulation.collectedStamps, campaign.completion_policy, checkpoints])

  // Auto-mode simulation
  useEffect(() => {
    if (!autoMode || simulation.isCompleted) return

    const interval = setInterval(() => {
      const uncollectedCheckpoints = checkpoints.filter(cp => 
        !simulation.collectedStamps.has(cp.id)
      )

      if (uncollectedCheckpoints.length === 0) {
        setAutoMode(false)
        return
      }

      // For SEQUENCE mode, collect the next required stamp
      if (campaign.completion_policy.mode === 'SEQUENCE' && simulation.nextRequired.length > 0) {
        const nextId = simulation.nextRequired[0]
        setSimulation(prev => ({
          ...prev,
          collectedStamps: new Set([...prev.collectedStamps, nextId])
        }))
      } else {
        // For other modes, collect a random uncollected stamp
        const randomIndex = Math.floor(Math.random() * uncollectedCheckpoints.length)
        const randomCheckpoint = uncollectedCheckpoints[randomIndex]
        
        setSimulation(prev => ({
          ...prev,
          collectedStamps: new Set([...prev.collectedStamps, randomCheckpoint.id])
        }))
      }
    }, autoSpeed)

    return () => clearInterval(interval)
  }, [autoMode, simulation.collectedStamps, simulation.nextRequired, simulation.isCompleted, campaign.completion_policy, checkpoints, autoSpeed])

  // Manual stamp collection
  const toggleStamp = (checkpointId: string) => {
    setSimulation(prev => {
      const newCollected = new Set(prev.collectedStamps)
      
      if (newCollected.has(checkpointId)) {
        newCollected.delete(checkpointId)
      } else {
        newCollected.add(checkpointId)
      }

      return {
        ...prev,
        collectedStamps: newCollected
      }
    })
  }

  // Reset simulation
  const resetSimulation = () => {
    setAutoMode(false)
    setSimulation({
      collectedStamps: new Set(),
      isCompleted: false,
      progress: 0,
      remainingStamps: 0,
      missingStamps: [],
      nextRequired: []
    })
  }

  // Start auto simulation
  const startAutoSimulation = () => {
    resetSimulation()
    setAutoMode(true)
  }

  // Get category breakdown for PER_CATEGORY_AT_LEAST mode
  const getCategoryBreakdown = () => {
    if (campaign.completion_policy.mode !== 'PER_CATEGORY_AT_LEAST') return null

    const categoryRequirements = campaign.completion_policy.per_category
    const categories = Object.keys(categoryRequirements)

    return categories.map(category => {
      const required = categoryRequirements[category]
      const current = simulation.categoryProgress?.[category] || 0
      const categoryCheckpoints = checkpoints.filter(cp => 
        (cp.category || 'default') === category
      )

      return {
        category,
        required,
        current,
        completed: current >= required,
        checkpoints: categoryCheckpoints
      }
    })
  }

  const categoryBreakdown = getCategoryBreakdown()

  return (
    <div className="space-y-6">
      {/* Header */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Target className="w-5 h-5" />
            Completion Policy Simulator
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <h4 className="font-medium mb-2">Current Policy</h4>
            <p className="text-sm text-gray-600">
              {getCompletionPolicyDescription(campaign.completion_policy, checkpoints)}
            </p>
          </div>

          <div className="flex gap-2">
            <Button 
              onClick={startAutoSimulation}
              disabled={autoMode}
              className="flex items-center gap-2"
            >
              <Play className="w-4 h-4" />
              Auto Simulate
            </Button>
            <Button 
              variant="outline"
              onClick={resetSimulation}
              className="flex items-center gap-2"
            >
              <RotateCcw className="w-4 h-4" />
              Reset
            </Button>
            
            {autoMode && (
              <Button 
                variant="outline"
                onClick={() => setAutoMode(false)}
              >
                Stop Auto
              </Button>
            )}
          </div>

          {autoMode && (
            <Alert>
              <Info className="h-4 w-4" />
              <AlertDescription>
                Auto simulation is running. Stamps will be collected automatically every {autoSpeed/1000} seconds.
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {/* Progress Overview */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            {simulation.isCompleted ? (
              <Trophy className="w-5 h-5 text-yellow-500" />
            ) : (
              <Target className="w-5 h-5" />
            )}
            Progress Overview
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Progress Bar */}
          <div>
            <div className="flex justify-between items-center mb-2">
              <span className="text-sm font-medium">
                Completion Progress
              </span>
              <span className="text-sm text-gray-600">
                {simulation.progress}%
              </span>
            </div>
            <Progress value={simulation.progress} className="w-full" />
          </div>

          {/* Status */}
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <span className="text-sm text-gray-600">Status:</span>
              {simulation.isCompleted ? (
                <Badge className="bg-green-100 text-green-800">
                  <Trophy className="w-3 h-3 mr-1" />
                  Completed
                </Badge>
              ) : (
                <Badge variant="outline">
                  In Progress
                </Badge>
              )}
            </div>

            <div className="flex items-center gap-2">
              <span className="text-sm text-gray-600">Stamps:</span>
              <span className="text-sm font-medium">
                {simulation.collectedStamps.size} / {checkpoints.length}
              </span>
            </div>

            {simulation.remainingStamps > 0 && (
              <div className="flex items-center gap-2">
                <span className="text-sm text-gray-600">Remaining:</span>
                <span className="text-sm font-medium">
                  {simulation.remainingStamps}
                </span>
              </div>
            )}
          </div>

          {/* Next Required (for SEQUENCE mode) */}
          {simulation.nextRequired.length > 0 && (
            <Alert>
              <ArrowRight className="h-4 w-4" />
              <AlertDescription>
                <strong>Next Required:</strong> {
                  simulation.nextRequired.map(id => {
                    const checkpoint = checkpoints.find(cp => cp.id === id)
                    return checkpoint?.title || 'Unknown'
                  }).join(', ')
                }
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {/* Category Progress (for PER_CATEGORY_AT_LEAST mode) */}
      {categoryBreakdown && (
        <Card>
          <CardHeader>
            <CardTitle>Category Progress</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {categoryBreakdown.map(({ category, required, current, completed }) => (
                <div key={category} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Badge 
                      variant={completed ? "default" : "outline"}
                      className={completed ? "bg-green-100 text-green-800" : ""}
                    >
                      {category}
                    </Badge>
                    <span className="text-sm text-gray-600">
                      {current} / {required}
                    </span>
                  </div>
                  {completed && <CheckCircle className="w-4 h-4 text-green-600" />}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Checkpoint List */}
      <Card>
        <CardHeader>
          <CardTitle>Checkpoints</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {checkpoints.length === 0 ? (
              <Alert>
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>
                  No checkpoints available for simulation. Create some checkpoints first.
                </AlertDescription>
              </Alert>
            ) : (
              checkpoints.map((checkpoint, index) => {
                const isCollected = simulation.collectedStamps.has(checkpoint.id)
                const isNextRequired = simulation.nextRequired.includes(checkpoint.id)
                const isMissing = simulation.missingStamps.includes(checkpoint.id)

                return (
                  <div
                    key={checkpoint.id}
                    className={`border rounded-lg p-3 cursor-pointer transition-colors ${
                      isCollected 
                        ? 'border-green-500 bg-green-50' 
                        : isNextRequired
                        ? 'border-blue-500 bg-blue-50'
                        : isMissing
                        ? 'border-orange-500 bg-orange-50'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                    onClick={() => !autoMode && toggleStamp(checkpoint.id)}
                  >
                    <div className="flex items-center gap-3">
                      {/* Selection Indicator */}
                      {isCollected ? (
                        <CheckCircle className="w-5 h-5 text-green-600" />
                      ) : (
                        <Circle className="w-5 h-5 text-gray-400" />
                      )}

                      {/* Order */}
                      <span className="text-xs text-gray-500 w-6">
                        #{index + 1}
                      </span>

                      {/* Checkpoint Info */}
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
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
                          <p className="text-sm text-gray-600 line-clamp-1">
                            {checkpoint.description}
                          </p>
                        )}
                      </div>

                      {/* Status Indicators */}
                      <div className="flex items-center gap-1">
                        {isNextRequired && (
                          <Badge className="bg-blue-100 text-blue-800 text-xs">
                            Next
                          </Badge>
                        )}
                        {isMissing && !isCollected && (
                          <Badge className="bg-orange-100 text-orange-800 text-xs">
                            Required
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>
                )
              })
            )}
          </div>

          {checkpoints.length > 0 && !autoMode && (
            <div className="mt-4 p-3 bg-gray-50 rounded-lg">
              <p className="text-sm text-gray-600">
                <Info className="w-4 h-4 inline mr-1" />
                Click on checkpoints to simulate stamp collection. 
                Green = collected, Blue = next required (SEQUENCE mode), Orange = still needed for completion.
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Completion Message */}
      {simulation.isCompleted && (
        <Alert className="border-green-500 bg-green-50">
          <Trophy className="h-4 w-4 text-green-600" />
          <AlertDescription className="text-green-800">
            <strong>Congratulations!</strong> The completion policy has been satisfied. 
            The user would now receive their completion reward and the campaign would be marked as completed.
          </AlertDescription>
        </Alert>
      )}
    </div>
  )
}