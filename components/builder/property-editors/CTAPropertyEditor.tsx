'use client';

import React from 'react';
import { CTABlock } from '@/lib/types';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';

interface CTAPropertyEditorProps {
  block: CTABlock;
  onUpdate: (block: CTABlock) => void;
}

export function CTAPropertyEditor({ block, onUpdate }: CTAPropertyEditorProps) {
  const updateProp = <K extends keyof CTABlock['props']>(key: K, value: CTABlock['props'][K]) => {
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
        <Label htmlFor="cta-text">Button Text</Label>
        <Input
          id="cta-text"
          value={block.props.text}
          onChange={(e) => updateProp('text', e.target.value)}
          placeholder="Enter button text"
        />
      </div>

      <div>
        <Label htmlFor="cta-style">Button Style</Label>
        <Select
          value={block.props.style}
          onValueChange={(value: 'primary' | 'secondary' | 'outline') => updateProp('style', value)}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="primary">Primary</SelectItem>
            <SelectItem value="secondary">Secondary</SelectItem>
            <SelectItem value="outline">Outline</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div>
        <Label htmlFor="cta-size">Button Size</Label>
        <Select
          value={block.props.size}
          onValueChange={(value: 'sm' | 'md' | 'lg') => updateProp('size', value)}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="sm">Small</SelectItem>
            <SelectItem value="md">Medium</SelectItem>
            <SelectItem value="lg">Large</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Separator />

      <div>
        <Label htmlFor="cta-action">Action Type</Label>
        <Select
          value={block.props.onClick || 'CUSTOM'}
          onValueChange={(value: 'START_COLLECTION' | 'VIEW_REWARDS' | 'CUSTOM') => updateProp('onClick', value)}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="START_COLLECTION">Start Collection</SelectItem>
            <SelectItem value="VIEW_REWARDS">View Rewards</SelectItem>
            <SelectItem value="CUSTOM">Custom Link</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {block.props.onClick === 'CUSTOM' && (
        <div>
          <Label htmlFor="cta-href">Link URL</Label>
          <Input
            id="cta-href"
            value={block.props.href || ''}
            onChange={(e) => updateProp('href', e.target.value)}
            placeholder="https://example.com"
          />
        </div>
      )}
    </div>
  );
}