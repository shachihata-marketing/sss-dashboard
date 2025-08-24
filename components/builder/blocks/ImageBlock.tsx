'use client'

import React from 'react'
import { ImageBlock } from '@/lib/types'
import { cn } from '@/lib/utils'
import Image from 'next/image'

interface ImageBlockComponentProps {
  block: ImageBlock
  isEditing?: boolean
  isSelected?: boolean
  onClick?: () => void
}

export function ImageBlockComponent({ 
  block, 
  isEditing = false, 
  isSelected = false, 
  onClick 
}: ImageBlockComponentProps) {
  const { src, alt, caption, width, height, alignment } = block.props

  const alignmentClasses = {
    left: 'justify-start',
    center: 'justify-center',
    right: 'justify-end'
  }

  return (
    <div
      className={cn(
        'relative px-6 py-4',
        isEditing && 'cursor-pointer hover:bg-gray-50',
        isSelected && 'ring-2 ring-blue-500 bg-blue-50'
      )}
      onClick={onClick}
    >
      <div className={cn('flex', alignmentClasses[alignment])}>
        <div className="max-w-full">
          <div className="relative">
            <Image
              src={src}
              alt={alt}
              width={width || 800}
              height={height || 600}
              className="rounded-lg shadow-md max-w-full h-auto"
              style={{
                width: width ? `${width}px` : 'auto',
                height: height ? `${height}px` : 'auto',
                maxWidth: '100%'
              }}
            />
            
            {/* Image overlay for editing mode */}
            {isEditing && (
              <div className="absolute inset-0 bg-black bg-opacity-20 rounded-lg flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity">
                <div className="bg-white px-3 py-1 rounded text-sm font-medium text-gray-700">
                  Click to edit image
                </div>
              </div>
            )}
          </div>
          
          {caption && (
            <p className="mt-2 text-sm text-gray-600 text-center italic">
              {caption}
            </p>
          )}
        </div>
      </div>

      {/* Editing overlay */}
      {isEditing && (
        <div className="absolute top-2 left-2 z-10">
          <div className="bg-purple-600 text-white px-2 py-1 rounded text-xs font-medium">
            Image Block
          </div>
        </div>
      )}
    </div>
  )
}

// Default image block data
export const createDefaultImageBlock = (): ImageBlock => ({
  id: crypto.randomUUID(),
  type: 'IMAGE',
  props: {
    src: '/placeholder-image.jpg',
    alt: 'Placeholder image',
    alignment: 'center'
  }
})