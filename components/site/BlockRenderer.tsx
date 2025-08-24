import React from 'react'
import { BuilderBlock } from '@/lib/types'
import { BlockRenderer as SingleBlockRenderer } from '@/components/builder/blocks'

interface PublicBlockRendererProps {
  block: BuilderBlock
  onCTAClick?: (actionType: string, href?: string) => void
}

// Public block renderer that handles CTA clicks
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
    <SingleBlockRenderer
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

interface BlockRendererProps {
  blocks: BuilderBlock[]
  organization: {
    id: string
    name: string
    subdomain: string
    brand: any
  }
  isPreview?: boolean
  onCTAClick?: (actionType: string, href?: string) => void
  className?: string
}

export function BlockRenderer({ 
  blocks, 
  organization, 
  isPreview = false, 
  onCTAClick,
  className 
}: BlockRendererProps) {
  if (blocks.length === 0) {
    return (
      <div className="min-h-[400px] flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="text-gray-400 text-6xl mb-4">📄</div>
          <h2 className="text-xl font-semibold text-gray-600 mb-2">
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
    )
  }

  return (
    <div className={className}>
      {blocks.map((block) => (
        <PublicBlockRenderer
          key={block.id}
          block={block}
          onCTAClick={onCTAClick}
        />
      ))}
    </div>
  )
}