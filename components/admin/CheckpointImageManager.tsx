'use client'

import React, { useState, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { 
  Upload,
  X,
  Image as ImageIcon,
  Loader2,
  AlertCircle
} from 'lucide-react'

interface CheckpointImageManagerProps {
  organizationId: string
  currentImage?: string
  onImageChange?: (imageUrl: string | null) => void
  disabled?: boolean
}

interface UploadResult {
  url: string
  fileName: string
  originalName: string
  size: number
  type: string
}

export function CheckpointImageManager({
  organizationId,
  currentImage,
  onImageChange,
  disabled = false
}: CheckpointImageManagerProps) {
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    setUploading(true)
    setError('')

    try {
      const formDataUpload = new FormData()
      formDataUpload.append('file', file)
      formDataUpload.append('organization_id', organizationId)
      formDataUpload.append('type', 'checkpoint')

      const response = await fetch('/api/admin/upload', {
        method: 'POST',
        body: formDataUpload
      })

      const data = await response.json()

      if (data.success) {
        const result: UploadResult = data.data
        onImageChange?.(result.url)
      } else {
        setError(data.error || 'Upload failed')
      }
    } catch (error) {
      console.error('Upload error:', error)
      setError('An error occurred during upload')
    } finally {
      setUploading(false)
      // Reset file input
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
    }
  }

  const handleRemoveImage = async () => {
    if (!currentImage) return

    try {
      // Extract file path from URL for deletion
      const url = new URL(currentImage)
      const pathSegments = url.pathname.split('/')
      const filePath = pathSegments.slice(-3).join('/') // Get org_id/type/filename

      const params = new URLSearchParams({
        file_path: filePath,
        organization_id: organizationId
      })

      const response = await fetch(`/api/admin/upload?${params}`, {
        method: 'DELETE'
      })

      const data = await response.json()

      if (data.success) {
        onImageChange?.(null)
      } else {
        console.error('Delete error:', data.error)
        // Continue anyway to remove from UI
        onImageChange?.(null)
      }
    } catch (error) {
      console.error('Error removing image:', error)
      // Continue anyway to remove from UI
      onImageChange?.(null)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ImageIcon className="w-5 h-5" />
          Checkpoint Image
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Error Alert */}
        {error && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {currentImage ? (
          <div className="space-y-4">
            <div className="relative group">
              <img
                src={currentImage}
                alt="Checkpoint"
                className="w-full h-32 object-cover rounded-lg border"
              />
              {!disabled && (
                <div className="absolute inset-0 bg-black bg-opacity-50 opacity-0 group-hover:opacity-100 transition-opacity rounded-lg flex items-center justify-center">
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={handleRemoveImage}
                  >
                    <X className="w-4 h-4 mr-2" />
                    Remove
                  </Button>
                </div>
              )}
            </div>
            <p className="text-sm text-gray-600">
              {disabled 
                ? 'Checkpoint image (cannot modify published campaigns)'
                : 'Hover over the image to remove, or upload a new image to replace.'
              }
            </p>
          </div>
        ) : (
          <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center">
            <ImageIcon className="w-8 h-8 text-gray-400 mx-auto mb-2" />
            <p className="text-gray-600 mb-2">
              {disabled 
                ? 'No checkpoint image set'
                : 'Upload an image for this checkpoint'
              }
            </p>
            <p className="text-sm text-gray-500 mb-4">
              Recommended: 400x300px, max 5MB (JPEG, PNG, WebP)
            </p>
            {!disabled && (
              <Button
                variant="outline"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
              >
                {uploading ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Uploading...
                  </>
                ) : (
                  <>
                    <Upload className="w-4 h-4 mr-2" />
                    Choose Image
                  </>
                )}
              </Button>
            )}
          </div>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileUpload}
          className="hidden"
          disabled={disabled}
        />

        {currentImage && !disabled && (
          <Button
            variant="outline"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="w-full"
          >
            {uploading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Uploading...
              </>
            ) : (
              <>
                <Upload className="w-4 h-4 mr-2" />
                Replace Image
              </>
            )}
          </Button>
        )}

        <div className="text-xs text-gray-500 space-y-1">
          <p>• Images help users identify checkpoints</p>
          <p>• Displayed in the mobile stamp collection interface</p>
          <p>• Clear, recognizable images work best</p>
        </div>
      </CardContent>
    </Card>
  )
}