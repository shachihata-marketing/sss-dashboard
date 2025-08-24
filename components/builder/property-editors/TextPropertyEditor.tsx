'use client';

import React from 'react';
import { TextBlock } from '@/lib/types';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ColorPicker } from './ColorPicker';

interface TextPropertyEditorProps {
  block: TextBlock;
  onUpdate: (block: TextBlock) => void;
}

export function TextPropertyEditor({ block, onUpdate }: TextPropertyEditorProps) {
  const updateProp = <K extends keyof TextBlock['props']>(key: K, value: TextBlock['props'][K]) => {
    onUpdate({
      ...block,
      props: {
        ...block.props,
        [key]: value
      }
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <Label htmlFor="text-content">Content</Label>
        <Textarea
          id="text-content"
          value={block.props.content}
          onChange={(e) => updateProp('content', e.target.value)}
          placeholder="Enter your text content"
          rows={6}
        />
      </div>

      <div>
        <Label htmlFor="text-size">Font Size</Label>
        <Select
          value={block.props.fontSize}
          onValueChange={(value: 'sm' | 'md' | 'lg' | 'xl') => updateProp('fontSize', value)}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="sm">Small</SelectItem>
            <SelectItem value="md">Medium</SelectItem>
            <SelectItem value="lg">Large</SelectItem>
            <SelectItem value="xl">Extra Large</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div>
        <Label htmlFor="text-align">Text Alignment</Label>
        <Select
          value={block.props.textAlign}
          onValueChange={(value: 'left' | 'center' | 'right') => updateProp('textAlign', value)}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="left">Left</SelectItem>
            <SelectItem value="center">Center</SelectItem>
            <SelectItem value="right">Right</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <ColorPicker
        label="Text Color"
        value={block.props.color}
        onChange={(color) => updateProp('color', color)}
      />
    </div>
  );
}