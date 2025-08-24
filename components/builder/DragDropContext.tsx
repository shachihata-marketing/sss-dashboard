'use client'

import React, { createContext, useContext, useState, useCallback } from 'react'
import { BuilderBlock } from '@/lib/types'

// Drag and drop types
export interface DragItem {
  type: 'BLOCK' | 'NEW_BLOCK'
  blockType?: BuilderBlock['type']
  blockId?: string
  index?: number
}

export interface DropTarget {
  index: number
  position: 'before' | 'after'
}

interface DragDropContextType {
  dragItem: DragItem | null
  isDragging: boolean
  dragOverTarget: DropTarget | null
  setDragItem: (item: DragItem | null) => void
  setDragOverTarget: (target: DropTarget | null) => void
  handleDragStart: (item: DragItem) => void
  handleDragEnd: () => void
  handleDragOver: (target: DropTarget) => void
  handleDrop: (target: DropTarget, onDrop: (item: DragItem, target: DropTarget) => void) => void
}

const DragDropContext = createContext<DragDropContextType | null>(null)

export function useDragDrop() {
  const context = useContext(DragDropContext)
  if (!context) {
    throw new Error('useDragDrop must be used within a DragDropProvider')
  }
  return context
}

interface DragDropProviderProps {
  children: React.ReactNode
}

export function DragDropProvider({ children }: DragDropProviderProps) {
  const [dragItem, setDragItem] = useState<DragItem | null>(null)
  const [dragOverTarget, setDragOverTarget] = useState<DropTarget | null>(null)

  const handleDragStart = useCallback((item: DragItem) => {
    setDragItem(item)
  }, [])

  const handleDragEnd = useCallback(() => {
    setDragItem(null)
    setDragOverTarget(null)
  }, [])

  const handleDragOver = useCallback((target: DropTarget) => {
    setDragOverTarget(target)
  }, [])

  const handleDrop = useCallback((
    target: DropTarget, 
    onDrop: (item: DragItem, target: DropTarget) => void
  ) => {
    if (dragItem) {
      onDrop(dragItem, target)
    }
    handleDragEnd()
  }, [dragItem, handleDragEnd])

  return (
    <DragDropContext.Provider
      value={{
        dragItem,
        isDragging: dragItem !== null,
        dragOverTarget,
        setDragItem,
        setDragOverTarget,
        handleDragStart,
        handleDragEnd,
        handleDragOver,
        handleDrop
      }}
    >
      {children}
    </DragDropContext.Provider>
  )
}

// Custom hooks for drag and drop operations
export function useDraggable(item: DragItem) {
  const { handleDragStart, handleDragEnd, isDragging, dragItem } = useDragDrop()

  const dragProps = {
    draggable: true,
    onDragStart: (e: React.DragEvent) => {
      e.dataTransfer.effectAllowed = 'move'
      e.dataTransfer.setData('text/plain', JSON.stringify(item))
      handleDragStart(item)
    },
    onDragEnd: handleDragEnd
  }

  const isBeingDragged = isDragging && 
    dragItem?.type === item.type && 
    dragItem?.blockId === item.blockId &&
    dragItem?.blockType === item.blockType

  return {
    dragProps,
    isBeingDragged
  }
}

export function useDroppable(
  index: number,
  onDrop: (item: DragItem, target: DropTarget) => void
) {
  const { handleDragOver, handleDrop, dragOverTarget, isDragging } = useDragDrop()

  const getDropProps = (position: 'before' | 'after') => ({
    onDragOver: (e: React.DragEvent) => {
      e.preventDefault()
      e.dataTransfer.dropEffect = 'move'
      handleDragOver({ index, position })
    },
    onDragLeave: (e: React.DragEvent) => {
      // Only clear if we're leaving the droppable area entirely
      if (!e.currentTarget.contains(e.relatedTarget as Node)) {
        handleDragOver({ index: -1, position: 'before' })
      }
    },
    onDrop: (e: React.DragEvent) => {
      e.preventDefault()
      handleDrop({ index, position }, onDrop)
    }
  })

  const isDropTarget = isDragging && 
    dragOverTarget?.index === index

  return {
    getDropProps,
    isDropTarget,
    dropPosition: dragOverTarget?.position
  }
}