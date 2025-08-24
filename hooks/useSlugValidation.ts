import { useState, useCallback, useEffect } from 'react';

export interface UseSlugValidationReturn {
  slugAvailable: boolean | null;
  checkSlugAvailability: (slug: string, orgId: string, excludeId?: string) => Promise<void>;
  isChecking: boolean;
}

export function useSlugValidation(): UseSlugValidationReturn {
  const [slugAvailable, setSlugAvailable] = useState<boolean | null>(null);
  const [isChecking, setIsChecking] = useState(false);

  const checkSlugAvailability = useCallback(async (
    slug: string, 
    orgId: string, 
    excludeId?: string
  ) => {
    if (!slug || !orgId) {
      setSlugAvailable(null);
      return;
    }

    setIsChecking(true);

    try {
      const params = new URLSearchParams({
        organization_id: orgId,
        slug: slug,
        ...(excludeId && { exclude_id: excludeId })
      });
      
      const response = await fetch(`/api/admin/campaigns/check-slug?${params}`);
      const data = await response.json();
      setSlugAvailable(data.available);
    } catch (error) {
      console.error('Error checking slug availability:', error);
      setSlugAvailable(null);
    } finally {
      setIsChecking(false);
    }
  }, []);

  return {
    slugAvailable,
    checkSlugAvailability,
    isChecking,
  };
}