'use client'

import React from 'react'
import { BuilderBlock } from '@/lib/types'

// Import all block components
import { HeroBlockComponent, createDefaultHeroBlock } from './HeroBlock'
import { TextBlockComponent, createDefaultTextBlock } from './TextBlock'
import { ImageBlockComponent, createDefaultImageBlock } from './ImageBlock'
import { GalleryBlockComponent, createDefaultGalleryBlock } from './GalleryBlock'
import { CTABlockComponent, createDefaultCTABlock } from './CTABlock'
import { SpacerBlockComponent, createDefaultSpacerBlock } from './SpacerBlock'

// Export all block components
export {
  HeroBlockComponent,
  TextBlockComponent,
  ImageBlockComponent,
  GalleryBlockComponent,
  CTABlockComponent,
  SpacerBlockComponent,
  createDefaultHeroBlock,
  createDefaultTextBlock,
  createDefaultImageBlock,
  createDefaultGalleryBlock,
  createDefaultCTABlock,
  createDefaultSpacerBlock
}

// Block type information for the palette
export const BLOCK_TYPES = {
  HERO: {
    label: 'Hero Section',
    description: 'Large banner with title and optional subtitle',
    icon: '🎯',
    category: 'Layout',
    createDefault: createDefaultHeroBlock
  },
  TEXT: {
    label: 'Text Content',
    description: 'Rich text content with formatting options',
    icon: '📝',
    category: 'Content',
    createDefault: createDefaultTextBlock
  },
  IMAGE: {
    label: 'Image',
    description: 'Single image with caption and alignment',
    icon: '🖼️',
    category: 'Media',
    createDefault: createDefaultImageBlock
  },
  GALLERY: {
    label: 'Image Gallery',
    description: 'Grid of images with customizable layout',
    icon: '🖼️',
    category: 'Media',
    createDefault: createDefaultGalleryBlock
  },
  CTA: {
    label: 'Call to Action',
    description: 'Button with customizable actions and styling',
    icon: '🔗',
    category: 'Interactive',
    createDefault: createDefaultCTABlock
  },
  SPACER: {
    label: 'Spacer',
    description: 'Vertical spacing between content blocks',
    icon: '📏',
    category: 'Layout',
    createDefault: createDefaultSpacerBlock
  }
} as const

// Universal block renderer props
interface BlockRendererProps {
  block: BuilderBlock
  isEditing?: boolean
  isSelected?: boolean
  onClick?: () => void
  onCTAClick?: () => void
}

// Universal block renderer component
export function BlockRenderer({ 
  block, 
  isEditing = false, 
  isSelected = false, 
  onClick,
  onCTAClick
}: BlockRendererProps) {
  const commonProps = {
    isEditing,
    isSelected,
    onClick
  }

  switch (block.type) {
    case 'HERO':
      return <HeroBlockComponent block={block} {...commonProps} />
    
    case 'TEXT':
      return <TextBlockComponent block={block} {...commonProps} />
    
    case 'IMAGE':
      return <ImageBlockComponent block={block} {...commonProps} />
    
    case 'GALLERY':
      return <GalleryBlockComponent block={block} {...commonProps} />
    
    case 'CTA':
      return <CTABlockComponent block={block} {...commonProps} onCTAClick={onCTAClick} />
    
    case 'SPACER':
      return <SpacerBlockComponent block={block} {...commonProps} />
    
    default:
      // TypeScript should ensure this never happens, but just in case
      return (
        <div className="p-4 bg-red-100 border border-red-300 rounded">
          <p className="text-red-700">Unknown block type: {(block as any).type}</p>
        </div>
      )
  }
}

// Helper function to create default blocks by type
export function createDefaultBlock(type: BuilderBlock['type']): BuilderBlock {
  const blockTypeInfo = BLOCK_TYPES[type]
  if (!blockTypeInfo) {
    throw new Error(`Unknown block type: ${type}`)
  }
  return blockTypeInfo.createDefault()
}

// Get all available block types grouped by category
export function getBlockTypesByCategory() {
  const categories: Record<string, Array<{
    type: BuilderBlock['type']
    label: string
    description: string
    icon: string
  }>> = {}

  Object.entries(BLOCK_TYPES).forEach(([type, info]) => {
    if (!categories[info.category]) {
      categories[info.category] = []
    }
    categories[info.category].push({
      type: type as BuilderBlock['type'],
      label: info.label,
      description: info.description,
      icon: info.icon
    })
  })

  return categories
}