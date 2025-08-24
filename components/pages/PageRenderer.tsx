'use client'

import React from 'react'
import { BuilderBlock, Page } from '@/lib/types'
import { BlockRenderer } from '../builder/blocks'
import { cn } from '@/lib/utils'

interface PageRendererProps {
  page: Page
  isPreview?: boolean
  onCTAClick?: (actionType: string, href?: string) => void
  className?: string
}

interface PublicBlockRendererProps {
  block: BuilderBlock
  onCTAClick?: (actionType: string, href?: string) => void
}

// Public version of block renderer without editing capabilities
function PublicBlockRenderer({ block, onCTAClick }: PublicBlockRendererProps) {
  const handleCTAClick = (actionType: string, href?: string) => {
    if (onCTAClick) {
      onCTAClick(actionType, href)
    } else {
      // Default CTA behavior
      switch (actionType) {
        case 'START_COLLECTION':
          // Navigate to stamp collection page
          console.log('Starting stamp collection...')
          break
        case 'VIEW_REWARDS':
          // Navigate to rewards page
          console.log('Viewing rewards...')
          break
        case 'CUSTOM':
          if (href) {
            window.open(href, '_blank', 'noopener,noreferrer')
          }
          break
      }
    }
  }

  return (
    <BlockRenderer
      block={block}
      isEditing={false}
      isSelected={false}
      onCTAClick={() => {
        if (block.type === 'CTA') {
          const { onClick, href } = (block as any).props
          handleCTAClick(onClick || 'CUSTOM', href)
        }
      }}
    />
  )
}

export function PageRenderer({ 
  page, 
  isPreview = false, 
  onCTAClick,
  className 
}: PageRendererProps) {
  const blocks = Array.isArray(page.builder) ? page.builder : []

  return (
    <div className={cn('min-h-screen bg-white', className)}>
      {/* Preview Banner */}
      {isPreview && (
        <div className="bg-yellow-100 border-b border-yellow-200 px-4 py-2 text-center">
          <p className="text-sm text-yellow-800">
            <span className="font-medium">Preview Mode</span> - This is how your page will appear to visitors
          </p>
        </div>
      )}

      {/* Page Content */}
      <main>
        {blocks.length === 0 ? (
          <div className="flex items-center justify-center min-h-[400px] text-center">
            <div>
              <div className="text-6xl mb-4">📄</div>
              <h2 className="text-2xl font-semibold text-gray-700 mb-2">
                {isPreview ? 'No Content to Preview' : 'Page Not Found'}
              </h2>
              <p className="text-gray-500">
                {isPreview 
                  ? 'Add some blocks to see your page content here.'
                  : 'The page you are looking for does not exist or has no content.'
                }
              </p>
            </div>
          </div>
        ) : (
          blocks.map((block) => (
            <PublicBlockRenderer
              key={block.id}
              block={block}
              onCTAClick={onCTAClick}
            />
          ))
        )}
      </main>

      {/* Page Footer (if preview) */}
      {isPreview && (
        <footer className="bg-gray-50 border-t px-4 py-6 text-center text-sm text-gray-600">
          <p>Preview of "{page.title}" - Last updated: {new Date(page.updated_at).toLocaleString()}</p>
        </footer>
      )}
    </div>
  )
}

// Simplified renderer for embedding in admin interface
interface PagePreviewProps {
  blocks: BuilderBlock[]
  title?: string
  scale?: number
  maxHeight?: string
}

export function PagePreview({ 
  blocks, 
  title,
  scale = 0.5,
  maxHeight = '400px'
}: PagePreviewProps) {
  return (
    <div 
      className="border rounded-lg overflow-hidden bg-white shadow-sm"
      style={{ maxHeight }}
    >
      <div 
        className="origin-top-left transition-transform"
        style={{ 
          transform: `scale(${scale})`,
          width: `${100 / scale}%`,
          height: blocks.length === 0 ? '200px' : 'auto'
        }}
      >
        {blocks.length === 0 ? (
          <div className="flex items-center justify-center h-full text-center bg-gray-50">
            <div>
              <div className="text-4xl mb-2">📄</div>
              <h3 className="text-lg font-medium text-gray-700 mb-1">
                {title || 'Empty Page'}
              </h3>
              <p className="text-sm text-gray-500">
                No content blocks added yet
              </p>
            </div>
          </div>
        ) : (
          blocks.map((block) => (
            <PublicBlockRenderer
              key={block.id}
              block={block}
            />
          ))
        )}
      </div>
    </div>
  )
}

// Page list item component with preview
interface PageListItemProps {
  page: Page
  onEdit?: () => void
  onPreview?: () => void
  onDelete?: () => void
  onPublish?: () => void
  onUnpublish?: () => void
}

export function PageListItem({
  page,
  onEdit,
  onPreview,
  onDelete,
  onPublish,
  onUnpublish
}: PageListItemProps) {
  const blocks = Array.isArray(page.builder) ? page.builder : []
  const isPublished = page.status === 'published'

  return (
    <div className="border rounded-lg overflow-hidden hover:shadow-md transition-shadow">
      <div className="flex">
        {/* Preview */}
        <div className="w-48 flex-shrink-0">
          <PagePreview 
            blocks={blocks}
            title={page.title}
            scale={0.25}
            maxHeight="120px"
          />
        </div>

        {/* Content */}
        <div className="flex-1 p-4">
          <div className="flex items-start justify-between">
            <div>
              <h3 className="text-lg font-semibold text-gray-900 mb-1">
                {page.title}
              </h3>
              <p className="text-sm text-gray-600 mb-2">
                /{page.slug}
              </p>
              <div className="flex items-center space-x-4 text-sm text-gray-500">
                <span>{blocks.length} blocks</span>
                <span>Updated {new Date(page.updated_at).toLocaleDateString()}</span>
                <span className={cn(
                  'px-2 py-1 rounded-full text-xs font-medium',
                  isPublished 
                    ? 'bg-green-100 text-green-800' 
                    : 'bg-gray-100 text-gray-800'
                )}>
                  {isPublished ? 'Published' : 'Draft'}
                </span>
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center space-x-2">
              <button
                onClick={onPreview}
                className="px-3 py-1 text-sm border rounded hover:bg-gray-50"
              >
                Preview
              </button>
              <button
                onClick={onEdit}
                className="px-3 py-1 text-sm bg-blue-600 text-white rounded hover:bg-blue-700"
              >
                Edit
              </button>
              {isPublished ? (
                <button
                  onClick={onUnpublish}
                  className="px-3 py-1 text-sm border border-orange-600 text-orange-600 rounded hover:bg-orange-50"
                >
                  Unpublish
                </button>
              ) : (
                <button
                  onClick={onPublish}
                  className="px-3 py-1 text-sm bg-green-600 text-white rounded hover:bg-green-700"
                >
                  Publish
                </button>
              )}
              <button
                onClick={onDelete}
                disabled={isPublished}
                className={cn(
                  "px-3 py-1 text-sm border rounded",
                  isPublished
                    ? "border-gray-300 text-gray-400 cursor-not-allowed"
                    : "border-red-600 text-red-600 hover:bg-red-50"
                )}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}