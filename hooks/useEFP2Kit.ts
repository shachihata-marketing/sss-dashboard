'use client'

import { useEffect, useState, useCallback, useRef } from 'react'
import { getEFP2KitManager, EFP2KitConfig, SoundRecognitionResult } from '@/lib/efp2kit'

export interface UseEFP2KitOptions {
  autoStart?: boolean
  onSoundDetected?: (result: SoundRecognitionResult) => void
  onError?: (error: string) => void
  onStatusChange?: (status: EFP2KitStatus) => void
}

export interface EFP2KitStatus {
  isSupported: boolean
  isInitialized: boolean
  isListening: boolean
  isLoading: boolean
  error: string | null
}

export function useEFP2Kit(config?: EFP2KitConfig, options: UseEFP2KitOptions = {}) {
  const { autoStart = false, onSoundDetected, onError, onStatusChange } = options
  
  const [status, setStatus] = useState<EFP2KitStatus>({
    isSupported: false,
    isInitialized: false,
    isListening: false,
    isLoading: false,
    error: null
  })

  const managerRef = useRef(getEFP2KitManager())
  const configRef = useRef<EFP2KitConfig | undefined>(config)
  const callbacksRef = useRef({ onSoundDetected, onError, onStatusChange })

  // Update refs when props change
  useEffect(() => {
    configRef.current = config
    callbacksRef.current = { onSoundDetected, onError, onStatusChange }
  }, [config, onSoundDetected, onError, onStatusChange])

  // Update status helper
  const updateStatus = useCallback((updates: Partial<EFP2KitStatus>) => {
    setStatus(prev => {
      const newStatus = { ...prev, ...updates }
      callbacksRef.current.onStatusChange?.(newStatus)
      return newStatus
    })
  }, [])

  // Handle sound detection
  const handleSoundDetected = useCallback((result: SoundRecognitionResult) => {
    callbacksRef.current.onSoundDetected?.(result)
  }, [])

  // Handle errors
  const handleError = useCallback((error: string) => {
    updateStatus({ error, isLoading: false })
    callbacksRef.current.onError?.(error)
  }, [updateStatus])

  // Initialize EFP2Kit
  const initialize = useCallback(async (initConfig?: EFP2KitConfig) => {
    const useConfig = initConfig || configRef.current
    if (!useConfig) {
      handleError('No configuration provided')
      return false
    }

    try {
      updateStatus({ isLoading: true, error: null })

      const manager = managerRef.current
      
      // Check if already initialized with same config
      const currentConfig = manager.getConfig()
      if (currentConfig && 
          currentConfig.campaign_id === useConfig.campaign_id &&
          currentConfig.fp_db_url === useConfig.fp_db_url) {
        updateStatus({ 
          isInitialized: true, 
          isLoading: false,
          isSupported: manager.isSupported()
        })
        return true
      }

      // Clean up previous instance
      manager.cleanup()

      // Check browser support
      if (!manager.isSupported()) {
        handleError('Browser does not support EFP2Kit WebSDK')
        return false
      }

      // Initialize with new config
      const success = await manager.initialize(useConfig)
      if (!success) {
        handleError('Failed to initialize EFP2Kit')
        return false
      }

      // Set up sound detection callback
      manager.onSoundDetected(handleSoundDetected)

      updateStatus({
        isInitialized: true,
        isLoading: false,
        isSupported: true,
        error: null
      })

      return true

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Initialization failed'
      handleError(errorMessage)
      return false
    }
  }, [handleError, updateStatus, handleSoundDetected])

  // Start listening
  const startListening = useCallback(async () => {
    try {
      const manager = managerRef.current
      
      if (!manager.getConfig()) {
        handleError('EFP2Kit not initialized')
        return false
      }

      await manager.startListening()
      updateStatus({ isListening: true, error: null })
      return true

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to start listening'
      handleError(errorMessage)
      return false
    }
  }, [handleError, updateStatus])

  // Stop listening
  const stopListening = useCallback(() => {
    try {
      const manager = managerRef.current
      manager.stopListening()
      updateStatus({ isListening: false })
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to stop listening'
      handleError(errorMessage)
    }
  }, [handleError, updateStatus])

  // Toggle listening
  const toggleListening = useCallback(async () => {
    if (status.isListening) {
      stopListening()
    } else {
      await startListening()
    }
  }, [status.isListening, startListening, stopListening])

  // Cleanup
  const cleanup = useCallback(() => {
    const manager = managerRef.current
    manager.offSoundDetected(handleSoundDetected)
    manager.cleanup()
    updateStatus({
      isInitialized: false,
      isListening: false,
      error: null
    })
  }, [handleSoundDetected, updateStatus])

  // Auto-initialize and start if config is provided
  useEffect(() => {
    if (config) {
      initialize(config).then(success => {
        if (success && autoStart) {
          startListening()
        }
      })
    }

    return () => {
      // Cleanup on unmount
      const manager = managerRef.current
      manager.offSoundDetected(handleSoundDetected)
      if (status.isListening) {
        manager.stopListening()
      }
    }
  }, [config, autoStart, initialize, startListening, handleSoundDetected, status.isListening])

  // Update listening status periodically
  useEffect(() => {
    const interval = setInterval(() => {
      const manager = managerRef.current
      const actualListening = manager.isListening()
      
      if (actualListening !== status.isListening) {
        updateStatus({ isListening: actualListening })
      }
    }, 1000)

    return () => clearInterval(interval)
  }, [status.isListening, updateStatus])

  return {
    status,
    initialize,
    startListening,
    stopListening,
    toggleListening,
    cleanup,
    isSupported: status.isSupported,
    isInitialized: status.isInitialized,
    isListening: status.isListening,
    isLoading: status.isLoading,
    error: status.error
  }
}

// Hook for simpler sound detection
export function useSoundDetection(
  config: EFP2KitConfig,
  onSoundDetected: (result: SoundRecognitionResult) => void
) {
  return useEFP2Kit(config, {
    autoStart: true,
    onSoundDetected
  })
}

// Hook for manual control
export function useEFP2KitControl(config?: EFP2KitConfig) {
  return useEFP2Kit(config, {
    autoStart: false
  })
}