'use client';

import React from 'react';
import { GalleryBlock } from '@/lib/types';

interface GalleryPropertyEditorProps {
  block: GalleryBlock;
  onUpdate: (block: GalleryBlock) => void;
  organizationId: string;
  campaignId?: string;
}

export function GalleryPropertyEditor({ 
  block, 
  onUpdate, 
  organizationId, 
  campaignId 
}: GalleryPropertyEditorProps) {
  // TODO: Implement gallery property editor with image upload functionality
  return (
    <div className="text-center py-8 text-gray-500">
      <p>Gallery properties will be implemented with image upload functionality.</p>
      <p className="text-sm mt-2">
        This will include bulk image upload, reordering, and gallery layout options.
      </p>
    </div>
  );
}