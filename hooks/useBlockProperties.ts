import { useCallback } from 'react';
import { BuilderBlock } from '@/lib/types';

export interface UseBlockPropertiesReturn {
  getBlockIcon: (type: string) => string;
  getBlockDisplayName: (type: string) => string;
  formatBlockId: (id: string) => string;
}

export function useBlockProperties(): UseBlockPropertiesReturn {
  const getBlockIcon = useCallback((type: string): string => {
    const icons = {
      HERO: '🎯',
      TEXT: '📝',
      IMAGE: '🖼️',
      GALLERY: '🖼️',
      CTA: '🔗',
      SPACER: '📏'
    };
    return icons[type as keyof typeof icons] || '📦';
  }, []);

  const getBlockDisplayName = useCallback((type: string): string => {
    return type.charAt(0) + type.slice(1).toLowerCase() + ' Block';
  }, []);

  const formatBlockId = useCallback((id: string): string => {
    return `${id.slice(0, 8)}...`;
  }, []);

  return {
    getBlockIcon,
    getBlockDisplayName,
    formatBlockId,
  };
}