import React from 'react'
import { headers } from 'next/headers'
import { getOrganizationContext } from '@/lib/organization'
import { BrandedLayout, BrandedButton, BrandedCard } from '@/components/site/BrandedLayout'
import { Home, Search, ArrowLeft } from 'lucide-react'
import Link from 'next/link'

export default function Custom404() {
  const orgContext = getOrganizationContext()

  if (!orgContext) {
    // Fallback for when organization context is not available
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <h1 className="text-6xl font-bold text-gray-900 mb-4">404</h1>
          <h2 className="text-2xl font-semibold text-gray-700 mb-4">Page Not Found</h2>
          <p className="text-gray-600 mb-6">The page you're looking for doesn't exist.</p>
          <Link 
            href="/"
            className="inline-flex items-center px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
          >
            <Home className="w-4 h-4 mr-2" />
            Go Home
          </Link>
        </div>
      </div>
    )
  }

  return (
    <BrandedLayout organization={orgContext}>
      <div className="min-h-[calc(100vh-200px)] flex items-center justify-center px-4">
        <div className="max-w-md w-full text-center">
          <BrandedCard brand={orgContext.brand}>
            {/* 404 Icon */}
            <div className="mb-6">
              <div 
                className="text-8xl font-bold mb-4"
                style={{ color: orgContext.brand?.colors?.primary || '#3b82f6' }}
              >
                404
              </div>
              <div className="w-16 h-1 mx-auto rounded-full" style={{ backgroundColor: orgContext.brand?.colors?.primary || '#3b82f6' }}></div>
            </div>

            {/* Content */}
            <h1 className="text-2xl font-bold text-gray-900 mb-3">
              Page Not Found
            </h1>
            <p className="text-gray-600 mb-6">
              Sorry, we couldn't find the page you're looking for. It might have been moved, deleted, or you entered the wrong URL.
            </p>

            {/* Action Buttons */}
            <div className="space-y-3">
              <BrandedButton
                variant="primary"
                size="md"
                brand={orgContext.brand}
                onClick={() => window.history.back()}
                className="w-full"
              >
                <ArrowLeft className="w-4 h-4 mr-2" />
                Go Back
              </BrandedButton>

              <Link href="/" className="block">
                <BrandedButton
                  variant="outline"
                  size="md"
                  brand={orgContext.brand}
                  className="w-full"
                >
                  <Home className="w-4 h-4 mr-2" />
                  Go to Homepage
                </BrandedButton>
              </Link>
            </div>

            {/* Helpful Links */}
            <div className="mt-6 pt-6 border-t border-gray-200">
              <p className="text-sm text-gray-500 mb-3">Looking for something specific?</p>
              <div className="flex justify-center space-x-4 text-sm">
                <Link 
                  href="/campaigns" 
                  className="text-blue-600 hover:text-blue-800 transition-colors"
                  style={{ color: orgContext.brand?.colors?.primary || '#3b82f6' }}
                >
                  Campaigns
                </Link>
                <span className="text-gray-300">|</span>
                <Link 
                  href="/about" 
                  className="text-blue-600 hover:text-blue-800 transition-colors"
                  style={{ color: orgContext.brand?.colors?.primary || '#3b82f6' }}
                >
                  About
                </Link>
                <span className="text-gray-300">|</span>
                <Link 
                  href="/contact" 
                  className="text-blue-600 hover:text-blue-800 transition-colors"
                  style={{ color: orgContext.brand?.colors?.primary || '#3b82f6' }}
                >
                  Contact
                </Link>
              </div>
            </div>
          </BrandedCard>
        </div>
      </div>
    </BrandedLayout>
  )
}