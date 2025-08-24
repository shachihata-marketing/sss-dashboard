'use client'

import React, { useState, useEffect } from 'react'
import { Checkpoint } from '@/lib/types'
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
  GripVertical,
  ArrowUp,
  ArrowDown,
  Tags,
  List,
  Save,
  AlertCircle,
  Info,
  Plus,
  X
} from 'lucide-react'

interface CheckpointSortingProps {
  campaignId: string
  checkpoints: Checkpoint[]
  onCheckpointsUpdate?: (checkpoints: Checkpoint[]) => void
}

interface CategoryStats {
  [category: string]: number
}

export function CheckpointSorting({ 
  campaignId, 
  checkpoints, 
  onCheckpointsUpdate 
}: CheckpointSortingProps) {
  const [localCheckpoints, setLocalCheckpoints] = useState<Checkpoint[]>(checkpoints)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [newCategory, setNewCategory] = useState('')
  const [selectedCheckpoints, setSelectedCheckpoints] = useState<string[]>([])
  const [bulkCategory, setBulkCategory] = useState('')
  
  // Update local state when props change
  useEffect(() => {
    setLocalCheckpoints(checkpoints)
  }, [checkpoints])

  // Get category statistics
  const getCategoryStats = (): CategoryStats => {
    const stats: CategoryStats = {}
    localCheckpoints.forEach(checkpoint => {
      const category = checkpoint.category || 'Uncategorized'
      stats[category] = (stats[category] || 0) + 1
    })
    return stats
  }

  // Get unique categories
  const getCategories = (): string[] => {
    const categories = new Set<string>()
    localCheckpoints.forEach(checkpoint => {
      if (checkpoint.category) {
        categories.add(checkpoint.category)
      }
    })
    return Array.from(categories).sort()
  }

  // Handle drag and drop reordering
  const handleReorder = async (checkpointId: string, direction: 'up' | 'down') => {
    const currentIndex = localCheckpoints.findIndex(cp => cp.id === checkpointId)
    if (currentIndex === -1) return

    const newIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1
    if (newIndex < 0 || newIndex >= localCheckpoints.length) return

    // Create new array with reordered checkpoints
    const newCheckpoints = [...localCheckpoints]
    const [movedCheckpoint] = newCheckpoints.splice(currentIndex, 1)
    newCheckpoints.splice(newIndex, 0, movedCheckpoint)

    // Update sort_order values
    const updatedCheckpoints = newCheckpoints.map((cp, index) => ({
      ...cp,
      sort_order: (index + 1) * 10
    }))

    setLocalCheckpoints(updatedCheckpoints)

    // Update on server
    try {
      const response = await fetch(`/api/admin/campaigns/${campaignId}/checkpoints/${checkpointId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sort_order: updatedCheckpoints[newIndex].sort_order }),
      })

      if (!response.ok) {
        // Revert on error
        setLocalCheckpoints(checkpoints)
        throw new Error('Failed to update order')
      }

      onCheckpointsUpdate?.(updatedCheckpoints)
    } catch (error) {
      console.error('Error reordering checkpoint:', error)
      setError('Failed to update checkpoint order')
      setLocalCheckpoints(checkpoints)
    }
  }

  // Handle category assignment
  const handleCategoryChange = async (checkpointId: string, category: string) => {
    setLoading(true)
    setError('')

    try {
      const response = await fetch(`/api/admin/campaigns/${campaignId}/checkpoints/${checkpointId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category: category || undefined }),
      })

      const data = await response.json()

      if (data.success) {
        // Update local state
        const updatedCheckpoints = localCheckpoints.map(cp =>
          cp.id === checkpointId ? { ...cp, category: category || undefined } : cp
        )
        setLocalCheckpoints(updatedCheckpoints)
        onCheckpointsUpdate?.(updatedCheckpoints)
      } else {
        setError(data.error || 'Failed to update category')
      }
    } catch (error) {
      console.error('Error updating category:', error)
      setError('An error occurred while updating the category')
    } finally {
      setLoading(false)
    }
  }

  // Handle bulk category assignment
  const handleBulkCategoryAssignment = async () => {
    if (!bulkCategory || selectedCheckpoints.length === 0) return

    setLoading(true)
    setError('')

    try {
      // Update all selected checkpoints
      const updatePromises = selectedCheckpoints.map(checkpointId =>
        fetch(`/api/admin/campaigns/${campaignId}/checkpoints/${checkpointId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ category: bulkCategory }),
        })
      )

      const responses = await Promise.all(updatePromises)
      const allSuccessful = responses.every(response => response.ok)

      if (allSuccessful) {
        // Update local state
        const updatedCheckpoints = localCheckpoints.map(cp =>
          selectedCheckpoints.includes(cp.id) ? { ...cp, category: bulkCategory } : cp
        )
        setLocalCheckpoints(updatedCheckpoints)
        onCheckpointsUpdate?.(updatedCheckpoints)
        setSelectedCheckpoints([])
        setBulkCategory('')
      } else {
        setError('Some checkpoints failed to update')
      }
    } catch (error) {
      console.error('Error in bulk update:', error)
      setError('An error occurred during bulk update')
    } finally {
      setLoading(false)
    }
  }

  // Add new category
  const handleAddCategory = () => {
    if (!newCategory.trim()) return
    
    // Add to first selected checkpoint or show as option
    if (selectedCheckpoints.length > 0) {
      setBulkCategory(newCategory.trim())
    }
    setNewCategory('')
  }

  const categoryStats = getCategoryStats()
  const categories = getCategories()

  return (
    <div className="space-y-6">
      {/* Error Alert */}
      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Category Management */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Tags className="w-5 h-5" />
            Category Management
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Category Statistics */}
          <div>
            <h4 className="font-medium mb-2">Category Distribution</h4>
            <div className="flex flex-wrap gap-2">
              {Object.entries(categoryStats).map(([category, count]) => (
                <Badge key={category} variant="outline" className="px-3 py-1">
                  {category} ({count})
                </Badge>
              ))}
            </div>
          </div>

          {/* Add New Category */}
          <div className="flex gap-2">
            <div className="flex-1">
              <Label htmlFor="new-category">Add New Category</Label>
              <Input
                id="new-category"
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                placeholder="Enter category name (e.g., 'indoor', 'outdoor')"
                onKeyPress={(e) => e.key === 'Enter' && handleAddCategory()}
              />
            </div>
            <Button 
              onClick={handleAddCategory}
              disabled={!newCategory.trim()}
              className="mt-6"
            >
              <Plus className="w-4 h-4 mr-2" />
              Add
            </Button>
          </div>

          {/* Bulk Category Assignment */}
          {selectedCheckpoints.length > 0 && (
            <div className="border-t pt-4">
              <h4 className="font-medium mb-2">
                Bulk Category Assignment ({selectedCheckpoints.length} selected)
              </h4>
              <div className="flex gap-2">
                <Select value={bulkCategory} onValueChange={setBulkCategory}>
                  <SelectTrigger className="flex-1">
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">No Category</SelectItem>
                    {categories.map((category) => (
                      <SelectItem key={category} value={category}>
                        {category}
                      </SelectItem>
                    ))}
                    {newCategory.trim() && !categories.includes(newCategory.trim()) && (
                      <SelectItem value={newCategory.trim()}>
                        {newCategory.trim()} (new)
                      </SelectItem>
                    )}
                  </SelectContent>
                </Select>
                <Button 
                  onClick={handleBulkCategoryAssignment}
                  disabled={!bulkCategory || loading}
                >
                  <Save className="w-4 h-4 mr-2" />
                  Apply
                </Button>
                <Button 
                  variant="outline"
                  onClick={() => setSelectedCheckpoints([])}
                >
                  <X className="w-4 h-4 mr-2" />
                  Clear
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Checkpoint Sorting */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <List className="w-5 h-5" />
            Checkpoint Order & Categories
          </CardTitle>
        </CardHeader>
        <CardContent>
          {localCheckpoints.length === 0 ? (
            <Alert>
              <Info className="h-4 w-4" />
              <AlertDescription>
                No checkpoints to sort. Create some checkpoints first.
              </AlertDescription>
            </Alert>
          ) : (
            <div className="space-y-2">
              {localCheckpoints.map((checkpoint, index) => (
                <div
                  key={checkpoint.id}
                  className={`border rounded-lg p-4 ${
                    selectedCheckpoints.includes(checkpoint.id) 
                      ? 'border-blue-500 bg-blue-50' 
                      : 'border-gray-200'
                  }`}
                >
                  <div className="flex items-center gap-4">
                    {/* Selection Checkbox */}
                    <input
                      type="checkbox"
                      checked={selectedCheckpoints.includes(checkpoint.id)}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedCheckpoints(prev => [...prev, checkpoint.id])
                        } else {
                          setSelectedCheckpoints(prev => prev.filter(id => id !== checkpoint.id))
                        }
                      }}
                      className="w-4 h-4"
                    />

                    {/* Drag Handle & Order */}
                    <div className="flex flex-col items-center gap-1">
                      <GripVertical className="w-4 h-4 text-gray-400 cursor-move" />
                      <span className="text-xs text-gray-500">#{index + 1}</span>
                    </div>

                    {/* Checkpoint Info */}
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <h4 className="font-medium">{checkpoint.title}</h4>
                        <Badge variant="outline" className="text-xs">
                          {checkpoint.type}
                        </Badge>
                        {checkpoint.category && (
                          <Badge variant="outline" className="text-xs bg-blue-100 text-blue-800">
                            {checkpoint.category}
                          </Badge>
                        )}
                      </div>
                      <p className="text-sm text-gray-600 line-clamp-1">
                        {checkpoint.description || 'No description'}
                      </p>
                    </div>

                    {/* Category Assignment */}
                    <div className="w-48">
                      <Select
                        value={checkpoint.category || ''}
                        onValueChange={(value) => handleCategoryChange(checkpoint.id, value)}
                        disabled={loading}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="No category" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="">No Category</SelectItem>
                          {categories.map((category) => (
                            <SelectItem key={category} value={category}>
                              {category}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Reorder Controls */}
                    <div className="flex flex-col gap-1">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleReorder(checkpoint.id, 'up')}
                        disabled={index === 0 || loading}
                        className="p-1 h-auto"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleReorder(checkpoint.id, 'down')}
                        disabled={index === localCheckpoints.length - 1 || loading}
                        className="p-1 h-auto"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Usage Guidelines */}
      <Card>
        <CardHeader>
          <CardTitle>Organization Guidelines</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="flex items-start gap-3">
            <Tags className="w-4 h-4 text-blue-600 mt-0.5 flex-shrink-0" />
            <div>
              <p className="font-medium">Categories</p>
              <p className="text-gray-600">Group checkpoints by location, difficulty, or theme. Used in completion policies.</p>
            </div>
          </div>
          
          <div className="flex items-start gap-3">
            <List className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
            <div>
              <p className="font-medium">Order</p>
              <p className="text-gray-600">Determines display order in the mobile app. Consider user journey and logical flow.</p>
            </div>
          </div>
          
          <div className="flex items-start gap-3">
            <Info className="w-4 h-4 text-yellow-600 mt-0.5 flex-shrink-0" />
            <div>
              <p className="font-medium">Best Practices</p>
              <p className="text-gray-600">Use clear category names, maintain logical ordering, and test the user experience flow.</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}