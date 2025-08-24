'use client'

import React, { useState, useCallback } from 'react'
import { BuilderBlock } from '@/lib/types'
import { DragDropProvider } from './DragDropContext'
import { BlockPalette, QuickAddToolbar } from './BlockPalette'
import { BuilderCanvas } from './BuilderCanvas'
import { PropertyPanel } from './PropertyPanel'
import { createDefaultBlock } from './blocks'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { 
  Eye, 
  Save, 
  Undo, 
  Redo, 
  Smartphone, 
  Tablet, 
  Monitor,
  Settings
} from 'lucide-react'

interface PageBuilderProps {
  initialBlocks?: BuilderBlock[]
  onSave?: (blocks: BuilderBlock[]) => void
  onPreview?: (blocks: BuilderBlock[]) => void
  pageTitle?: string
  organizationId: string
  campaignId?: string
  isLoading?: boolean
}

export function PageBuilder({
  initialBlocks = [],
  onSave,
  onPreview,
  pageTitle = "Page Builder",
  organizationId,
  campaignId,
  isLoading = false
}: PageBuilderProps) {
  const [blocks, setBlocks] = useState<BuilderBlock[]>(initialBlocks)
  const [selectedBlockId, setSelectedBlockId] = useState<string>()
  const [history, setHistory] = useState<BuilderBlock[][]>([initialBlocks])
  const [historyIndex, setHistoryIndex] = useState(0)
  const [viewportMode, setViewportMode] = useState<'desktop' | 'tablet' | 'mobile'>('desktop')
  const [showPropertyPanel, setShowPropertyPanel] = useState(false)

  // History management
  const pushToHistory = useCallback((newBlocks: BuilderBlock[]) => {
    const newHistory = history.slice(0, historyIndex + 1)
    newHistory.push(newBlocks)
    setHistory(newHistory)
    setHistoryIndex(newHistory.length - 1)
  }, [history, historyIndex])

  const handleBlocksChange = useCallback((newBlocks: BuilderBlock[]) => {
    setBlocks(newBlocks)
    pushToHistory(newBlocks)
  }, [pushToHistory])

  const handleAddBlock = useCallback((blockType: BuilderBlock['type']) => {
    const newBlock = createDefaultBlock(blockType)
    const newBlocks = [...blocks, newBlock]
    handleBlocksChange(newBlocks)
    setSelectedBlockId(newBlock.id)
  }, [blocks, handleBlocksChange])

  const handleBlockSelect = useCallback((blockId: string) => {
    setSelectedBlockId(blockId)
    setShowPropertyPanel(true)
  }, [])

  const handleBlockDelete = useCallback((blockId: string) => {
    const newBlocks = blocks.filter(block => block.id !== blockId)
    handleBlocksChange(newBlocks)
    if (selectedBlockId === blockId) {
      setSelectedBlockId(undefined)
      setShowPropertyPanel(false)
    }
  }, [blocks, selectedBlockId, handleBlocksChange])

  const handleBlockMove = useCallback((blockId: string, direction: 'up' | 'down') => {
    // This is handled by the canvas component
    console.log(`Moving block ${blockId} ${direction}`)
  }, [])

  const handleBlockUpdate = useCallback((updatedBlock: BuilderBlock) => {
    const newBlocks = blocks.map(block => 
      block.id === updatedBlock.id ? updatedBlock : block
    )
    handleBlocksChange(newBlocks)
  }, [blocks, handleBlocksChange])

  const handleUndo = useCallback(() => {
    if (historyIndex > 0) {
      const newIndex = historyIndex - 1
      setHistoryIndex(newIndex)
      setBlocks(history[newIndex])
    }
  }, [history, historyIndex])

  const handleRedo = useCallback(() => {
    if (historyIndex < history.length - 1) {
      const newIndex = historyIndex + 1
      setHistoryIndex(newIndex)
      setBlocks(history[newIndex])
    }
  }, [history, historyIndex])

  const handleSave = useCallback(() => {
    onSave?.(blocks)
  }, [blocks, onSave])

  const handlePreview = useCallback(() => {
    onPreview?.(blocks)
  }, [blocks, onPreview])

  const getViewportClass = () => {
    switch (viewportMode) {
      case 'mobile':
        return 'max-w-sm mx-auto'
      case 'tablet':
        return 'max-w-2xl mx-auto'
      default:
        return 'w-full'
    }
  }

  const canUndo = historyIndex > 0
  const canRedo = historyIndex < history.length - 1

  return (
    <DragDropProvider>
      <div className="h-screen flex flex-col bg-gray-100">
        {/* Toolbar */}
        <div className="bg-white border-b shadow-sm">
          <div className="flex items-center justify-between px-4 py-3">
            <div className="flex items-center space-x-4">
              <h1 className="text-xl font-semibold text-gray-900">{pageTitle}</h1>
              
              {/* History controls */}
              <div className="flex items-center space-x-1">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleUndo}
                  disabled={!canUndo}
                  className="h-8"
                >
                  <Undo className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleRedo}
                  disabled={!canRedo}
                  className="h-8"
                >
                  <Redo className="h-4 w-4" />
                </Button>
              </div>

              <Separator orientation="vertical" className="h-8" />

              {/* Viewport controls */}
              <div className="flex items-center space-x-1">
                <Button
                  variant={viewportMode === 'desktop' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setViewportMode('desktop')}
                  className="h-8"
                >
                  <Monitor className="h-4 w-4" />
                </Button>
                <Button
                  variant={viewportMode === 'tablet' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setViewportMode('tablet')}
                  className="h-8"
                >
                  <Tablet className="h-4 w-4" />
                </Button>
                <Button
                  variant={viewportMode === 'mobile' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setViewportMode('mobile')}
                  className="h-8"
                >
                  <Smartphone className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="flex items-center space-x-2">
              <Button
                variant="outline"
                onClick={() => setShowPropertyPanel(!showPropertyPanel)}
                className="h-8"
              >
                <Settings className="h-4 w-4 mr-2" />
                Properties
              </Button>
              <Button
                variant="outline"
                onClick={handlePreview}
                disabled={isLoading}
                className="h-8"
              >
                <Eye className="h-4 w-4 mr-2" />
                Preview
              </Button>
              <Button
                onClick={handleSave}
                disabled={isLoading}
                className="h-8"
              >
                <Save className="h-4 w-4 mr-2" />
                Save
              </Button>
            </div>
          </div>

          {/* Quick add toolbar */}
          <QuickAddToolbar onAddBlock={handleAddBlock} />
        </div>

        {/* Main content area */}
        <div className="flex-1 flex overflow-hidden">
          {/* Block palette */}
          <div className="flex-shrink-0">
            <BlockPalette onAddBlock={handleAddBlock} />
          </div>

          {/* Canvas area */}
          <div className="flex-1 p-4 overflow-auto">
            <div className={getViewportClass()}>
              <BuilderCanvas
                blocks={blocks}
                selectedBlockId={selectedBlockId}
                onBlocksChange={handleBlocksChange}
                onBlockSelect={handleBlockSelect}
                onBlockDelete={handleBlockDelete}
                onBlockDuplicate={(blockId) => {
                  // Duplication is handled in the canvas component
                }}
                onBlockMove={handleBlockMove}
              />
            </div>
          </div>

          {/* Property panel */}
          {showPropertyPanel && selectedBlockId && (
            <div className="w-80 bg-white border-l flex-shrink-0">
              <PropertyPanel
                block={blocks.find(b => b.id === selectedBlockId)!}
                onBlockUpdate={handleBlockUpdate}
                organizationId={organizationId}
                campaignId={campaignId}
                onClose={() => {
                  setShowPropertyPanel(false)
                  setSelectedBlockId(undefined)
                }}
              />
            </div>
          )}
        </div>

        {/* Status bar */}
        <div className="bg-white border-t px-4 py-2 text-sm text-gray-600">
          <div className="flex items-center justify-between">
            <div>
              {blocks.length} blocks • {selectedBlockId ? 'Block selected' : 'No selection'}
            </div>
            <div>
              {viewportMode.charAt(0).toUpperCase() + viewportMode.slice(1)} view
            </div>
          </div>
        </div>
      </div>
    </DragDropProvider>
  )
}