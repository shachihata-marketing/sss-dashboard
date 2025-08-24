'use client'

import { useState, useCallback, useContext, createContext, useEffect } from 'react'
import { Organization } from '@/lib/types'
import { OrganizationId } from '@/lib/types/enhanced'
import { OrganizationService } from '@/lib/services/organization.service'
import { AppError } from '@/lib/errors/app-error'

interface OrganizationContextValue {
  currentOrganization: Organization | null
  isLoading: boolean
  error: AppError | null
  switchOrganization: (organizationId: OrganizationId) => Promise<void>
  refreshOrganization: () => Promise<void>
}

const OrganizationContext = createContext<OrganizationContextValue | null>(null)

interface UseOrganizationContextOptions {
  organizationId?: OrganizationId
  autoLoad?: boolean
  onOrganizationChange?: (organization: Organization | null) => void
  onError?: (error: AppError) => void
}

interface OrganizationState {
  currentOrganization: Organization | null
  isLoading: boolean
  error: AppError | null
}

export function useOrganizationContext({
  organizationId,
  autoLoad = true,
  onOrganizationChange,
  onError
}: UseOrganizationContextOptions = {}) {
  const [state, setState] = useState<OrganizationState>({
    currentOrganization: null,
    isLoading: false,
    error: null
  })

  const organizationService = new OrganizationService()

  const setLoading = useCallback((loading: boolean) => {
    setState(prev => ({ ...prev, isLoading: loading, error: null }))
  }, [])

  const setError = useCallback((error: AppError) => {
    setState(prev => ({ ...prev, isLoading: false, error }))
    onError?.(error)
  }, [onError])

  const setOrganization = useCallback((organization: Organization | null) => {
    setState(prev => ({ ...prev, currentOrganization: organization, isLoading: false, error: null }))
    onOrganizationChange?.(organization)
  }, [onOrganizationChange])

  const loadOrganization = useCallback(async (orgId: OrganizationId): Promise<void> => {
    try {
      setLoading(true)
      const organization = await organizationService.findById(orgId)
      setOrganization(organization)
    } catch (error) {
      const appError = error instanceof AppError 
        ? error 
        : new AppError(500, 'Failed to load organization', 'INTERNAL_SERVER_ERROR')
      setError(appError)
    }
  }, [organizationService, setLoading, setError, setOrganization])

  const switchOrganization = useCallback(async (orgId: OrganizationId): Promise<void> => {
    await loadOrganization(orgId)
  }, [loadOrganization])

  const refreshOrganization = useCallback(async (): Promise<void> => {
    if (state.currentOrganization) {
      await loadOrganization(state.currentOrganization.id as OrganizationId)
    }
  }, [state.currentOrganization, loadOrganization])

  const updateOrganizationBrand = useCallback(async (
    brand: Organization['brand']
  ): Promise<Organization | null> => {
    if (!state.currentOrganization) {
      setError(new AppError(400, 'No organization selected', 'VALIDATION_ERROR'))
      return null
    }

    try {
      setLoading(true)
      const updatedOrganization = await organizationService.update(
        state.currentOrganization.id as OrganizationId,
        { brand }
      )
      setOrganization(updatedOrganization)
      return updatedOrganization
    } catch (error) {
      const appError = error instanceof AppError 
        ? error 
        : new AppError(500, 'Failed to update organization brand', 'INTERNAL_SERVER_ERROR')
      setError(appError)
      return null
    }
  }, [state.currentOrganization, organizationService, setLoading, setError, setOrganization])

  const updateOrganizationOptions = useCallback(async (
    options: Organization['options']
  ): Promise<Organization | null> => {
    if (!state.currentOrganization) {
      setError(new AppError(400, 'No organization selected', 'VALIDATION_ERROR'))
      return null
    }

    try {
      setLoading(true)
      const updatedOrganization = await organizationService.update(
        state.currentOrganization.id as OrganizationId,
        { options }
      )
      setOrganization(updatedOrganization)
      return updatedOrganization
    } catch (error) {
      const appError = error instanceof AppError 
        ? error 
        : new AppError(500, 'Failed to update organization options', 'INTERNAL_SERVER_ERROR')
      setError(appError)
      return null
    }
  }, [state.currentOrganization, organizationService, setLoading, setError, setOrganization])

  const hasFeature = useCallback((feature: keyof Organization['options']): boolean => {
    return state.currentOrganization?.options?.[feature] ?? false
  }, [state.currentOrganization])

  const getBrandColor = useCallback((colorType: keyof NonNullable<Organization['brand']['colors']>): string => {
    const fallbackColors = {
      primary: '#3b82f6',
      secondary: '#6b7280',
      accent: '#f59e0b',
      text: '#1f2937',
      background: '#ffffff'
    }
    
    return state.currentOrganization?.brand?.colors?.[colorType] ?? fallbackColors[colorType]
  }, [state.currentOrganization])

  const getLogoUrl = useCallback((): string | null => {
    return state.currentOrganization?.brand?.logoUrl ?? null
  }, [state.currentOrganization])

  // Auto-load organization on mount
  useEffect(() => {
    if (autoLoad && organizationId && !state.currentOrganization) {
      loadOrganization(organizationId)
    }
  }, [autoLoad, organizationId, state.currentOrganization, loadOrganization])

  return {
    state,
    actions: {
      switchOrganization,
      refreshOrganization,
      updateOrganizationBrand,
      updateOrganizationOptions
    },
    selectors: {
      hasFeature,
      getBrandColor,
      getLogoUrl
    }
  }
}

// Context Provider Component
interface OrganizationProviderProps {
  children: React.ReactNode
  organizationId?: OrganizationId
}

export function OrganizationProvider({ children, organizationId }: OrganizationProviderProps) {
  const context = useOrganizationContext({ organizationId })

  return (
    <OrganizationContext.Provider value={context}>
      {children}
    </OrganizationContext.Provider>
  )
}

// Hook to use the context
export function useOrganization() {
  const context = useContext(OrganizationContext)
  if (!context) {
    throw new Error('useOrganization must be used within an OrganizationProvider')
  }
  return context
}