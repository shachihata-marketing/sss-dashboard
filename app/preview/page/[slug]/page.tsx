import React from 'react'
import { validatePreviewToken } from '@/lib/preview-tokens'
import { redirect } from 'next/navigation'
import { BlockRenderer } from '@/components/site/BlockRenderer'
import { createSupabaseAdminClient } from '@/lib/supabase'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { AlertCircle } from 'lucide-react'

interface PreviewPageProps {
  params: { slug: string }
  searchParams: { token?: string }
}

async function getOrganization(organizationId: string) {
  const supabase = createSupabaseAdminClient()
  
  const { data: organization, error } = await supabase
    .from('organizations')
    .select('id, name, subdomain, brand, options')
    .eq('id', organizationId)
    .single()

  if (error || !organization) {
    return null
  }

  return {
    id: organization.id,
    name: organization.name,
    subdomain: organization.subdomain,
    brand: organization.brand || {},
    options: organization.options || {}
  }
}

export default async function PreviewPage({ 
  params, 
  searchParams 
}: PreviewPageProps) {
  const { slug } = params
  const { token } = searchParams

  if (!token) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            Preview token is required to view this page.
          </AlertDescription>
        </Alert>
      </div>
    )
  }

  // Validate preview token
  const validation = await validatePreviewToken(token)

  if (!validation.isValid || validation.token?.type !== 'page') {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            Invalid or expired page preview token.
          </AlertDescription>
        </Alert>
      </div>
    )
  }

  const page = validation.resource

  if (!page) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            Page not found or has been deleted.
          </AlertDescription>
        </Alert>
      </div>
    )
  }

  // Verify slug matches (optional security check)
  if (page.slug !== slug) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            Page slug mismatch. Invalid preview URL.
          </AlertDescription>
        </Alert>
      </div>
    )
  }

  // Get organization data
  const organization = await getOrganization(validation.token.organization_id)

  if (!organization) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            Organization not found or has been deleted.
          </AlertDescription>
        </Alert>
      </div>
    )
  }

  // Parse page content
  let blocks = []
  try {
    blocks = JSON.parse(page.content || '[]')
  } catch (error) {
    console.error('Error parsing page content:', error)
    blocks = []
  }

  // Check if page is published
  const showStatusNotice = page.status !== 'published'

  return (
    <div>
      {/* Preview Status Notice */}
      {showStatusNotice && (
        <div className="bg-yellow-50 border-b border-yellow-200 px-4 py-3">
          <div className="container mx-auto">
            <Alert className="border-yellow-300 bg-yellow-50">
              <AlertCircle className="h-4 w-4 text-yellow-600" />
              <AlertDescription className="text-yellow-800">
                <div className="space-y-1">
                  <p><strong>Status:</strong> This page is currently in {page.status} status and not visible to the public.</p>
                  {page.campaigns && (
                    <p><strong>Campaign:</strong> {page.campaigns.title} ({page.campaigns.status})</p>
                  )}
                  <p className="text-sm">This is a preview - the actual experience may differ.</p>
                </div>
              </AlertDescription>
            </Alert>
          </div>
        </div>
      )}

      {/* Page Content */}
      <div className="min-h-screen">
        {blocks.length > 0 ? (
          <BlockRenderer 
            blocks={blocks} 
            organization={organization}
            isPreview={true}
          />
        ) : (
          <div className="min-h-[400px] flex items-center justify-center bg-gray-50">
            <div className="text-center">
              <div className="text-gray-400 text-6xl mb-4">📄</div>
              <h2 className="text-xl font-semibold text-gray-600 mb-2">Empty Page</h2>
              <p className="text-gray-500">This page doesn't have any content blocks yet.</p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export async function generateMetadata({ params, searchParams }: PreviewPageProps) {
  const { slug } = params
  const { token } = searchParams

  if (!token) {
    return {
      title: 'Preview - Page Not Found',
      description: 'Page preview requires a valid token.'
    }
  }

  const validation = await validatePreviewToken(token)

  if (!validation.isValid || !validation.resource) {
    return {
      title: 'Preview - Page Not Found',
      description: 'Invalid or expired preview token.'
    }
  }

  const page = validation.resource
  const organization = await getOrganization(validation.token!.organization_id)

  return {
    title: page.meta_title || `Preview: ${page.title} - ${organization?.name || 'Page'}`,
    description: page.meta_description || `Preview of ${page.title} page.`,
    robots: 'noindex, nofollow' // Prevent indexing of preview pages
  }
}