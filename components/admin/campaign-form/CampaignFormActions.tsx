'use client';

import React from 'react';
import { Save } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface CampaignFormActionsProps {
  loading: boolean;
  isEdit: boolean;
  isSubmitDisabled: boolean;
  onCancel: () => void;
}

export function CampaignFormActions({
  loading,
  isEdit,
  isSubmitDisabled,
  onCancel,
}: CampaignFormActionsProps) {
  return (
    <div className="flex justify-end gap-4">
      <Button
        type="button"
        variant="outline"
        onClick={onCancel}
        disabled={loading}
      >
        Cancel
      </Button>
      <Button
        type="submit"
        disabled={loading || isSubmitDisabled}
      >
        {loading && (
          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
        )}
        <Save className="w-4 h-4 mr-2" />
        {isEdit ? 'Update Campaign' : 'Create Campaign'}
      </Button>
    </div>
  );
}