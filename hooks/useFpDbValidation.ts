import { useState, useCallback } from 'react';

export type FpDbUrlStatus = 'checking' | 'valid' | 'invalid' | null;

export interface UseFpDbValidationReturn {
  fpDbUrlStatus: FpDbUrlStatus;
  validateFpDbUrl: (url: string) => Promise<void>;
  isValidating: boolean;
}

export function useFpDbValidation(): UseFpDbValidationReturn {
  const [fpDbUrlStatus, setFpDbUrlStatus] = useState<FpDbUrlStatus>(null);
  const [isValidating, setIsValidating] = useState(false);

  const validateFpDbUrl = useCallback(async (url: string) => {
    if (!url || !url.startsWith('https://') || !url.endsWith('/packed.db')) {
      setFpDbUrlStatus('invalid');
      return;
    }

    setIsValidating(true);
    setFpDbUrlStatus('checking');
    
    try {
      const response = await fetch('/api/admin/validate-packed-db', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url })
      });
      
      const data = await response.json();
      setFpDbUrlStatus(data.success ? 'valid' : 'invalid');
    } catch (error) {
      console.error('Error validating FP database URL:', error);
      setFpDbUrlStatus('invalid');
    } finally {
      setIsValidating(false);
    }
  }, []);

  return {
    fpDbUrlStatus,
    validateFpDbUrl,
    isValidating,
  };
}