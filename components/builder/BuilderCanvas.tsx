'use client';

import React from 'react';
import { BuilderBlock } from '@/lib/types';
import { DroppableZone, DraggableBlock, EmptyCanvas } from './canvas';
import { useCanvasOperations } from '@/hooks/useCanvasOperations';

interface BuilderCanvasProps {
  blocks: BuilderBlock[];
  selectedBlockId?: string;
  onBlocksChange: (blocks: BuilderBlock[]) => void;
  onBlockSelect: (blockId: string) => void;
  onBlockDelete: (blockId: string) => void;
  onBlockDuplicate: (blockId: string) => void;
  onBlockMove: (blockId: string, direction: 'up' | 'down') => void;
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
  const {
    handleDrop,
    handleBlockDelete,
    handleBlockDuplicate,
    handleBlockMove,
  } = useCanvasOperations({
    blocks,
    onBlocksChange,
    onBlockSelect,
    onBlockMove,
  });

  // Override handlers to call parent callbacks
  const handleBlockDeleteWithCallback = (blockId: string) => {
    handleBlockDelete(blockId);
    onBlockDelete(blockId);
  };

  const handleBlockDuplicateWithCallback = (blockId: string) => {
    handleBlockDuplicate(blockId);
    onBlockDuplicate(blockId);
  };

  if (blocks.length === 0) {
    return <EmptyCanvas onDrop={handleDrop} />;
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
              onDelete={() => handleBlockDeleteWithCallback(block.id)}
              onDuplicate={() => handleBlockDuplicateWithCallback(block.id)}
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
  );
}