'use client';

import React, { useCallback } from 'react';
import { BuilderBlock, HeroBlock, TextBlock, ImageBlock, GalleryBlock, CTABlock, SpacerBlock } from '@/lib/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';

// Property editors
import {
  HeroPropertyEditor,
  TextPropertyEditor,
  ImagePropertyEditor,
  CTAPropertyEditor,
  SpacerPropertyEditor,
  GalleryPropertyEditor,
} from './property-editors';

// Custom hook
import { useBlockProperties } from '@/hooks/useBlockProperties';

interface PropertyPanelProps {
  block: BuilderBlock;
  onBlockUpdate: (updatedBlock: BuilderBlock) => void;
  organizationId: string;
  campaignId?: string;
  onClose?: () => void;
}

export function PropertyPanel({ 
  block, 
  onBlockUpdate, 
  organizationId, 
  campaignId, 
  onClose 
}: PropertyPanelProps) {
  const { getBlockIcon, getBlockDisplayName, formatBlockId } = useBlockProperties();

  const handleUpdate = useCallback((updatedBlock: BuilderBlock) => {
    onBlockUpdate(updatedBlock);
  }, [onBlockUpdate]);

  const renderPropertyEditor = useCallback(() => {
    const commonProps = {
      organizationId,
      campaignId,
      onUpdate: handleUpdate,
    };

    switch (block.type) {
      case 'HERO':
        return (
          <HeroPropertyEditor 
            block={block as HeroBlock} 
            {...commonProps}
          />
        );
      case 'TEXT':
        return (
          <TextPropertyEditor 
            block={block as TextBlock} 
            onUpdate={handleUpdate}
          />
        );
      case 'IMAGE':
        return (
          <ImagePropertyEditor 
            block={block as ImageBlock} 
            {...commonProps}
          />
        );
      case 'CTA':
        return (
          <CTAPropertyEditor 
            block={block as CTABlock} 
            onUpdate={handleUpdate}
          />
        );
      case 'SPACER':
        return (
          <SpacerPropertyEditor 
            block={block as SpacerBlock} 
            onUpdate={handleUpdate}
          />
        );
      case 'GALLERY':
        return (
          <GalleryPropertyEditor 
            block={block as GalleryBlock} 
            {...commonProps}
          />
        );
      default:
        return (
          <div className="text-center py-8 text-gray-500">
            <p>Property editor for {block.type} is not implemented yet.</p>
          </div>
        );
    }
  }, [block, handleUpdate, organizationId, campaignId]);

  return (
    <Card className="h-full rounded-none border-0">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <span className="text-lg">{getBlockIcon(block.type)}</span>
            <CardTitle className="text-lg">
              {getBlockDisplayName(block.type)}
            </CardTitle>
          </div>
          {onClose && (
            <Button variant="ghost" size="sm" onClick={onClose}>
              ✕
            </Button>
          )}
        </div>
        <div className="flex items-center space-x-2">
          <Badge variant="outline" className="text-xs">
            ID: {formatBlockId(block.id)}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        <ScrollArea className="h-[calc(100vh-12rem)]">
          <div className="p-4">
            {renderPropertyEditor()}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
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
  )
}

function ImagePropertyPanel({ 
  block, 
  onUpdate, 
  organizationId, 
  campaignId 
}: { 
  block: ImageBlock; 
  onUpdate: (block: ImageBlock) => void;
  organizationId: string;
  campaignId?: string;
}) {
  const updateProp = <K extends keyof ImageBlock['props']>(key: K, value: ImageBlock['props'][K]) => {
    onUpdate({
      ...block,
      props: {
        ...block.props,
        [key]: value
      }
    })
  }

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
  )
}

function CTAPropertyPanel({ block, onUpdate }: { block: CTABlock; onUpdate: (block: CTABlock) => void }) {
  const updateProp = <K extends keyof CTABlock['props']>(key: K, value: CTABlock['props'][K]) => {
    onUpdate({
      ...block,
      props: {
        ...block.props,
        [key]: value
      }
    })
  }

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
  )
}

function SpacerPropertyPanel({ block, onUpdate }: { block: SpacerBlock; onUpdate: (block: SpacerBlock) => void }) {
  const updateProp = <K extends keyof SpacerBlock['props']>(key: K, value: SpacerBlock['props'][K]) => {
    onUpdate({
      ...block,
      props: {
        ...block.props,
        [key]: value
      }
    })
  }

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
          {[20, 40, 60, 80, 120, 160].map((height) => (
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
  )
}

export function PropertyPanel({ 
  block, 
  onBlockUpdate, 
  organizationId, 
  campaignId, 
  onClose 
}: PropertyPanelProps) {
  const handleUpdate = (updatedBlock: BuilderBlock) => {
    onBlockUpdate(updatedBlock)
  }

  const getBlockIcon = (type: string) => {
    const icons = {
      HERO: '🎯',
      TEXT: '📝',
      IMAGE: '🖼️',
      GALLERY: '🖼️',
      CTA: '🔗',
      SPACER: '📏'
    }
    return icons[type as keyof typeof icons] || '📦'
  }

  return (
    <Card className="h-full rounded-none border-0">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <span className="text-lg">{getBlockIcon(block.type)}</span>
            <CardTitle className="text-lg">
              {block.type.charAt(0) + block.type.slice(1).toLowerCase()} Block
            </CardTitle>
          </div>
          {onClose && (
            <Button variant="ghost" size="sm" onClick={onClose}>
              ✕
            </Button>
          )}
        </div>
        <div className="flex items-center space-x-2">
          <Badge variant="outline" className="text-xs">
            ID: {block.id.slice(0, 8)}...
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        <ScrollArea className="h-[calc(100vh-12rem)]">
          <div className="p-4">
            {block.type === 'HERO' && (
              <HeroPropertyPanel 
                block={block as HeroBlock} 
                onUpdate={handleUpdate}
                organizationId={organizationId}
                campaignId={campaignId}
              />
            )}
            {block.type === 'TEXT' && (
              <TextPropertyPanel 
                block={block as TextBlock} 
                onUpdate={handleUpdate} 
              />
            )}
            {block.type === 'IMAGE' && (
              <ImagePropertyPanel 
                block={block as ImageBlock} 
                onUpdate={handleUpdate}
                organizationId={organizationId}
                campaignId={campaignId}
              />
            )}
            {block.type === 'CTA' && (
              <CTAPropertyPanel 
                block={block as CTABlock} 
                onUpdate={handleUpdate} 
              />
            )}
            {block.type === 'SPACER' && (
              <SpacerPropertyPanel 
                block={block as SpacerBlock} 
                onUpdate={handleUpdate} 
              />
            )}
            {block.type === 'GALLERY' && (
              <div className="text-center py-8 text-gray-500">
                <p>Gallery properties will be implemented with image upload functionality.</p>
              </div>
            )}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  )
}