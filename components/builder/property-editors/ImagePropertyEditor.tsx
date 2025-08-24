'use client';

import React from 'react';
import { ImageBlock } from '@/lib/types';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ImageUpload } from '@/components/ui/image-upload';

interface ImagePropertyEditorProps {
  block: ImageBlock;
  onUpdate: (block: ImageBlock) => void;
  organizationId: string;
  campaignId?: string;
}

export function ImagePropertyEditor({ 
  block, 
  onUpdate, 
  organizationId, 
  campaignId 
}: ImagePropertyEditorProps) {
  const updateProp = <K extends keyof ImageBlock['props']>(key: K, value: ImageBlock['props'][K]) => {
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
      <ImageUpload
        label="Image"
        value={block.props.src}
        onChange={(url) => updateProp('src', url)}
        bucket="page-images"
        organizationId={organizationId}
        campaignId={campaignId}
        folder="content-images"
        placeholder="Upload image or enter URL"
      />

      <div>
        <Label htmlFor="image-alt">Alt Text</Label>
        <Input
          id="image-alt"
          value={block.props.alt}
          onChange={(e) => updateProp('alt', e.target.value)}
          placeholder="Describe the image"
        />
      </div>

      <div>
        <Label htmlFor="image-caption">Caption</Label>
        <Input
          id="image-caption"
          value={block.props.caption || ''}
          onChange={(e) => updateProp('caption', e.target.value)}
          placeholder="Optional image caption"
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="image-width">Width (px)</Label>
          <Input
            id="image-width"
            type="number"
            value={block.props.width || ''}
            onChange={(e) => updateProp('width', e.target.value ? parseInt(e.target.value) : undefined)}
            placeholder="Auto"
          />
        </div>
        <div>
          <Label htmlFor="image-height">Height (px)</Label>
          <Input
            id="image-height"
            type="number"
            value={block.props.height || ''}
            onChange={(e) => updateProp('height', e.target.value ? parseInt(e.target.value) : undefined)}
            placeholder="Auto"
          />
        </div>
      </div>

      <div>
        <Label htmlFor="image-alignment">Alignment</Label>
        <Select
          value={block.props.alignment}
          onValueChange={(value: 'left' | 'center' | 'right') => updateProp('alignment', value)}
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
    </div>
  );
}