'use client'

import React, { useState, useEffect } from 'react'
import { Campaign, Organization } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { 
  Search, 
  Plus, 
  Settings, 
  Eye, 
  Edit3, 
  Trash2,
  Calendar,
  Globe,
  FileText
} from 'lucide-react'
import Link from 'next/link'

interface CampaignWithOrg extends Campaign {
  organizations: Pick<Organization, 'id' | 'name' | 'subdomain'>
}

interface CampaignListProps {
  organizationId?: string
}

interface PaginationInfo {
  page: number
  limit: number
  total: number
  totalPages: number
  hasNext: boolean
  hasPrev: boolean
}

interface ApiResponse {
  success: boolean
  data: CampaignWithOrg[]
  pagination: PaginationInfo
  error?: string
}

export function CampaignList({ organizationId }: CampaignListProps) {
  const [campaigns, setCampaigns] = useState<CampaignWithOrg[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<'all' | 'draft' | 'published'>('all')
  const [pagination, setPagination] = useState<PaginationInfo | null>(null)
  const [currentPage, setCurrentPage] = useState(1)

  const fetchCampaigns = async (page = 1, searchTerm = search, filterStatus = status) => {
    try {
      setLoading(true)
      const params = new URLSearchParams({
        page: page.toString(),
        limit: '10',
        ...(searchTerm && { search: searchTerm }),
        ...(organizationId && { organization_id: organizationId }),
        ...(filterStatus !== 'all' && { status: filterStatus }),
      })

      const response = await fetch(`/api/admin/campaigns?${params}`)
      const data: ApiResponse = await response.json()

      if (data.success) {
        setCampaigns(data.data)
        setPagination(data.pagination)
      } else {
        console.error('Failed to fetch campaigns:', data.error)
      }
    } catch (error) {
      console.error('Error fetching campaigns:', error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchCampaigns(currentPage)
  }, [currentPage, organizationId])

  const handleSearch = () => {
    setCurrentPage(1)
    fetchCampaigns(1, search, status)
  }

  const handleStatusFilter = (newStatus: 'all' | 'draft' | 'published') => {
    setStatus(newStatus)
    setCurrentPage(1)
    fetchCampaigns(1, search, newStatus)
  }

  const handleDelete = async (campaignId: string, campaignTitle: string) => {
    if (!confirm(`Are you sure you want to delete "${campaignTitle}"? This action cannot be undone.`)) {
      return
    }

    try {
      const response = await fetch(`/api/admin/campaigns/${campaignId}`, {
        method: 'DELETE',
      })

      const data = await response.json()

      if (data.success) {
        // Refresh the list
        fetchCampaigns(currentPage)
      } else {
        alert(`Failed to delete campaign: ${data.error}`)
      }
    } catch (error) {
      console.error('Error deleting campaign:', error)
      alert('An error occurred while deleting the campaign')
    }
  }

  const formatDate = (dateString: string | undefined) => {
    if (!dateString) return 'No date set'
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    })
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'published':
        return 'bg-green-100 text-green-800 border-green-200'
      case 'draft':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200'
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200'
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">
            {organizationId ? 'Organization Campaigns' : 'All Campaigns'}
          </h2>
          <p className="text-gray-600 mt-1">
            Manage marketing campaigns and stamp collection experiences
          </p>
        </div>
        <Link href={organizationId ? `/admin/organizations/${organizationId}/campaigns/new` : '/admin/campaigns/new'}>
          <Button>
            <Plus className="w-4 h-4 mr-2" />
            New Campaign
          </Button>
        </Link>
      </div>

      {/* Search and Filters */}
      <Card>
        <CardContent className="p-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                <Input
                  placeholder="Search campaigns by title or slug..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
                  className="pl-10"
                />
              </div>
            </div>
            <div className="flex gap-2">
              <Button
                variant={status === 'all' ? 'default' : 'outline'}
                onClick={() => handleStatusFilter('all')}
                size="sm"
              >
                All
              </Button>
              <Button
                variant={status === 'draft' ? 'default' : 'outline'}
                onClick={() => handleStatusFilter('draft')}
                size="sm"
              >
                Draft
              </Button>
              <Button
                variant={status === 'published' ? 'default' : 'outline'}
                onClick={() => handleStatusFilter('published')}
                size="sm"
              >
                Published
              </Button>
            </div>
            <Button onClick={handleSearch}>
              Search
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Campaign List */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        </div>
      ) : campaigns.length === 0 ? (
        <Card>
          <CardContent className="p-12 text-center">
            <FileText className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No campaigns found</h3>
            <p className="text-gray-600 mb-6">
              {search || status !== 'all' 
                ? 'Try adjusting your search or filters' 
                : 'Get started by creating your first campaign'
              }
            </p>
            <Link href={organizationId ? `/admin/organizations/${organizationId}/campaigns/new` : '/admin/campaigns/new'}>
              <Button>
                <Plus className="w-4 h-4 mr-2" />
                Create Campaign
              </Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6">
          {campaigns.map((campaign) => (
            <Card key={campaign.id} className="hover:shadow-lg transition-shadow">
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="space-y-2">
                    <div className="flex items-center gap-3">
                      <CardTitle className="text-xl">{campaign.title}</CardTitle>
                      <Badge 
                        variant="outline" 
                        className={getStatusColor(campaign.status)}
                      >
                        {campaign.status}
                      </Badge>
                    </div>
                    {!organizationId && (
                      <div className="flex items-center gap-2 text-sm text-gray-600">
                        <Globe className="w-4 h-4" />
                        <span>{campaign.organizations.name}</span>
                        <span className="text-gray-400">
                          ({campaign.organizations.subdomain}.company.com)
                        </span>
                      </div>
                    )}
                    <div className="flex items-center gap-4 text-sm text-gray-600">
                      <div className="flex items-center gap-1">
                        <Calendar className="w-4 h-4" />
                        <span>Created {formatDate(campaign.created_at)}</span>
                      </div>
                      <span className="text-blue-600 font-medium">/{campaign.slug}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {campaign.status === 'published' && (
                      <Link 
                        href={`https://${campaign.organizations.subdomain}.company.com/${campaign.slug}`}
                        target="_blank"
                      >
                        <Button variant="outline" size="sm">
                          <Eye className="w-4 h-4 mr-2" />
                          View Live
                        </Button>
                      </Link>
                    )}
                    <Link href={`/admin/campaigns/${campaign.id}`}>
                      <Button variant="outline" size="sm">
                        <Edit3 className="w-4 h-4 mr-2" />
                        Edit
                      </Button>
                    </Link>
                    <Link href={`/admin/campaigns/${campaign.id}/settings`}>
                      <Button variant="outline" size="sm">
                        <Settings className="w-4 h-4" />
                      </Button>
                    </Link>
                    {campaign.status === 'draft' && (
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={() => handleDelete(campaign.id, campaign.title)}
                        className="text-red-600 hover:text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    )}
                  </div>
                </div>
              </CardHeader>
              {campaign.summary && (
                <CardContent>
                  <p className="text-gray-600 text-sm line-clamp-2">
                    {campaign.summary}
                  </p>
                </CardContent>
              )}
            </Card>
          ))}
        </div>
      )}

      {/* Pagination */}
      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-between">
          <div className="text-sm text-gray-600">
            Showing {((currentPage - 1) * pagination.limit) + 1} to {Math.min(currentPage * pagination.limit, pagination.total)} of {pagination.total} campaigns
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage(p => p - 1)}
              disabled={!pagination.hasPrev}
            >
              Previous
            </Button>
            <span className="flex items-center px-3 text-sm">
              Page {currentPage} of {pagination.totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage(p => p + 1)}
              disabled={!pagination.hasNext}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}