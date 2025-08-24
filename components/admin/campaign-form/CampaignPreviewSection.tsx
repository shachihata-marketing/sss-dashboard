'use client';

import React from 'react';
import { Globe, ExternalLink } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Organization } from '@/lib/types';

interface CampaignPreviewSectionProps {
  selectedOrg: Organization;
  slug: string;
}

export function CampaignPreviewSection({
  selectedOrg,
  slug,
}: CampaignPreviewSectionProps) {
  if (!selectedOrg || !slug) {
    return null;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Campaign Preview</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="bg-gray-50 p-4 rounded-md">
          <div className="flex items-center gap-2 text-sm">
            <Globe className="w-4 h-4 text-gray-600" />
            <span className="font-mono">
              https://{selectedOrg.subdomain}.company.com/{slug}
            </span>
            <ExternalLink className="w-4 h-4 text-gray-400" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}