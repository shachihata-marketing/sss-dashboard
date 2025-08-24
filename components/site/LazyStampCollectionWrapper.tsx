'use client'

import React, { Suspense } from 'react'
import { BrandedCard } from '@/components/ui/branded-card'
import { Loader2 } from 'lucide-react'

// Lazy load the StampCollection component
const LazyStampCollection = React.lazy(() => 
  import('@/components/site/StampCollection').then(module => ({
    default: module.StampCollection
  }))
)

// Loading fallback component
const StampCollectionSkeleton = React.memo(function StampCollectionSkeleton() {
  return (
    <BrandedCard brand={{}}>
      <div className="text-center py-12">
        <Loader2 className="w-8 h-8 mx-auto mb-4 animate-spin text-blue-600" />
        <p className="text-gray-600">Loading stamp collection...</p>
      </div>
    </BrandedCard>
  )
})

// Error boundary for the lazy component
class StampCollectionErrorBoundary extends React.Component<
  { children: React.ReactNode; fallback?: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode; fallback?: React.ReactNode }) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError(_: Error) {
    return { hasError: true }
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('StampCollection lazy loading error:', error, errorInfo)
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback || (
        <BrandedCard brand={{}}>
          <div className="text-center py-12">
            <p className="text-red-600 mb-2">Failed to load stamp collection</p>
            <button 
              className="text-blue-600 hover:text-blue-800"
              onClick={() => this.setState({ hasError: false })}
            >
              Try again
            </button>
          </div>
        </BrandedCard>
      )
    }

    return this.props.children
  }
}

interface LazyStampCollectionWrapperProps {
  campaign: any
  organization: any
  anonId: string | null
  onStampCollected: (stamp: any) => void
  onCompletionDetected: () => void
}

export const LazyStampCollectionWrapper = React.memo<LazyStampCollectionWrapperProps>(
  function LazyStampCollectionWrapper(props) {
    return (
      <StampCollectionErrorBoundary>
        <Suspense fallback={<StampCollectionSkeleton />}>
          <LazyStampCollection {...props} />
        </Suspense>
      </StampCollectionErrorBoundary>
    )
  }
)