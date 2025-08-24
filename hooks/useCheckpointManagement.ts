'use client'

import { useState, useCallback } from 'react'
import { Checkpoint, CreateCheckpoint } from '@/lib/types'
import { CheckpointId, CampaignId, createCheckpointId } from '@/lib/types/enhanced'
import { CheckpointService } from '@/lib/services/checkpoint.service'
import { AppError } from '@/lib/errors/app-error'

interface UseCheckpointManagementOptions {
  campaignId: CampaignId
  onSuccess?: (message: string) => void
  onError?: (error: AppError) => void
}

interface CheckpointManagementState {
  isLoading: boolean
  error: AppError | null
  checkpoints: Checkpoint[]
}

export function useCheckpointManagement({ 
  campaignId, 
  onSuccess, 
  onError 
}: UseCheckpointManagementOptions) {
  const [state, setState] = useState<CheckpointManagementState>({
    isLoading: false,
    error: null,
    checkpoints: []
  })

  const checkpointService = new CheckpointService()

  const setLoading = useCallback((loading: boolean) => {
    setState(prev => ({ ...prev, isLoading: loading, error: null }))
  }, [])

  const setError = useCallback((error: AppError) => {
    setState(prev => ({ ...prev, isLoading: false, error }))
    onError?.(error)
  }, [onError])

  const updateCheckpoints = useCallback((checkpoints: Checkpoint[]) => {
    setState(prev => ({ ...prev, checkpoints, isLoading: false, error: null }))
  }, [])

  const loadCheckpoints = useCallback(async (): Promise<void> => {
    try {
      setLoading(true)
      const checkpoints = await checkpointService.findByCampaign(campaignId)
      updateCheckpoints(checkpoints)
    } catch (error) {
      const appError = error instanceof AppError ? error : new AppError(500, 'Failed to load checkpoints', 'INTERNAL_SERVER_ERROR')
      setError(appError)
    }
  }, [campaignId, checkpointService, setLoading, setError, updateCheckpoints])

  const createCheckpoint = useCallback(async (data: CreateCheckpoint): Promise<Checkpoint | null> => {
    try {
      setLoading(true)
      const checkpoint = await checkpointService.create({
        ...data,
        campaign_id: campaignId
      })
      setState(prev => ({
        ...prev,
        checkpoints: [...prev.checkpoints, checkpoint],
        isLoading: false,
        error: null
      }))
      onSuccess?.('Checkpoint created successfully')
      return checkpoint
    } catch (error) {
      const appError = error instanceof AppError ? error : new AppError(500, 'Failed to create checkpoint', 'INTERNAL_SERVER_ERROR')
      setError(appError)
      return null
    }
  }, [campaignId, checkpointService, setLoading, setError, onSuccess])

  const updateCheckpoint = useCallback(async (
    checkpointId: CheckpointId, 
    data: Partial<CreateCheckpoint>
  ): Promise<Checkpoint | null> => {
    try {
      setLoading(true)
      const checkpoint = await checkpointService.update(checkpointId, data)
      setState(prev => ({
        ...prev,
        checkpoints: prev.checkpoints.map(cp => 
          cp.id === checkpointId ? checkpoint : cp
        ),
        isLoading: false,
        error: null
      }))
      onSuccess?.('Checkpoint updated successfully')
      return checkpoint
    } catch (error) {
      const appError = error instanceof AppError ? error : new AppError(500, 'Failed to update checkpoint', 'INTERNAL_SERVER_ERROR')
      setError(appError)
      return null
    }
  }, [checkpointService, setLoading, setError, onSuccess])

  const deleteCheckpoint = useCallback(async (checkpointId: CheckpointId): Promise<boolean> => {
    try {
      setLoading(true)
      await checkpointService.delete(checkpointId)
      setState(prev => ({
        ...prev,
        checkpoints: prev.checkpoints.filter(cp => cp.id !== checkpointId),
        isLoading: false,
        error: null
      }))
      onSuccess?.('Checkpoint deleted successfully')
      return true
    } catch (error) {
      const appError = error instanceof AppError ? error : new AppError(500, 'Failed to delete checkpoint', 'INTERNAL_SERVER_ERROR')
      setError(appError)
      return false
    }
  }, [checkpointService, setLoading, setError, onSuccess])

  const reorderCheckpoints = useCallback(async (orderedIds: CheckpointId[]): Promise<boolean> => {
    try {
      setLoading(true)
      await checkpointService.reorder(orderedIds)
      // Update local state to reflect new order
      const reorderedCheckpoints = orderedIds
        .map(id => state.checkpoints.find(cp => cp.id === id))
        .filter(Boolean) as Checkpoint[]
      updateCheckpoints(reorderedCheckpoints)
      onSuccess?.('Checkpoints reordered successfully')
      return true
    } catch (error) {
      const appError = error instanceof AppError ? error : new AppError(500, 'Failed to reorder checkpoints', 'INTERNAL_SERVER_ERROR')
      setError(appError)
      return false
    }
  }, [checkpointService, state.checkpoints, setLoading, setError, updateCheckpoints, onSuccess])

  const validateCheckpointLocation = useCallback(async (
    lat: number, 
    lng: number, 
    radius: number
  ): Promise<boolean> => {
    try {
      setLoading(true)
      const isValid = await checkpointService.validateLocation(lat, lng, radius)
      if (isValid) {
        onSuccess?.('Location validation passed')
      } else {
        setError(new AppError(400, 'Invalid location coordinates or radius', 'VALIDATION_ERROR'))
      }
      return isValid
    } catch (error) {
      const appError = error instanceof AppError ? error : new AppError(500, 'Failed to validate location', 'INTERNAL_SERVER_ERROR')
      setError(appError)
      return false
    }
  }, [checkpointService, setLoading, setError, onSuccess])

  const getCheckpointsByType = useCallback((type: string): Checkpoint[] => {
    return state.checkpoints.filter(checkpoint => checkpoint.type === type)
  }, [state.checkpoints])

  const getCheckpointsByCategory = useCallback((category: string): Checkpoint[] => {
    return state.checkpoints.filter(checkpoint => checkpoint.category === category)
  }, [state.checkpoints])

  return {
    state,
    actions: {
      loadCheckpoints,
      createCheckpoint,
      updateCheckpoint,
      deleteCheckpoint,
      reorderCheckpoints,
      validateCheckpointLocation
    },
    selectors: {
      getCheckpointsByType,
      getCheckpointsByCategory
    }
  }
}