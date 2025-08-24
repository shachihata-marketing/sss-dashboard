'use client'

import React, { useState, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Progress } from '@/components/ui/progress'
import { IMAGE_CONFIG } from '@/lib/image-upload'
import { cn } from '@/lib/utils'
import { Upload, X, Image as ImageIcon, AlertCircle, Check } from 'lucide-react'
import Image from 'next/image'

interface ImageUploadProps {
  value?: string
  onChange: (url: string) => void
  bucket: keyof typeof IMAGE_CONFIG.buckets
  organizationId: string
  campaignId?: string
  folder?: string
  label?: string
  placeholder?: string
  generateThumbnail?: boolean
  className?: string
  disabled?: boolean
}

interface UploadState {
  uploading: boolean
  progress: number
  error: string | null
  success: boolean
}

export function ImageUpload({
  value,
  onChange,
  bucket,
  organizationId,
  campaignId,
  folder,
  label = "Image",
  placeholder = "Enter image URL or upload a file",
  generateThumbnail = false,
  className,
  disabled = false
}: ImageUploadProps) {
  const [uploadState, setUploadState] = useState<UploadState>({
    uploading: false,
    progress: 0,
    error: null,
    success: false
  })
  const [dragActive, setDragActive] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleFileSelect = async (file: File) => {
    if (disabled) return

    setUploadState({
      uploading: true,
      progress: 0,
      error: null,
      success: false
    })

    try {
      // Validate file on client side first
      if (!IMAGE_CONFIG.allowedTypes.includes(file.type)) {
        throw new Error(`Invalid file type. Allowed: ${IMAGE_CONFIG.allowedTypes.join(', ')}`)
      }

      if (file.size > IMAGE_CONFIG.maxSize) {
        const maxSizeMB = IMAGE_CONFIG.maxSize / (1024 * 1024)
        throw new Error(`File too large. Maximum size: ${maxSizeMB}MB`)
      }

      // Create form data
      const formData = new FormData()
      formData.append('file', file)
      formData.append('bucket', bucket)
      formData.append('organizationId', organizationId)
      if (campaignId) formData.append('campaignId', campaignId)
      if (folder) formData.append('folder', folder)
      if (generateThumbnail) formData.append('generateThumbnail', 'true')

      // Simulate progress for better UX
      const progressInterval = setInterval(() => {
        setUploadState(prev => ({
          ...prev,
          progress: Math.min(prev.progress + 10, 90)
        }))
      }, 200)

      // Upload file
      const response = await fetch('/api/admin/upload/image', {
        method: 'POST',
        body: formData
      })

      clearInterval(progressInterval)

      const result = await response.json()

      if (!result.success) {
        throw new Error(result.error || 'Upload failed')
      }

      setUploadState({
        uploading: false,
        progress: 100,
        error: null,
        success: true
      })

      onChange(result.data.url)

      // Clear success state after 2 seconds
      setTimeout(() => {
        setUploadState(prev => ({ ...prev, success: false }))
      }, 2000)

    } catch (error) {
      setUploadState({
        uploading: false,
        progress: 0,
        error: error instanceof Error ? error.message : 'Upload failed',
        success: false
      })
    }
  }

  const handleInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file) {
      handleFileSelect(file)
    }
  }

  const handleDrop = (event: React.DragEvent) => {
    event.preventDefault()
    setDragActive(false)

    const file = event.dataTransfer.files?.[0]
    if (file) {
      handleFileSelect(file)
    }
  }

  const handleDragOver = (event: React.DragEvent) => {
    event.preventDefault()
    setDragActive(true)
  }

  const handleDragLeave = () => {
    setDragActive(false)
  }

  const handleUrlChange = (url: string) => {
    onChange(url)
  }

  const handleClear = () => {
    onChange('')
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const openFileDialog = () => {
    fileInputRef.current?.click()
  }

  return (
    <div className={cn("space-y-3", className)}>
      {label && <Label>{label}</Label>}

      {/* URL Input */}
      <div className="flex space-x-2">
        <Input
          value={value || ''}
          onChange={(e) => handleUrlChange(e.target.value)}
          placeholder={placeholder}
          disabled={disabled || uploadState.uploading}
        />
        {value && (
          <Button
            variant="outline"
            size="sm"
            onClick={handleClear}
            disabled={disabled || uploadState.uploading}
          >
            <X className="h-4 w-4" />
          </Button>
        )}
      </div>

      {/* Upload Area */}
      <div
        className={cn(
          "border-2 border-dashed rounded-lg p-4 transition-colors",
          dragActive ? "border-blue-400 bg-blue-50" : "border-gray-300",
          disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer hover:border-gray-400",
          uploadState.uploading && "pointer-events-none"
        )}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onClick={openFileDialog}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept={IMAGE_CONFIG.allowedTypes.join(',')}
          onChange={handleInputChange}
          className="hidden"
          disabled={disabled || uploadState.uploading}
        />

        <div className="flex flex-col items-center space-y-2 text-center">
          {uploadState.uploading ? (
            <>
              <div className="animate-spin">
                <Upload className="h-8 w-8 text-blue-600" />
              </div>
              <p className="text-sm text-gray-600">Uploading...</p>
              <div className="w-full max-w-xs">
                <Progress value={uploadState.progress} className="h-2" />
              </div>
            </>
          ) : uploadState.success ? (
            <>
              <Check className="h-8 w-8 text-green-600" />
              <p className="text-sm text-green-600">Upload successful!</p>
            </>
          ) : (
            <>
              <Upload className="h-8 w-8 text-gray-400" />
              <p className="text-sm text-gray-600">
                <span className="font-medium">Click to upload</span> or drag and drop
              </p>
              <p className="text-xs text-gray-500">
                {IMAGE_CONFIG.allowedExtensions.join(', ')} up to {IMAGE_CONFIG.maxSize / (1024 * 1024)}MB
              </p>
            </>
          )}
        </div>
      </div>

      {/* Preview */}
      {value && !uploadState.uploading && (
        <div className="relative">
          <div className="aspect-video max-w-xs border rounded-lg overflow-hidden bg-gray-100">
            <Image
              src={value}
              alt="Preview"
              width={300}
              height={200}
              className="w-full h-full object-cover"
              onError={() => {
                // Handle broken image
                console.warn('Failed to load image preview:', value)
              }}
            />
          </div>
        </div>
      )}

      {/* Error Message */}
      {uploadState.error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{uploadState.error}</AlertDescription>
        </Alert>
      )}
    </div>
  )
}

// Gallery Image Upload for multiple images
interface GalleryImageUploadProps {
  images: Array<{ src: string; alt: string; caption?: string }>
  onChange: (images: Array<{ src: string; alt: string; caption?: string }>) => void
  bucket: keyof typeof IMAGE_CONFIG.buckets
  organizationId: string
  campaignId?: string
  folder?: string
  maxImages?: number
  disabled?: boolean
}

export function GalleryImageUpload({
  images,
  onChange,
  bucket,
  organizationId,
  campaignId,
  folder,
  maxImages = 10,
  disabled = false
}: GalleryImageUploadProps) {
  const addImage = (url: string) => {
    if (images.length >= maxImages) return

    const newImages = [...images, { src: url, alt: 'Gallery image' }]
    onChange(newImages)
  }

  const updateImage = (index: number, updates: Partial<{ src: string; alt: string; caption?: string }>) => {
    const newImages = [...images]
    newImages[index] = { ...newImages[index], ...updates }
    onChange(newImages)
  }

  const removeImage = (index: number) => {
    const newImages = images.filter((_, i) => i !== index)
    onChange(newImages)
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Label>Gallery Images ({images.length}/{maxImages})</Label>
        {images.length < maxImages && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              // This will be handled by the ImageUpload component below
            }}
            disabled={disabled}
          >
            <ImageIcon className="h-4 w-4 mr-2" />
            Add Image
          </Button>
        )}
      </div>

      {/* Existing Images */}
      <div className="space-y-3">
        {images.map((image, index) => (
          <div key={index} className="border rounded-lg p-3 space-y-2">
            <div className="flex items-center space-x-2">
              <div className="w-16 h-16 relative bg-gray-100 rounded border overflow-hidden flex-shrink-0">
                <Image
                  src={image.src}
                  alt={image.alt}
                  fill
                  className="object-cover"
                />
              </div>
              <div className="flex-1 space-y-2">
                <Input
                  placeholder="Alt text"
                  value={image.alt}
                  onChange={(e) => updateImage(index, { alt: e.target.value })}
                  disabled={disabled}
                />
                <Input
                  placeholder="Caption (optional)"
                  value={image.caption || ''}
                  onChange={(e) => updateImage(index, { caption: e.target.value })}
                  disabled={disabled}
                />
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => removeImage(index)}
                disabled={disabled}
                className="text-red-600 hover:text-red-700"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>
        ))}
      </div>

      {/* Add New Image */}
      {images.length < maxImages && (
        <ImageUpload
          value=""
          onChange={addImage}
          bucket={bucket}
          organizationId={organizationId}
          campaignId={campaignId}
          folder={folder}
          label=""
          placeholder="Upload new gallery image"
          disabled={disabled}
        />
      )}
    </div>
  )
}