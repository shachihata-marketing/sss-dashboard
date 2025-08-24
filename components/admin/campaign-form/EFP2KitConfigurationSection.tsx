'use client';

import React from 'react';
import { Globe } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface EFP2KitConfigurationSectionProps {
  formData: {
    fp_db_url: string;
  };
  fpDbUrlStatus: 'checking' | 'valid' | 'invalid' | null;
  errors: Record<string, string>;
  onFieldChange: (field: string, value: string) => void;
}

export function EFP2KitConfigurationSection({
  formData,
  fpDbUrlStatus,
  errors,
  onFieldChange,
}: EFP2KitConfigurationSectionProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Globe className="w-5 h-5" />
          EFP2Kit Configuration
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <Label htmlFor="fp_db_url">Packed.db URL *</Label>
          <div className="space-y-2">
            <Input
              id="fp_db_url"
              value={formData.fp_db_url}
              onChange={(e) => onFieldChange('fp_db_url', e.target.value)}
              placeholder="https://cdn.example.com/path/to/packed.db"
              className={errors.fp_db_url ? 'border-red-500' : ''}
            />
            {fpDbUrlStatus === 'checking' && (
              <p className="text-sm text-blue-600">Checking URL accessibility...</p>
            )}
            {fpDbUrlStatus === 'valid' && (
              <p className="text-sm text-green-600">✓ URL is accessible</p>
            )}
            {fpDbUrlStatus === 'invalid' && (
              <p className="text-sm text-red-600">✗ URL is not accessible or invalid format</p>
            )}
            <p className="text-sm text-gray-600">
              URL must be HTTPS and end with '/packed.db'. This file contains the sound fingerprint database for EFP2Kit.
            </p>
          </div>
          {errors.fp_db_url && (
            <p className="text-sm text-red-600 mt-1">
              {errors.fp_db_url}
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}