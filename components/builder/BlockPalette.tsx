'use client'

import React from 'react'
import { BuilderBlock } from '@/lib/types'
import { BLOCK_TYPES, getBlockTypesByCategory } from './blocks'
import { useDraggable, DragItem } from './DragDropContext'
import { cn } from '@/lib/utils'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'

interface BlockPaletteProps {
  onAddBlock?: (blockType: BuilderBlock['type']) => void
}

interface PaletteBlockItemProps {
  type: BuilderBlock['type']
  label: string
  description: string
  icon: string
  onAddBlock?: (blockType: BuilderBlock['type']) => void
}

function PaletteBlockItem({ 
  type, 
  label, 
  description, 
  icon, 
  onAddBlock 
}: PaletteBlockItemProps) {
  const dragItem: DragItem = {
    type: 'NEW_BLOCK',
    blockType: type
  }

  const { dragProps, isBeingDragged } = useDraggable(dragItem)

  const handleClick = () => {
    onAddBlock?.(type)
  }

  return (
    <div
      {...dragProps}
      className={cn(
        'group relative p-3 rounded-lg border-2 border-dashed border-gray-300 hover:border-blue-400 cursor-move transition-all',
        'hover:bg-blue-50 hover:shadow-sm',
        isBeingDragged && 'opacity-50 scale-95',
        'select-none'
      )}
      onClick={handleClick}
    >
      <div className="flex items-start space-x-3">
        <div className="text-2xl">{icon}</div>
        <div className="flex-1 min-w-0">
          <h4 className="font-medium text-gray-900 group-hover:text-blue-900">
            {label}
          </h4>
          <p className="text-sm text-gray-600 group-hover:text-blue-700 line-clamp-2">
            {description}
          </p>
        </div>
      </div>

      {/* Drag indicator */}
      <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
        <svg className="w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16V4m0 0L3 8m4-4l4 4m6 0v12m0 0l4-4m-4 4l-4-4" />
        </svg>
      </div>
    </div>
  )
}

export function BlockPalette({ onAddBlock }: BlockPaletteProps) {
  const blockCategories = getBlockTypesByCategory()

  return (
    <Card className="w-80 h-full">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg">Block Palette</CardTitle>
        <p className="text-sm text-gray-600">
          Drag blocks to the canvas or click to add
        </p>
      </CardHeader>
      <CardContent className="p-0">
        <ScrollArea className="h-[calc(100vh-12rem)]">
          <div className="p-4 space-y-6">
            {Object.entries(blockCategories).map(([category, blocks]) => (
              <div key={category}>
                <h3 className="font-semibold text-gray-800 mb-3 px-1">
                  {category}
                </h3>
                <div className="space-y-3">
                  {blocks.map((block) => (
                    <PaletteBlockItem
                      key={block.type}
                      type={block.type}
                      label={block.label}
                      description={block.description}
                      icon={block.icon}
                      onAddBlock={onAddBlock}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  )
}

// Quick add buttons for common blocks
export function QuickAddToolbar({ onAddBlock }: BlockPaletteProps) {
  const commonBlocks: Array<{
    type: BuilderBlock['type']
    label: string
    icon: string
  }> = [
    { type: 'HERO', label: 'Hero', icon: '🎯' },
    { type: 'TEXT', label: 'Text', icon: '📝' },
    { type: 'IMAGE', label: 'Image', icon: '🖼️' },
    { type: 'CTA', label: 'Button', icon: '🔗' },
    { type: 'SPACER', label: 'Space', icon: '📏' }
  ]

  return (
    <div className="flex items-center space-x-2 p-2 bg-gray-50 border-b">
      <span className="text-sm font-medium text-gray-700 mr-2">Quick Add:</span>
      {commonBlocks.map((block) => (
        <Button
          key={block.type}
          variant="outline"
          size="sm"
          onClick={() => onAddBlock?.(block.type)}
          className="flex items-center space-x-1"
        >
          <span>{block.icon}</span>
          <span>{block.label}</span>
        </Button>
      ))}
    </div>
  )
}