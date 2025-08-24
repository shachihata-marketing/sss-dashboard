'use client'

import { useState } from 'react'
import { Save, X, AlertCircle, CheckCircle, Palette } from 'lucide-react'
import { Button, Input } from '@/components/ui/ui-components'
import { CreateOrganization, UpdateOrganization, Organization, OrganizationBrand, OrganizationOptions } from '@/lib/types'
import { isValidSubdomain } from '@/lib/utils'
import BrandCustomization from './BrandCustomization'

interface OrganizationFormProps {
  organization?: Organization
  onSave: (data: CreateOrganization | UpdateOrganization) => Promise<void>
  onCancel: () => void
  loading?: boolean
}

const defaultBrand: OrganizationBrand = {
  colors: {
    primary: '#3b82f6',
    secondary: '#64748b',
    accent: '#f59e0b',
    text: '#1f2937',
    background: '#ffffff',
  }
}

const defaultOptions: OrganizationOptions = {
  smsAuth: false,
  coupons: true,
  roulette: true,
  analytics: false,
}

export default function OrganizationForm({ 
  organization, 
  onSave, 
  onCancel, 
  loading = false 
}: OrganizationFormProps) {
  const isEditing = !!organization
  
  const [formData, setFormData] = useState({
    name: organization?.name || '',
    subdomain: organization?.subdomain || '',
    note: organization?.note || '',
    brand: organization?.brand || defaultBrand,
    options: organization?.options || defaultOptions,
  })
  
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [subdomainChecking, setSubdomainChecking] = useState(false)
  const [subdomainAvailable, setSubdomainAvailable] = useState<boolean | null>(null)
  const [showBrandCustomization, setShowBrandCustomization] = useState(false)

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {}
    
    if (!formData.name.trim()) {
      newErrors.name = 'Organization name is required'
    }
    
    if (!formData.subdomain.trim()) {
      newErrors.subdomain = 'Subdomain is required'
    } else if (!isValidSubdomain(formData.subdomain)) {
      newErrors.subdomain = 'Invalid subdomain format. Use only lowercase letters, numbers, and hyphens.'
    }
    
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const checkSubdomainAvailability = async (subdomain: string) => {
    if (!subdomain || !isValidSubdomain(subdomain)) {
      setSubdomainAvailable(null)
      return
    }
    
    // Skip check if subdomain hasn't changed
    if (isEditing && subdomain === organization?.subdomain) {
      setSubdomainAvailable(true)
      return
    }
    
    setSubdomainChecking(true)
    try {
      const response = await fetch(`/api/admin/organizations/check-subdomain?subdomain=${encodeURIComponent(subdomain)}`)
      const result = await response.json()
      setSubdomainAvailable(result.available)
    } catch (error) {
      console.error('Error checking subdomain:', error)
      setSubdomainAvailable(null)
    } finally {
      setSubdomainChecking(false)
    }
  }

  const handleSubdomainChange = (value: string) => {
    const cleanValue = value.toLowerCase().replace(/[^a-z0-9-]/g, '')
    setFormData(prev => ({ ...prev, subdomain: cleanValue }))
    
    // Debounce subdomain check
    const timeoutId = setTimeout(() => {
      checkSubdomainAvailability(cleanValue)
    }, 500)
    
    return () => clearTimeout(timeoutId)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!validateForm()) {
      return
    }
    
    if (!isEditing && subdomainAvailable === false) {
      setErrors({ subdomain: 'Subdomain is not available' })
      return
    }
    
    try {
      await onSave(formData)
    } catch (error) {
      console.error('Error saving organization:', error)
    }
  }

  const getSubdomainStatusIcon = () => {
    if (subdomainChecking) {
      return <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-gray-400" />
    }
    if (subdomainAvailable === true) {
      return <CheckCircle className="h-4 w-4 text-green-500" />
    }
    if (subdomainAvailable === false) {
      return <AlertCircle className="h-4 w-4 text-red-500" />
    }
    return null
  }

  return (
    <div className="max-w-2xl mx-auto bg-white rounded-lg shadow-sm border p-6">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-xl font-bold text-gray-900">
          {isEditing ? 'Edit Organization' : 'Create New Organization'}
        </h2>
        <Button variant="ghost" size="icon" onClick={onCancel}>
          <X className="h-4 w-4" />
        </Button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Basic Information */}
        <div className="space-y-4">
          <h3 className="text-lg font-medium text-gray-900">Basic Information</h3>
          
          <div>
            <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-2">
              Organization Name *
            </label>
            <Input
              id="name"
              value={formData.name}
              onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
              placeholder="Enter organization name"
              className={errors.name ? 'border-red-500' : ''}
            />
            {errors.name && (
              <p className="mt-1 text-sm text-red-600">{errors.name}</p>
            )}
          </div>

          <div>
            <label htmlFor="subdomain" className="block text-sm font-medium text-gray-700 mb-2">
              Subdomain *
            </label>
            <div className="flex items-center space-x-2">
              <div className="flex-1 relative">
                <Input
                  id="subdomain"
                  value={formData.subdomain}
                  onChange={(e) => handleSubdomainChange(e.target.value)}
                  placeholder="acme"
                  className={errors.subdomain || subdomainAvailable === false ? 'border-red-500' : ''}
                />
                <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
                  {getSubdomainStatusIcon()}
                </div>
              </div>
              <span className="text-gray-500">.company.com</span>
            </div>
            {errors.subdomain && (
              <p className="mt-1 text-sm text-red-600">{errors.subdomain}</p>
            )}
            {subdomainAvailable === false && !errors.subdomain && (
              <p className="mt-1 text-sm text-red-600">This subdomain is already taken</p>
            )}
            {subdomainAvailable === true && (
              <p className="mt-1 text-sm text-green-600">Subdomain is available</p>
            )}
            <p className="mt-1 text-sm text-gray-500">
              This will be the URL for your organization: {formData.subdomain}.company.com
            </p>
            {isEditing && (
              <p className="mt-1 text-xs text-amber-600">
                ⚠️ Changing subdomain will affect existing campaign URLs
              </p>
            )}
          </div>

          <div>
            <label htmlFor="note" className="block text-sm font-medium text-gray-700 mb-2">
              Internal Notes
            </label>
            <textarea
              id="note"
              value={formData.note}
              onChange={(e) => setFormData(prev => ({ ...prev, note: e.target.value }))}
              placeholder="Internal notes about this organization..."
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
        </div>

        {/* Options */}
        <div className="space-y-4">
          <h3 className="text-lg font-medium text-gray-900">Features</h3>
          
          <div className="grid grid-cols-2 gap-4">
            <label className="flex items-center space-x-3">
              <input
                type="checkbox"
                checked={formData.options.smsAuth}
                onChange={(e) => setFormData(prev => ({
                  ...prev,
                  options: { ...prev.options, smsAuth: e.target.checked }
                }))}
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
              />
              <span className="text-sm font-medium text-gray-700">SMS Authentication</span>
            </label>
            
            <label className="flex items-center space-x-3">
              <input
                type="checkbox"
                checked={formData.options.coupons}
                onChange={(e) => setFormData(prev => ({
                  ...prev,
                  options: { ...prev.options, coupons: e.target.checked }
                }))}
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
              />
              <span className="text-sm font-medium text-gray-700">Coupon Rewards</span>
            </label>
            
            <label className="flex items-center space-x-3">
              <input
                type="checkbox"
                checked={formData.options.roulette}
                onChange={(e) => setFormData(prev => ({
                  ...prev,
                  options: { ...prev.options, roulette: e.target.checked }
                }))}
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
              />
              <span className="text-sm font-medium text-gray-700">Roulette Rewards</span>
            </label>
            
            <label className="flex items-center space-x-3">
              <input
                type="checkbox"
                checked={formData.options.analytics}
                onChange={(e) => setFormData(prev => ({
                  ...prev,
                  options: { ...prev.options, analytics: e.target.checked }
                }))}
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
              />
              <span className="text-sm font-medium text-gray-700">Advanced Analytics</span>
            </label>
          </div>
        </div>

        {/* Brand Customization */}
        {isEditing && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-medium text-gray-900">Brand Customization</h3>
              <Button 
                type="button" 
                variant="outline" 
                onClick={() => setShowBrandCustomization(!showBrandCustomization)}
              >
                <Palette className="h-4 w-4 mr-2" />
                {showBrandCustomization ? 'Hide' : 'Customize'} Brand
              </Button>
            </div>
            
            {showBrandCustomization && (
              <BrandCustomization
                organization={{ ...organization, ...formData } as Organization}
                onSave={async (brand) => {
                  setFormData(prev => ({ ...prev, brand }))
                  // Auto-save brand changes
                  await onSave({ ...formData, brand })
                }}
              />
            )}
          </div>
        )}

        {/* Actions */}
        <div className="flex justify-end space-x-3 pt-6 border-t">
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" disabled={loading || subdomainChecking}>
            {loading ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
                Saving...
              </>
            ) : (
              <>
                <Save className="h-4 w-4 mr-2" />
                {isEditing ? 'Update' : 'Create'} Organization
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  )
}