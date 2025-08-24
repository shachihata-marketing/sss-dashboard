// Device Fingerprinting for Anonymous User Tracking
// This creates a unique identifier based on browser and device characteristics

export interface DeviceFingerprint {
  id: string
  components: {
    userAgent: string
    language: string
    platform: string
    screenResolution: string
    timezone: string
    colorDepth: number
    pixelRatio: number
    cookieEnabled: boolean
    localStorage: boolean
    sessionStorage: boolean
    indexedDB: boolean
    webgl: string | null
    canvas: string | null
    audio: string | null
    fonts: string[]
    plugins: string[]
  }
  hash: string
  confidence: number
}

export interface TrackingData {
  fingerprint: DeviceFingerprint
  sessionId: string
  visitCount: number
  firstVisit: string
  lastVisit: string
  userAgent: string
  ip?: string // Will be set server-side
  campaigns: string[]
}

// Generate device fingerprint
export async function generateDeviceFingerprint(): Promise<DeviceFingerprint> {
  const components = await collectFingerprints()
  const dataString = JSON.stringify(components)
  const hash = await createHash(dataString)
  const confidence = calculateConfidence(components)

  return {
    id: hash.substring(0, 16), // First 16 chars as ID
    components,
    hash,
    confidence
  }
}

// Collect all fingerprint components
async function collectFingerprints() {
  const components = {
    userAgent: navigator.userAgent,
    language: navigator.language,
    platform: navigator.platform,
    screenResolution: `${screen.width}x${screen.height}`,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    colorDepth: screen.colorDepth,
    pixelRatio: window.devicePixelRatio,
    cookieEnabled: navigator.cookieEnabled,
    localStorage: isStorageAvailable('localStorage'),
    sessionStorage: isStorageAvailable('sessionStorage'),
    indexedDB: await isIndexedDBAvailable(),
    webgl: getWebGLFingerprint(),
    canvas: getCanvasFingerprint(),
    audio: await getAudioFingerprint(),
    fonts: await getFontFingerprint(),
    plugins: getPluginFingerprint()
  }

  return components
}

// Check storage availability
function isStorageAvailable(type: 'localStorage' | 'sessionStorage'): boolean {
  try {
    const storage = window[type]
    const test = '__storage_test__'
    storage.setItem(test, test)
    storage.removeItem(test)
    return true
  } catch {
    return false
  }
}

// Check IndexedDB availability
function isIndexedDBAvailable(): Promise<boolean> {
  return new Promise((resolve) => {
    try {
      if (!window.indexedDB) {
        resolve(false)
        return
      }

      const request = indexedDB.open('test', 1)
      request.onsuccess = () => {
        request.result.close()
        resolve(true)
      }
      request.onerror = () => resolve(false)
    } catch {
      resolve(false)
    }
  })
}

// WebGL fingerprint
function getWebGLFingerprint(): string | null {
  try {
    const canvas = document.createElement('canvas')
    const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl')
    
    if (!gl) return null

    const renderer = gl.getParameter(gl.RENDERER)
    const vendor = gl.getParameter(gl.VENDOR)
    
    return `${vendor}~${renderer}`
  } catch {
    return null
  }
}

// Canvas fingerprint
function getCanvasFingerprint(): string | null {
  try {
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')
    
    if (!ctx) return null

    canvas.width = 200
    canvas.height = 50

    // Draw text with different fonts and styles
    ctx.textBaseline = 'top'
    ctx.font = '14px Arial'
    ctx.fillText('Device fingerprinting 🔍', 2, 2)
    
    ctx.font = '18px Times New Roman'
    ctx.fillStyle = 'rgba(255, 0, 0, 0.5)'
    ctx.fillText('Anonymous tracking', 4, 20)

    return canvas.toDataURL()
  } catch {
    return null
  }
}

// Audio fingerprint
function getAudioFingerprint(): Promise<string | null> {
  return new Promise((resolve) => {
    try {
      const context = new (window.AudioContext || (window as any).webkitAudioContext)()
      
      if (!context) {
        resolve(null)
        return
      }

      const oscillator = context.createOscillator()
      const analyser = context.createAnalyser()
      const gain = context.createGain()
      const scriptProcessor = context.createScriptProcessor(4096, 1, 1)

      gain.gain.value = 0
      oscillator.type = 'triangle'
      oscillator.frequency.value = 10000

      oscillator.connect(analyser)
      analyser.connect(scriptProcessor)
      scriptProcessor.connect(gain)
      gain.connect(context.destination)

      scriptProcessor.onaudioprocess = function(bins) {
        const samples = bins.inputBuffer.getChannelData(0)
        let sum = 0
        
        for (let i = 0; i < samples.length; i++) {
          sum += Math.abs(samples[i])
        }
        
        context.close()
        resolve(sum.toString())
      }

      oscillator.start(0)
    } catch {
      resolve(null)
    }
  })
}

// Font fingerprint
async function getFontFingerprint(): Promise<string[]> {
  const fonts = [
    'Arial', 'Times New Roman', 'Courier New', 'Helvetica', 'Georgia',
    'Verdana', 'Trebuchet MS', 'Comic Sans MS', 'Impact', 'Arial Black',
    'Tahoma', 'Lucida Console', 'Lucida Sans Unicode', 'Palatino Linotype',
    'Book Antiqua', 'Century Gothic', 'Franklin Gothic Medium'
  ]

  const availableFonts: string[] = []
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')

  if (!ctx) return []

  const defaultText = 'mmmmmmmmmmlli'
  ctx.font = '72px monospace'
  const defaultWidth = ctx.measureText(defaultText).width

  for (const font of fonts) {
    ctx.font = `72px "${font}", monospace`
    const width = ctx.measureText(defaultText).width
    
    if (width !== defaultWidth) {
      availableFonts.push(font)
    }
  }

  return availableFonts
}

// Plugin fingerprint
function getPluginFingerprint(): string[] {
  const plugins: string[] = []
  
  for (let i = 0; i < navigator.plugins.length; i++) {
    const plugin = navigator.plugins[i]
    plugins.push(plugin.name)
  }

  return plugins.sort()
}

// Create hash from string
async function createHash(str: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoder = new TextEncoder()
    const data = encoder.encode(str)
    const hashBuffer = await crypto.subtle.digest('SHA-256', data)
    const hashArray = Array.from(new Uint8Array(hashBuffer))
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('')
  } else {
    // Fallback simple hash for older browsers
    let hash = 0
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i)
      hash = ((hash << 5) - hash) + char
      hash = hash & hash // Convert to 32-bit integer
    }
    return Math.abs(hash).toString(16)
  }
}

// Calculate confidence score
function calculateConfidence(components: any): number {
  let score = 0
  let maxScore = 0

  // User agent (10 points)
  maxScore += 10
  if (components.userAgent) score += 10

  // Screen resolution (8 points)
  maxScore += 8
  if (components.screenResolution && components.screenResolution !== '0x0') score += 8

  // WebGL (15 points)
  maxScore += 15
  if (components.webgl) score += 15

  // Canvas (12 points)
  maxScore += 12
  if (components.canvas) score += 12

  // Audio (10 points)
  maxScore += 10
  if (components.audio) score += 10

  // Fonts (15 points)
  maxScore += 15
  if (components.fonts.length > 0) score += Math.min(15, components.fonts.length)

  // Timezone (5 points)
  maxScore += 5
  if (components.timezone) score += 5

  // Platform (5 points)
  maxScore += 5
  if (components.platform) score += 5

  // Storage capabilities (5 points)
  maxScore += 5
  if (components.localStorage || components.sessionStorage || components.indexedDB) score += 5

  // Plugins (10 points)
  maxScore += 10
  if (components.plugins.length > 0) score += Math.min(10, components.plugins.length)

  return Math.round((score / maxScore) * 100)
}

// Anonymous user tracking manager
export class AnonymousUserTracker {
  private storageKey = 'anon_user_tracking'
  private sessionKey = 'anon_session_id'
  private trackingData: TrackingData | null = null

  async initialize(): Promise<TrackingData> {
    // Generate device fingerprint
    const fingerprint = await generateDeviceFingerprint()
    
    // Get or create session ID
    const sessionId = this.getOrCreateSessionId()
    
    // Load existing tracking data
    const existingData = this.loadTrackingData()
    
    if (existingData && existingData.fingerprint.id === fingerprint.id) {
      // Update existing user
      this.trackingData = {
        ...existingData,
        sessionId,
        visitCount: existingData.visitCount + 1,
        lastVisit: new Date().toISOString(),
        fingerprint // Update fingerprint in case of changes
      }
    } else {
      // New user
      this.trackingData = {
        fingerprint,
        sessionId,
        visitCount: 1,
        firstVisit: new Date().toISOString(),
        lastVisit: new Date().toISOString(),
        userAgent: navigator.userAgent,
        campaigns: []
      }
    }

    this.saveTrackingData()
    return this.trackingData
  }

  addCampaignParticipation(campaignSlug: string): void {
    if (!this.trackingData) return

    if (!this.trackingData.campaigns.includes(campaignSlug)) {
      this.trackingData.campaigns.push(campaignSlug)
      this.saveTrackingData()
    }
  }

  getAnonymousId(): string | null {
    return this.trackingData?.fingerprint.id || null
  }

  getTrackingData(): TrackingData | null {
    return this.trackingData
  }

  private getOrCreateSessionId(): string {
    let sessionId = sessionStorage.getItem(this.sessionKey)
    if (!sessionId) {
      sessionId = this.generateSessionId()
      sessionStorage.setItem(this.sessionKey, sessionId)
    }
    return sessionId
  }

  private generateSessionId(): string {
    const timestamp = Date.now().toString(36)
    const random = Math.random().toString(36).substring(2, 15)
    return `sess_${timestamp}_${random}`
  }

  private loadTrackingData(): TrackingData | null {
    try {
      const data = localStorage.getItem(this.storageKey)
      return data ? JSON.parse(data) : null
    } catch {
      return null
    }
  }

  private saveTrackingData(): void {
    if (!this.trackingData) return

    try {
      localStorage.setItem(this.storageKey, JSON.stringify(this.trackingData))
    } catch {
      // Storage might be disabled
    }
  }

  // Clear tracking data (for privacy compliance)
  clearTrackingData(): void {
    try {
      localStorage.removeItem(this.storageKey)
      sessionStorage.removeItem(this.sessionKey)
      this.trackingData = null
    } catch {
      // Storage might be disabled
    }
  }
}

// Singleton instance
let trackerInstance: AnonymousUserTracker | null = null

export function getAnonymousUserTracker(): AnonymousUserTracker {
  if (!trackerInstance) {
    trackerInstance = new AnonymousUserTracker()
  }
  return trackerInstance
}

// React hook for anonymous user tracking
export function useAnonymousUserTracking() {
  return getAnonymousUserTracker()
}