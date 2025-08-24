'use client'

import React from 'react'
import { TextBlock } from '@/lib/types'
import { cn } from '@/lib/utils'

interface TextBlockComponentProps {
  block: TextBlock
  isEditing?: boolean
  isSelected?: boolean
  onClick?: () => void
}

export function TextBlockComponent({ 
  block, 
  isEditing = false, 
  isSelected = false, 
  onClick 
}: TextBlockComponentProps) {
  const { content, fontSize, textAlign, color } = block.props

  const fontSizeClasses = {
    sm: 'text-sm',
    md: 'text-base',
    lg: 'text-lg',
    xl: 'text-xl'
  }

  const textAlignClasses = {
    left: 'text-left',
    center: 'text-center',
    right: 'text-right'
  }

  return (
    <div
      className={cn(
        'relative px-6 py-4',
        isEditing && 'cursor-pointer hover:bg-gray-50',
        isSelected && 'ring-2 ring-blue-500 bg-blue-50'
      )}
      onClick={onClick}
    >
      <div 
        className={cn(
          'max-w-4xl mx-auto',
          fontSizeClasses[fontSize],
          textAlignClasses[textAlign],
          'leading-relaxed'
        )}
        style={{ color: color || undefined }}
      >
        {/* Render content with basic markdown-like formatting */}
        {content.split('\n').map((paragraph, index) => (
          <p key={index} className={index > 0 ? 'mt-4' : ''}>
            {paragraph || '\u00A0'} {/* Non-breaking space for empty paragraphs */}
          </p>
        ))}
      </div>

      {/* Editing overlay */}
      {isEditing && (
        <div className="absolute top-2 left-2 z-10">
          <div className="bg-green-600 text-white px-2 py-1 rounded text-xs font-medium">
            Text Block
          </div>
        </div>
      )}
    </div>
  )
}

// Default text block data
export const createDefaultTextBlock = (): TextBlock => ({
  id: crypto.randomUUID(),
  type: 'TEXT',
  props: {
    content: 'Add your text content here. You can write multiple paragraphs and format your text.',
    fontSize: 'md',
    textAlign: 'left'
  }
})