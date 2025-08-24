'use client';

import React from 'react';

interface DragHandleProps {
  className?: string;
}

export function DragHandle({ className = '' }: DragHandleProps) {
  return (
    <div className={`opacity-0 group-hover:opacity-100 transition-opacity cursor-move ${className}`}>
      <div className=\"bg-gray-700 text-white p-1 rounded\" title=\"Drag to reorder\">
        <svg className=\"w-4 h-4\" fill=\"none\" viewBox=\"0 0 24 24\" stroke=\"currentColor\">
          <path 
            strokeLinecap=\"round\" 
            strokeLinejoin=\"round\" 
            strokeWidth={2} 
            d=\"M7 16V4m0 0L3 8m4-4l4 4m6 0v12m0 0l4-4m-4 4l-4-4\" 
          />
        </svg>
      </div>
    </div>
  );
}"