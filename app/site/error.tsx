'use client'

import React from 'react'
import { BrandedLayout, BrandedButton, BrandedCard } from '@/components/site/BrandedLayout'
import { AlertTriangle, RefreshCw, Home } from 'lucide-react'
import Link from 'next/link'

interface ErrorPageProps {
  error: Error & { digest?: string }
  reset: () => void
}

export default function SiteError({ error, reset }: ErrorPageProps) {
  // In a real implementation, you'd get organization context from headers or props
  const defaultOrg = {
    id: '1',
    name: 'Organization',
    subdomain: 'org',
    brand: {}
  }

  return (
    <BrandedLayout organization={defaultOrg}>
      <div className="min-h-[calc(100vh-200px)] flex items-center justify-center px-4">
        <div className="max-w-lg w-full text-center">
          <BrandedCard brand={defaultOrg.brand}>
            {/* Error Icon */}
            <div className="mb-6">
              <AlertTriangle 
                className="w-16 h-16 mx-auto mb-4 text-red-500" 
              />
              <div className="w-16 h-1 mx-auto rounded-full bg-red-500"></div>
            </div>

            {/* Content */}
            <h1 className="text-2xl font-bold text-gray-900 mb-3">
              Something went wrong
            </h1>
            
            <p className="text-gray-600 mb-6">
              We encountered an unexpected error. Please try again or contact support if the problem persists.
            </p>

            {/* Error Details (in development only) */}
            {process.env.NODE_ENV === 'development' && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6 text-left">
                <h3 className="font-semibold text-red-900 mb-2">Error Details</h3>
                <p className="text-sm text-red-700 font-mono break-all">
                  {error.message}
                </p>
                {error.digest && (
                  <p className="text-xs text-red-600 mt-2">
                    Digest: {error.digest}
                  </p>
                )}
              </div>
            )}

            {/* Action Buttons */}
            <div className="space-y-3">
              <BrandedButton
                variant="primary"
                size="md"
                brand={defaultOrg.brand}
                onClick={reset}
                className="w-full"
              >
                <RefreshCw className="w-4 h-4 mr-2" />
                Try Again
              </BrandedButton>

              <Link href="/" className="block">
                <BrandedButton
                  variant="outline"
                  size="md"
                  brand={defaultOrg.brand}
                  className="w-full"
                >
                  <Home className="w-4 h-4 mr-2" />
                  Go to Homepage
                </BrandedButton>
              </Link>
            </div>

            {/* Support Info */}
            <div className="mt-6 pt-6 border-t border-gray-200">
              <p className="text-sm text-gray-500 mb-2">
                Need help? Contact our support team
              </p>
              <a 
                href="mailto:support@example.com"
                className="text-sm hover:underline"
                style={{ color: defaultOrg.brand?.colors?.primary || '#3b82f6' }}
              >
                support@example.com
              </a>
            </div>
          </BrandedCard>
        </div>
      </div>
    </BrandedLayout>
  )
}