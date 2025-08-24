'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { BuilderBlock, Page } from '@/lib/types'
import { PageBuilder } from '../builder/PageBuilder'
import { PageRenderer } from './PageRenderer'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { 
  Save, 
  Eye, 
  FileText, 
  Settings, 
  AlertCircle, 
  CheckCircle,
  ExternalLink,
  Clock
} from 'lucide-react'

interface PageManagerProps {
  organizationId: string
  campaignId?: string
  pageId?: string
  onPageSaved?: (page: Page) => void
  onClose?: () => void
}

interface PageSettings {
  title: string
  slug: string
  status: 'draft' | 'published'
}

export function PageManager({
  organizationId,
  campaignId,
  pageId,
  onPageSaved,
  onClose
}: PageManagerProps) {
  const [page, setPage] = useState<Page | null>(null)
  const [blocks, setBlocks] = useState<BuilderBlock[]>([])
  const [settings, setSettings] = useState<PageSettings>({
    title: 'New Page',
    slug: 'new-page',
    status: 'draft'
  })
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [lastSaved, setLastSaved] = useState<Date | null>(null)
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false)
  const [showPreview, setShowPreview] = useState(false)
  const [showSettings, setShowSettings] = useState(false)

  // Load existing page if pageId is provided
  useEffect(() => {
    if (pageId) {
      loadPage(pageId)
    }
  }, [pageId])

  // Track unsaved changes
  useEffect(() => {
    if (page) {
      const currentBlocks = JSON.stringify(blocks)
      const savedBlocks = JSON.stringify(page.builder || [])
      const currentSettings = JSON.stringify(settings)
      const savedSettings = JSON.stringify({
        title: page.title,
        slug: page.slug,
        status: page.status
      })
      
      setHasUnsavedChanges(
        currentBlocks !== savedBlocks || currentSettings !== savedSettings
      )
    } else {
      setHasUnsavedChanges(blocks.length > 0 || settings.title !== 'New Page')
    }
  }, [blocks, settings, page])

  const loadPage = async (id: string) => {
    setLoading(true)
    setError(null)

    try {
      const response = await fetch(`/api/admin/pages/${id}`)
      const result = await response.json()

      if (!result.success) {
        throw new Error(result.error)
      }

      const loadedPage = result.data
      setPage(loadedPage)
      setBlocks(loadedPage.builder || [])
      setSettings({
        title: loadedPage.title,
        slug: loadedPage.slug,
        status: loadedPage.status
      })
      setLastSaved(new Date(loadedPage.updated_at))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load page')
    } finally {
      setLoading(false)
    }
  }

  const savePage = useCallback(async (publish = false) => {
    setSaving(true)
    setError(null)

    try {
      const saveData = {
        organization_id: organizationId,
        campaign_id: campaignId || null,
        title: settings.title,
        slug: settings.slug,
        builder: blocks,
        status: publish ? 'published' : settings.status
      }

      const url = page ? `/api/admin/pages/${page.id}` : '/api/admin/pages'
      const method = page ? 'PUT' : 'POST'

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(saveData)
      })

      const result = await response.json()

      if (!result.success) {
        throw new Error(result.error)
      }

      const savedPage = result.data
      setPage(savedPage)
      setSettings({
        title: savedPage.title,
        slug: savedPage.slug,
        status: savedPage.status
      })
      setLastSaved(new Date(savedPage.updated_at))
      setHasUnsavedChanges(false)

      if (onPageSaved) {
        onPageSaved(savedPage)
      }

      return savedPage
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save page')
      throw err
    } finally {
      setSaving(false)
    }
  }, [organizationId, campaignId, page, settings, blocks, onPageSaved])

  const handleSave = () => {
    savePage()
  }

  const handlePublish = async () => {
    try {
      await savePage(true)
    } catch (err) {
      // Error is already handled in savePage
    }
  }

  const handlePreview = () => {
    setShowPreview(true)
  }

  const generateSlug = (title: string) => {
    return title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
  }

  const handleTitleChange = (title: string) => {
    setSettings(prev => ({
      ...prev,
      title,
      // Auto-generate slug if it hasn't been manually changed
      slug: prev.slug === generateSlug(prev.title) ? generateSlug(title) : prev.slug
    }))
  }

  const isPublished = page?.status === 'published'
  const canPublish = settings.title.trim() && settings.slug.trim() && blocks.length > 0

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-2"></div>
          <p className="text-gray-600">Loading page...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="h-screen flex flex-col">
      {/* Header */}
      <div className="bg-white border-b shadow-sm">
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center space-x-4">
            <h1 className="text-xl font-semibold text-gray-900">
              {settings.title}
            </h1>
            
            {isPublished && (
              <Badge className="bg-green-100 text-green-800">
                Published
              </Badge>
            )}

            {hasUnsavedChanges && (
              <Badge variant="outline" className="text-orange-600 border-orange-200">
                <Clock className="w-3 h-3 mr-1" />
                Unsaved Changes
              </Badge>
            )}

            {lastSaved && !hasUnsavedChanges && (
              <span className="text-sm text-gray-500 flex items-center">
                <CheckCircle className="w-4 h-4 mr-1 text-green-600" />
                Saved {lastSaved.toLocaleTimeString()}
              </span>
            )}
          </div>

          <div className="flex items-center space-x-2">
            <Button
              variant="outline"
              onClick={() => setShowSettings(true)}
              className="flex items-center gap-2"
            >
              <Settings className="w-4 h-4" />
              Settings
            </Button>
            
            <Button
              variant="outline"
              onClick={handlePreview}
              className="flex items-center gap-2"
            >
              <Eye className="w-4 h-4" />
              Preview
            </Button>

            <Button
              onClick={handleSave}
              disabled={saving || !hasUnsavedChanges}
              className="flex items-center gap-2"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Saving...' : 'Save Draft'}
            </Button>

            {!isPublished && (
              <Button
                onClick={handlePublish}
                disabled={saving || !canPublish}
                className="bg-green-600 hover:bg-green-700 flex items-center gap-2"
              >
                <ExternalLink className="w-4 h-4" />
                Publish
              </Button>
            )}

            {onClose && (
              <Button variant="ghost" onClick={onClose}>
                Close
              </Button>
            )}
          </div>
        </div>

        {error && (
          <div className="px-4 pb-3">
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          </div>
        )}
      </div>

      {/* Page Builder */}
      <div className="flex-1">
        <PageBuilder
          initialBlocks={blocks}
          onSave={(newBlocks) => {
            setBlocks(newBlocks)
            savePage()
          }}
          onPreview={handlePreview}
          pageTitle={settings.title}
          organizationId={organizationId}
          campaignId={campaignId}
          isLoading={saving}
        />
      </div>

      {/* Preview Dialog */}
      <Dialog open={showPreview} onOpenChange={setShowPreview}>
        <DialogContent className="max-w-6xl w-full h-[90vh]">
          <DialogHeader>
            <DialogTitle>Page Preview - {settings.title}</DialogTitle>
          </DialogHeader>
          <div className="flex-1 overflow-auto">
            <PageRenderer
              page={{
                id: page?.id || '',
                organization_id: organizationId,
                campaign_id: campaignId || null,
                title: settings.title,
                slug: settings.slug,
                builder: blocks,
                status: settings.status,
                created_at: page?.created_at || new Date().toISOString(),
                updated_at: page?.updated_at || new Date().toISOString()
              }}
              isPreview={true}
            />
          </div>
        </DialogContent>
      </Dialog>

      {/* Settings Dialog */}
      <Dialog open={showSettings} onOpenChange={setShowSettings}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Page Settings</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="page-title">Page Title</Label>
              <Input
                id="page-title"
                value={settings.title}
                onChange={(e) => handleTitleChange(e.target.value)}
                placeholder="Enter page title"
              />
            </div>

            <div>
              <Label htmlFor="page-slug">URL Slug</Label>
              <Input
                id="page-slug"
                value={settings.slug}
                onChange={(e) => setSettings(prev => ({ ...prev, slug: e.target.value }))}
                placeholder="page-url-slug"
              />
              <p className="text-sm text-gray-600 mt-1">
                This will be the URL: /{settings.slug}
              </p>
            </div>

            <div>
              <Label htmlFor="page-status">Status</Label>
              <Select
                value={settings.status}
                onValueChange={(value: 'draft' | 'published') => 
                  setSettings(prev => ({ ...prev, status: value }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="draft">Draft</SelectItem>
                  <SelectItem value="published">Published</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex justify-end space-x-2">
              <Button variant="outline" onClick={() => setShowSettings(false)}>
                Cancel
              </Button>
              <Button onClick={() => setShowSettings(false)}>
                Save Settings
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}