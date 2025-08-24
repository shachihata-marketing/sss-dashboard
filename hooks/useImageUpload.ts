'use client'

import { useState, useCallback, useRef } from 'react'
import { AppError } from '@/lib/errors/app-error'

interface UploadedImage {
  id: string
  url: string
  filename: string
  size: number
  width?: number
  height?: number
}

interface UseImageUploadOptions {
  maxSize?: number // in bytes
  allowedTypes?: string[]
  maxWidth?: number
  maxHeight?: number
  quality?: number // 0-1 for JPEG compression
  onSuccess?: (image: UploadedImage) => void
  onError?: (error: AppError) => void
}

interface ImageUploadState {
  isUploading: boolean
  progress: number
  error: AppError | null
  uploadedImages: UploadedImage[]
}

export function useImageUpload({
  maxSize = 5 * 1024 * 1024, // 5MB default
  allowedTypes = ['image/jpeg', 'image/png', 'image/webp'],
  maxWidth = 2048,
  maxHeight = 2048,
  quality = 0.8,
  onSuccess,
  onError
}: UseImageUploadOptions = {}) {
  const [state, setState] = useState<ImageUploadState>({
    isUploading: false,
    progress: 0,
    error: null,
    uploadedImages: []
  })

  const fileInputRef = useRef<HTMLInputElement>(null)
  const abortControllerRef = useRef<AbortController>()

  const setError = useCallback((error: AppError) => {
    setState(prev => ({ ...prev, isUploading: false, error }))
    onError?.(error)
  }, [onError])

  const setProgress = useCallback((progress: number) => {
    setState(prev => ({ ...prev, progress }))
  }, [])

  const validateFile = useCallback((file: File): string | null => {
    if (!allowedTypes.includes(file.type)) {
      return `Invalid file type. Allowed types: ${allowedTypes.join(', ')}`
    }
    
    if (file.size > maxSize) {
      return `File too large. Maximum size: ${Math.round(maxSize / 1024 / 1024)}MB`
    }
    
    return null
  }, [allowedTypes, maxSize])

  const resizeImage = useCallback((
    file: File,
    maxWidth: number,
    maxHeight: number,
    quality: number
  ): Promise<Blob> => {
    return new Promise((resolve, reject) => {
      const canvas = document.createElement('canvas')
      const ctx = canvas.getContext('2d')
      const img = new Image()

      img.onload = () => {
        // Calculate new dimensions
        let { width, height } = img
        
        if (width > maxWidth || height > maxHeight) {
          const ratio = Math.min(maxWidth / width, maxHeight / height)
          width = Math.round(width * ratio)
          height = Math.round(height * ratio)
        }

        canvas.width = width
        canvas.height = height

        // Draw and compress
        ctx?.drawImage(img, 0, 0, width, height)
        
        canvas.toBlob(
          (blob) => {
            if (blob) {
              resolve(blob)
            } else {
              reject(new Error('Failed to compress image'))
            }
          },
          file.type,
          quality
        )
      }

      img.onerror = () => reject(new Error('Failed to load image'))
      img.src = URL.createObjectURL(file)
    })
  }, [])

  const uploadToStorage = useCallback(async (
    file: Blob,
    filename: string,
    onProgress?: (progress: number) => void
  ): Promise<UploadedImage> => {
    const formData = new FormData()
    formData.append('file', file, filename)

    abortControllerRef.current = new AbortController()

    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest()

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          const progress = Math.round((event.loaded / event.total) * 100)
          onProgress?.(progress)
        }
      }

      xhr.onload = () => {
        if (xhr.status === 200) {
          try {
            const response = JSON.parse(xhr.responseText)
            resolve(response.data)
          } catch (error) {
            reject(new AppError(500, 'Invalid response from server', 'INTERNAL_SERVER_ERROR'))
          }
        } else {
          reject(new AppError(xhr.status, 'Upload failed', 'FILE_UPLOAD_ERROR'))
        }
      }

      xhr.onerror = () => {
        reject(new AppError(500, 'Network error during upload', 'EXTERNAL_SERVICE_ERROR'))
      }

      xhr.onabort = () => {
        reject(new AppError(499, 'Upload cancelled', 'OPERATION_CANCELLED'))
      }

      xhr.open('POST', '/api/upload/image')
      xhr.send(formData)

      // Store xhr for potential cancellation
      abortControllerRef.current.signal.addEventListener('abort', () => {
        xhr.abort()
      })
    })
  }, [])

  const uploadImage = useCallback(async (file: File): Promise<UploadedImage | null> => {
    try {
      setState(prev => ({ ...prev, isUploading: true, progress: 0, error: null }))

      // Validate file
      const validationError = validateFile(file)
      if (validationError) {
        setError(new AppError(400, validationError, 'VALIDATION_ERROR'))
        return null
      }

      // Resize image if needed
      const processedFile = await resizeImage(file, maxWidth, maxHeight, quality)
      
      // Upload to storage
      const uploadedImage = await uploadToStorage(
        processedFile,
        file.name,
        setProgress
      )

      setState(prev => ({
        ...prev,
        isUploading: false,
        progress: 100,
        uploadedImages: [...prev.uploadedImages, uploadedImage]
      }))

      onSuccess?.(uploadedImage)
      return uploadedImage

    } catch (error) {
      const appError = error instanceof AppError 
        ? error 
        : new AppError(500, 'Failed to upload image', 'FILE_UPLOAD_ERROR')
      setError(appError)
      return null
    }
  }, [validateFile, resizeImage, uploadToStorage, maxWidth, maxHeight, quality, setError, setProgress, onSuccess])

  const uploadMultipleImages = useCallback(async (files: FileList): Promise<UploadedImage[]> => {
    const results: UploadedImage[] = []
    
    for (let i = 0; i < files.length; i++) {
      const result = await uploadImage(files[i])
      if (result) {
        results.push(result)
      }
    }
    
    return results
  }, [uploadImage])

  const selectAndUploadImage = useCallback((): Promise<UploadedImage | null> => {
    return new Promise((resolve) => {
      if (!fileInputRef.current) {
        resolve(null)
        return
      }

      const handleChange = async (e: Event) => {
        const target = e.target as HTMLInputElement
        const file = target.files?.[0]
        
        if (file) {
          const result = await uploadImage(file)
          resolve(result)
        } else {
          resolve(null)
        }
        
        // Reset input
        target.value = ''
      }

      fileInputRef.current.addEventListener('change', handleChange, { once: true })
      fileInputRef.current.click()
    })
  }, [uploadImage])

  const cancelUpload = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort()
    }
  }, [])

  const removeImage = useCallback((imageId: string) => {
    setState(prev => ({
      ...prev,
      uploadedImages: prev.uploadedImages.filter(img => img.id !== imageId)
    }))
  }, [])

  const clearImages = useCallback(() => {
    setState(prev => ({ ...prev, uploadedImages: [] }))
  }, [])

  // Hidden file input element
  const FileInput = useCallback(() => (
    <input
      ref={fileInputRef}
      type="file"
      accept={allowedTypes.join(',')}
      style={{ display: 'none' }}
      multiple={false}
    />
  ), [allowedTypes])

  return {
    state,
    actions: {
      uploadImage,
      uploadMultipleImages,
      selectAndUploadImage,
      cancelUpload,
      removeImage,
      clearImages
    },
    components: {
      FileInput
    }
  }
}