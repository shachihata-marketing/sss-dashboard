import React from 'react'
import { validatePreviewToken } from '@/lib/preview-tokens'
import { redirect } from 'next/navigation'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { AlertCircle, Clock, Eye } from 'lucide-react'
import Link from 'next/link'
import { formatDistanceToNow } from 'date-fns'

interface PreviewLayoutProps {
  children: React.ReactNode
  searchParams: { token?: string }
}

export default async function PreviewLayout({
  children,
  searchParams
}: PreviewLayoutProps) {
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

  const expiresAt = new Date(validation.token!.expires_at)
  const timeRemaining = formatDistanceToNow(expiresAt, { addSuffix: true })

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Preview Header */}
      <div className="bg-blue-600 text-white px-4 py-2 text-sm">
        <div className="container mx-auto flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <Eye className="w-4 h-4" />
            <span className="font-medium">Preview Mode</span>
            <span className="text-blue-200">•</span>
            <span className="capitalize">{validation.token!.type}</span>
            <span className="text-blue-200">•</span>
            <span className="flex items-center">
              <Clock className="w-3 h-3 mr-1" />
              Expires {timeRemaining}
            </span>
          </div>
          
          <div className="flex items-center space-x-4">
            <span className="text-xs text-blue-200">
              Token: {validation.token!.token.substring(0, 8)}...
            </span>
            <Link 
              href="/admin" 
              className="text-blue-200 hover:text-white transition-colors"
            >
              Back to Admin
            </Link>
          </div>
        </div>
      </div>

      {/* Preview Content */}
      <div className="pb-8">
        {children}
      </div>

      {/* Preview Footer */}
      <div className="fixed bottom-0 left-0 right-0 bg-gray-800 text-white px-4 py-2 text-xs">
        <div className="container mx-auto flex items-center justify-between">
          <div>
            Preview created {formatDistanceToNow(new Date(validation.token!.created_at), { addSuffix: true })}
          </div>
          <div className="flex items-center space-x-4">
            <span>
              Organization: {validation.token!.organization_id.substring(0, 8)}...
            </span>
            <span>
              Resource: {validation.token!.resource_id.substring(0, 8)}...
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}