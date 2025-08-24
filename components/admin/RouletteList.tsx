'use client'

import React, { useState, useEffect } from 'react'
import { RouletteSet, RouletteItem, Coupon } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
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
  Shuffle,
  Target,
  Gift,
  AlertCircle,
  Save,
  X,
  ArrowLeft,
  Package,
  Loader2,
  Settings
} from 'lucide-react'

interface RouletteListProps {
  campaignId: string
}

interface RouletteSetFormProps {
  campaignId: string
  rouletteSet?: RouletteSet
  onSave?: (set: RouletteSet) => void
  onCancel?: () => void
}

interface RouletteItemFormProps {
  campaignId: string
  setId: string
  item?: RouletteItem
  onSave?: (item: RouletteItem) => void
  onCancel?: () => void
}

interface RouletteItemsProps {
  campaignId: string
  rouletteSet: RouletteSet
  onBack?: () => void
}

interface RouletteSetWithItems extends RouletteSet {
  roulette_items: RouletteItem[]
}

export function RouletteSetForm({ campaignId, rouletteSet, onSave, onCancel }: RouletteSetFormProps) {
  const [formData, setFormData] = useState({
    title: rouletteSet?.title || '',
    spins_per_user: rouletteSet?.spins_per_user?.toString() || ''
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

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
        spins_per_user: formData.spins_per_user ? parseInt(formData.spins_per_user) : null
      }

      const url = rouletteSet 
        ? `/api/admin/campaigns/${campaignId}/roulette-sets/${rouletteSet.id}`
        : `/api/admin/campaigns/${campaignId}/roulette-sets`
      
      const method = rouletteSet ? 'PUT' : 'POST'
      
      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      const data = await response.json()

      if (data.success) {
        onSave?.(data.data)
      } else {
        setError(data.error || 'Failed to save roulette set')
      }
    } catch (error) {
      console.error('Error saving roulette set:', error)
      setError('An error occurred while saving the roulette set')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Shuffle className="w-5 h-5" />
          {rouletteSet ? 'Edit Roulette Set' : 'Create New Roulette Set'}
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

          <div>
            <Label htmlFor="title">Roulette Set Title *</Label>
            <Input
              id="title"
              value={formData.title}
              onChange={(e) => handleInputChange('title', e.target.value)}
              placeholder="Enter roulette set title"
              required
            />
            <p className="text-sm text-gray-600 mt-1">
              A descriptive name for this set of roulette prizes
            </p>
          </div>

          <div>
            <Label htmlFor="spins_per_user">Spins Per User</Label>
            <Input
              id="spins_per_user"
              type="number"
              min="1"
              value={formData.spins_per_user}
              onChange={(e) => handleInputChange('spins_per_user', e.target.value)}
              placeholder="Leave empty for unlimited"
            />
            <p className="text-sm text-gray-600 mt-1">
              Maximum number of spins each user can make (optional)
            </p>
          </div>

          <div className="flex justify-end gap-4 pt-4">
            <Button type="button" variant="outline" onClick={onCancel}>
              <X className="w-4 h-4 mr-2" />
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4 mr-2" />
                  {rouletteSet ? 'Update' : 'Create'} Set
                </>
              )}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}

export function RouletteItemForm({ campaignId, setId, item, onSave, onCancel }: RouletteItemFormProps) {
  const [formData, setFormData] = useState({
    title: item?.title || '',
    image: item?.image || '',
    weight: item?.weight?.toString() || '1',
    inventory: item?.inventory?.toString() || '',
    coupon_id: item?.coupon_id || ''
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [coupons, setCoupons] = useState<Coupon[]>([])

  // Fetch available coupons
  useEffect(() => {
    const fetchCoupons = async () => {
      try {
        const response = await fetch(`/api/admin/campaigns/${campaignId}/coupons`)
        const data = await response.json()
        if (data.success) {
          setCoupons(data.data)
        }
      } catch (error) {
        console.error('Error fetching coupons:', error)
      }
    }
    fetchCoupons()
  }, [campaignId])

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
        weight: parseInt(formData.weight) || 1,
        inventory: formData.inventory ? parseInt(formData.inventory) : null,
        coupon_id: formData.coupon_id || null
      }

      const url = item 
        ? `/api/admin/campaigns/${campaignId}/roulette-sets/${setId}/items/${item.id}`
        : `/api/admin/campaigns/${campaignId}/roulette-sets/${setId}/items`
      
      const method = item ? 'PUT' : 'POST'
      
      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      const data = await response.json()

      if (data.success) {
        onSave?.(data.data)
      } else {
        setError(data.error || 'Failed to save roulette item')
      }
    } catch (error) {
      console.error('Error saving roulette item:', error)
      setError('An error occurred while saving the roulette item')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Gift className="w-5 h-5" />
          {item ? 'Edit Roulette Item' : 'Add New Roulette Item'}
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

          <div>
            <Label htmlFor="title">Item Title *</Label>
            <Input
              id="title"
              value={formData.title}
              onChange={(e) => handleInputChange('title', e.target.value)}
              placeholder="Enter item title"
              required
            />
          </div>

          <div>
            <Label htmlFor="image">Image URL</Label>
            <Input
              id="image"
              value={formData.image}
              onChange={(e) => handleInputChange('image', e.target.value)}
              placeholder="https://example.com/item-image.jpg"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="weight">Weight *</Label>
              <Input
                id="weight"
                type="number"
                min="1"
                value={formData.weight}
                onChange={(e) => handleInputChange('weight', e.target.value)}
                required
              />
              <p className="text-sm text-gray-600 mt-1">
                Higher weight = more likely to be selected
              </p>
            </div>

            <div>
              <Label htmlFor="inventory">Inventory</Label>
              <Input
                id="inventory"
                type="number"
                min="0"
                value={formData.inventory}
                onChange={(e) => handleInputChange('inventory', e.target.value)}
                placeholder="Leave empty for unlimited"
              />
            </div>
          </div>

          <div>
            <Label htmlFor="coupon_id">Linked Coupon (Optional)</Label>
            <Select
              value={formData.coupon_id}
              onValueChange={(value) => handleInputChange('coupon_id', value)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select a coupon (optional)" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">No Coupon</SelectItem>
                {coupons.map((coupon) => (
                  <SelectItem key={coupon.id} value={coupon.id}>
                    {coupon.title} ({coupon.type})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-sm text-gray-600 mt-1">
              Link this item to a coupon for automatic reward distribution
            </p>
          </div>

          <div className="flex justify-end gap-4 pt-4">
            <Button type="button" variant="outline" onClick={onCancel}>
              <X className="w-4 h-4 mr-2" />
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4 mr-2" />
                  {item ? 'Update' : 'Add'} Item
                </>
              )}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}

export function RouletteItems({ campaignId, rouletteSet, onBack }: RouletteItemsProps) {
  const [items, setItems] = useState<RouletteItem[]>([])
  const [loading, setLoading] = useState(true)
  const [editingItem, setEditingItem] = useState<RouletteItem | null>(null)
  const [showForm, setShowForm] = useState(false)

  const fetchItems = async () => {
    try {
      setLoading(true)
      const response = await fetch(`/api/admin/campaigns/${campaignId}/roulette-sets/${rouletteSet.id}/items`)
      const data = await response.json()

      if (data.success) {
        setItems(data.data)
      } else {
        console.error('Failed to fetch roulette items:', data.error)
      }
    } catch (error) {
      console.error('Error fetching roulette items:', error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchItems()
  }, [campaignId, rouletteSet.id])

  const handleEdit = (item: RouletteItem) => {
    setEditingItem(item)
    setShowForm(true)
  }

  const handleDelete = async (itemId: string, itemTitle: string) => {
    if (!confirm(`Are you sure you want to delete "${itemTitle}"? This action cannot be undone.`)) {
      return
    }

    try {
      const response = await fetch(`/api/admin/campaigns/${campaignId}/roulette-sets/${rouletteSet.id}/items/${itemId}`, {
        method: 'DELETE',
      })

      const data = await response.json()

      if (data.success) {
        fetchItems()
      } else {
        alert(`Failed to delete item: ${data.error}`)
      }
    } catch (error) {
      console.error('Error deleting item:', error)
      alert('An error occurred while deleting the item')
    }
  }

  const handleSave = () => {
    setShowForm(false)
    setEditingItem(null)
    fetchItems()
  }

  const handleCancel = () => {
    setShowForm(false)
    setEditingItem(null)
  }

  const getTotalWeight = () => {
    return items.reduce((sum, item) => sum + item.weight, 0)
  }

  const getWinProbability = (weight: number) => {
    const total = getTotalWeight()
    return total > 0 ? ((weight / total) * 100).toFixed(1) : '0'
  }

  if (showForm) {
    return (
      <RouletteItemForm
        campaignId={campaignId}
        setId={rouletteSet.id}
        item={editingItem || undefined}
        onSave={handleSave}
        onCancel={handleCancel}
      />
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="outline" onClick={onBack}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Sets
          </Button>
          <div>
            <h2 className="text-2xl font-bold text-gray-900">{rouletteSet.title}</h2>
            <p className="text-gray-600 mt-1">
              Manage roulette items and their weights
            </p>
          </div>
        </div>
        <Button onClick={() => setShowForm(true)}>
          <Plus className="w-4 h-4 mr-2" />
          Add Item
        </Button>
      </div>

      {/* Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <Package className="w-5 h-5 text-blue-600" />
              <div>
                <p className="text-sm text-gray-600">Total Items</p>
                <p className="text-2xl font-bold">{items.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <Target className="w-5 h-5 text-green-600" />
              <div>
                <p className="text-sm text-gray-600">Total Weight</p>
                <p className="text-2xl font-bold">{getTotalWeight()}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <Shuffle className="w-5 h-5 text-purple-600" />
              <div>
                <p className="text-sm text-gray-600">Spins Per User</p>
                <p className="text-2xl font-bold">
                  {rouletteSet.spins_per_user || 'Unlimited'}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Items List */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        </div>
      ) : items.length === 0 ? (
        <Card>
          <CardContent className="p-12 text-center">
            <Gift className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No items yet</h3>
            <p className="text-gray-600 mb-6">
              Add items to this roulette set to define what users can win
            </p>
            <Button onClick={() => setShowForm(true)}>
              <Plus className="w-4 h-4 mr-2" />
              Add First Item
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {items.map((item) => (
            <Card key={item.id} className="hover:shadow-lg transition-shadow">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    {item.image && (
                      <img 
                        src={item.image} 
                        alt={item.title}
                        className="w-12 h-12 object-cover rounded"
                      />
                    )}
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="font-semibold">{item.title}</h3>
                        {item.coupons && (
                          <Badge variant="outline" className="text-xs">
                            Coupon: {item.coupons.title}
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-4 text-sm text-gray-600">
                        <span>Weight: {item.weight}</span>
                        <span>Win Rate: {getWinProbability(item.weight)}%</span>
                        <span>
                          Inventory: {item.inventory === null ? 'Unlimited' : item.inventory}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleEdit(item)}
                    >
                      <Edit3 className="w-4 h-4 mr-2" />
                      Edit
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleDelete(item.id, item.title)}
                      className="text-red-600 hover:text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}

export function RouletteList({ campaignId }: RouletteListProps) {
  const [rouletteSets, setRouletteSets] = useState<RouletteSetWithItems[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [editingSet, setEditingSet] = useState<RouletteSet | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [selectedSet, setSelectedSet] = useState<RouletteSet | null>(null)

  const fetchRouletteSets = async (searchTerm = search) => {
    try {
      setLoading(true)
      const params = new URLSearchParams({
        ...(searchTerm && { search: searchTerm }),
      })

      const response = await fetch(`/api/admin/campaigns/${campaignId}/roulette-sets?${params}`)
      const data = await response.json()

      if (data.success) {
        setRouletteSets(data.data)
      } else {
        console.error('Failed to fetch roulette sets:', data.error)
      }
    } catch (error) {
      console.error('Error fetching roulette sets:', error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchRouletteSets()
  }, [campaignId])

  const handleSearch = () => {
    fetchRouletteSets(search)
  }

  const handleEdit = (set: RouletteSet) => {
    setEditingSet(set)
    setShowForm(true)
  }

  const handleManageItems = (set: RouletteSet) => {
    setSelectedSet(set)
  }

  const handleDelete = async (setId: string, setTitle: string) => {
    if (!confirm(`Are you sure you want to delete "${setTitle}"? This will also delete all items in this set.`)) {
      return
    }

    try {
      const response = await fetch(`/api/admin/campaigns/${campaignId}/roulette-sets/${setId}`, {
        method: 'DELETE',
      })

      const data = await response.json()

      if (data.success) {
        fetchRouletteSets()
      } else {
        alert(`Failed to delete roulette set: ${data.error}`)
      }
    } catch (error) {
      console.error('Error deleting roulette set:', error)
      alert('An error occurred while deleting the roulette set')
    }
  }

  const handleSave = () => {
    setShowForm(false)
    setEditingSet(null)
    fetchRouletteSets()
  }

  const handleCancel = () => {
    setShowForm(false)
    setEditingSet(null)
  }

  if (selectedSet) {
    return (
      <RouletteItems
        campaignId={campaignId}
        rouletteSet={selectedSet}
        onBack={() => setSelectedSet(null)}
      />
    )
  }

  if (showForm) {
    return (
      <RouletteSetForm
        campaignId={campaignId}
        rouletteSet={editingSet || undefined}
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
          <h2 className="text-2xl font-bold text-gray-900">Roulette Sets</h2>
          <p className="text-gray-600 mt-1">
            Manage roulette wheels and their prizes
          </p>
        </div>
        <Button onClick={() => setShowForm(true)}>
          <Plus className="w-4 h-4 mr-2" />
          New Roulette Set
        </Button>
      </div>

      {/* Search */}
      <Card>
        <CardContent className="p-6">
          <div className="flex gap-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                <Input
                  placeholder="Search roulette sets..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
                  className="pl-10"
                />
              </div>
            </div>
            <Button onClick={handleSearch}>
              Search
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Roulette Sets List */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        </div>
      ) : rouletteSets.length === 0 ? (
        <Card>
          <CardContent className="p-12 text-center">
            <Shuffle className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No roulette sets found</h3>
            <p className="text-gray-600 mb-6">
              {search 
                ? 'Try adjusting your search terms' 
                : 'Get started by creating your first roulette set'
              }
            </p>
            <Button onClick={() => setShowForm(true)}>
              <Plus className="w-4 h-4 mr-2" />
              Create Roulette Set
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6">
          {rouletteSets.map((set) => (
            <Card key={set.id} className="hover:shadow-lg transition-shadow">
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="space-y-2">
                    <div className="flex items-center gap-3">
                      <h3 className="text-lg font-semibold">{set.title}</h3>
                      <Badge variant="outline">
                        {set.roulette_items?.length || 0} items
                      </Badge>
                      {set.spins_per_user && (
                        <Badge variant="outline">
                          {set.spins_per_user} spins/user
                        </Badge>
                      )}
                    </div>

                    <div className="flex items-center gap-4 text-sm text-gray-600">
                      <span>
                        Total Weight: {set.roulette_items?.reduce((sum, item) => sum + item.weight, 0) || 0}
                      </span>
                      <span>
                        Created: {new Date(set.created_at).toLocaleDateString()}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleManageItems(set)}
                    >
                      <Settings className="w-4 h-4 mr-2" />
                      Manage Items
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleEdit(set)}
                    >
                      <Edit3 className="w-4 h-4 mr-2" />
                      Edit
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleDelete(set.id, set.title)}
                      className="text-red-600 hover:text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}