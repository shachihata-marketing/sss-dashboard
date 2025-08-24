// EFP2Kit WebSDK Integration for Sound Recognition
// This library wraps the EFP2Kit WebSDK for use in the Marketing CMS

export interface EFP2KitConfig {
  fp_db_url: string
  campaign_id: string
  checkpoints: SoundCheckpoint[]
}

export interface SoundCheckpoint {
  id: string
  title: string
  meta: {
    sound_id: string
    [key: string]: any
  }
}

export interface SoundRecognitionResult {
  success: boolean
  checkpoint_id?: string
  sound_id?: string
  confidence?: number
  error?: string
}

export interface EFP2KitInstance {
  initialize: () => Promise<boolean>
  startListening: () => Promise<void>
  stopListening: () => void
  isListening: () => boolean
  dispose: () => void
  onSoundDetected: (callback: (result: SoundRecognitionResult) => void) => void
  offSoundDetected: (callback: (result: SoundRecognitionResult) => void) => void
}

// Global EFP2Kit SDK reference
declare global {
  interface Window {
    EFP2Kit: {
      create: (config: any) => EFP2KitInstance
      isSupported: () => boolean
      version: string
    }
  }
}

// EFP2Kit WebSDK wrapper class
export class EFP2KitManager {
  private instance: EFP2KitInstance | null = null
  private config: EFP2KitConfig | null = null
  private soundDetectedCallbacks: Set<(result: SoundRecognitionResult) => void> = new Set()
  private isInitialized = false
  private isSDKLoaded = false

  constructor() {
    this.handleSoundDetected = this.handleSoundDetected.bind(this)
  }

  // Load EFP2Kit WebSDK script
  async loadSDK(): Promise<boolean> {
    if (this.isSDKLoaded) return true

    return new Promise((resolve) => {
      // Check if SDK is already loaded
      if (typeof window !== 'undefined' && window.EFP2Kit) {
        this.isSDKLoaded = true
        resolve(true)
        return
      }

      // Create script element
      const script = document.createElement('script')
      script.src = '/lib/efp2kit-websdk.js' // You would host this file
      script.async = true
      
      script.onload = () => {
        if (window.EFP2Kit && window.EFP2Kit.isSupported()) {
          this.isSDKLoaded = true
          resolve(true)
        } else {
          console.error('EFP2Kit WebSDK loaded but not supported')
          resolve(false)
        }
      }

      script.onerror = () => {
        console.error('Failed to load EFP2Kit WebSDK')
        resolve(false)
      }

      document.head.appendChild(script)
    })
  }

  // Check if browser supports EFP2Kit
  isSupported(): boolean {
    if (typeof window === 'undefined') return false
    return window.EFP2Kit && window.EFP2Kit.isSupported()
  }

  // Initialize EFP2Kit with campaign configuration
  async initialize(config: EFP2KitConfig): Promise<boolean> {
    try {
      // Load SDK first
      const sdkLoaded = await this.loadSDK()
      if (!sdkLoaded) {
        throw new Error('Failed to load EFP2Kit WebSDK')
      }

      // Validate fp_db_url
      if (!config.fp_db_url || !this.isValidFpDbUrl(config.fp_db_url)) {
        throw new Error('Invalid fp_db_url provided')
      }

      // Validate checkpoints
      if (!config.checkpoints || config.checkpoints.length === 0) {
        throw new Error('No sound checkpoints provided')
      }

      // Create sound ID mapping
      const soundMapping = this.createSoundMapping(config.checkpoints)

      // Initialize EFP2Kit instance
      this.instance = window.EFP2Kit.create({
        fp_db_url: config.fp_db_url,
        sound_mapping: soundMapping,
        continuous_listening: true,
        confidence_threshold: 0.7,
        timeout_ms: 30000,
        buffer_size: 4096
      })

      // Set up event listeners
      this.instance.onSoundDetected(this.handleSoundDetected)

      // Initialize the instance
      const initialized = await this.instance.initialize()
      if (!initialized) {
        throw new Error('Failed to initialize EFP2Kit instance')
      }

      this.config = config
      this.isInitialized = true

      console.log('EFP2Kit initialized successfully', {
        campaign_id: config.campaign_id,
        checkpoints_count: config.checkpoints.length,
        fp_db_url: config.fp_db_url
      })

      return true

    } catch (error) {
      console.error('EFP2Kit initialization failed:', error)
      this.cleanup()
      return false
    }
  }

  // Start listening for sounds
  async startListening(): Promise<void> {
    if (!this.isInitialized || !this.instance) {
      throw new Error('EFP2Kit not initialized')
    }

    try {
      await this.instance.startListening()
      console.log('EFP2Kit started listening')
    } catch (error) {
      console.error('Failed to start EFP2Kit listening:', error)
      throw error
    }
  }

  // Stop listening for sounds
  stopListening(): void {
    if (this.instance && this.instance.isListening()) {
      this.instance.stopListening()
      console.log('EFP2Kit stopped listening')
    }
  }

  // Check if currently listening
  isListening(): boolean {
    return this.instance ? this.instance.isListening() : false
  }

  // Add sound detection callback
  onSoundDetected(callback: (result: SoundRecognitionResult) => void): void {
    this.soundDetectedCallbacks.add(callback)
  }

  // Remove sound detection callback
  offSoundDetected(callback: (result: SoundRecognitionResult) => void): void {
    this.soundDetectedCallbacks.delete(callback)
  }

  // Handle sound detection from EFP2Kit
  private handleSoundDetected(sdkResult: any): void {
    const result: SoundRecognitionResult = this.parseSDKResult(sdkResult)
    
    // Notify all callbacks
    this.soundDetectedCallbacks.forEach(callback => {
      try {
        callback(result)
      } catch (error) {
        console.error('Error in sound detection callback:', error)
      }
    })
  }

  // Parse SDK result into our format
  private parseSDKResult(sdkResult: any): SoundRecognitionResult {
    try {
      if (!sdkResult || !sdkResult.success) {
        return {
          success: false,
          error: sdkResult?.error || 'Sound recognition failed'
        }
      }

      // Find matching checkpoint
      const checkpoint = this.findCheckpointBySoundId(sdkResult.sound_id)
      
      return {
        success: true,
        checkpoint_id: checkpoint?.id,
        sound_id: sdkResult.sound_id,
        confidence: sdkResult.confidence || 0
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to parse sound result'
      }
    }
  }

  // Find checkpoint by sound ID
  private findCheckpointBySoundId(soundId: string): SoundCheckpoint | undefined {
    if (!this.config) return undefined
    
    return this.config.checkpoints.find(cp => 
      cp.meta.sound_id === soundId
    )
  }

  // Create sound ID mapping for EFP2Kit
  private createSoundMapping(checkpoints: SoundCheckpoint[]): Record<string, string> {
    const mapping: Record<string, string> = {}
    
    checkpoints.forEach(checkpoint => {
      if (checkpoint.meta.sound_id) {
        mapping[checkpoint.meta.sound_id] = checkpoint.title
      }
    })
    
    return mapping
  }

  // Validate fp_db_url format
  private isValidFpDbUrl(url: string): boolean {
    try {
      const parsedUrl = new URL(url)
      
      // Basic validation - should be HTTPS and end with .db
      return parsedUrl.protocol === 'https:' && 
             (url.endsWith('.db') || url.endsWith('.packed.db'))
    } catch {
      return false
    }
  }

  // Clean up resources
  cleanup(): void {
    if (this.instance) {
      this.instance.stopListening()
      this.instance.offSoundDetected(this.handleSoundDetected)
      this.instance.dispose()
      this.instance = null
    }
    
    this.soundDetectedCallbacks.clear()
    this.config = null
    this.isInitialized = false
  }

  // Get current configuration
  getConfig(): EFP2KitConfig | null {
    return this.config
  }

  // Get initialization status
  getStatus(): {
    isSDKLoaded: boolean
    isInitialized: boolean
    isListening: boolean
    isSupported: boolean
  } {
    return {
      isSDKLoaded: this.isSDKLoaded,
      isInitialized: this.isInitialized,
      isListening: this.isListening(),
      isSupported: this.isSupported()
    }
  }
}

// Singleton instance
let efp2kitManager: EFP2KitManager | null = null

// Get or create EFP2Kit manager instance
export function getEFP2KitManager(): EFP2KitManager {
  if (!efp2kitManager) {
    efp2kitManager = new EFP2KitManager()
  }
  return efp2kitManager
}

// Utility functions for React components
export function useEFP2Kit() {
  return getEFP2KitManager()
}

// Mock EFP2Kit for development/testing
export function createMockEFP2Kit(): EFP2KitInstance {
  let listening = false
  const callbacks = new Set<(result: any) => void>()

  return {
    async initialize() {
      console.log('Mock EFP2Kit: Initialized')
      return true
    },
    
    async startListening() {
      listening = true
      console.log('Mock EFP2Kit: Started listening')
      
      // Simulate sound detection after 3 seconds
      setTimeout(() => {
        if (listening) {
          const mockResult = {
            success: true,
            sound_id: 'test_sound_001',
            confidence: 0.85
          }
          callbacks.forEach(cb => cb(mockResult))
        }
      }, 3000)
    },
    
    stopListening() {
      listening = false
      console.log('Mock EFP2Kit: Stopped listening')
    },
    
    isListening() {
      return listening
    },
    
    dispose() {
      listening = false
      callbacks.clear()
      console.log('Mock EFP2Kit: Disposed')
    },
    
    onSoundDetected(callback) {
      callbacks.add(callback)
    },
    
    offSoundDetected(callback) {
      callbacks.delete(callback)
    }
  }
}

// Enable mock mode for development
export function enableMockMode() {
  if (typeof window !== 'undefined') {
    window.EFP2Kit = {
      create: () => createMockEFP2Kit(),
      isSupported: () => true,
      version: '1.0.0-mock'
    }
  }
}