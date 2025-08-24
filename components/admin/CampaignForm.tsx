'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { CreateCampaign, UpdateCampaign } from '@/lib/types';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { AlertCircle } from 'lucide-react';

// Custom hooks
import { useFormValidation } from '@/hooks/useFormValidation';
import { useOrganizationContext } from '@/hooks/useOrganizationContext';
import { useCampaignOperations } from '@/hooks/useCampaignOperations';
import { useSlugValidation } from '@/hooks/useSlugValidation';
import { useFpDbValidation } from '@/hooks/useFpDbValidation';

// Form sections
import { BasicInformationSection } from './campaign-form/BasicInformationSection';
import { EFP2KitConfigurationSection } from './campaign-form/EFP2KitConfigurationSection';
import { CampaignPreviewSection } from './campaign-form/CampaignPreviewSection';
import { CampaignFormActions } from './campaign-form/CampaignFormActions';

interface CampaignFormProps {
  initialData?: Partial<CreateCampaign>;
  campaignId?: string;
  organizationId?: string;
  isEdit?: boolean;
}

export function CampaignForm({ 
  initialData, 
  campaignId, 
  organizationId,
  isEdit = false 
}: CampaignFormProps) {
  const router = useRouter();
  
  // Form state
  const [formData, setFormData] = useState<Partial<CreateCampaign>>({
    organization_id: organizationId || '',
    title: '',
    slug: '',
    summary: '',
    fp_db_url: '',
    min_stamps: 0,
    ...initialData
  });

  // Custom hooks
  const { errors, setErrors, clearError, getError } = useFormValidation();
  const { organizations, selectedOrganization } = useOrganizationContext(organizationId);
  const { loading, error: operationError, createCampaign, updateCampaign, clearError: clearOperationError } = useCampaignOperations({
    organizationId,
    onError: (error) => console.error('Campaign operation error:', error)
  });
  const { slugAvailable, checkSlugAvailability } = useSlugValidation();
  const { fpDbUrlStatus, validateFpDbUrl } = useFpDbValidation();

  // Auto-generate slug from title
  const generateSlug = useCallback((title: string) => {
    return title
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .trim();
  }, []);

  // Handle field changes
  const handleFieldChange = useCallback((field: keyof CreateCampaign, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    
    // Clear validation errors for this field
    clearError(field);
    clearOperationError();

    // Auto-generate slug from title
    if (field === 'title' && typeof value === 'string') {
      const newSlug = generateSlug(value);
      setFormData(prev => ({ ...prev, slug: newSlug }));
      if (formData.organization_id) {
        checkSlugAvailability(newSlug, formData.organization_id, campaignId);
      }
    }

    // Check slug availability
    if (field === 'slug' && formData.organization_id) {
      checkSlugAvailability(value, formData.organization_id, campaignId);
    }

    // Organization change - check slug availability
    if (field === 'organization_id' && formData.slug) {
      checkSlugAvailability(formData.slug, value, campaignId);
    }

    // Validate fp_db_url with debounce
    if (field === 'fp_db_url') {
      const timeoutId = setTimeout(() => validateFpDbUrl(value), 500);
      return () => clearTimeout(timeoutId);
    }
  }, [formData.organization_id, formData.slug, generateSlug, checkSlugAvailability, campaignId, validateFpDbUrl, clearError, clearOperationError]);

  // Handle form submission
  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    
    try {
      if (isEdit && campaignId) {
        await updateCampaign(campaignId, formData as UpdateCampaign);
      } else {
        await createCampaign(formData as CreateCampaign);
      }
    } catch (error) {
      // Error handling is managed by the hook
      console.error('Form submission error:', error);
    }
  }, [isEdit, campaignId, formData, createCampaign, updateCampaign]);

  // Convert validation errors to simple format
  const simpleErrors = Object.fromEntries(
    Object.entries(errors).map(([key, messages]) => [key, messages[0]])
  );

  // Determine if submit should be disabled
  const isSubmitDisabled = (
    fpDbUrlStatus === 'invalid' || 
    slugAvailable === false ||
    !formData.title ||
    !formData.slug ||
    !formData.fp_db_url ||
    !formData.organization_id
  );

  // Get selected organization
  const selectedOrg = selectedOrganization || organizations.find(org => org.id === formData.organization_id);

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* General Error */}
      {operationError && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{operationError}</AlertDescription>
        </Alert>
      )}

      {/* Basic Information */}
      <BasicInformationSection
        formData={formData}
        organizations={organizations}
        organizationId={organizationId}
        selectedOrg={selectedOrg}
        slugAvailable={slugAvailable}
        errors={simpleErrors}
        onFieldChange={handleFieldChange}
      />

      {/* EFP2Kit Configuration */}
      <EFP2KitConfigurationSection
        formData={formData}
        fpDbUrlStatus={fpDbUrlStatus}
        errors={simpleErrors}
        onFieldChange={handleFieldChange}
      />

      {/* Campaign Preview */}
      {selectedOrg && formData.slug && (
        <CampaignPreviewSection
          selectedOrg={selectedOrg}
          slug={formData.slug}
        />
      )}

      {/* Form Actions */}
      <CampaignFormActions
        loading={loading}
        isEdit={isEdit}
        isSubmitDisabled={isSubmitDisabled}
        onCancel={() => router.back()}
      />
    </form>
  );
}