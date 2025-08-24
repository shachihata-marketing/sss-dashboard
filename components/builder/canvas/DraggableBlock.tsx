'use client';

import React from 'react';
import { BuilderBlock } from '@/lib/types';
import { BlockRenderer } from '../blocks';
import { useDraggable, DragItem } from '../DragDropContext';
import { cn } from '@/lib/utils';
import { BlockControls } from './BlockControls';
import { DragHandle } from './DragHandle';

interface DraggableBlockProps {
  block: BuilderBlock;
  index: number;
  isSelected: boolean;
  onSelect: () => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  canMoveUp: boolean;
  canMoveDown: boolean;
}

export function DraggableBlock({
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
  };

  const { dragProps, isBeingDragged } = useDraggable(dragItem);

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
          <BlockControls
            onDelete={onDelete}
            onDuplicate={onDuplicate}
            onMoveUp={onMoveUp}
            onMoveDown={onMoveDown}
            canMoveUp={canMoveUp}
            canMoveDown={canMoveDown}
            className="absolute top-2 right-2"
          />
        )}

        {/* Drag handle */}
        <DragHandle className="absolute left-2 top-2" />
      </div>
    </div>
  );
}