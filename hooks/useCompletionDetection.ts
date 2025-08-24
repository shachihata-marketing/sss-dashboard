'use client'

import { useState, useEffect, useCallback, useRef } from 'react'

export interface CompletionStatus {
  isCompleted: boolean
  isChecking: boolean
  completionDate?: string
  rewardExecuted?: boolean
  rewardResult?: any
  error?: string
}

export interface UseCompletionDetectionOptions {
  campaignSlug: string
  anonId: string
  userId?: string
  autoCheck?: boolean
  checkInterval?: number
  onCompletion?: (completion: any) => void
  onReward?: (reward: any) => void
  onError?: (error: string) => void
}

export function useCompletionDetection({
  campaignSlug,
  anonId,
  userId,
  autoCheck = false,
  checkInterval = 30000, // 30 seconds
  onCompletion,
  onReward,
  onError
}: UseCompletionDetectionOptions) {
  const [status, setStatus] = useState<CompletionStatus>({
    isCompleted: false,
    isChecking: false
  })

  const callbacksRef = useRef({ onCompletion, onReward, onError })
  const intervalRef = useRef<NodeJS.Timeout | null>(null)
  const lastCheckRef = useRef<number>(0)

  // Update callbacks ref when props change
  useEffect(() => {
    callbacksRef.current = { onCompletion, onReward, onError }
  }, [onCompletion, onReward, onError])

  // Check completion status
  const checkCompletion = useCallback(async (force = false) => {
    // Avoid too frequent checks (minimum 5 seconds between checks)
    const now = Date.now()
    if (!force && now - lastCheckRef.current < 5000) {
      return status
    }

    if (!campaignSlug || !anonId) {
      return status
    }

    try {
      setStatus(prev => ({ ...prev, isChecking: true, error: undefined }))
      lastCheckRef.current = now

      const response = await fetch(
        `/api/public/campaigns/${campaignSlug}/check-completion`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            anon_id: anonId,
            user_id: userId
          })
        }
      )

      const result = await response.json()

      if (!result.success) {
        throw new Error(result.error || 'Failed to check completion')
      }

      const newStatus: CompletionStatus = {
        isCompleted: result.data.is_completed,
        isChecking: false,
        completionDate: result.data.completed_at,
        rewardExecuted: result.data.reward_executed,
        rewardResult: result.data.reward_result
      }

      setStatus(newStatus)

      // Trigger callbacks for new completion
      if (result.data.is_completed && !status.isCompleted) {
        callbacksRef.current.onCompletion?.(result.data)
        
        if (result.data.reward_executed && result.data.reward_result) {
          callbacksRef.current.onReward?.(result.data.reward_result)
        }
      }

      return newStatus

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error'
      
      setStatus(prev => ({
        ...prev,
        isChecking: false,
        error: errorMessage
      }))

      callbacksRef.current.onError?.(errorMessage)
      
      return status
    }
  }, [campaignSlug, anonId, userId, status])

  // Get completion status (without triggering check)
  const getCompletionStatus = useCallback(async () => {
    if (!campaignSlug || !anonId) {
      return { isCompleted: false }
    }

    try {
      const response = await fetch(
        `/api/public/campaigns/${campaignSlug}/check-completion?anon_id=${anonId}`
      )

      const result = await response.json()

      if (result.success) {
        const newStatus: CompletionStatus = {
          isCompleted: result.data.is_completed,
          isChecking: false,
          completionDate: result.data.completion_date
        }

        setStatus(prev => ({ ...prev, ...newStatus }))
        return newStatus
      }

      return { isCompleted: false }
    } catch (error) {
      console.error('Error getting completion status:', error)
      return { isCompleted: false }
    }
  }, [campaignSlug, anonId])

  // Manual check completion (useful after stamp collection)
  const triggerCompletionCheck = useCallback(() => {
    return checkCompletion(true)
  }, [checkCompletion])

  // Start/stop auto checking
  const startAutoCheck = useCallback(() => {
    if (intervalRef.current) return

    intervalRef.current = setInterval(() => {
      if (!status.isCompleted) {
        checkCompletion()
      }
    }, checkInterval)
  }, [checkCompletion, checkInterval, status.isCompleted])

  const stopAutoCheck = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current)
      intervalRef.current = null
    }
  }, [])

  // Initialize and handle auto-check
  useEffect(() => {
    // Get initial status
    getCompletionStatus()

    // Start auto-check if enabled and not completed
    if (autoCheck && !status.isCompleted) {
      startAutoCheck()
    }

    return () => {
      stopAutoCheck()
    }
  }, [autoCheck, status.isCompleted, startAutoCheck, stopAutoCheck, getCompletionStatus])

  // Stop auto-check when completed
  useEffect(() => {
    if (status.isCompleted) {
      stopAutoCheck()
    }
  }, [status.isCompleted, stopAutoCheck])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopAutoCheck()
    }
  }, [stopAutoCheck])

  return {
    status,
    checkCompletion: triggerCompletionCheck,
    getCompletionStatus,
    startAutoCheck,
    stopAutoCheck,
    // Convenience properties
    isCompleted: status.isCompleted,
    isChecking: status.isChecking,
    completionDate: status.completionDate,
    rewardExecuted: status.rewardExecuted,
    rewardResult: status.rewardResult,
    error: status.error
  }
}

// Simpler hook for basic completion checking
export function useCompletionStatus(campaignSlug: string, anonId: string) {
  return useCompletionDetection({
    campaignSlug,
    anonId,
    autoCheck: false
  })
}

// Hook with automatic checking after stamp collection
export function useAutoCompletionDetection(
  campaignSlug: string, 
  anonId: string,
  onCompletion?: (completion: any) => void
) {
  return useCompletionDetection({
    campaignSlug,
    anonId,
    autoCheck: true,
    checkInterval: 10000, // Check every 10 seconds
    onCompletion
  })
}