'use client';

import React from 'react';
import { DragItem, DropTarget } from '../DragDropContext';
import { DroppableZone } from './DroppableZone';

interface EmptyCanvasProps {
  onDrop: (item: DragItem, target: DropTarget) => void;
}

export function EmptyCanvas({ onDrop }: EmptyCanvasProps) {
  return (
    <div className="flex-1 bg-white border-2 border-dashed border-gray-300 rounded-lg">
      <DroppableZone
        index={0}
        position="before"
        onDrop={onDrop}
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
  );
}