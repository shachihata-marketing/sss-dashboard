'use client'

import React from 'react'
import { GalleryBlock } from '@/lib/types'
import { cn } from '@/lib/utils'
import Image from 'next/image'

interface GalleryBlockComponentProps {
  block: GalleryBlock
  isEditing?: boolean
  isSelected?: boolean
  onClick?: () => void
}

export function GalleryBlockComponent({ 
  block, 
  isEditing = false, 
  isSelected = false, 
  onClick 
}: GalleryBlockComponentProps) {
  const { images, columns, spacing } = block.props

  const columnClasses = {
    2: 'grid-cols-1 md:grid-cols-2',
    3: 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3',
    4: 'grid-cols-1 md:grid-cols-2 lg:grid-cols-4'
  }

  const spacingClasses = {
    sm: 'gap-2',
    md: 'gap-4',
    lg: 'gap-6'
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
      <div className="max-w-6xl mx-auto">
        <div className={cn(
          'grid',
          columnClasses[columns],
          spacingClasses[spacing]
        )}>
          {images.map((image, index) => (
            <div key={index} className="group">
              <div className="relative overflow-hidden rounded-lg">
                <Image
                  src={image.src}
                  alt={image.alt}
                  width={400}
                  height={300}
                  className="w-full h-48 object-cover transition-transform group-hover:scale-105"
                />
                
                {/* Image overlay for editing mode */}
                {isEditing && (
                  <div className="absolute inset-0 bg-black bg-opacity-20 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <div className="bg-white px-2 py-1 rounded text-xs font-medium text-gray-700">
                      Edit
                    </div>
                  </div>
                )}
              </div>
              
              {image.caption && (
                <p className="mt-2 text-sm text-gray-600 text-center">
                  {image.caption}
                </p>
              )}
            </div>
          ))}
        </div>

        {images.length === 0 && (
          <div className="flex items-center justify-center h-48 border-2 border-dashed border-gray-300 rounded-lg">
            <div className="text-center">
              <div className="text-gray-400 mb-2">
                <svg className="mx-auto h-12 w-12" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              </div>
              <p className="text-gray-500">No images in gallery</p>
              {isEditing && (
                <p className="text-sm text-gray-400 mt-1">Click to add images</p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Editing overlay */}
      {isEditing && (
        <div className="absolute top-2 left-2 z-10">
          <div className="bg-orange-600 text-white px-2 py-1 rounded text-xs font-medium">
            Gallery Block ({images.length} images)
          </div>
        </div>
      )}
    </div>
  )
}

// Default gallery block data
export const createDefaultGalleryBlock = (): GalleryBlock => ({
  id: crypto.randomUUID(),
  type: 'GALLERY',
  props: {
    images: [
      { src: '/placeholder-image-1.jpg', alt: 'Gallery image 1' },
      { src: '/placeholder-image-2.jpg', alt: 'Gallery image 2' },
      { src: '/placeholder-image-3.jpg', alt: 'Gallery image 3' }
    ],
    columns: 3,
    spacing: 'md'
  }
})