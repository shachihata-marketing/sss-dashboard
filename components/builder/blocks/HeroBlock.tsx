'use client'

import React from 'react'
import { HeroBlock } from '@/lib/types'
import { cn } from '@/lib/utils'

interface HeroBlockComponentProps {
  block: HeroBlock
  isEditing?: boolean
  isSelected?: boolean
  onClick?: () => void
}

export function HeroBlockComponent({ 
  block, 
  isEditing = false, 
  isSelected = false, 
  onClick 
}: HeroBlockComponentProps) {
  const { title, subtitle, backgroundImage, backgroundColor, textColor, alignment } = block.props

  const alignmentClasses = {
    left: 'text-left items-start',
    center: 'text-center items-center',
    right: 'text-right items-end'
  }

  const containerStyle: React.CSSProperties = {
    backgroundColor: backgroundColor || undefined,
    backgroundImage: backgroundImage ? `url(${backgroundImage})` : undefined,
    backgroundSize: 'cover',
    backgroundPosition: 'center',
    backgroundRepeat: 'no-repeat',
    color: textColor || undefined
  }

  return (
    <div
      className={cn(
        'relative min-h-[400px] flex flex-col justify-center px-6 py-16',
        alignmentClasses[alignment],
        isEditing && 'cursor-pointer',
        isSelected && 'ring-2 ring-blue-500',
        !backgroundImage && !backgroundColor && 'bg-gradient-to-br from-blue-600 to-purple-700'
      )}
      style={containerStyle}
      onClick={onClick}
    >
      {/* Overlay for better text readability when using background image */}
      {backgroundImage && (
        <div className="absolute inset-0 bg-black bg-opacity-40" />
      )}
      
      <div className="relative z-10 max-w-4xl mx-auto w-full">
        <h1 
          className={cn(
            'text-4xl md:text-5xl lg:text-6xl font-bold mb-4',
            !textColor && 'text-white'
          )}
        >
          {title}
        </h1>
        
        {subtitle && (
          <p 
            className={cn(
              'text-lg md:text-xl lg:text-2xl opacity-90',
              !textColor && 'text-white'
            )}
          >
            {subtitle}
          </p>
        )}
      </div>

      {/* Editing overlay */}
      {isEditing && (
        <div className="absolute top-2 left-2 z-20">
          <div className="bg-blue-600 text-white px-2 py-1 rounded text-xs font-medium">
            Hero Block
          </div>
        </div>
      )}
    </div>
  )
}

// Default hero block data
export const createDefaultHeroBlock = (): HeroBlock => ({
  id: crypto.randomUUID(),
  type: 'HERO',
  props: {
    title: 'Welcome to Our Campaign',
    subtitle: 'Discover amazing rewards and collect stamps',
    alignment: 'center'
  }
})