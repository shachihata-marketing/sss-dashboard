'use client';

import React from 'react';
import { Button } from '@/components/ui/button';
import { Trash2, Copy, ArrowUp, ArrowDown } from 'lucide-react';

interface BlockControlsProps {
  onDelete: () => void;
  onDuplicate: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  canMoveUp: boolean;
  canMoveDown: boolean;
  className?: string;
}

export function BlockControls({
  onDelete,
  onDuplicate,
  onMoveUp,
  onMoveDown,
  canMoveUp,
  canMoveDown,
  className = ''
}: BlockControlsProps) {
  return (
    <div className={`flex items-center space-x-1 bg-white rounded-lg shadow-lg border p-1 ${className}`}>
      {canMoveUp && (
        <Button
          size=\"sm\"
          variant=\"ghost\"
          onClick={(e) => {
            e.stopPropagation();
            onMoveUp();
          }}
          className=\"h-8 w-8 p-0\"
          title=\"Move up\"
        >
          <ArrowUp className=\"h-4 w-4\" />
        </Button>
      )}
      {canMoveDown && (
        <Button
          size=\"sm\"
          variant=\"ghost\"
          onClick={(e) => {
            e.stopPropagation();
            onMoveDown();
          }}
          className=\"h-8 w-8 p-0\"
          title=\"Move down\"
        >
          <ArrowDown className=\"h-4 w-4\" />
        </Button>
      )}
      <Button
        size=\"sm\"
        variant=\"ghost\"
        onClick={(e) => {
          e.stopPropagation();
          onDuplicate();
        }}
        className=\"h-8 w-8 p-0\"
        title=\"Duplicate\"
      >
        <Copy className=\"h-4 w-4\" />
      </Button>
      <Button
        size=\"sm\"
        variant=\"ghost\"
        onClick={(e) => {
          e.stopPropagation();
          onDelete();
        }}
        className=\"h-8 w-8 p-0 text-red-600 hover:text-red-700 hover:bg-red-50\"
        title=\"Delete\"
      >
        <Trash2 className=\"h-4 w-4\" />
      </Button>
    </div>
  );
}"