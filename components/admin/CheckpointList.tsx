'use client'

import React, { useState, useEffect } from 'react'
import { Checkpoint } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { 
  Search, 
  Plus, 
  Edit3, 
  Trash2,
  Volume2,
  QrCode,
  Wifi,
  MapPin,
  GripVertical,
  Filter
} from 'lucide-react'

interface CheckpointWithCampaign extends Checkpoint {
  campaigns?: {
    id: string
    title: string
    status: string
    organization_id: string
  }
}

interface CheckpointListProps {
  campaignId: string
  onCreateCheckpoint?: () => void
  onEditCheckpoint?: (checkpoint: CheckpointWithCampaign) => void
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
  data: CheckpointWithCampaign[]
  campaign?: {
    id: string
    title: string
    organization_id: string
  }
  pagination: PaginationInfo
  error?: string
}

export function CheckpointList({ 
  campaignId, 
  onCreateCheckpoint, 
  onEditCheckpoint 
}: CheckpointListProps) {
  const [checkpoints, setCheckpoints] = useState<CheckpointWithCampaign[]>([])
  const [campaign, setCampaign] = useState<{ id: string; title: string; organization_id: string } | null>(null)
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState<string>('all')
  const [categoryFilter, setCategoryFilter] = useState<string>('all')
  const [pagination, setPagination] = useState<PaginationInfo | null>(null)
  const [currentPage, setCurrentPage] = useState(1)
  const [categories, setCategories] = useState<string[]>([])

  const fetchCheckpoints = async (page = 1, searchTerm = search, type = typeFilter, category = categoryFilter) => {
    try {
      setLoading(true)
      const params = new URLSearchParams({
        page: page.toString(),
        limit: '20',
        ...(searchTerm && { search: searchTerm }),
        ...(type !== 'all' && { type }),
        ...(category !== 'all' && { category }),
      })

      const response = await fetch(`/api/admin/campaigns/${campaignId}/checkpoints?${params}`)
      const data: ApiResponse = await response.json()

      if (data.success) {
        setCheckpoints(data.data)
        setPagination(data.pagination)
        if (data.campaign) {
          setCampaign(data.campaign)
        }
        
        // Extract unique categories
        const uniqueCategories = [...new Set(
          data.data
            .map(cp => cp.category)
            .filter(Boolean)
        )] as string[]
        setCategories(uniqueCategories)
      } else {
        console.error('Failed to fetch checkpoints:', data.error)
      }
    } catch (error) {
      console.error('Error fetching checkpoints:', error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchCheckpoints(currentPage)
  }, [currentPage, campaignId])

  const handleSearch = () => {
    setCurrentPage(1)
    fetchCheckpoints(1, search, typeFilter, categoryFilter)
  }

  const handleFilterChange = (newType: string, newCategory: string) => {
    setTypeFilter(newType)
    setCategoryFilter(newCategory)
    setCurrentPage(1)
    fetchCheckpoints(1, search, newType, newCategory)
  }

  const handleDelete = async (checkpointId: string, checkpointTitle: string) => {
    if (!confirm(`Are you sure you want to delete "${checkpointTitle}"? This action cannot be undone.`)) {
      return
    }

    try {
      const response = await fetch(`/api/admin/campaigns/${campaignId}/checkpoints/${checkpointId}`, {
        method: 'DELETE',
      })

      const data = await response.json()

      if (data.success) {
        // Refresh the list
        fetchCheckpoints(currentPage)
      } else {
        alert(`Failed to delete checkpoint: ${data.error}`)
      }
    } catch (error) {
      console.error('Error deleting checkpoint:', error)
      alert('An error occurred while deleting the checkpoint')
    }
  }

  const handleReorder = async (checkpointId: string, newSortOrder: number) => {
    try {
      const response = await fetch(`/api/admin/campaigns/${campaignId}/checkpoints/${checkpointId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sort_order: newSortOrder }),
      })

      const data = await response.json()

      if (data.success) {
        // Refresh the list to show new order
        fetchCheckpoints(currentPage)
      } else {
        console.error('Failed to reorder checkpoint:', data.error)
      }
    } catch (error) {
      console.error('Error reordering checkpoint:', error)
    }
  }

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'SOUND': return <Volume2 className="w-4 h-4 text-blue-600" />
      case 'QR': return <QrCode className="w-4 h-4 text-green-600" />
      case 'NFC': return <Wifi className="w-4 h-4 text-purple-600" />
      case 'GPS': return <MapPin className="w-4 h-4 text-red-600" />
      default: return null
    }
  }

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'SOUND': return 'bg-blue-100 text-blue-800 border-blue-200'
      case 'QR': return 'bg-green-100 text-green-800 border-green-200'
      case 'NFC': return 'bg-purple-100 text-purple-800 border-purple-200'
      case 'GPS': return 'bg-red-100 text-red-800 border-red-200'
      default: return 'bg-gray-100 text-gray-800 border-gray-200'
    }
  }

  const getTypeSpecificInfo = (checkpoint: CheckpointWithCampaign) => {
    switch (checkpoint.type) {
      case 'SOUND':
        return checkpoint.meta ? `Meta: ${checkpoint.meta}` : 'No meta set'
      case 'QR':
        return checkpoint.qr_payload ? `QR: ${checkpoint.qr_payload.substring(0, 30)}...` : 'No QR payload set'
      case 'NFC':
        return checkpoint.nfc_uid ? `UID: ${checkpoint.nfc_uid}` : 'No NFC UID set'
      case 'GPS':
        return checkpoint.geo ? `${checkpoint.geo.lat}, ${checkpoint.geo.lng} (${checkpoint.geo.radiusM}m)` : 'No GPS location set'
      default:
        return ''
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">
            Checkpoints
            {campaign && <span className="text-lg text-gray-600 ml-2">- {campaign.title}</span>}
          </h2>
          <p className="text-gray-600 mt-1">
            Manage stamp collection points for your campaign
          </p>
        </div>
        {onCreateCheckpoint && (
          <Button onClick={onCreateCheckpoint}>
            <Plus className="w-4 h-4 mr-2" />
            New Checkpoint
          </Button>
        )}
      </div>

      {/* Search and Filters */}
      <Card>
        <CardContent className="p-6">
          <div className="flex flex-col lg:flex-row gap-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                <Input
                  placeholder="Search checkpoints by title or description..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
                  className="pl-10"
                />
              </div>
            </div>
            
            <div className="flex gap-2">
              <Select value={typeFilter} onValueChange={(value) => handleFilterChange(value, categoryFilter)}>
                <SelectTrigger className="w-[140px]">
                  <SelectValue placeholder="Type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Types</SelectItem>
                  <SelectItem value="SOUND">Sound</SelectItem>
                  <SelectItem value="QR">QR Code</SelectItem>
                  <SelectItem value="NFC">NFC</SelectItem>
                  <SelectItem value="GPS">GPS</SelectItem>
                </SelectContent>
              </Select>

              {categories.length > 0 && (
                <Select value={categoryFilter} onValueChange={(value) => handleFilterChange(typeFilter, value)}>
                  <SelectTrigger className="w-[140px]">
                    <SelectValue placeholder="Category" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Categories</SelectItem>
                    {categories.map((category) => (
                      <SelectItem key={category} value={category}>
                        {category}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}

              <Button onClick={handleSearch}>
                <Filter className="w-4 h-4 mr-2" />
                Filter
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Checkpoint List */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        </div>
      ) : checkpoints.length === 0 ? (
        <Card>
          <CardContent className="p-12 text-center">
            <MapPin className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No checkpoints found</h3>
            <p className="text-gray-600 mb-6">
              {search || typeFilter !== 'all' || categoryFilter !== 'all'
                ? 'Try adjusting your search or filters' 
                : 'Get started by creating your first checkpoint'
              }
            </p>
            {onCreateCheckpoint && (
              <Button onClick={onCreateCheckpoint}>
                <Plus className="w-4 h-4 mr-2" />
                Create Checkpoint
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {checkpoints.map((checkpoint, index) => (
            <Card key={checkpoint.id} className="hover:shadow-lg transition-shadow">
              <CardContent className="p-6">
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-4 flex-1">
                    {/* Drag Handle */}
                    <div className="flex flex-col items-center gap-1 mt-1">
                      <GripVertical className="w-4 h-4 text-gray-400 cursor-move" />
                      <span className="text-xs text-gray-500">#{checkpoint.sort_order}</span>
                    </div>
                    
                    {/* Checkpoint Info */}
                    <div className="flex-1 space-y-2">
                      <div className="flex items-start gap-3">
                        <div className="flex items-center gap-2">
                          {getTypeIcon(checkpoint.type)}
                          <h3 className="text-lg font-medium text-gray-900">
                            {checkpoint.title}
                          </h3>
                        </div>
                        <Badge variant="outline" className={getTypeColor(checkpoint.type)}>
                          {checkpoint.type}
                        </Badge>
                        {checkpoint.category && (
                          <Badge variant="outline" className="bg-gray-100 text-gray-700">
                            {checkpoint.category}
                          </Badge>
                        )}
                      </div>
                      
                      {checkpoint.description && (
                        <p className="text-gray-600 text-sm">
                          {checkpoint.description}
                        </p>
                      )}
                      
                      <div className="flex items-center gap-4 text-sm text-gray-500">
                        <span className="font-mono">
                          {getTypeSpecificInfo(checkpoint)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 ml-4">
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={() => onEditCheckpoint?.(checkpoint)}
                    >
                      <Edit3 className="w-4 h-4 mr-2" />
                      Edit
                    </Button>
                    
                    {checkpoint.campaigns?.status === 'draft' && (
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={() => handleDelete(checkpoint.id, checkpoint.title)}
                        className="text-red-600 hover:text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Pagination */}
      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-between">
          <div className="text-sm text-gray-600">
            Showing {((currentPage - 1) * pagination.limit) + 1} to {Math.min(currentPage * pagination.limit, pagination.total)} of {pagination.total} checkpoints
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