'use client'

import React from 'react'
import { MapPin } from 'lucide-react'
import { Checkpoint } from '@/lib/types'
import { OrganizationBrand } from '@/lib/types/enhanced'
import { BrandedCard } from '@/components/ui/branded-card'

interface CheckpointListProps {
  checkpoints: Checkpoint[]
  title: string
  brand: OrganizationBrand
  variant?: 'sound' | 'other'
}

export const CheckpointList = React.memo<CheckpointListProps>(function CheckpointList({ 
  checkpoints, 
  title, 
  brand, 
  variant = 'other' 
}) {
  if (checkpoints.length === 0) {
    return null
  }

  const iconColor = variant === 'sound' ? 'text-blue-600' : 'text-gray-600'
  const bgColor = variant === 'sound' ? 'bg-blue-100' : 'bg-gray-100'

  return (
    <BrandedCard brand={brand}>
      <h3 className="text-lg font-semibold text-gray-900 mb-4">{title}</h3>
      <div className="space-y-3">
        {checkpoints.map((checkpoint) => (
          <CheckpointItem
            key={checkpoint.id}
            checkpoint={checkpoint}
            iconColor={iconColor}
            bgColor={bgColor}
            showType={variant === 'other'}
          />
        ))}
      </div>
    </BrandedCard>
  )
}

interface CheckpointItemProps {
  checkpoint: Checkpoint
  iconColor: string
  bgColor: string
  showType: boolean
}

const CheckpointItem = React.memo<CheckpointItemProps>(function CheckpointItem({ 
  checkpoint, 
  iconColor, 
  bgColor, 
  showType 
}) {
  return (
    <div className="flex items-start p-3 border rounded-lg">
      <div className={`w-12 h-12 ${bgColor} rounded-lg flex items-center justify-center mr-3`}>
        <MapPin className={`w-6 h-6 ${iconColor}`} />
      </div>
      <div className="flex-1">
        <div className="font-medium text-gray-900">{checkpoint.title}</div>
        {checkpoint.description && (
          <div className="text-sm text-gray-600 mt-1">{checkpoint.description}</div>
        )}
        {checkpoint.category && !showType && (
          <div className="text-xs text-blue-600 mt-1 capitalize">
            {checkpoint.category === 'default' ? 'General' : checkpoint.category}
          </div>
        )}
        {showType && (
          <div className="text-xs text-gray-500 mt-1">
            Type: {checkpoint.type}
          </div>
        )}
      </div>
    </div>
  )
})