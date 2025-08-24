'use client'

import { useState, useEffect } from 'react'
import { Plus, Search, ExternalLink, Users, Calendar } from 'lucide-react'
import { Button, Input, Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/ui-components'
import { Organization, OrgContact } from '@/lib/types'
import { formatTimestamp, truncate } from '@/lib/utils'

interface OrganizationWithContacts extends Organization {
  org_contacts: OrgContact[]
}

interface OrganizationListProps {
  onCreateNew: () => void
  onEdit: (organization: Organization) => void
}

export default function OrganizationList({ onCreateNew, onEdit }: OrganizationListProps) {
  const [organizations, setOrganizations] = useState<OrganizationWithContacts[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [error, setError] = useState<string | null>(null)

  const fetchOrganizations = async () => {
    try {
      setLoading(true)
      setError(null)
      
      const params = new URLSearchParams({
        page: page.toString(),
        limit: '10',
        ...(searchTerm && { search: searchTerm })
      })
      
      const response = await fetch(`/api/admin/organizations?${params}`)
      const result = await response.json()
      
      if (!result.success) {
        throw new Error(result.error || 'Failed to fetch organizations')
      }
      
      setOrganizations(result.data.organizations)
      setTotalPages(result.data.pagination.totalPages)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
      console.error('Error fetching organizations:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchOrganizations()
  }, [page, searchTerm])

  const handleSearch = (value: string) => {
    setSearchTerm(value)
    setPage(1) // Reset to first page when searching
  }

  const getPrimaryContact = (contacts: OrgContact[]) => {
    return contacts.find(contact => contact.is_primary) || contacts[0]
  }

  const getSubdomainUrl = (subdomain: string) => {
    const rootDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN || 'company.com'
    return `https://${subdomain}.${rootDomain}`
  }

  const checkSubdomainHealth = async (subdomain: string) => {
    try {
      const url = getSubdomainUrl(subdomain)
      // This is a simplified health check - in production you'd want a dedicated endpoint
      const response = await fetch(url, { method: 'HEAD', mode: 'no-cors' })
      return true
    } catch {
      return false
    }
  }

  if (loading && organizations.length === 0) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading organizations...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Organizations</h1>
          <p className="text-gray-600">Manage client organizations and their subdomain configurations</p>
        </div>
        <Button onClick={onCreateNew}>
          <Plus className="h-4 w-4 mr-2" />
          New Organization
        </Button>
      </div>

      {/* Search */}
      <div className="flex items-center space-x-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
          <Input
            placeholder="Search organizations or subdomains..."
            value={searchTerm}
            onChange={(e) => handleSearch(e.target.value)}
            className="pl-10"
          />
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
          {error}
        </div>
      )}

      {/* Organizations Table */}
      <div className="bg-white shadow-sm rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Organization</TableHead>
              <TableHead>Subdomain</TableHead>
              <TableHead>Primary Contact</TableHead>
              <TableHead>Campaigns</TableHead>
              <TableHead>Created</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {organizations.map((org) => {
              const primaryContact = getPrimaryContact(org.org_contacts)
              const subdomainUrl = getSubdomainUrl(org.subdomain)
              
              return (
                <TableRow key={org.id}>
                  <TableCell>
                    <div>
                      <div className="font-medium text-gray-900">{org.name}</div>
                      {org.note && (
                        <div className="text-sm text-gray-500">
                          {truncate(org.note, 60)}
                        </div>
                      )}
                    </div>
                  </TableCell>
                  
                  <TableCell>
                    <div className="space-y-1">
                      <div className="flex items-center space-x-2">
                        <code className="bg-gray-100 px-2 py-1 rounded text-sm">
                          {org.subdomain}
                        </code>
                        <a
                          href={subdomainUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-600 hover:text-blue-800"
                        >
                          <ExternalLink className="h-4 w-4" />
                        </a>
                      </div>
                      <div className="text-xs text-gray-500">
                        {subdomainUrl}
                      </div>
                    </div>
                  </TableCell>
                  
                  <TableCell>
                    {primaryContact ? (
                      <div>
                        <div className="font-medium text-gray-900">
                          {primaryContact.name}
                        </div>
                        <div className="text-sm text-gray-500">
                          {primaryContact.email}
                        </div>
                        <div className="text-xs text-gray-400 capitalize">
                          {primaryContact.role}
                        </div>
                      </div>
                    ) : (
                      <div className="text-gray-400 text-sm">No contacts</div>
                    )}
                  </TableCell>
                  
                  <TableCell>
                    <div className="flex items-center space-x-1">
                      <Users className="h-4 w-4 text-gray-400" />
                      <span className="text-sm text-gray-600">
                        {/* TODO: Add campaign count from API */}
                        0 campaigns
                      </span>
                    </div>
                  </TableCell>
                  
                  <TableCell>
                    <div className="flex items-center space-x-1">
                      <Calendar className="h-4 w-4 text-gray-400" />
                      <span className="text-sm text-gray-600">
                        {formatTimestamp(org.created_at)}
                      </span>
                    </div>
                  </TableCell>
                  
                  <TableCell>
                    <div className="flex items-center space-x-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => onEdit(org)}
                      >
                        Edit
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
        
        {organizations.length === 0 && !loading && (
          <div className="text-center py-12">
            <div className="text-gray-400 mb-4">
              <Users className="h-12 w-12 mx-auto" />
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              No organizations found
            </h3>
            <p className="text-gray-600 mb-4">
              {searchTerm 
                ? 'No organizations match your search criteria.'
                : 'Get started by creating your first organization.'
              }
            </p>
            {!searchTerm && (
              <Button onClick={onCreateNew}>
                <Plus className="h-4 w-4 mr-2" />
                Create Organization
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex justify-between items-center">
          <div className="text-sm text-gray-700">
            Page {page} of {totalPages}
          </div>
          <div className="flex space-x-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage(page - 1)}
              disabled={page === 1}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage(page + 1)}
              disabled={page === totalPages}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}