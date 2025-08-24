'use client'

import React, { useState, useEffect } from 'react'
import { CreateCheckpoint, UpdateCheckpoint, CheckpointGeo } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { 
  Save,
  AlertCircle,
  Volume2,
  QrCode,
  Wifi,
  MapPin,
  Info
} from 'lucide-react'
import { CheckpointImageManager } from './CheckpointImageManager'

interface CheckpointFormProps {
  campaignId: string
  organizationId: string
  initialData?: Partial<CreateCheckpoint>
  checkpointId?: string
  isEdit?: boolean
  onSave?: (data: CreateCheckpoint | UpdateCheckpoint) => void
  onCancel?: () => void
}

interface ValidationErrors {
  [key: string]: string[]
}

export function CheckpointForm({ 
  campaignId,
  organizationId,
  initialData, 
  checkpointId, 
  isEdit = false,
  onSave,
  onCancel
}: CheckpointFormProps) {
  const [formData, setFormData] = useState<Partial<CreateCheckpoint>>({
    campaign_id: campaignId,
    title: '',
    description: '',
    image: '',
    type: 'SOUND',
    meta: '',
    category: '',
    geo: undefined,
    nfc_uid: '',
    qr_payload: '',
    sort_order: 0,
    ...initialData
  })
  
  const [loading, setLoading] = useState(false)
  const [validationErrors, setValidationErrors] = useState<ValidationErrors>({})
  const [generalError, setGeneralError] = useState('')
  const [metaUnique, setMetaUnique] = useState<boolean | null>(null)
  
  // Check meta uniqueness for SOUND checkpoints
  useEffect(() => {
    if (formData.type === 'SOUND' && formData.meta && formData.meta.length > 0) {
      const timeoutId = setTimeout(() => {
        checkMetaUniqueness(formData.meta!)
      }, 500)
      
      return () => clearTimeout(timeoutId)
    } else {
      setMetaUnique(null)
    }
  }, [formData.meta, formData.type])

  const checkMetaUniqueness = async (meta: string) => {
    try {
      const params = new URLSearchParams({
        campaign_id: campaignId,
        meta: meta,
        ...(checkpointId && { exclude_id: checkpointId })
      })
      
      const response = await fetch(`/api/admin/checkpoints/check-meta?${params}`)
      const data = await response.json()
      setMetaUnique(data.available)
    } catch (error) {
      console.error('Error checking meta uniqueness:', error)
    }
  }

  const handleInputChange = (field: keyof CreateCheckpoint, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }))
    
    // Clear validation errors for this field
    if (validationErrors[field]) {
      setValidationErrors(prev => {
        const newErrors = { ...prev }
        delete newErrors[field]
        return newErrors
      })
    }

    // Clear type-specific fields when type changes
    if (field === 'type') {
      setFormData(prev => ({
        ...prev,
        type: value,
        meta: '',
        geo: undefined,
        nfc_uid: '',
        qr_payload: ''
      }))
    }
  }

  const handleGeoChange = (field: keyof CheckpointGeo, value: number) => {
    setFormData(prev => ({
      ...prev,
      geo: {
        ...prev.geo,
        [field]: value
      } as CheckpointGeo
    }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setValidationErrors({})
    setGeneralError('')

    try {
      const url = isEdit 
        ? `/api/admin/campaigns/${campaignId}/checkpoints/${checkpointId}`
        : `/api/admin/campaigns/${campaignId}/checkpoints`
      const method = isEdit ? 'PUT' : 'POST'
      
      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      })

      const data = await response.json()

      if (data.success) {
        onSave?.(formData as CreateCheckpoint | UpdateCheckpoint)
      } else {
        if (data.details) {
          // Handle validation errors
          const errors: ValidationErrors = {}
          data.details.forEach((issue: any) => {
            const field = issue.path[0]
            if (!errors[field]) errors[field] = []
            errors[field].push(issue.message)
          })
          setValidationErrors(errors)
        } else {
          setGeneralError(data.error || 'An error occurred')
        }
      }
    } catch (error) {
      console.error('Error saving checkpoint:', error)
      setGeneralError('An error occurred while saving the checkpoint')
    } finally {
      setLoading(false)
    }
  }

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'SOUND': return <Volume2 className="w-4 h-4" />
      case 'QR': return <QrCode className="w-4 h-4" />
      case 'NFC': return <Wifi className="w-4 h-4" />
      case 'GPS': return <MapPin className="w-4 h-4" />
      default: return null
    }
  }

  const getTypeDescription = (type: string) => {
    switch (type) {
      case 'SOUND': return 'Users collect stamps by detecting specific sounds using EFP2Kit'
      case 'QR': return 'Users scan QR codes to collect stamps'
      case 'NFC': return 'Users tap NFC tags to collect stamps'
      case 'GPS': return 'Users visit specific locations to collect stamps'
      default: return ''
    }
  }

  const renderTypeSpecificFields = () => {
    switch (formData.type) {
      case 'SOUND':
        return (
          <div className="space-y-4">
            <div>
              <Label htmlFor="meta">Sound Fingerprint Meta *</Label>
              <Input
                id="meta"
                value={formData.meta || ''}
                onChange={(e) => handleInputChange('meta', e.target.value)}
                placeholder="Enter sound fingerprint identifier"
                className={validationErrors.meta ? 'border-red-500' : ''}
                maxLength={256}
              />
              {metaUnique === false && (
                <p className="text-sm text-red-600 mt-1">
                  This meta value is already used in this campaign
                </p>
              )}
              {metaUnique === true && (
                <p className="text-sm text-green-600 mt-1">
                  Meta value is available
                </p>
              )}
              <p className="text-sm text-gray-600 mt-1">
                Unique identifier for the sound fingerprint in the packed.db file (1-256 characters)
              </p>
              {validationErrors.meta && (
                <p className="text-sm text-red-600 mt-1">
                  {validationErrors.meta[0]}
                </p>
              )}
            </div>
          </div>
        )

      case 'QR':
        return (
          <div>
            <Label htmlFor="qr_payload">QR Code Payload *</Label>
            <Textarea
              id="qr_payload"
              value={formData.qr_payload || ''}
              onChange={(e) => handleInputChange('qr_payload', e.target.value)}
              placeholder="Enter the QR code content/payload"
              className={validationErrors.qr_payload ? 'border-red-500' : ''}
              rows={3}
            />
            <p className="text-sm text-gray-600 mt-1">
              The exact content that should be encoded in the QR code
            </p>
            {validationErrors.qr_payload && (
              <p className="text-sm text-red-600 mt-1">
                {validationErrors.qr_payload[0]}
              </p>
            )}
          </div>
        )

      case 'NFC':
        return (
          <div>
            <Label htmlFor="nfc_uid">NFC Tag UID *</Label>
            <Input
              id="nfc_uid"
              value={formData.nfc_uid || ''}
              onChange={(e) => handleInputChange('nfc_uid', e.target.value)}
              placeholder="Enter NFC tag unique identifier"
              className={validationErrors.nfc_uid ? 'border-red-500' : ''}
            />
            <p className="text-sm text-gray-600 mt-1">
              The unique identifier (UID) of the NFC tag
            </p>
            {validationErrors.nfc_uid && (
              <p className="text-sm text-red-600 mt-1">
                {validationErrors.nfc_uid[0]}
              </p>
            )}
          </div>
        )

      case 'GPS':
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="lat">Latitude *</Label>
                <Input
                  id="lat"
                  type="number"
                  step="any"
                  value={formData.geo?.lat || ''}
                  onChange={(e) => handleGeoChange('lat', parseFloat(e.target.value))}
                  placeholder="35.6762"
                  className={validationErrors.geo ? 'border-red-500' : ''}
                />
              </div>
              <div>
                <Label htmlFor="lng">Longitude *</Label>
                <Input
                  id="lng"
                  type="number"
                  step="any"
                  value={formData.geo?.lng || ''}
                  onChange={(e) => handleGeoChange('lng', parseFloat(e.target.value))}
                  placeholder="139.6503"
                  className={validationErrors.geo ? 'border-red-500' : ''}
                />
              </div>
            </div>
            <div>
              <Label htmlFor="radius">Detection Radius (meters) *</Label>
              <Input
                id="radius"
                type="number"
                min="1"
                value={formData.geo?.radiusM || ''}
                onChange={(e) => handleGeoChange('radiusM', parseInt(e.target.value))}
                placeholder="50"
                className={validationErrors.geo ? 'border-red-500' : ''}
              />
              <p className="text-sm text-gray-600 mt-1">
                How close users need to be to collect the stamp (minimum 1 meter)
              </p>
            </div>
            {validationErrors.geo && (
              <p className="text-sm text-red-600 mt-1">
                {validationErrors.geo[0]}
              </p>
            )}
          </div>
        )

      default:
        return null
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* General Error */}
      {generalError && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{generalError}</AlertDescription>
        </Alert>
      )}

      {/* Basic Information */}
      <Card>
        <CardHeader>
          <CardTitle>Basic Information</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="title">Checkpoint Title *</Label>
            <Input
              id="title"
              value={formData.title}
              onChange={(e) => handleInputChange('title', e.target.value)}
              placeholder="Enter checkpoint title"
              className={validationErrors.title ? 'border-red-500' : ''}
            />
            {validationErrors.title && (
              <p className="text-sm text-red-600 mt-1">
                {validationErrors.title[0]}
              </p>
            )}
          </div>

          <div>
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              value={formData.description}
              onChange={(e) => handleInputChange('description', e.target.value)}
              placeholder="Describe this checkpoint and how to collect the stamp"
              rows={3}
              className={validationErrors.description ? 'border-red-500' : ''}
            />
            {validationErrors.description && (
              <p className="text-sm text-red-600 mt-1">
                {validationErrors.description[0]}
              </p>
            )}
          </div>

          <div>
            <Label htmlFor="category">Category</Label>
            <Input
              id="category"
              value={formData.category}
              onChange={(e) => handleInputChange('category', e.target.value)}
              placeholder="Optional category for grouping (e.g., 'indoor', 'outdoor')"
              className={validationErrors.category ? 'border-red-500' : ''}
            />
            <p className="text-sm text-gray-600 mt-1">
              Used for completion policies that require stamps from specific categories
            </p>
            {validationErrors.category && (
              <p className="text-sm text-red-600 mt-1">
                {validationErrors.category[0]}
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Checkpoint Image */}
      <CheckpointImageManager
        organizationId={organizationId}
        currentImage={formData.image}
        onImageChange={(imageUrl) => handleInputChange('image', imageUrl || '')}
        disabled={false}
      />

      {/* Checkpoint Type */}
      <Card>
        <CardHeader>
          <CardTitle>Checkpoint Type</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="type">Type *</Label>
            <Select
              value={formData.type}
              onValueChange={(value) => handleInputChange('type', value)}
            >
              <SelectTrigger className={validationErrors.type ? 'border-red-500' : ''}>
                <SelectValue placeholder="Select checkpoint type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="SOUND">
                  <div className="flex items-center gap-2">
                    <Volume2 className="w-4 h-4" />
                    <span>Sound Recognition</span>
                  </div>
                </SelectItem>
                <SelectItem value="QR">
                  <div className="flex items-center gap-2">
                    <QrCode className="w-4 h-4" />
                    <span>QR Code</span>
                  </div>
                </SelectItem>
                <SelectItem value="NFC">
                  <div className="flex items-center gap-2">
                    <Wifi className="w-4 h-4" />
                    <span>NFC Tag</span>
                  </div>
                </SelectItem>
                <SelectItem value="GPS">
                  <div className="flex items-center gap-2">
                    <MapPin className="w-4 h-4" />
                    <span>GPS Location</span>
                  </div>
                </SelectItem>
              </SelectContent>
            </Select>
            {validationErrors.type && (
              <p className="text-sm text-red-600 mt-1">
                {validationErrors.type[0]}
              </p>
            )}
          </div>

          {formData.type && (
            <Alert>
              <Info className="h-4 w-4" />
              <AlertDescription>
                <div className="flex items-center gap-2 mb-2">
                  {getTypeIcon(formData.type)}
                  <strong>{formData.type} Checkpoint</strong>
                </div>
                {getTypeDescription(formData.type)}
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {/* Type-specific Configuration */}
      {formData.type && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              {getTypeIcon(formData.type)}
              {formData.type} Configuration
            </CardTitle>
          </CardHeader>
          <CardContent>
            {renderTypeSpecificFields()}
          </CardContent>
        </Card>
      )}

      {/* Actions */}
      <div className="flex justify-end gap-4">
        {onCancel && (
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
          >
            Cancel
          </Button>
        )}
        <Button
          type="submit"
          disabled={loading || (formData.type === 'SOUND' && metaUnique === false)}
        >
          {loading && <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>}
          <Save className="w-4 h-4 mr-2" />
          {isEdit ? 'Update Checkpoint' : 'Create Checkpoint'}
        </Button>
      </div>
    </form>
  )
}