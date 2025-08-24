'use client'

import { useState } from 'react'
import OrganizationList from '@/components/admin/OrganizationList'
import OrganizationForm from '@/components/admin/OrganizationForm'
import { Organization, CreateOrganization, UpdateOrganization } from '@/lib/types'

type ViewMode = 'list' | 'create' | 'edit'

export default function OrganizationsPage() {
  const [viewMode, setViewMode] = useState<ViewMode>('list')
  const [selectedOrganization, setSelectedOrganization] = useState<Organization | null>(null)
  const [loading, setLoading] = useState(false)
  const [refreshTrigger, setRefreshTrigger] = useState(0)

  const handleCreateNew = () => {
    setSelectedOrganization(null)
    setViewMode('create')
  }

  const handleEdit = (organization: Organization) => {
    setSelectedOrganization(organization)
    setViewMode('edit')
  }

  const handleSave = async (data: CreateOrganization | UpdateOrganization) => {
    setLoading(true)
    try {
      if (viewMode === 'edit' && selectedOrganization) {
        // Update existing organization
        const response = await fetch(`/api/admin/organizations/${selectedOrganization.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        })
        
        const result = await response.json()
        if (!result.success) {
          throw new Error(result.error || 'Failed to update organization')
        }
      } else {
        // Create new organization
        const response = await fetch('/api/admin/organizations', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        })
        
        const result = await response.json()
        if (!result.success) {
          throw new Error(result.error || 'Failed to create organization')
        }
      }
      
      // Success - return to list and refresh
      setViewMode('list')
      setRefreshTrigger(prev => prev + 1)
    } catch (error) {
      console.error('Error saving organization:', error)
      alert(error instanceof Error ? error.message : 'An error occurred')
    } finally {
      setLoading(false)
    }
  }

  const handleCancel = () => {
    setViewMode('list')
    setSelectedOrganization(null)
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
        {viewMode === 'list' && (
          <OrganizationList
            key={refreshTrigger} // Force refresh when trigger changes
            onCreateNew={handleCreateNew}
            onEdit={handleEdit}
          />
        )}
        
        {(viewMode === 'create' || viewMode === 'edit') && (
          <OrganizationForm
            organization={selectedOrganization}
            onSave={handleSave}
            onCancel={handleCancel}
            loading={loading}
          />
        )}
      </div>
    </div>
  )
}