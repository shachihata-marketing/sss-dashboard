'use client';

import React from 'react';
import { useDraggable, useDroppable, DragItem, DropTarget } from '../DragDropContext';
import { cn } from '@/lib/utils';

interface DroppableZoneProps {
  index: number;
  position: 'before' | 'after';
  onDrop: (item: DragItem, target: DropTarget) => void;
  className?: string;
  children?: React.ReactNode;
}

export function DroppableZone({ 
  index, 
  position, 
  onDrop, 
  className,
  children 
}: DroppableZoneProps) {
  const { getDropProps, isDropTarget, dropPosition } = useDroppable(index, onDrop);

  const isActive = isDropTarget && dropPosition === position;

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
        <div className=\"flex items-center justify-center h-full\">
          <div className=\"bg-blue-600 text-white px-3 py-1 rounded text-sm font-medium\">
            Drop block here
          </div>
        </div>
      )}
      {children}
    </div>
  );
}"