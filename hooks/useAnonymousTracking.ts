'use client'

import { useState, useEffect, useCallback } from 'react'
import { getAnonymousUserTracker, TrackingData, DeviceFingerprint } from '@/lib/anonymous-tracking'

export interface UseAnonymousTrackingOptions {
  autoInitialize?: boolean
  trackCampaign?: string
  onInitialized?: (data: TrackingData) => void
  onError?: (error: string) => void
}

export interface AnonymousTrackingState {
  isInitialized: boolean
  isLoading: boolean
  anonymousId: string | null
  sessionId: string | null
  fingerprint: DeviceFingerprint | null
  trackingData: TrackingData | null
  error: string | null
}

export function useAnonymousTracking(options: UseAnonymousTrackingOptions = {}) {
  const { 
    autoInitialize = true, 
    trackCampaign, 
    onInitialized, 
    onError 
  } = options

  const [state, setState] = useState<AnonymousTrackingState>({
    isInitialized: false,
    isLoading: false,
    anonymousId: null,
    sessionId: null,
    fingerprint: null,
    trackingData: null,
    error: null
  })

  const tracker = getAnonymousUserTracker()

  // Initialize tracking
  const initialize = useCallback(async () => {
    if (state.isInitialized || state.isLoading) return

    try {
      setState(prev => ({ ...prev, isLoading: true, error: null }))

      const trackingData = await tracker.initialize()

      setState({
        isInitialized: true,
        isLoading: false,
        anonymousId: trackingData.fingerprint.id,
        sessionId: trackingData.sessionId,
        fingerprint: trackingData.fingerprint,
        trackingData,
        error: null
      })

      onInitialized?.(trackingData)

      // Track campaign participation if specified
      if (trackCampaign) {
        tracker.addCampaignParticipation(trackCampaign)
      }

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to initialize tracking'
      
      setState(prev => ({
        ...prev,
        isLoading: false,
        error: errorMessage
      }))

      onError?.(errorMessage)
    }
  }, [state.isInitialized, state.isLoading, onInitialized, onError, trackCampaign, tracker])

  // Add campaign participation
  const addCampaignParticipation = useCallback((campaignSlug: string) => {
    if (!state.isInitialized) return

    tracker.addCampaignParticipation(campaignSlug)
    
    // Update state with new tracking data
    const updatedData = tracker.getTrackingData()
    if (updatedData) {
      setState(prev => ({ ...prev, trackingData: updatedData }))
    }
  }, [state.isInitialized, tracker])

  // Clear tracking data
  const clearTracking = useCallback(() => {
    tracker.clearTrackingData()
    setState({
      isInitialized: false,
      isLoading: false,
      anonymousId: null,
      sessionId: null,
      fingerprint: null,
      trackingData: null,
      error: null
    })
  }, [tracker])

  // Get privacy information
  const getPrivacyInfo = useCallback(() => {
    return {
      dataCollected: [
        'Browser characteristics (user agent, language, platform)',
        'Screen resolution and color depth',
        'Timezone and device pixel ratio',
        'Available fonts and plugins',
        'Browser capabilities (storage, WebGL, canvas)',
        'Visit frequency and session information'
      ],
      dataNotCollected: [
        'Personal information (name, email, phone)',
        'Exact location or GPS coordinates',
        'Browsing history from other sites',
        'Sensitive personal data',
        'Cookies for cross-site tracking'
      ],
      purpose: [
        'Prevent duplicate participation in campaigns',
        'Track campaign completion progress',
        'Provide personalized experience',
        'Analytics and system improvement'
      ],
      retention: 'Data is stored locally in your browser and can be cleared at any time',
      rights: 'You can clear your tracking data at any time using the privacy controls'
    }
  }, [])

  // Auto-initialize on mount
  useEffect(() => {
    if (autoInitialize && typeof window !== 'undefined') {
      initialize()
    }
  }, [autoInitialize, initialize])

  return {
    // State
    ...state,
    
    // Actions
    initialize,
    addCampaignParticipation,
    clearTracking,
    getPrivacyInfo,
    
    // Convenience properties
    isReady: state.isInitialized && !state.isLoading,
    confidenceScore: state.fingerprint?.confidence || 0,
    visitCount: state.trackingData?.visitCount || 0,
    campaigns: state.trackingData?.campaigns || [],
    firstVisit: state.trackingData?.firstVisit,
    lastVisit: state.trackingData?.lastVisit
  }
}

// Simplified hook for just getting anonymous ID
export function useAnonymousId(campaignSlug?: string): string | null {
  const { anonymousId, addCampaignParticipation, isReady } = useAnonymousTracking({
    autoInitialize: true,
    trackCampaign: campaignSlug
  })

  useEffect(() => {
    if (isReady && campaignSlug) {
      addCampaignParticipation(campaignSlug)
    }
  }, [isReady, campaignSlug, addCampaignParticipation])

  return anonymousId
}

// Hook with privacy controls
export function useAnonymousTrackingWithPrivacy(campaignSlug?: string) {
  const tracking = useAnonymousTracking({
    autoInitialize: false, // Don't auto-initialize until consent
    trackCampaign: campaignSlug
  })

  const [hasConsent, setHasConsent] = useState<boolean | null>(null)

  // Check for existing consent
  useEffect(() => {
    const consent = localStorage.getItem('tracking_consent')
    if (consent !== null) {
      const consentValue = consent === 'true'
      setHasConsent(consentValue)
      
      if (consentValue && !tracking.isInitialized) {
        tracking.initialize()
      }
    }
  }, [tracking])

  // Grant consent and initialize tracking
  const grantConsent = useCallback(() => {
    localStorage.setItem('tracking_consent', 'true')
    setHasConsent(true)
    tracking.initialize()
  }, [tracking])

  // Deny consent and clear any existing data
  const denyConsent = useCallback(() => {
    localStorage.setItem('tracking_consent', 'false')
    setHasConsent(false)
    tracking.clearTracking()
  }, [tracking])

  // Revoke consent
  const revokeConsent = useCallback(() => {
    localStorage.removeItem('tracking_consent')
    setHasConsent(null)
    tracking.clearTracking()
  }, [tracking])

  return {
    ...tracking,
    hasConsent,
    grantConsent,
    denyConsent,
    revokeConsent,
    needsConsent: hasConsent === null
  }
}