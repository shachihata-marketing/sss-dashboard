import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'
import bcrypt from 'bcryptjs'

/**
 * Utility function to merge Tailwind CSS classes
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// Generate anonymous user ID for tracking
export function generateAnonId(): string {
  const timestamp = Date.now().toString(36)
  const randomStr = Math.random().toString(36).substring(2, 15)
  return `anon_${timestamp}_${randomStr}`
}

/**
 * Generate a secure random string for tokens
 */
export function generateToken(length: number = 32): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
  let result = ''
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length))
  }
  return result
}

/**
 * Generate a device fingerprint for anonymous users
 */
export function generateDeviceFingerprint(): string {
  if (typeof window === 'undefined') {
    return generateToken(16) // Fallback for server-side
  }

  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  ctx?.fillText('Device fingerprint', 2, 2)
  
  const fingerprint = [
    navigator.userAgent,
    navigator.language,
    screen.width + 'x' + screen.height,
    screen.colorDepth,
    new Date().getTimezoneOffset(),
    canvas.toDataURL(),
  ].join('|')
  
  return btoa(fingerprint).slice(0, 16)
}

/**
 * Hash a PIN for staff verification
 */
export async function hashPin(pin: string): Promise<string> {
  const saltRounds = 10
  return await bcrypt.hash(pin, saltRounds)
}

/**
 * Verify a PIN against a hash
 */
export async function verifyPin(pin: string, hash: string): Promise<boolean> {
  return await bcrypt.compare(pin, hash)
}

/**
 * Validate subdomain format
 */
export function isValidSubdomain(subdomain: string): boolean {
  const subdomainRegex = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/
  return subdomainRegex.test(subdomain) && subdomain.length >= 1 && subdomain.length <= 63
}

/**
 * Validate fp_db_url format and domain
 */
export function validateFpDbUrl(url: string, allowlist?: string[]): { valid: boolean; error?: string } {
  try {
    const parsedUrl = new URL(url)
    
    // Must be HTTPS
    if (parsedUrl.protocol !== 'https:') {
      return { valid: false, error: 'URL must use HTTPS protocol' }
    }
    
    // Must end with /packed.db
    if (!parsedUrl.pathname.endsWith('/packed.db')) {
      return { valid: false, error: 'URL must end with /packed.db' }
    }
    
    // Check domain allowlist if provided
    if (allowlist && allowlist.length > 0) {
      const hostname = parsedUrl.hostname
      const isAllowed = allowlist.some(domain => hostname === domain || hostname.endsWith(`.${domain}`))
      if (!isAllowed) {
        return { valid: false, error: `Domain ${hostname} is not in the allowlist` }
      }
    }
    
    return { valid: true }
  } catch {
    return { valid: false, error: 'Invalid URL format' }
  }
}

/**
 * Check if fp_db_url is accessible
 */
export async function checkFpDbUrlConnectivity(url: string): Promise<{ accessible: boolean; error?: string }> {
  try {
    const response = await fetch(url, { method: 'HEAD' })
    if (response.ok) {
      return { accessible: true }
    } else {
      return { accessible: false, error: `HTTP ${response.status}: ${response.statusText}` }
    }
  } catch (error) {
    return { accessible: false, error: error instanceof Error ? error.message : 'Network error' }
  }
}

/**
 * Format timestamp for display
 */
export function formatTimestamp(timestamp: string): string {
  return new Date(timestamp).toLocaleString()
}

/**
 * Format date range for display
 */
export function formatDateRange(start: Date, end: Date): string {
  const startStr = start.toLocaleDateString()
  const endStr = end.toLocaleDateString()
  return startStr === endStr ? startStr : `${startStr} - ${endStr}`
}

/**
 * Calculate days between dates
 */
export function daysBetween(start: Date, end: Date): number {
  const diffTime = Math.abs(end.getTime() - start.getTime())
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24))
}

/**
 * Check if date is within range
 */
export function isDateInRange(date: Date, start: Date, end: Date): boolean {
  return date >= start && date <= end
}

/**
 * Slugify text for URLs
 */
export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
}

/**
 * Truncate text with ellipsis
 */
export function truncate(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text
  return text.slice(0, maxLength) + '...'
}

/**
 * Format file size for display
 */
export function formatFileSize(bytes: number): string {
  const units = ['B', 'KB', 'MB', 'GB']
  let size = bytes
  let unitIndex = 0
  
  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024
    unitIndex++
  }
  
  return `${size.toFixed(1)} ${units[unitIndex]}`
}

/**
 * Debounce function calls
 */
export function debounce<T extends (...args: any[]) => any>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: NodeJS.Timeout
  return (...args: Parameters<T>) => {
    clearTimeout(timeout)
    timeout = setTimeout(() => func(...args), wait)
  }
}

/**
 * Generate ISR cache tags for campaigns
 */
export function getCampaignCacheTags(subdomain: string, campaignSlug: string): string[] {
  return [
    `campaign:${subdomain}-${campaignSlug}`,
    `org:${subdomain}`,
    'campaigns',
  ]
}

/**
 * Generate ISR cache tags for pages
 */
export function getPageCacheTags(orgId: string, campaignId: string | null, pageSlug: string): string[] {
  const tags = [`page:${orgId}:${pageSlug}`, `org:${orgId}`]
  if (campaignId) {
    tags.push(`campaign:${campaignId}`, `page:${orgId}:${campaignId}:${pageSlug}`)
  }
  return tags
}

/**
 * Safe JSON parse with fallback
 */
export function safeJsonParse<T>(json: string, fallback: T): T {
  try {
    return JSON.parse(json) as T
  } catch {
    return fallback
  }
}

/**
 * Get error message from unknown error
 */
export function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message
  if (typeof error === 'string') return error
  return 'An unknown error occurred'
}