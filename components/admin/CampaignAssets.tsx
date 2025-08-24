'use client'

import React, { useState, useRef } from 'react'
import { UpdateCampaign } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { 
  Upload,
  X,
  Image as ImageIcon,
  FileText,
  Eye,
  Save,
  AlertCircle,
  Loader2
} from 'lucide-react'

interface CampaignAssetsProps {
  campaignId: string
  organizationId: string
  initialData: {
    summary?: string
    hero_image?: string
    rules_md?: string
  }
  onUpdate?: (data: Partial<UpdateCampaign>) => void
}

interface UploadResult {
  url: string
  fileName: string
  originalName: string
  size: number
  type: string
}

export function CampaignAssets({
  campaignId,
  organizationId,
  initialData,
  onUpdate
}: CampaignAssetsProps) {
  const [formData, setFormData] = useState({
    summary: initialData.summary || '',
    hero_image: initialData.hero_image || '',
    rules_md: initialData.rules_md || ''
  })
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [previewMode, setPreviewMode] = useState<'edit' | 'preview'>('edit')
  
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleInputChange = (field: keyof typeof formData, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }))
    setError('')
  }

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    setUploading(true)
    setError('')

    try {
      const formDataUpload = new FormData()
      formDataUpload.append('file', file)
      formDataUpload.append('organization_id', organizationId)
      formDataUpload.append('type', 'hero')

      const response = await fetch('/api/admin/upload', {
        method: 'POST',
        body: formDataUpload
      })

      const data = await response.json()

      if (data.success) {
        const result: UploadResult = data.data
        setFormData(prev => ({ ...prev, hero_image: result.url }))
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
    if (!formData.hero_image) return

    try {
      // Extract file path from URL for deletion
      const url = new URL(formData.hero_image)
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
        setFormData(prev => ({ ...prev, hero_image: '' }))
      } else {
        console.error('Delete error:', data.error)
        // Continue anyway to remove from UI
        setFormData(prev => ({ ...prev, hero_image: '' }))
      }
    } catch (error) {
      console.error('Error removing image:', error)
      // Continue anyway to remove from UI
      setFormData(prev => ({ ...prev, hero_image: '' }))
    }
  }

  const handleSave = async () => {
    setSaving(true)
    setError('')

    try {
      const response = await fetch(`/api/admin/campaigns/${campaignId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(formData)
      })

      const data = await response.json()

      if (data.success) {
        onUpdate?.(formData)
      } else {
        setError(data.error || 'Failed to save campaign assets')
      }
    } catch (error) {
      console.error('Save error:', error)
      setError('An error occurred while saving')
    } finally {
      setSaving(false)
    }
  }

  const renderMarkdownPreview = (markdown: string) => {
    // Simple markdown preview (in a real app, use a proper markdown parser)
    return markdown
      .split('\n')
      .map((line, index) => {
        if (line.startsWith('# ')) {
          return <h1 key={index} className="text-2xl font-bold mb-2">{line.slice(2)}</h1>
        }
        if (line.startsWith('## ')) {
          return <h2 key={index} className="text-xl font-semibold mb-2">{line.slice(3)}</h2>
        }
        if (line.startsWith('### ')) {
          return <h3 key={index} className="text-lg font-medium mb-2">{line.slice(4)}</h3>
        }
        if (line.startsWith('- ')) {
          return <li key={index} className="ml-4">{line.slice(2)}</li>
        }
        if (line.trim() === '') {
          return <br key={index} />
        }
        return <p key={index} className="mb-2">{line}</p>
      })
  }

  return (
    <div className="space-y-6">
      {/* Error Alert */}
      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Hero Image */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ImageIcon className="w-5 h-5" />
            Hero Image
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {formData.hero_image ? (
            <div className="space-y-4">
              <div className="relative group">
                <img
                  src={formData.hero_image}
                  alt="Campaign hero"
                  className="w-full h-48 object-cover rounded-lg border"
                />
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
              </div>
              <p className="text-sm text-gray-600">
                Click the image and hover to remove, or upload a new image to replace.
              </p>
            </div>
          ) : (
            <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center">
              <ImageIcon className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-600 mb-4">
                Upload a hero image for your campaign
              </p>
              <p className="text-sm text-gray-500 mb-4">
                Recommended: 1200x400px, max 5MB (JPEG, PNG, WebP)
              </p>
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
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileUpload}
            className="hidden"
          />

          {formData.hero_image && (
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
        </CardContent>
      </Card>

      {/* Campaign Summary */}
      <Card>
        <CardHeader>
          <CardTitle>Campaign Summary</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            <Label htmlFor="summary">Summary</Label>
            <Textarea
              id="summary"
              value={formData.summary}
              onChange={(e) => handleInputChange('summary', e.target.value)}
              placeholder="Brief description of the campaign that will be displayed to users"
              rows={4}
            />
            <p className="text-sm text-gray-600">
              A brief description that will be shown on the campaign landing page and in listings.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Campaign Rules */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <FileText className="w-5 h-5" />
              Campaign Rules & Instructions
            </CardTitle>
            <div className="flex gap-2">
              <Button
                variant={previewMode === 'edit' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setPreviewMode('edit')}
              >
                Edit
              </Button>
              <Button
                variant={previewMode === 'preview' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setPreviewMode('preview')}
              >
                <Eye className="w-4 h-4 mr-2" />
                Preview
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {previewMode === 'edit' ? (
            <div className="space-y-2">
              <Label htmlFor="rules_md">Rules (Markdown)</Label>
              <Textarea
                id="rules_md"
                value={formData.rules_md}
                onChange={(e) => handleInputChange('rules_md', e.target.value)}
                placeholder="# Campaign Rules

## How to participate
1. Find all the checkpoints
2. Collect stamps by detecting sounds
3. Complete the collection to earn rewards

## Important notes
- Each user can only complete the campaign once
- Stamps expire when the campaign ends"
                rows={12}
                className="font-mono text-sm"
              />
              <p className="text-sm text-gray-600">
                Use Markdown formatting for headings, lists, and emphasis. This will be displayed on the campaign page.
              </p>
            </div>
          ) : (
            <div className="border rounded-md p-4 bg-gray-50 min-h-[200px]">
              {formData.rules_md ? (
                <div className="prose prose-sm max-w-none">
                  {renderMarkdownPreview(formData.rules_md)}
                </div>
              ) : (
                <p className="text-gray-500 italic">
                  No rules content yet. Switch to edit mode to add campaign rules.
                </p>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Save Button */}
      <div className="flex justify-end">
        <Button onClick={handleSave} disabled={saving}>
          {saving ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Saving...
            </>
          ) : (
            <>
              <Save className="w-4 h-4 mr-2" />
              Save Assets
            </>
          )}
        </Button>
      </div>
    </div>
  )
}