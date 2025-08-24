'use client'

import { useState, useCallback } from 'react'
import { Campaign, CreateCampaign, UpdateCampaign } from '@/lib/types'
import { CampaignId, OrganizationId, createCampaignId } from '@/lib/types/enhanced'
import { CampaignService } from '@/lib/services/campaign.service'
import { AppError } from '@/lib/errors/app-error'

interface UseCampaignOperationsOptions {
  organizationId: OrganizationId
  onSuccess?: (message: string) => void
  onError?: (error: AppError) => void
}

interface CampaignOperationState {
  isLoading: boolean
  error: AppError | null
}

export function useCampaignOperations({ 
  organizationId, 
  onSuccess, 
  onError 
}: UseCampaignOperationsOptions) {
  const [state, setState] = useState<CampaignOperationState>({
    isLoading: false,
    error: null
  })

  const campaignService = new CampaignService()

  const setLoading = useCallback((loading: boolean) => {
    setState(prev => ({ ...prev, isLoading: loading, error: null }))
  }, [])

  const setError = useCallback((error: AppError) => {
    setState(prev => ({ ...prev, isLoading: false, error }))
    onError?.(error)
  }, [onError])

  const createCampaign = useCallback(async (data: CreateCampaign): Promise<Campaign | null> => {
    try {
      setLoading(true)
      const campaign = await campaignService.create({
        ...data,
        organization_id: organizationId
      })
      onSuccess?.('Campaign created successfully')
      return campaign
    } catch (error) {
      const appError = error instanceof AppError ? error : new AppError(500, 'Failed to create campaign', 'INTERNAL_SERVER_ERROR')
      setError(appError)
      return null
    }
  }, [organizationId, campaignService, setLoading, setError, onSuccess])

  const updateCampaign = useCallback(async (
    campaignId: CampaignId, 
    data: UpdateCampaign
  ): Promise<Campaign | null> => {
    try {
      setLoading(true)
      const campaign = await campaignService.update(campaignId, data)
      onSuccess?.('Campaign updated successfully')
      return campaign
    } catch (error) {
      const appError = error instanceof AppError ? error : new AppError(500, 'Failed to update campaign', 'INTERNAL_SERVER_ERROR')
      setError(appError)
      return null
    }
  }, [campaignService, setLoading, setError, onSuccess])

  const deleteCampaign = useCallback(async (campaignId: CampaignId): Promise<boolean> => {
    try {
      setLoading(true)
      await campaignService.delete(campaignId)
      onSuccess?.('Campaign deleted successfully')
      return true
    } catch (error) {
      const appError = error instanceof AppError ? error : new AppError(500, 'Failed to delete campaign', 'INTERNAL_SERVER_ERROR')
      setError(appError)
      return false
    }
  }, [campaignService, setLoading, setError, onSuccess])

  const publishCampaign = useCallback(async (campaignId: CampaignId): Promise<Campaign | null> => {
    try {
      setLoading(true)
      const campaign = await campaignService.publish(campaignId)
      onSuccess?.('Campaign published successfully')
      return campaign
    } catch (error) {
      const appError = error instanceof AppError ? error : new AppError(500, 'Failed to publish campaign', 'INTERNAL_SERVER_ERROR')
      setError(appError)
      return null
    }
  }, [campaignService, setLoading, setError, onSuccess])

  const unpublishCampaign = useCallback(async (campaignId: CampaignId): Promise<Campaign | null> => {
    try {
      setLoading(true)
      const campaign = await campaignService.unpublish(campaignId)
      onSuccess?.('Campaign unpublished successfully')
      return campaign
    } catch (error) {
      const appError = error instanceof AppError ? error : new AppError(500, 'Failed to unpublish campaign', 'INTERNAL_SERVER_ERROR')
      setError(appError)
      return null
    }
  }, [campaignService, setLoading, setError, onSuccess])

  const duplicateCampaign = useCallback(async (
    campaignId: CampaignId, 
    newTitle: string, 
    newSlug: string
  ): Promise<Campaign | null> => {
    try {
      setLoading(true)
      const campaign = await campaignService.duplicate(campaignId, newTitle, newSlug)
      onSuccess?.('Campaign duplicated successfully')
      return campaign
    } catch (error) {
      const appError = error instanceof AppError ? error : new AppError(500, 'Failed to duplicate campaign', 'INTERNAL_SERVER_ERROR')
      setError(appError)
      return null
    }
  }, [campaignService, setLoading, setError, onSuccess])

  const validateCampaign = useCallback(async (campaignId: CampaignId): Promise<boolean> => {
    try {
      setLoading(true)
      const validation = await campaignService.validate(campaignId)
      if (validation.valid) {
        onSuccess?.('Campaign validation passed')
        return true
      } else {
        const errorMessage = validation.errors.join(', ')
        setError(new AppError(400, `Validation failed: ${errorMessage}`, 'VALIDATION_ERROR'))
        return false
      }
    } catch (error) {
      const appError = error instanceof AppError ? error : new AppError(500, 'Failed to validate campaign', 'INTERNAL_SERVER_ERROR')
      setError(appError)
      return false
    }
  }, [campaignService, setLoading, setError, onSuccess])

  return {
    state,
    actions: {
      createCampaign,
      updateCampaign,
      deleteCampaign,
      publishCampaign,
      unpublishCampaign,
      duplicateCampaign,
      validateCampaign
    }
  }
}