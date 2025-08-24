'use client'

import React from 'react'
import { CTABlock } from '@/lib/types'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'

interface CTABlockComponentProps {
  block: CTABlock
  isEditing?: boolean
  isSelected?: boolean
  onClick?: () => void
  onCTAClick?: () => void
}

export function CTABlockComponent({ 
  block, 
  isEditing = false, 
  isSelected = false, 
  onClick,
  onCTAClick
}: CTABlockComponentProps) {
  const { text, href, onClick: onClickAction, style, size } = block.props

  const handleCTAClick = (e: React.MouseEvent) => {
    if (isEditing) {
      e.stopPropagation()
      return
    }

    if (onCTAClick) {
      onCTAClick()
      return
    }

    if (href) {
      window.open(href, '_blank', 'noopener,noreferrer')
      return
    }

    if (onClickAction) {
      switch (onClickAction) {
        case 'START_COLLECTION':
          console.log('Starting stamp collection...')
          break
        case 'VIEW_REWARDS':
          console.log('Viewing rewards...')
          break
        case 'CUSTOM':
          console.log('Custom action triggered')
          break
      }
    }
  }

  const buttonVariant = style === 'primary' ? 'default' : 
                       style === 'secondary' ? 'secondary' : 'outline'

  const buttonSize = size === 'sm' ? 'sm' : 
                    size === 'lg' ? 'lg' : 'default'

  return (
    <div
      className={cn(
        'relative px-6 py-8 flex justify-center',
        isEditing && 'cursor-pointer hover:bg-gray-50',
        isSelected && 'ring-2 ring-blue-500 bg-blue-50'
      )}
      onClick={onClick}
    >
      <Button
        variant={buttonVariant}
        size={buttonSize}
        onClick={handleCTAClick}
        className={cn(
          'font-semibold',
          isEditing && 'pointer-events-none',
          size === 'lg' && 'px-8 py-3 text-lg'
        )}
      >
        {text}
      </Button>

      {/* Editing overlay */}
      {isEditing && (
        <div className="absolute top-2 left-2 z-10">
          <div className="bg-red-600 text-white px-2 py-1 rounded text-xs font-medium">
            CTA Block
          </div>
        </div>
      )}

      {/* Action indicator for editing mode */}
      {isEditing && (onClickAction || href) && (
        <div className="absolute top-2 right-2 z-10">
          <div className="bg-gray-700 text-white px-2 py-1 rounded text-xs">
            {href ? `Link: ${href}` : `Action: ${onClickAction}`}
          </div>
        </div>
      )}
    </div>
  )
}

// Default CTA block data
export const createDefaultCTABlock = (): CTABlock => ({
  id: crypto.randomUUID(),
  type: 'CTA',
  props: {
    text: 'Get Started',
    onClick: 'START_COLLECTION',
    style: 'primary',
    size: 'md'
  }
})