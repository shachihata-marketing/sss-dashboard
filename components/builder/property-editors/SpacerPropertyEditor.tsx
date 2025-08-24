'use client';

import React from 'react';
import { SpacerBlock } from '@/lib/types';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

interface SpacerPropertyEditorProps {
  block: SpacerBlock;
  onUpdate: (block: SpacerBlock) => void;
}

export function SpacerPropertyEditor({ block, onUpdate }: SpacerPropertyEditorProps) {
  const updateProp = <K extends keyof SpacerBlock['props']>(key: K, value: SpacerBlock['props'][K]) => {
    onUpdate({
      ...block,
      props: {
        ...block.props,
        [key]: value
      }
    });
  };

  const quickHeights = [20, 40, 60, 80, 120, 160];

  return (
    <div className="space-y-6">
      <div>
        <Label htmlFor="spacer-height">Height (px)</Label>
        <Input
          id="spacer-height"
          type="number"
          min="8"
          max="200"
          value={block.props.height}
          onChange={(e) => updateProp('height', parseInt(e.target.value) || 40)}
        />
        <p className="text-sm text-gray-600 mt-1">
          Height between 8px and 200px
        </p>
      </div>

      <div className="space-y-2">
        <Label>Quick Heights</Label>
        <div className="grid grid-cols-3 gap-2">
          {quickHeights.map((height) => (
            <Button
              key={height}
              variant="outline"
              size="sm"
              onClick={() => updateProp('height', height)}
              className={block.props.height === height ? 'bg-blue-100 border-blue-400' : ''}
            >
              {height}px
            </Button>
          ))}
        </div>
      </div>
    </div>
  );
}