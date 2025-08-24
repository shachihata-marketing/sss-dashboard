'use client'

import { useState } from 'react'
import { Upload, Save, RotateCcw, Eye, Palette } from 'lucide-react'
import { Button, Input } from '@/components/ui/ui-components'
import { Organization, OrganizationBrand } from '@/lib/types'

interface BrandCustomizationProps {
  organization: Organization
  onSave: (brand: OrganizationBrand) => Promise<void>
}

const colorPresets = [
  { name: 'Blue', primary: '#3b82f6', secondary: '#64748b', accent: '#f59e0b' },
  { name: 'Purple', primary: '#8b5cf6', secondary: '#64748b', accent: '#06b6d4' },
  { name: 'Green', primary: '#10b981', secondary: '#64748b', accent: '#f59e0b' },
  { name: 'Red', primary: '#ef4444', secondary: '#64748b', accent: '#8b5cf6' },
  { name: 'Orange', primary: '#f97316', secondary: '#64748b', accent: '#3b82f6' },
]

export default function BrandCustomization({ organization, onSave }: BrandCustomizationProps) {
  const [brand, setBrand] = useState<OrganizationBrand>(organization.brand || {})
  const [loading, setLoading] = useState(false)
  const [previewMode, setPreviewMode] = useState(false)

  const handleColorChange = (colorType: string, value: string) => {
    setBrand(prev => ({
      ...prev,
      colors: {
        ...prev.colors,
        [colorType]: value
      }
    }))
  }

  const applyColorPreset = (preset: typeof colorPresets[0]) => {
    setBrand(prev => ({
      ...prev,
      colors: {
        ...prev.colors,
        primary: preset.primary,
        secondary: preset.secondary,
        accent: preset.accent,
      }
    }))
  }

  const handleLogoUpload = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      alert('Please select an image file')
      return
    }

    if (file.size > 2 * 1024 * 1024) { // 2MB limit
      alert('Logo file must be smaller than 2MB')
      return
    }

    try {
      setLoading(true)
      
      // Create FormData for file upload
      const formData = new FormData()
      formData.append('file', file)
      formData.append('organizationId', organization.id)
      formData.append('type', 'logo')

      const response = await fetch('/api/admin/upload', {
        method: 'POST',
        body: formData,
      })

      const result = await response.json()
      if (!result.success) {
        throw new Error(result.error || 'Failed to upload logo')
      }

      setBrand(prev => ({
        ...prev,
        logoUrl: result.data.url
      }))
    } catch (error) {
      console.error('Error uploading logo:', error)
      alert(error instanceof Error ? error.message : 'Failed to upload logo')
    } finally {
      setLoading(false)
    }
  }

  const handleSave = async () => {
    setLoading(true)
    try {
      await onSave(brand)
    } catch (error) {
      console.error('Error saving brand:', error)
      alert(error instanceof Error ? error.message : 'Failed to save brand settings')
    } finally {
      setLoading(false)
    }
  }

  const resetToDefaults = () => {
    setBrand({
      colors: {
        primary: '#3b82f6',
        secondary: '#64748b',
        accent: '#f59e0b',
        text: '#1f2937',
        background: '#ffffff',
      }
    })
  }

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Brand Customization</h2>
          <p className="text-gray-600">Customize the appearance for {organization.name}</p>
        </div>
        <div className="flex space-x-3">
          <Button variant="outline" onClick={() => setPreviewMode(!previewMode)}>
            <Eye className="h-4 w-4 mr-2" />
            {previewMode ? 'Edit' : 'Preview'}
          </Button>
          <Button onClick={handleSave} disabled={loading}>
            <Save className="h-4 w-4 mr-2" />
            Save Changes
          </Button>
        </div>
      </div>

      {previewMode ? (
        <BrandPreview brand={brand} organizationName={organization.name} />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Logo Section */}
          <div className="space-y-6">
            <div>
              <h3 className="text-lg font-medium text-gray-900 mb-4">Logo</h3>
              
              <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center">
                {brand.logoUrl ? (
                  <div className="space-y-4">
                    <img 
                      src={brand.logoUrl} 
                      alt="Organization logo" 
                      className="max-h-24 mx-auto object-contain"
                    />
                    <div className="flex justify-center space-x-3">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setBrand(prev => ({ ...prev, logoUrl: undefined }))}
                      >
                        Remove
                      </Button>
                      <label className="cursor-pointer">
                        <Button variant="outline" size="sm" asChild>
                          <span>Replace</span>
                        </Button>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0]
                            if (file) handleLogoUpload(file)
                          }}
                        />
                      </label>
                    </div>
                  </div>
                ) : (
                  <label className="cursor-pointer">
                    <div className="space-y-2">
                      <Upload className="h-12 w-12 text-gray-400 mx-auto" />
                      <div>
                        <span className="text-blue-600 hover:text-blue-500">Upload a logo</span>
                        <p className="text-gray-500 text-sm">PNG, JPG up to 2MB</p>
                      </div>
                    </div>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0]
                        if (file) handleLogoUpload(file)
                      }}
                    />
                  </label>
                )}
              </div>
            </div>

            {/* Color Presets */}
            <div>
              <h3 className="text-lg font-medium text-gray-900 mb-4">Color Presets</h3>
              <div className="grid grid-cols-2 gap-3">
                {colorPresets.map((preset) => (
                  <button
                    key={preset.name}
                    onClick={() => applyColorPreset(preset)}
                    className="flex items-center space-x-3 p-3 border rounded-lg hover:bg-gray-50 transition-colors"
                  >
                    <div className="flex space-x-1">
                      <div 
                        className="w-4 h-4 rounded" 
                        style={{ backgroundColor: preset.primary }}
                      />
                      <div 
                        className="w-4 h-4 rounded" 
                        style={{ backgroundColor: preset.secondary }}
                      />
                      <div 
                        className="w-4 h-4 rounded" 
                        style={{ backgroundColor: preset.accent }}
                      />
                    </div>
                    <span className="font-medium">{preset.name}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Colors Section */}
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-medium text-gray-900">Custom Colors</h3>
              <Button variant="outline" size="sm" onClick={resetToDefaults}>
                <RotateCcw className="h-4 w-4 mr-2" />
                Reset
              </Button>
            </div>

            <div className="space-y-4">
              {[
                { key: 'primary', label: 'Primary Color', description: 'Main brand color for buttons and links' },
                { key: 'secondary', label: 'Secondary Color', description: 'Supporting elements and text' },
                { key: 'accent', label: 'Accent Color', description: 'Highlights and call-to-actions' },
                { key: 'text', label: 'Text Color', description: 'Main text color' },
                { key: 'background', label: 'Background Color', description: 'Page background color' },
              ].map((color) => (
                <div key={color.key} className="flex items-center space-x-4">
                  <div className="flex-1">
                    <label className="block text-sm font-medium text-gray-700">
                      {color.label}
                    </label>
                    <p className="text-xs text-gray-500">{color.description}</p>
                  </div>
                  <div className="flex items-center space-x-3">
                    <input
                      type="color"
                      value={brand.colors?.[color.key] || '#3b82f6'}
                      onChange={(e) => handleColorChange(color.key, e.target.value)}
                      className="w-12 h-10 border border-gray-300 rounded cursor-pointer"
                    />
                    <Input
                      type="text"
                      value={brand.colors?.[color.key] || '#3b82f6'}
                      onChange={(e) => handleColorChange(color.key, e.target.value)}
                      className="w-24 text-sm font-mono"
                      placeholder="#3b82f6"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// Brand Preview Component
function BrandPreview({ brand, organizationName }: { brand: OrganizationBrand, organizationName: string }) {
  return (
    <div className="border rounded-lg p-6 bg-white">
      <h3 className="text-lg font-medium text-gray-900 mb-4">Brand Preview</h3>
      
      <div 
        className="border rounded-lg p-8 space-y-6"
        style={{ 
          backgroundColor: brand.colors?.background || '#ffffff',
          color: brand.colors?.text || '#1f2937'
        }}
      >
        {/* Header with Logo */}
        <div className="flex items-center justify-between border-b pb-4">
          <div className="flex items-center space-x-3">
            {brand.logoUrl ? (
              <img src={brand.logoUrl} alt="Logo" className="h-8 object-contain" />
            ) : (
              <div 
                className="w-8 h-8 rounded flex items-center justify-center text-white font-bold"
                style={{ backgroundColor: brand.colors?.primary || '#3b82f6' }}
              >
                {organizationName.charAt(0)}
              </div>
            )}
            <h1 className="text-xl font-bold">{organizationName}</h1>
          </div>
          <div className="flex space-x-2">
            <button 
              className="px-4 py-2 rounded-md text-white font-medium"
              style={{ backgroundColor: brand.colors?.primary || '#3b82f6' }}
            >
              Primary Button
            </button>
            <button 
              className="px-4 py-2 rounded-md border font-medium"
              style={{ 
                borderColor: brand.colors?.secondary || '#64748b',
                color: brand.colors?.secondary || '#64748b'
              }}
            >
              Secondary
            </button>
          </div>
        </div>

        {/* Content Preview */}
        <div className="space-y-4">
          <h2 
            className="text-lg font-semibold"
            style={{ color: brand.colors?.primary || '#3b82f6' }}
          >
            Campaign Title
          </h2>
          <p style={{ color: brand.colors?.text || '#1f2937' }}>
            This is how your campaign content will appear with the current brand settings.
          </p>
          <div className="flex space-x-4">
            <span 
              className="px-3 py-1 rounded-full text-sm font-medium"
              style={{ 
                backgroundColor: brand.colors?.accent || '#f59e0b',
                color: '#ffffff'
              }}
            >
              Accent Tag
            </span>
            <span 
              className="px-3 py-1 rounded-full text-sm"
              style={{ 
                backgroundColor: brand.colors?.secondary || '#64748b',
                color: '#ffffff'
              }}
            >
              Secondary Tag
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}