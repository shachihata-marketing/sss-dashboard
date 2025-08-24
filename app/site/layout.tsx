import React from 'react';
import { headers } from 'next/headers';
import { getOrganizationContextFromHeaders } from '@/lib/organization';
import { BrandedLayout } from '@/components/site/BrandedLayout';
import { redirect } from 'next/navigation';

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  const headersList = headers();
  const orgContext = getOrganizationContextFromHeaders(headersList);

  // If no organization context, redirect to main domain
  if (!orgContext) {
    redirect('/');
  }

  return <BrandedLayout organization={orgContext}>{children}</BrandedLayout>;
}
