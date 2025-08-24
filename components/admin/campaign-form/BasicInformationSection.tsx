'use client';

import React from 'react';
import { FileText } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Organization } from '@/lib/types';

interface BasicInformationSectionProps {
  formData: {
    organization_id: string;
    title: string;
    slug: string;
    summary?: string;
    min_stamps: number;
  };
  organizations: Organization[];
  organizationId?: string;
  selectedOrg?: Organization;
  slugAvailable: boolean | null;
  errors: Record<string, string>;
  onFieldChange: (field: string, value: any) => void;
}

export function BasicInformationSection({
  formData,
  organizations,
  organizationId,
  selectedOrg,
  slugAvailable,
  errors,
  onFieldChange,
}: BasicInformationSectionProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FileText className="w-5 h-5" />
          Basic Information
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Organization Selection */}
        {!organizationId && (
          <div>
            <Label htmlFor="organization">Organization *</Label>
            <Select
              value={formData.organization_id}
              onValueChange={(value) => onFieldChange('organization_id', value)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select organization" />
              </SelectTrigger>
              <SelectContent>
                {organizations.map((org) => (
                  <SelectItem key={org.id} value={org.id}>
                    {org.name} ({org.subdomain})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.organization_id && (
              <p className="text-sm text-red-600 mt-1">
                {errors.organization_id}
              </p>
            )}
          </div>
        )}

        {/* Campaign Title */}
        <div>
          <Label htmlFor="title">Campaign Title *</Label>
          <Input
            id="title"
            value={formData.title}
            onChange={(e) => onFieldChange('title', e.target.value)}
            placeholder="Enter campaign title"
            className={errors.title ? 'border-red-500' : ''}
          />
          {errors.title && (
            <p className="text-sm text-red-600 mt-1">
              {errors.title}
            </p>
          )}
        </div>

        {/* Campaign Slug */}
        <div>
          <Label htmlFor="slug">Campaign Slug *</Label>
          <div className="flex">
            <div className="flex items-center px-3 bg-gray-100 border border-r-0 rounded-l-md text-sm text-gray-600">
              {selectedOrg?.subdomain || 'org'}.company.com/
            </div>
            <Input
              id="slug"
              value={formData.slug}
              onChange={(e) => onFieldChange('slug', e.target.value)}
              placeholder="campaign-slug"
              className={`rounded-l-none ${errors.slug ? 'border-red-500' : ''}`}
            />
          </div>
          {slugAvailable === false && (
            <p className="text-sm text-red-600 mt-1">
              This slug is already taken in this organization
            </p>
          )}
          {slugAvailable === true && (
            <p className="text-sm text-green-600 mt-1">
              Slug is available
            </p>
          )}
          {errors.slug && (
            <p className="text-sm text-red-600 mt-1">
              {errors.slug}
            </p>
          )}
        </div>

        {/* Campaign Summary */}
        <div>
          <Label htmlFor="summary">Campaign Summary</Label>
          <Textarea
            id="summary"
            value={formData.summary || ''}
            onChange={(e) => onFieldChange('summary', e.target.value)}
            placeholder="Brief description of the campaign"
            rows={3}
            className={errors.summary ? 'border-red-500' : ''}
          />
          {errors.summary && (
            <p className="text-sm text-red-600 mt-1">
              {errors.summary}
            </p>
          )}
        </div>

        {/* Minimum Stamps */}
        <div>
          <Label htmlFor="min_stamps">Minimum Stamps Required</Label>
          <Input
            id="min_stamps"
            type="number"
            min="0"
            value={formData.min_stamps}
            onChange={(e) => onFieldChange('min_stamps', parseInt(e.target.value) || 0)}
            className={errors.min_stamps ? 'border-red-500' : ''}
          />
          <p className="text-sm text-gray-600 mt-1">
            Minimum number of stamps required for completion (can be overridden by completion policy)
          </p>
          {errors.min_stamps && (
            <p className="text-sm text-red-600 mt-1">
              {errors.min_stamps}
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}