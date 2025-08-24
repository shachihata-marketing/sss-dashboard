'use client'

import React from 'react'
import { BuilderBlock } from '@/lib/types'
import { BlockRenderer } from './blocks'
import { useDraggable, useDroppable, DragItem, DropTarget } from './DragDropContext'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Trash2, Copy, ArrowUp, ArrowDown } from 'lucide-react'

interface BuilderCanvasProps {
  blocks: BuilderBlock[]
  selectedBlockId?: string
  onBlocksChange: (blocks: BuilderBlock[]) => void
  onBlockSelect: (blockId: string) => void
  onBlockDelete: (blockId: string) => void
  onBlockDuplicate: (blockId: string) => void
  onBlockMove: (blockId: string, direction: 'up' | 'down') => void
}

interface DroppableZoneProps {
  index: number
  position: 'before' | 'after'
  onDrop: (item: DragItem, target: DropTarget) => void
  className?: string
}

function DroppableZone({ index, position, onDrop, className }: DroppableZoneProps) {
  const { getDropProps, isDropTarget, dropPosition } = useDroppable(index, onDrop)

  const isActive = isDropTarget && dropPosition === position

  return (
    <div
      {...getDropProps(position)}
      className={cn(
        'transition-all duration-200',
        isActive ? 'h-12 bg-blue-100 border-2 border-dashed border-blue-400 rounded-lg' : 'h-2',
        className
      )}
    >
      {isActive && (
        <div className="flex items-center justify-center h-full">
          <div className="bg-blue-600 text-white px-3 py-1 rounded text-sm font-medium">
            Drop block here
          </div>
        </div>
      )}
    </div>
  )
}

interface DraggableBlockProps {
  block: BuilderBlock
  index: number
  isSelected: boolean
  onSelect: () => void
  onDelete: () => void
  onDuplicate: () => void
  onMoveUp: () => void
  onMoveDown: () => void
  canMoveUp: boolean
  canMoveDown: boolean
}

function DraggableBlock({
  block,
  index,
  isSelected,
  onSelect,
  onDelete,
  onDuplicate,
  onMoveUp,
  onMoveDown,
  canMoveUp,
  canMoveDown
}: DraggableBlockProps) {
  const dragItem: DragItem = {
    type: 'BLOCK',
    blockId: block.id,
    index
  }

  const { dragProps, isBeingDragged } = useDraggable(dragItem)

  return (
    <div className="relative group">
      <div
        {...dragProps}
        className={cn(
          'relative transition-all duration-200',
          isBeingDragged && 'opacity-50 scale-95 rotate-1',
          isSelected && 'ring-2 ring-blue-500',
          'hover:shadow-md'
        )}
      >
        <BlockRenderer
          block={block}
          isEditing={true}
          isSelected={isSelected}
          onClick={onSelect}
        />

        {/* Block controls overlay */}
        {isSelected && (
          <div className="absolute top-2 right-2 flex items-center space-x-1 bg-white rounded-lg shadow-lg border p-1">
            {canMoveUp && (
              <Button
                size="sm"
                variant="ghost"
                onClick={(e) => {
                  e.stopPropagation()
                  onMoveUp()
                }}
                className="h-8 w-8 p-0"
              >
                <ArrowUp className="h-4 w-4" />
              </Button>
            )}
            {canMoveDown && (
              <Button
                size="sm"
                variant="ghost"
                onClick={(e) => {
                  e.stopPropagation()
                  onMoveDown()
                }}
                className="h-8 w-8 p-0"
              >
                <ArrowDown className="h-4 w-4" />
              </Button>
            )}
            <Button
              size="sm"
              variant="ghost"
              onClick={(e) => {
                e.stopPropagation()
                onDuplicate()
              }}
              className="h-8 w-8 p-0"
            >
              <Copy className="h-4 w-4" />
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={(e) => {
                e.stopPropagation()
                onDelete()
              }}
              className="h-8 w-8 p-0 text-red-600 hover:text-red-700 hover:bg-red-50"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        )}

        {/* Drag handle */}
        <div className="absolute left-2 top-2 opacity-0 group-hover:opacity-100 transition-opacity cursor-move">
          <div className="bg-gray-700 text-white p-1 rounded">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16V4m0 0L3 8m4-4l4 4m6 0v12m0 0l4-4m-4 4l-4-4" />
            </svg>
          </div>
        </div>
      </div>
    </div>
  )
}

export function BuilderCanvas({
  blocks,
  selectedBlockId,
  onBlocksChange,
  onBlockSelect,
  onBlockDelete,
  onBlockDuplicate,
  onBlockMove
}: BuilderCanvasProps) {
  const handleDrop = (item: DragItem, target: DropTarget) => {
    if (item.type === 'NEW_BLOCK' && item.blockType) {
      // Add new block from palette
      const { createDefaultBlock } = require('./blocks')
      const newBlock = createDefaultBlock(item.blockType)
      
      const newBlocks = [...blocks]
      const insertIndex = target.position === 'before' ? target.index : target.index + 1
      newBlocks.splice(insertIndex, 0, newBlock)
      
      onBlocksChange(newBlocks)
      onBlockSelect(newBlock.id)
    } else if (item.type === 'BLOCK' && item.blockId && typeof item.index === 'number') {
      // Reorder existing block
      const newBlocks = [...blocks]
      const [movedBlock] = newBlocks.splice(item.index, 1)
      
      let insertIndex = target.index
      if (target.position === 'after') {
        insertIndex++
      }
      // Adjust index if moving down
      if (item.index < insertIndex) {
        insertIndex--
      }
      
      newBlocks.splice(insertIndex, 0, movedBlock)
      onBlocksChange(newBlocks)
    }
  }

  const handleBlockDelete = (blockId: string) => {
    onBlockDelete(blockId)
  }

  const handleBlockDuplicate = (blockId: string) => {
    const blockIndex = blocks.findIndex(b => b.id === blockId)
    if (blockIndex >= 0) {
      const originalBlock = blocks[blockIndex]
      const duplicatedBlock = {
        ...originalBlock,
        id: crypto.randomUUID()
      }
      
      const newBlocks = [...blocks]
      newBlocks.splice(blockIndex + 1, 0, duplicatedBlock)
      onBlocksChange(newBlocks)
      onBlockSelect(duplicatedBlock.id)
    }
  }

  const handleBlockMove = (blockId: string, direction: 'up' | 'down') => {
    const blockIndex = blocks.findIndex(b => b.id === blockId)
    if (blockIndex < 0) return

    const newIndex = direction === 'up' ? blockIndex - 1 : blockIndex + 1
    if (newIndex < 0 || newIndex >= blocks.length) return

    const newBlocks = [...blocks]
    const [movedBlock] = newBlocks.splice(blockIndex, 1)
    newBlocks.splice(newIndex, 0, movedBlock)
    
    onBlocksChange(newBlocks)
    onBlockMove(blockId, direction)
  }

  if (blocks.length === 0) {
    return (
      <div className="flex-1 bg-white border-2 border-dashed border-gray-300 rounded-lg">
        <DroppableZone
          index={0}
          position="before"
          onDrop={handleDrop}
          className="h-full min-h-[400px] flex items-center justify-center"
        >
          <div className="text-center">
            <div className="text-6xl mb-4">📄</div>
            <h3 className="text-xl font-semibold text-gray-700 mb-2">
              Start Building Your Page
            </h3>
            <p className="text-gray-500 mb-4 max-w-md">
              Drag blocks from the palette or click the quick add buttons to start creating your page.
            </p>
          </div>
        </DroppableZone>
      </div>
    )
  }

  return (
    <div className="flex-1 bg-white rounded-lg border">
      <div className="min-h-screen">
        {/* Drop zone before first block */}
        <DroppableZone
          index={0}
          position="before"
          onDrop={handleDrop}
        />

        {blocks.map((block, index) => (
          <React.Fragment key={block.id}>
            <DraggableBlock
              block={block}
              index={index}
              isSelected={selectedBlockId === block.id}
              onSelect={() => onBlockSelect(block.id)}
              onDelete={() => handleBlockDelete(block.id)}
              onDuplicate={() => handleBlockDuplicate(block.id)}
              onMoveUp={() => handleBlockMove(block.id, 'up')}
              onMoveDown={() => handleBlockMove(block.id, 'down')}
              canMoveUp={index > 0}
              canMoveDown={index < blocks.length - 1}
            />

            {/* Drop zone after each block */}
            <DroppableZone
              index={index}
              position="after"
              onDrop={handleDrop}
            />
          </React.Fragment>
        ))}
      </div>
    </div>
  )
}