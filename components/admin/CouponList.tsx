'use client'

import React, { useState, useEffect } from 'react'
import { Coupon } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { 
  Plus,
  Edit3,
  Trash2,
  Search,
  Package,
  Gift,
  Clock,
  AlertCircle,
  Save,
  X,
  Eye,
  EyeOff,
  Percent,
  Tag,
  Loader2
} from 'lucide-react'

interface CouponListProps {
  campaignId: string
  onCreateCoupon?: () => void
}

interface CouponFormProps {
  campaignId: string
  coupon?: Coupon
  onSave?: (coupon: Coupon) => void
  onCancel?: () => void
}

interface PaginationInfo {
  page: number
  limit: number
  total: number
  totalPages: number
  hasNext: boolean
  hasPrev: boolean
}

export function CouponForm({ campaignId, coupon, onSave, onCancel }: CouponFormProps) {
  const [formData, setFormData] = useState({
    title: coupon?.title || '',
    description: coupon?.description || '',
    image: coupon?.image || '',
    type: coupon?.type || 'discount',
    valid_from: coupon?.valid_from ? new Date(coupon.valid_from).toISOString().slice(0, 16) : '',
    valid_until: coupon?.valid_until ? new Date(coupon.valid_until).toISOString().slice(0, 16) : '',
    inventory: coupon?.inventory?.toString() || '',
    redeem_type: coupon?.redeem_type || 'one_time',
    staff_pin: ''
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [showPin, setShowPin] = useState(false)

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }))
    setError('')
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    try {
      const payload = {
        ...formData,
        valid_from: formData.valid_from || null,
        valid_until: formData.valid_until || null,
        inventory: formData.inventory ? parseInt(formData.inventory) : null,
        ...(formData.redeem_type === 'pin' && formData.staff_pin && { staff_pin: formData.staff_pin })
      }

      const url = coupon 
        ? `/api/admin/campaigns/${campaignId}/coupons/${coupon.id}`
        : `/api/admin/campaigns/${campaignId}/coupons`
      
      const method = coupon ? 'PUT' : 'POST'
      
      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      const data = await response.json()

      if (data.success) {
        onSave?.(data.data)
      } else {
        setError(data.error || 'Failed to save coupon')
      }
    } catch (error) {
      console.error('Error saving coupon:', error)
      setError('An error occurred while saving the coupon')
    } finally {
      setLoading(false)
    }
  }

  const getCouponTypeIcon = (type: string) => {
    switch (type) {
      case 'discount': return <Percent className="w-4 h-4" />
      case 'free': return <Gift className="w-4 h-4" />
      case 'goods': return <Package className="w-4 h-4" />
      case 'lottery': return <Tag className="w-4 h-4" />
      default: return <Gift className="w-4 h-4" />
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Gift className="w-5 h-5" />
          {coupon ? 'Edit Coupon' : 'Create New Coupon'}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {/* Basic Information */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="title">Coupon Title *</Label>
              <Input
                id="title"
                value={formData.title}
                onChange={(e) => handleInputChange('title', e.target.value)}
                placeholder="Enter coupon title"
                required
              />
            </div>

            <div>
              <Label htmlFor="type">Coupon Type *</Label>
              <Select
                value={formData.type}
                onValueChange={(value) => handleInputChange('type', value)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select coupon type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="discount">
                    <div className="flex items-center gap-2">
                      <Percent className="w-4 h-4" />
                      <span>Discount</span>
                    </div>
                  </SelectItem>
                  <SelectItem value="free">
                    <div className="flex items-center gap-2">
                      <Gift className="w-4 h-4" />
                      <span>Free Item</span>
                    </div>
                  </SelectItem>
                  <SelectItem value="goods">
                    <div className="flex items-center gap-2">
                      <Package className="w-4 h-4" />
                      <span>Physical Goods</span>
                    </div>
                  </SelectItem>
                  <SelectItem value="lottery">
                    <div className="flex items-center gap-2">
                      <Tag className="w-4 h-4" />
                      <span>Lottery Ticket</span>
                    </div>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Description */}
          <div>
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              value={formData.description}
              onChange={(e) => handleInputChange('description', e.target.value)}
              placeholder="Describe the coupon offer and terms"
              rows={3}
            />
          </div>

          {/* Image URL */}
          <div>
            <Label htmlFor="image">Image URL</Label>
            <Input
              id="image"
              value={formData.image}
              onChange={(e) => handleInputChange('image', e.target.value)}
              placeholder="https://example.com/coupon-image.jpg"
            />
            <p className="text-sm text-gray-600 mt-1">
              Optional image to display with the coupon
            </p>
          </div>

          {/* Validity Period */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="valid_from">Valid From</Label>
              <Input
                id="valid_from"
                type="datetime-local"
                value={formData.valid_from}
                onChange={(e) => handleInputChange('valid_from', e.target.value)}
              />
            </div>

            <div>
              <Label htmlFor="valid_until">Valid Until</Label>
              <Input
                id="valid_until"
                type="datetime-local"
                value={formData.valid_until}
                onChange={(e) => handleInputChange('valid_until', e.target.value)}
              />
            </div>
          </div>

          {/* Inventory and Redemption Settings */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="inventory">Inventory Count</Label>
              <Input
                id="inventory"
                type="number"
                min="0"
                value={formData.inventory}
                onChange={(e) => handleInputChange('inventory', e.target.value)}
                placeholder="Leave empty for unlimited"
              />
              <p className="text-sm text-gray-600 mt-1">
                Number of times this coupon can be redeemed
              </p>
            </div>

            <div>
              <Label htmlFor="redeem_type">Redemption Type *</Label>
              <Select
                value={formData.redeem_type}
                onValueChange={(value) => handleInputChange('redeem_type', value)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select redemption type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="one_time">One-time Show</SelectItem>
                  <SelectItem value="show">Show to Staff</SelectItem>
                  <SelectItem value="pin">PIN Verification</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Staff PIN (only for pin redemption type) */}
          {formData.redeem_type === 'pin' && (
            <div>
              <Label htmlFor="staff_pin">Staff PIN</Label>
              <div className="relative">
                <Input
                  id="staff_pin"
                  type={showPin ? "text" : "password"}
                  value={formData.staff_pin}
                  onChange={(e) => handleInputChange('staff_pin', e.target.value)}
                  placeholder="Enter 4-6 digit PIN for staff verification"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="absolute right-2 top-1/2 transform -translate-y-1/2"
                  onClick={() => setShowPin(!showPin)}
                >
                  {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </Button>
              </div>
              <p className="text-sm text-gray-600 mt-1">
                PIN required for staff to verify redemption
              </p>
            </div>
          )}

          {/* Actions */}
          <div className="flex justify-end gap-4 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={onCancel}
            >
              <X className="w-4 h-4 mr-2" />
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={loading}
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4 mr-2" />
                  {coupon ? 'Update' : 'Create'} Coupon
                </>
              )}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}

export function CouponList({ campaignId, onCreateCoupon }: CouponListProps) {
  const [coupons, setCoupons] = useState<Coupon[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState<string>('all')
  const [pagination, setPagination] = useState<PaginationInfo | null>(null)
  const [currentPage, setCurrentPage] = useState(1)
  const [editingCoupon, setEditingCoupon] = useState<Coupon | null>(null)
  const [showForm, setShowForm] = useState(false)

  const fetchCoupons = async (page = 1, searchTerm = search, filterType = typeFilter) => {
    try {
      setLoading(true)
      const params = new URLSearchParams({
        page: page.toString(),
        limit: '10',
        ...(searchTerm && { search: searchTerm }),
        ...(filterType !== 'all' && { type: filterType }),
      })

      const response = await fetch(`/api/admin/campaigns/${campaignId}/coupons?${params}`)
      const data = await response.json()

      if (data.success) {
        setCoupons(data.data)
        setPagination(data.pagination)
      } else {
        console.error('Failed to fetch coupons:', data.error)
      }
    } catch (error) {
      console.error('Error fetching coupons:', error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchCoupons(currentPage)
  }, [currentPage, campaignId])

  const handleSearch = () => {
    setCurrentPage(1)
    fetchCoupons(1, search, typeFilter)
  }

  const handleTypeFilter = (type: string) => {
    setTypeFilter(type)
    setCurrentPage(1)
    fetchCoupons(1, search, type)
  }

  const handleEdit = (coupon: Coupon) => {
    setEditingCoupon(coupon)
    setShowForm(true)
  }

  const handleDelete = async (couponId: string, couponTitle: string) => {
    if (!confirm(`Are you sure you want to delete "${couponTitle}"? This action cannot be undone.`)) {
      return
    }

    try {
      const response = await fetch(`/api/admin/campaigns/${campaignId}/coupons/${couponId}`, {
        method: 'DELETE',
      })

      const data = await response.json()

      if (data.success) {
        fetchCoupons(currentPage)
      } else {
        alert(`Failed to delete coupon: ${data.error}`)
      }
    } catch (error) {
      console.error('Error deleting coupon:', error)
      alert('An error occurred while deleting the coupon')
    }
  }

  const handleSave = (savedCoupon: Coupon) => {
    setShowForm(false)
    setEditingCoupon(null)
    fetchCoupons(currentPage)
  }

  const handleCancel = () => {
    setShowForm(false)
    setEditingCoupon(null)
  }

  const getCouponTypeColor = (type: string) => {
    switch (type) {
      case 'discount': return 'bg-blue-100 text-blue-800 border-blue-200'
      case 'free': return 'bg-green-100 text-green-800 border-green-200'
      case 'goods': return 'bg-purple-100 text-purple-800 border-purple-200'
      case 'lottery': return 'bg-yellow-100 text-yellow-800 border-yellow-200'
      default: return 'bg-gray-100 text-gray-800 border-gray-200'
    }
  }

  const getCouponTypeIcon = (type: string) => {
    switch (type) {
      case 'discount': return <Percent className="w-4 h-4" />
      case 'free': return <Gift className="w-4 h-4" />
      case 'goods': return <Package className="w-4 h-4" />
      case 'lottery': return <Tag className="w-4 h-4" />
      default: return <Gift className="w-4 h-4" />
    }
  }

  const formatDate = (dateString: string | undefined) => {
    if (!dateString) return 'Not set'
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  if (showForm) {
    return (
      <CouponForm
        campaignId={campaignId}
        coupon={editingCoupon || undefined}
        onSave={handleSave}
        onCancel={handleCancel}
      />
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Coupons</h2>
          <p className="text-gray-600 mt-1">
            Manage reward coupons for your campaign
          </p>
        </div>
        <Button onClick={() => setShowForm(true)}>
          <Plus className="w-4 h-4 mr-2" />
          New Coupon
        </Button>
      </div>

      {/* Search and Filters */}
      <Card>
        <CardContent className="p-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                <Input
                  placeholder="Search coupons by title or description..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
                  className="pl-10"
                />
              </div>
            </div>
            <div className="flex gap-2">
              <Button
                variant={typeFilter === 'all' ? 'default' : 'outline'}
                onClick={() => handleTypeFilter('all')}
                size="sm"
              >
                All
              </Button>
              <Button
                variant={typeFilter === 'discount' ? 'default' : 'outline'}
                onClick={() => handleTypeFilter('discount')}
                size="sm"
              >
                Discount
              </Button>
              <Button
                variant={typeFilter === 'free' ? 'default' : 'outline'}
                onClick={() => handleTypeFilter('free')}
                size="sm"
              >
                Free
              </Button>
              <Button
                variant={typeFilter === 'goods' ? 'default' : 'outline'}
                onClick={() => handleTypeFilter('goods')}
                size="sm"
              >
                Goods
              </Button>
              <Button
                variant={typeFilter === 'lottery' ? 'default' : 'outline'}
                onClick={() => handleTypeFilter('lottery')}
                size="sm"
              >
                Lottery
              </Button>
            </div>
            <Button onClick={handleSearch}>
              Search
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Coupon List */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        </div>
      ) : coupons.length === 0 ? (
        <Card>
          <CardContent className="p-12 text-center">
            <Gift className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No coupons found</h3>
            <p className="text-gray-600 mb-6">
              {search || typeFilter !== 'all' 
                ? 'Try adjusting your search or filters' 
                : 'Get started by creating your first coupon'
              }
            </p>
            <Button onClick={() => setShowForm(true)}>
              <Plus className="w-4 h-4 mr-2" />
              Create Coupon
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6">
          {coupons.map((coupon) => (
            <Card key={coupon.id} className="hover:shadow-lg transition-shadow">
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="space-y-2">
                    <div className="flex items-center gap-3">
                      <h3 className="text-lg font-semibold">{coupon.title}</h3>
                      <Badge 
                        variant="outline" 
                        className={getCouponTypeColor(coupon.type)}
                      >
                        <div className="flex items-center gap-1">
                          {getCouponTypeIcon(coupon.type)}
                          <span className="capitalize">{coupon.type}</span>
                        </div>
                      </Badge>
                      <Badge variant="outline">
                        {coupon.redeem_type.replace('_', ' ')}
                      </Badge>
                    </div>

                    {/* Inventory Status */}
                    <div className="flex items-center gap-4 text-sm text-gray-600">
                      <div className="flex items-center gap-1">
                        <Package className="w-4 h-4" />
                        <span>
                          Inventory: {coupon.inventory === null ? 'Unlimited' : coupon.inventory}
                        </span>
                      </div>
                      
                      {/* Validity Period */}
                      <div className="flex items-center gap-1">
                        <Clock className="w-4 h-4" />
                        <span>
                          {coupon.valid_from ? formatDate(coupon.valid_from) : 'No start'} - {' '}
                          {coupon.valid_until ? formatDate(coupon.valid_until) : 'No end'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleEdit(coupon)}
                    >
                      <Edit3 className="w-4 h-4 mr-2" />
                      Edit
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleDelete(coupon.id, coupon.title)}
                      className="text-red-600 hover:text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              
              {coupon.description && (
                <CardContent>
                  <p className="text-gray-600 text-sm">
                    {coupon.description}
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
            Showing {((currentPage - 1) * pagination.limit) + 1} to {Math.min(currentPage * pagination.limit, pagination.total)} of {pagination.total} coupons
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