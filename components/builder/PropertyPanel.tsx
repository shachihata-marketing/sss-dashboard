'use client'

import React from 'react'
import { BuilderBlock, HeroBlock, TextBlock, ImageBlock, GalleryBlock, CTABlock, SpacerBlock } from '@/lib/types'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Badge } from '@/components/ui/badge'
import { ImageUpload, GalleryImageUpload } from '@/components/ui/image-upload'
import { Trash2, Plus, Upload } from 'lucide-react'

interface PropertyPanelProps {
  block: BuilderBlock
  onBlockUpdate: (updatedBlock: BuilderBlock) => void
  organizationId: string
  campaignId?: string
  onClose?: () => void
}

interface ColorPickerProps {
  value?: string
  onChange: (color: string) => void
  label: string
}

function ColorPicker({ value, onChange, label }: ColorPickerProps) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <div className="flex items-center space-x-2">
        <div className="relative">
          <Input
            type="color"
            value={value || '#000000'}
            onChange={(e) => onChange(e.target.value)}
            className="w-12 h-8 p-1 border rounded cursor-pointer"
          />
        </div>
        <Input
          type="text"
          value={value || ''}
          onChange={(e) => onChange(e.target.value)}
          placeholder="#000000"
          className="flex-1 font-mono text-sm"
        />
        {value && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onChange('')}
            className="h-8 w-8 p-0"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        )}
      </div>
    </div>
  )
}

function HeroPropertyPanel({ 
  block, 
  onUpdate, 
  organizationId, 
  campaignId 
}: { 
  block: HeroBlock; 
  onUpdate: (block: HeroBlock) => void;
  organizationId: string;
  campaignId?: string;
}) {
  const updateProp = <K extends keyof HeroBlock['props']>(key: K, value: HeroBlock['props'][K]) => {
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
        <Label htmlFor="hero-title">Title</Label>
        <Input
          id="hero-title"
          value={block.props.title}
          onChange={(e) => updateProp('title', e.target.value)}
          placeholder="Enter hero title"
        />
      </div>

      <div>
        <Label htmlFor="hero-subtitle">Subtitle</Label>
        <Textarea
          id="hero-subtitle"
          value={block.props.subtitle || ''}
          onChange={(e) => updateProp('subtitle', e.target.value)}
          placeholder="Enter hero subtitle (optional)"
          rows={3}
        />
      </div>

      <div>
        <Label htmlFor="hero-alignment">Text Alignment</Label>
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

      <Separator />

      <ImageUpload
        label="Background Image"
        value={block.props.backgroundImage || ''}
        onChange={(url) => updateProp('backgroundImage', url)}
        bucket="page-images"
        organizationId={organizationId}
        campaignId={campaignId}
        folder="hero-backgrounds"
        placeholder="Upload background image or enter URL"
      />

      <ColorPicker
        label="Background Color"
        value={block.props.backgroundColor}
        onChange={(color) => updateProp('backgroundColor', color)}
      />

      <ColorPicker
        label="Text Color"
        value={block.props.textColor}
        onChange={(color) => updateProp('textColor', color)}
      />
    </div>
  )
}

function TextPropertyPanel({ block, onUpdate }: { block: TextBlock; onUpdate: (block: TextBlock) => void }) {
  const updateProp = <K extends keyof TextBlock['props']>(key: K, value: TextBlock['props'][K]) => {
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