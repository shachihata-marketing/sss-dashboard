'use client'

import React, { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { CreateCampaign, UpdateCampaign, Organization } from '@/lib/types'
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
  Calendar, 
  Globe, 
  FileText,
  ExternalLink
} from 'lucide-react'

interface CampaignFormProps {
  initialData?: Partial<CreateCampaign>
  campaignId?: string
  organizationId?: string
  isEdit?: boolean
}

interface ValidationErrors {
  [key: string]: string[]
}

export function CampaignForm({ 
  initialData, 
  campaignId, 
  organizationId,
  isEdit = false 
}: CampaignFormProps) {
  const router = useRouter()
  const [organizations, setOrganizations] = useState<Organization[]>([])
  const [formData, setFormData] = useState<Partial<CreateCampaign>>({
    organization_id: organizationId || '',
    title: '',
    slug: '',
    summary: '',
    fp_db_url: '',
    min_stamps: 0,
    ...initialData
  })
  const [loading, setLoading] = useState(false)
  const [validationErrors, setValidationErrors] = useState<ValidationErrors>({})
  const [generalError, setGeneralError] = useState('')
  const [slugAvailable, setSlugAvailable] = useState<boolean | null>(null)
  const [fpDbUrlStatus, setFpDbUrlStatus] = useState<'checking' | 'valid' | 'invalid' | null>(null)

  // Auto-generate slug from title
  const generateSlug = (title: string) => {
    return title
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .trim()
  }

  useEffect(() => {
    if (!organizationId) {
      fetchOrganizations()
    }
  }, [organizationId])

  const fetchOrganizations = async () => {
    try {
      const response = await fetch('/api/admin/organizations')
      const data = await response.json()
      if (data.success) {
        setOrganizations(data.data)
      }
    } catch (error) {
      console.error('Error fetching organizations:', error)
    }
  }

  const validateFpDbUrl = async (url: string) => {
    if (!url || !url.startsWith('https://') || !url.endsWith('/packed.db')) {
      setFpDbUrlStatus('invalid')
      return
    }

    setFpDbUrlStatus('checking')
    
    try {
      const response = await fetch('/api/admin/validate-packed-db', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url })
      })
      
      const data = await response.json()
      setFpDbUrlStatus(data.success ? 'valid' : 'invalid')
    } catch (error) {
      setFpDbUrlStatus('invalid')
    }
  }

  const checkSlugAvailability = async (slug: string, orgId: string) => {
    if (!slug || !orgId) return

    try {
      const params = new URLSearchParams({
        organization_id: orgId,
        slug: slug,
        ...(campaignId && { exclude_id: campaignId })
      })
      
      const response = await fetch(`/api/admin/campaigns/check-slug?${params}`)
      const data = await response.json()
      setSlugAvailable(data.available)
    } catch (error) {
      console.error('Error checking slug availability:', error)
    }
  }

  const handleInputChange = (field: keyof CreateCampaign, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }))
    
    // Clear validation errors for this field
    if (validationErrors[field]) {
      setValidationErrors(prev => {
        const newErrors = { ...prev }
        delete newErrors[field]
        return newErrors
      })
    }

    // Auto-generate slug from title
    if (field === 'title' && typeof value === 'string') {
      const newSlug = generateSlug(value)
      setFormData(prev => ({ ...prev, slug: newSlug }))
      if (formData.organization_id) {
        checkSlugAvailability(newSlug, formData.organization_id)
      }
    }

    // Check slug availability
    if (field === 'slug' && formData.organization_id) {
      checkSlugAvailability(value, formData.organization_id)
    }

    // Validate fp_db_url
    if (field === 'fp_db_url') {
      const timeoutId = setTimeout(() => validateFpDbUrl(value), 500)
      return () => clearTimeout(timeoutId)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setValidationErrors({})
    setGeneralError('')

    try {
      const url = isEdit ? `/api/admin/campaigns/${campaignId}` : '/api/admin/campaigns'
      const method = isEdit ? 'PUT' : 'POST'
      
      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      })

      const data = await response.json()

      if (data.success) {
        router.push(organizationId 
          ? `/admin/organizations/${organizationId}/campaigns`
          : '/admin/campaigns'
        )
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
      console.error('Error saving campaign:', error)
      setGeneralError('An error occurred while saving the campaign')
    } finally {
      setLoading(false)
    }
  }

  const selectedOrg = organizations.find(org => org.id === formData.organization_id)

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
          <CardTitle className="flex items-center gap-2">
            <FileText className="w-5 h-5" />
            Basic Information
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Organization Selection */}
          {!organizationId && (
            <div>
              <Label htmlFor="organization">Organization *</Label>
              <Select
                value={formData.organization_id}
                onValueChange={(value) => handleInputChange('organization_id', value)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select organization" />
                </SelectTrigger>
                <SelectContent>
                  {organizations.map((org) => (
                    <SelectItem key={org.id} value={org.id}>
                      {org.name} ({org.subdomain})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {validationErrors.organization_id && (
                <p className="text-sm text-red-600 mt-1">
                  {validationErrors.organization_id[0]}
                </p>
              )}
            </div>
          )}

          {/* Campaign Title */}
          <div>
            <Label htmlFor="title">Campaign Title *</Label>
            <Input
              id="title"
              value={formData.title}
              onChange={(e) => handleInputChange('title', e.target.value)}
              placeholder="Enter campaign title"
              className={validationErrors.title ? 'border-red-500' : ''}
            />
            {validationErrors.title && (
              <p className="text-sm text-red-600 mt-1">
                {validationErrors.title[0]}
              </p>
            )}
          </div>

          {/* Campaign Slug */}
          <div>
            <Label htmlFor="slug">Campaign Slug *</Label>
            <div className="flex">
              <div className="flex items-center px-3 bg-gray-100 border border-r-0 rounded-l-md text-sm text-gray-600">
                {selectedOrg?.subdomain || 'org'}.company.com/
              </div>
              <Input
                id="slug"
                value={formData.slug}
                onChange={(e) => handleInputChange('slug', e.target.value)}
                placeholder="campaign-slug"
                className={`rounded-l-none ${validationErrors.slug ? 'border-red-500' : ''}`}
              />
            </div>
            {slugAvailable === false && (
              <p className="text-sm text-red-600 mt-1">
                This slug is already taken in this organization
              </p>
            )}
            {slugAvailable === true && (
              <p className="text-sm text-green-600 mt-1">
                Slug is available
              </p>
            )}
            {validationErrors.slug && (
              <p className="text-sm text-red-600 mt-1">
                {validationErrors.slug[0]}
              </p>
            )}
          </div>

          {/* Campaign Summary */}
          <div>
            <Label htmlFor="summary">Campaign Summary</Label>
            <Textarea
              id="summary"
              value={formData.summary}
              onChange={(e) => handleInputChange('summary', e.target.value)}
              placeholder="Brief description of the campaign"
              rows={3}
              className={validationErrors.summary ? 'border-red-500' : ''}
            />
            {validationErrors.summary && (
              <p className="text-sm text-red-600 mt-1">
                {validationErrors.summary[0]}
              </p>
            )}
          </div>

          {/* Minimum Stamps */}
          <div>
            <Label htmlFor="min_stamps">Minimum Stamps Required</Label>
            <Input
              id="min_stamps"
              type="number"
              min="0"
              value={formData.min_stamps}
              onChange={(e) => handleInputChange('min_stamps', parseInt(e.target.value) || 0)}
              className={validationErrors.min_stamps ? 'border-red-500' : ''}
            />
            <p className="text-sm text-gray-600 mt-1">
              Minimum number of stamps required for completion (can be overridden by completion policy)
            </p>
            {validationErrors.min_stamps && (
              <p className="text-sm text-red-600 mt-1">
                {validationErrors.min_stamps[0]}
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* EFP2Kit Configuration */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Globe className="w-5 h-5" />
            EFP2Kit Configuration
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="fp_db_url">Packed.db URL *</Label>
            <div className="space-y-2">
              <Input
                id="fp_db_url"
                value={formData.fp_db_url}
                onChange={(e) => handleInputChange('fp_db_url', e.target.value)}
                placeholder="https://cdn.example.com/path/to/packed.db"
                className={validationErrors.fp_db_url ? 'border-red-500' : ''}
              />
              {fpDbUrlStatus === 'checking' && (
                <p className="text-sm text-blue-600">Checking URL accessibility...</p>
              )}
              {fpDbUrlStatus === 'valid' && (
                <p className="text-sm text-green-600">✓ URL is accessible</p>
              )}
              {fpDbUrlStatus === 'invalid' && (
                <p className="text-sm text-red-600">✗ URL is not accessible or invalid format</p>
              )}
              <p className="text-sm text-gray-600">
                URL must be HTTPS and end with '/packed.db'. This file contains the sound fingerprint database for EFP2Kit.
              </p>
            </div>
            {validationErrors.fp_db_url && (
              <p className="text-sm text-red-600 mt-1">
                {validationErrors.fp_db_url[0]}
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Preview */}
      {selectedOrg && formData.slug && (
        <Card>
          <CardHeader>
            <CardTitle>Campaign Preview</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="bg-gray-50 p-4 rounded-md">
              <div className="flex items-center gap-2 text-sm">
                <Globe className="w-4 h-4 text-gray-600" />
                <span className="font-mono">
                  https://{selectedOrg.subdomain}.company.com/{formData.slug}
                </span>
                <ExternalLink className="w-4 h-4 text-gray-400" />
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Actions */}
      <div className="flex justify-end gap-4">
        <Button
          type="button"
          variant="outline"
          onClick={() => router.back()}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={loading || fpDbUrlStatus === 'invalid' || slugAvailable === false}
        >
          {loading && <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>}
          <Save className="w-4 h-4 mr-2" />
          {isEdit ? 'Update Campaign' : 'Create Campaign'}
        </Button>
      </div>
    </form>
  )
}