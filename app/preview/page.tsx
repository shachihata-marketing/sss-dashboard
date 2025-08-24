import React from 'react'
import { validatePreviewToken } from '@/lib/preview-tokens'
import { redirect } from 'next/navigation'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { AlertCircle, ExternalLink } from 'lucide-react'
import Link from 'next/link'

interface PreviewHomeProps {
  searchParams: { token?: string }
}

export default async function PreviewHome({ searchParams }: PreviewHomeProps) {
  const { token } = searchParams

  if (!token) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full">
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              <div className="space-y-2">
                <p className="font-semibold">Invalid Preview Link</p>
                <p>This preview link is missing a valid token. Please check the URL or request a new preview link.</p>
              </div>
            </AlertDescription>
          </Alert>
        </div>
      </div>
    )
  }

  // Validate the preview token
  const validation = await validatePreviewToken(token)

  if (!validation.isValid) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full">
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              <div className="space-y-2">
                <p className="font-semibold">Preview Link Expired or Invalid</p>
                <p>{validation.error}</p>
                <p className="text-sm">Please request a new preview link from the admin dashboard.</p>
              </div>
            </AlertDescription>
          </Alert>
        </div>
      </div>
    )
  }

  const { type, resource_id } = validation.token!
  const resource = validation.resource

  if (!resource) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full">
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              Resource not found or has been deleted.
            </AlertDescription>
          </Alert>
        </div>
      </div>
    )
  }

  // Redirect to the appropriate preview page
  if (type === 'campaign') {
    redirect(`/preview/campaign/${resource.slug}?token=${token}`)
  } else if (type === 'page') {
    redirect(`/preview/page/${resource.slug}?token=${token}`)
  }

  // Fallback - should not reach here
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="max-w-md w-full">
        <Alert>
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            <div className="space-y-4">
              <div>
                <p className="font-semibold">Preview Information</p>
                <p>Type: {type}</p>
                <p>Resource: {resource.title || resource.name}</p>
              </div>
              
              <div className="space-y-2">
                <p className="text-sm">Navigate to:</p>
                {type === 'campaign' && (
                  <Link 
                    href={`/preview/campaign/${resource.slug}?token=${token}`}
                    className="text-blue-600 hover:text-blue-800 flex items-center text-sm"
                  >
                    View Campaign Preview <ExternalLink className="w-3 h-3 ml-1" />
                  </Link>
                )}
                {type === 'page' && (
                  <Link 
                    href={`/preview/page/${resource.slug}?token=${token}`}
                    className="text-blue-600 hover:text-blue-800 flex items-center text-sm"
                  >
                    View Page Preview <ExternalLink className="w-3 h-3 ml-1" />
                  </Link>
                )}
              </div>
            </div>
          </AlertDescription>
        </Alert>
      </div>
    </div>
  )
}

export async function generateMetadata({ searchParams }: PreviewHomeProps) {
  const { token } = searchParams

  if (!token) {
    return {
      title: 'Preview - Invalid Token',
      description: 'Preview token is required.'
    }
  }

  const validation = await validatePreviewToken(token)

  if (!validation.isValid || !validation.resource) {
    return {
      title: 'Preview - Invalid or Expired',
      description: 'Invalid or expired preview token.'
    }
  }

  const resource = validation.resource

  return {
    title: `Preview: ${resource.title || resource.name}`,
    description: `Preview of ${validation.token!.type}: ${resource.title || resource.name}`,
    robots: 'noindex, nofollow' // Prevent indexing of preview pages
  }
}