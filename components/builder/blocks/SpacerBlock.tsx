'use client'

import React from 'react'
import { SpacerBlock } from '@/lib/types'
import { cn } from '@/lib/utils'

interface SpacerBlockComponentProps {
  block: SpacerBlock
  isEditing?: boolean
  isSelected?: boolean
  onClick?: () => void
}

export function SpacerBlockComponent({ 
  block, 
  isEditing = false, 
  isSelected = false, 
  onClick 
}: SpacerBlockComponentProps) {
  const { height } = block.props

  return (
    <div
      className={cn(
        'relative flex items-center justify-center',
        isEditing && 'cursor-pointer hover:bg-gray-50 border-dashed border-gray-300',
        isEditing && 'border-2',
        isSelected && 'ring-2 ring-blue-500 bg-blue-50'
      )}
      style={{ height: `${height}px` }}
      onClick={onClick}
    >
      {/* Editing visualization */}
      {isEditing && (
        <>
          <div className="absolute inset-0 bg-gray-100 opacity-50" />
          <div className="relative z-10 flex items-center space-x-2 text-gray-500">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16V4m0 0L3 8m4-4l4 4m6 0v12m0 0l4-4m-4 4l-4-4" />
            </svg>
            <span className="text-sm font-medium">{height}px spacer</span>
          </div>
        </>
      )}

      {/* Editing overlay */}
      {isEditing && (
        <div className="absolute top-1 left-1 z-20">
          <div className="bg-gray-600 text-white px-2 py-1 rounded text-xs font-medium">
            Spacer Block
          </div>
        </div>
      )}
    </div>
  )
}

// Default spacer block data
export const createDefaultSpacerBlock = (): SpacerBlock => ({
  id: crypto.randomUUID(),
  type: 'SPACER',
  props: {
    height: 40
  }
})