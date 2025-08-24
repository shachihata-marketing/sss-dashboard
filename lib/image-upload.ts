import { createSupabaseAdminClient } from '@/lib/supabase'

// Image upload configuration
export const IMAGE_CONFIG = {
  maxSize: 5 * 1024 * 1024, // 5MB
  allowedTypes: ['image/jpeg', 'image/png', 'image/gif', 'image/webp'],
  allowedExtensions: ['.jpg', '.jpeg', '.png', '.gif', '.webp'],
  buckets: {
    pages: 'page-images',
    campaigns: 'campaign-images',
    checkpoints: 'checkpoint-images',
    coupons: 'coupon-images',
    organizations: 'organization-images'
  }
}

export interface ImageUploadOptions {
  file: File
  bucket: keyof typeof IMAGE_CONFIG.buckets
  organizationId?: string
  campaignId?: string
  folder?: string
  generateThumbnail?: boolean
}

export interface ImageUploadResult {
  success: boolean
  url?: string
  publicUrl?: string
  thumbnailUrl?: string
  path?: string
  error?: string
  fileSize?: number
  dimensions?: {
    width: number
    height: number
  }
}

// Validate image file
export function validateImageFile(file: File): { valid: boolean; error?: string } {
  // Check file type
  if (!IMAGE_CONFIG.allowedTypes.includes(file.type)) {
    return {
      valid: false,
      error: `Invalid file type. Allowed types: ${IMAGE_CONFIG.allowedTypes.join(', ')}`
    }
  }

  // Check file size
  if (file.size > IMAGE_CONFIG.maxSize) {
    const maxSizeMB = IMAGE_CONFIG.maxSize / (1024 * 1024)
    return {
      valid: false,
      error: `File size too large. Maximum size: ${maxSizeMB}MB`
    }
  }

  // Check file extension
  const extension = '.' + file.name.split('.').pop()?.toLowerCase()
  if (!IMAGE_CONFIG.allowedExtensions.includes(extension)) {
    return {
      valid: false,
      error: `Invalid file extension. Allowed extensions: ${IMAGE_CONFIG.allowedExtensions.join(', ')}`
    }
  }

  return { valid: true }
}

// Get image dimensions
export function getImageDimensions(file: File): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const url = URL.createObjectURL(file)
    
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve({
        width: img.naturalWidth,
        height: img.naturalHeight
      })
    }
    
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Failed to load image'))
    }
    
    img.src = url
  })
}

// Generate unique filename
function generateFilename(originalName: string, organizationId?: string): string {
  const timestamp = Date.now()
  const randomId = Math.random().toString(36).substring(2, 15)
  const extension = '.' + originalName.split('.').pop()?.toLowerCase()
  const baseName = originalName.split('.')[0].toLowerCase().replace(/[^a-z0-9]/g, '-')
  
  const orgPrefix = organizationId ? `${organizationId}_` : ''
  return `${orgPrefix}${baseName}_${timestamp}_${randomId}${extension}`
}

// Upload image to Supabase Storage
export async function uploadImage(options: ImageUploadOptions): Promise<ImageUploadResult> {
  const { file, bucket, organizationId, campaignId, folder, generateThumbnail = false } = options

  // Validate file
  const validation = validateImageFile(file)
  if (!validation.valid) {
    return {
      success: false,
      error: validation.error
    }
  }

  try {
    // Get image dimensions
    const dimensions = await getImageDimensions(file)

    // Generate filename and path
    const filename = generateFilename(file.name, organizationId)
    const bucketName = IMAGE_CONFIG.buckets[bucket]
    
    let path = filename
    if (folder) {
      path = `${folder}/${filename}`
    }
    if (organizationId) {
      path = `${organizationId}/${path}`
    }
    if (campaignId) {
      path = `campaigns/${campaignId}/${filename}`
    }

    const supabase = createSupabaseAdminClient()

    // Upload file
    const { data, error } = await supabase.storage
      .from(bucketName)
      .upload(path, file, {
        cacheControl: '3600',
        upsert: false
      })

    if (error) {
      console.error('Storage upload error:', error)
      return {
        success: false,
        error: `Upload failed: ${error.message}`
      }
    }

    // Get public URL
    const { data: urlData } = supabase.storage
      .from(bucketName)
      .getPublicUrl(path)

    let thumbnailUrl: string | undefined

    // Generate thumbnail if requested (simplified - in production you'd use image processing)
    if (generateThumbnail) {
      // For now, just return the same URL - implement actual thumbnail generation as needed
      thumbnailUrl = urlData.publicUrl
    }

    return {
      success: true,
      url: urlData.publicUrl,
      publicUrl: urlData.publicUrl,
      thumbnailUrl,
      path: data.path,
      fileSize: file.size,
      dimensions
    }

  } catch (error) {
    console.error('Image upload error:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Upload failed'
    }
  }
}

// Delete image from Supabase Storage
export async function deleteImage(bucket: keyof typeof IMAGE_CONFIG.buckets, path: string): Promise<boolean> {
  try {
    const supabase = createSupabaseAdminClient()
    const bucketName = IMAGE_CONFIG.buckets[bucket]

    const { error } = await supabase.storage
      .from(bucketName)
      .remove([path])

    if (error) {
      console.error('Storage delete error:', error)
      return false
    }

    return true
  } catch (error) {
    console.error('Image delete error:', error)
    return false
  }
}

// Get signed URL for private images
export async function getSignedImageUrl(
  bucket: keyof typeof IMAGE_CONFIG.buckets, 
  path: string, 
  expiresIn: number = 3600
): Promise<string | null> {
  try {
    const supabase = createSupabaseAdminClient()
    const bucketName = IMAGE_CONFIG.buckets[bucket]

    const { data, error } = await supabase.storage
      .from(bucketName)
      .createSignedUrl(path, expiresIn)

    if (error) {
      console.error('Signed URL error:', error)
      return null
    }

    return data.signedUrl
  } catch (error) {
    console.error('Get signed URL error:', error)
    return null
  }
}

// Utility function to extract path from Supabase public URL
export function extractPathFromUrl(publicUrl: string, bucket: keyof typeof IMAGE_CONFIG.buckets): string | null {
  try {
    const url = new URL(publicUrl)
    const bucketName = IMAGE_CONFIG.buckets[bucket]
    const pathMatch = url.pathname.match(new RegExp(`/storage/v1/object/public/${bucketName}/(.+)`))
    return pathMatch ? pathMatch[1] : null
  } catch {
    return null
  }
}