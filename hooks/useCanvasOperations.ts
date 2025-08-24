import { useCallback } from 'react';
import { BuilderBlock } from '@/lib/types';
import { DragItem, DropTarget } from '@/components/builder/DragDropContext';

export interface UseCanvasOperationsProps {
  blocks: BuilderBlock[];
  onBlocksChange: (blocks: BuilderBlock[]) => void;
  onBlockSelect: (blockId: string) => void;
  onBlockMove: (blockId: string, direction: 'up' | 'down') => void;
}

export interface UseCanvasOperationsReturn {
  handleDrop: (item: DragItem, target: DropTarget) => void;
  handleBlockDelete: (blockId: string) => void;
  handleBlockDuplicate: (blockId: string) => void;
  handleBlockMove: (blockId: string, direction: 'up' | 'down') => void;
}

export function useCanvasOperations({
  blocks,
  onBlocksChange,
  onBlockSelect,
  onBlockMove,
}: UseCanvasOperationsProps): UseCanvasOperationsReturn {
  const handleDrop = useCallback((item: DragItem, target: DropTarget) => {
    if (item.type === 'NEW_BLOCK' && item.blockType) {
      // Add new block from palette
      const { createDefaultBlock } = require('@/components/builder/blocks');
      const newBlock = createDefaultBlock(item.blockType);
      
      const newBlocks = [...blocks];
      const insertIndex = target.position === 'before' ? target.index : target.index + 1;
      newBlocks.splice(insertIndex, 0, newBlock);
      
      onBlocksChange(newBlocks);
      onBlockSelect(newBlock.id);
    } else if (item.type === 'BLOCK' && item.blockId && typeof item.index === 'number') {
      // Reorder existing block
      const newBlocks = [...blocks];
      const [movedBlock] = newBlocks.splice(item.index, 1);
      
      let insertIndex = target.index;
      if (target.position === 'after') {
        insertIndex++;
      }
      // Adjust index if moving down
      if (item.index < insertIndex) {
        insertIndex--;
      }
      
      newBlocks.splice(insertIndex, 0, movedBlock);
      onBlocksChange(newBlocks);
    }
  }, [blocks, onBlocksChange, onBlockSelect]);

  const handleBlockDelete = useCallback((blockId: string) => {
    const newBlocks = blocks.filter(block => block.id !== blockId);
    onBlocksChange(newBlocks);
  }, [blocks, onBlocksChange]);

  const handleBlockDuplicate = useCallback((blockId: string) => {
    const blockIndex = blocks.findIndex(b => b.id === blockId);
    if (blockIndex >= 0) {
      const originalBlock = blocks[blockIndex];
      const duplicatedBlock = {
        ...originalBlock,
        id: crypto.randomUUID()
      };
      
      const newBlocks = [...blocks];
      newBlocks.splice(blockIndex + 1, 0, duplicatedBlock);
      onBlocksChange(newBlocks);
      onBlockSelect(duplicatedBlock.id);
    }
  }, [blocks, onBlocksChange, onBlockSelect]);

  const handleBlockMove = useCallback((blockId: string, direction: 'up' | 'down') => {
    const blockIndex = blocks.findIndex(b => b.id === blockId);
    if (blockIndex < 0) return;

    const newIndex = direction === 'up' ? blockIndex - 1 : blockIndex + 1;
    if (newIndex < 0 || newIndex >= blocks.length) return;

    const newBlocks = [...blocks];
    const [movedBlock] = newBlocks.splice(blockIndex, 1);
    newBlocks.splice(newIndex, 0, movedBlock);
    
    onBlocksChange(newBlocks);
    onBlockMove(blockId, direction);
  }, [blocks, onBlocksChange, onBlockMove]);

  return {
    handleDrop,
    handleBlockDelete,
    handleBlockDuplicate,
    handleBlockMove,
  };
}