import React from 'react'

/**
 * Higher-order component for performance monitoring
 */
export function withPerformanceMonitoring<P extends object>(
  WrappedComponent: React.ComponentType<P>,
  componentName: string
) {
  const WithPerformanceMonitoring = React.memo((props: P) => {
    React.useEffect(() => {
      const startTime = performance.now()
      
      return () => {
        const endTime = performance.now()
        const renderTime = endTime - startTime
        
        // Log slow renders in development
        if (process.env.NODE_ENV === 'development' && renderTime > 16) {
          console.warn(`Slow render detected in ${componentName}: ${renderTime.toFixed(2)}ms`)
        }
        
        // Report to analytics in production
        if (process.env.NODE_ENV === 'production' && renderTime > 100) {
          // You could send this to your analytics service
          console.log('Performance metric:', {
            component: componentName,
            renderTime: renderTime.toFixed(2),
            timestamp: new Date().toISOString()
          })
        }
      }
    })

    return React.createElement(WrappedComponent, props)
  })

  WithPerformanceMonitoring.displayName = `withPerformanceMonitoring(${componentName})`
  return WithPerformanceMonitoring
}

/**
 * Hook for debouncing expensive operations
 */
export function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = React.useState<T>(value)

  React.useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value)
    }, delay)

    return () => {
      clearTimeout(handler)
    }
  }, [value, delay])

  return debouncedValue
}

/**
 * Hook for throttling function calls
 */
export function useThrottle<T extends (...args: any[]) => any>(
  func: T,
  delay: number
): T {
  const lastCall = React.useRef<number>(0)
  const timeoutRef = React.useRef<NodeJS.Timeout>()

  return React.useCallback(
    ((...args: Parameters<T>) => {
      const now = Date.now()
      
      if (now - lastCall.current >= delay) {
        lastCall.current = now
        return func(...args)
      } else {
        if (timeoutRef.current) {
          clearTimeout(timeoutRef.current)
        }
        
        timeoutRef.current = setTimeout(() => {
          lastCall.current = Date.now()
          func(...args)
        }, delay - (now - lastCall.current))
      }
    }) as T,
    [func, delay]
  )
}

/**
 * Hook for measuring component render performance
 */
export function useRenderPerformance(componentName: string) {
  const renderCount = React.useRef(0)
  const startTime = React.useRef<number>(0)

  React.useLayoutEffect(() => {
    startTime.current = performance.now()
    renderCount.current += 1
  })

  React.useEffect(() => {
    const endTime = performance.now()
    const renderTime = endTime - startTime.current
    
    if (process.env.NODE_ENV === 'development') {
      console.log(`${componentName} render #${renderCount.current}: ${renderTime.toFixed(2)}ms`)
    }
  })

  return {
    renderCount: renderCount.current,
    lastRenderTime: performance.now() - startTime.current
  }
}

/**
 * Memoization utility for expensive calculations
 */
const memoCache = new Map<string, { value: any; timestamp: number }>()

export function useMemoWithTTL<T>(
  factory: () => T,
  deps: React.DependencyList,
  ttl: number = 5 * 60 * 1000 // 5 minutes default
): T {
  const key = React.useMemo(() => {
    return JSON.stringify(deps)
  }, deps)

  return React.useMemo(() => {
    const cached = memoCache.get(key)
    const now = Date.now()
    
    if (cached && (now - cached.timestamp) < ttl) {
      return cached.value
    }
    
    const value = factory()
    memoCache.set(key, { value, timestamp: now })
    
    // Cleanup old entries
    for (const [cacheKey, cacheValue] of memoCache.entries()) {
      if ((now - cacheValue.timestamp) > ttl) {
        memoCache.delete(cacheKey)
      }
    }
    
    return value
  }, [key, factory, ttl])
}

/**
 * Intersection Observer hook for lazy loading
 */
export function useIntersectionObserver(
  elementRef: React.RefObject<Element>,
  options: IntersectionObserverInit = {}
): boolean {
  const [isIntersecting, setIsIntersecting] = React.useState(false)

  React.useEffect(() => {
    const element = elementRef.current
    if (!element) return

    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsIntersecting(entry.isIntersecting)
      },
      {
        threshold: 0.1,
        rootMargin: '50px',
        ...options
      }
    )

    observer.observe(element)

    return () => {
      observer.unobserve(element)
    }
  }, [elementRef, options])

  return isIntersecting
}

/**
 * Virtual scrolling utilities
 */
export function useVirtualList<T>({
  items,
  itemHeight,
  containerHeight,
  overscan = 5
}: {
  items: T[]
  itemHeight: number
  containerHeight: number
  overscan?: number
}) {
  const [scrollTop, setScrollTop] = React.useState(0)

  const visibleStart = Math.floor(scrollTop / itemHeight)
  const visibleEnd = Math.min(
    visibleStart + Math.ceil(containerHeight / itemHeight),
    items.length - 1
  )

  const paddingTop = Math.max(0, (visibleStart - overscan) * itemHeight)
  const paddingBottom = Math.max(0, (items.length - visibleEnd - 1 - overscan) * itemHeight)

  const visibleItems = items.slice(
    Math.max(0, visibleStart - overscan),
    Math.min(items.length, visibleEnd + 1 + overscan)
  )

  return {
    visibleItems,
    paddingTop,
    paddingBottom,
    setScrollTop
  }
}

/**
 * Image lazy loading with placeholder
 */
export function useLazyImage(src: string, placeholder?: string) {
  const [imageSrc, setImageSrc] = React.useState(placeholder || '')
  const [isLoaded, setIsLoaded] = React.useState(false)
  const [isError, setIsError] = React.useState(false)
  const imgRef = React.useRef<HTMLImageElement>(null)
  const isInView = useIntersectionObserver(imgRef)

  React.useEffect(() => {
    if (isInView && src && !isLoaded && !isError) {
      const img = new Image()
      
      img.onload = () => {
        setImageSrc(src)
        setIsLoaded(true)
      }
      
      img.onerror = () => {
        setIsError(true)
      }
      
      img.src = src
    }
  }, [isInView, src, isLoaded, isError])

  return {
    imgRef,
    imageSrc,
    isLoaded,
    isError,
    isInView
  }
}