/**
 * Performance Testing Utilities
 * 
 * This module provides tools for performance testing and optimization verification
 * across the SSS Dashboard application.
 */

import { performance } from 'perf_hooks'
import fs from 'fs/promises'
import path from 'path'

export interface PerformanceMetric {
  name: string
  value: number
  unit: 'ms' | 'bytes' | 'count' | 'score'
  threshold: number
  passed: boolean
  timestamp: Date
}

export interface PerformanceReport {
  testSuite: string
  timestamp: Date
  environment: {
    nodeVersion: string
    platform: string
    memory: number
  }
  metrics: PerformanceMetric[]
  summary: {
    totalTests: number
    passed: number
    failed: number
    overallScore: number
  }
}

export class PerformanceTester {
  private metrics: PerformanceMetric[] = []
  private testSuite: string

  constructor(testSuite: string) {
    this.testSuite = testSuite
  }

  /**
   * Measure execution time of a function
   */
  async measureTime<T>(
    name: string,
    fn: () => Promise<T> | T,
    threshold: number = 1000
  ): Promise<T> {
    const start = performance.now()
    const result = await fn()
    const end = performance.now()
    const duration = end - start

    this.addMetric({
      name,
      value: duration,
      unit: 'ms',
      threshold,
      passed: duration <= threshold,
      timestamp: new Date()
    })

    return result
  }

  /**
   * Measure memory usage of a function
   */
  async measureMemory<T>(
    name: string,
    fn: () => Promise<T> | T,
    threshold: number = 50 * 1024 * 1024 // 50MB
  ): Promise<T> {
    const before = process.memoryUsage()
    const result = await fn()
    const after = process.memoryUsage()
    
    const memoryDelta = after.heapUsed - before.heapUsed

    this.addMetric({
      name,
      value: memoryDelta,
      unit: 'bytes',
      threshold,
      passed: memoryDelta <= threshold,
      timestamp: new Date()
    })

    return result
  }

  /**
   * Measure bundle size
   */
  async measureBundleSize(
    name: string,
    bundlePath: string,
    threshold: number = 1024 * 1024 // 1MB
  ): Promise<void> {
    try {
      const stats = await fs.stat(bundlePath)
      const size = stats.size

      this.addMetric({
        name,
        value: size,
        unit: 'bytes',
        threshold,
        passed: size <= threshold,
        timestamp: new Date()
      })
    } catch (error) {
      console.warn(`Could not measure bundle size for ${bundlePath}:`, error)
    }
  }

  /**
   * Test API endpoint performance
   */
  async measureApiEndpoint(
    name: string,
    url: string,
    options: RequestInit = {},
    threshold: number = 500
  ): Promise<Response | null> {
    try {
      const start = performance.now()
      const response = await fetch(url, options)
      const end = performance.now()
      const duration = end - start

      this.addMetric({
        name: `${name} - Response Time`,
        value: duration,
        unit: 'ms',
        threshold,
        passed: duration <= threshold,
        timestamp: new Date()
      })

      this.addMetric({
        name: `${name} - Status`,
        value: response.status,
        unit: 'count',
        threshold: 399,
        passed: response.status < 400,
        timestamp: new Date()
      })

      return response
    } catch (error) {
      console.error(`API test failed for ${url}:`, error)
      this.addMetric({
        name: `${name} - Error`,
        value: 1,
        unit: 'count',
        threshold: 0,
        passed: false,
        timestamp: new Date()
      })
      return null
    }
  }

  /**
   * Test database query performance
   */
  async measureDatabaseQuery<T>(
    name: string,
    queryFn: () => Promise<T>,
    threshold: number = 100
  ): Promise<T | null> {
    try {
      const start = performance.now()
      const result = await queryFn()
      const end = performance.now()
      const duration = end - start

      this.addMetric({
        name,
        value: duration,
        unit: 'ms',
        threshold,
        passed: duration <= threshold,
        timestamp: new Date()
      })

      return result
    } catch (error) {
      console.error(`Database query failed for ${name}:`, error)
      this.addMetric({
        name: `${name} - Error`,
        value: 1,
        unit: 'count',
        threshold: 0,
        passed: false,
        timestamp: new Date()
      })
      return null
    }
  }

  /**
   * Add a custom metric
   */
  addMetric(metric: PerformanceMetric): void {
    this.metrics.push(metric)
  }

  /**
   * Generate performance report
   */
  generateReport(): PerformanceReport {
    const passed = this.metrics.filter(m => m.passed).length
    const failed = this.metrics.length - passed
    const overallScore = this.metrics.length > 0 ? (passed / this.metrics.length) * 100 : 0

    return {
      testSuite: this.testSuite,
      timestamp: new Date(),
      environment: {
        nodeVersion: process.version,
        platform: process.platform,
        memory: process.memoryUsage().heapUsed
      },
      metrics: this.metrics,
      summary: {
        totalTests: this.metrics.length,
        passed,
        failed,
        overallScore: Math.round(overallScore * 100) / 100
      }
    }
  }

  /**
   * Save report to file
   */
  async saveReport(outputPath: string): Promise<void> {
    const report = this.generateReport()
    const reportJson = JSON.stringify(report, null, 2)
    
    await fs.mkdir(path.dirname(outputPath), { recursive: true })
    await fs.writeFile(outputPath, reportJson, 'utf-8')
  }

  /**
   * Print report to console
   */
  printReport(): void {
    const report = this.generateReport()
    
    console.log(`\n📊 Performance Report: ${report.testSuite}`)
    console.log(`📅 Timestamp: ${report.timestamp.toISOString()}`)
    console.log(`🌐 Environment: Node ${report.environment.nodeVersion} on ${report.environment.platform}`)
    console.log(`💾 Memory Usage: ${(report.environment.memory / 1024 / 1024).toFixed(2)} MB`)
    console.log(`\n📈 Summary:`)
    console.log(`  Total Tests: ${report.summary.totalTests}`)
    console.log(`  Passed: ${report.summary.passed} ✅`)
    console.log(`  Failed: ${report.summary.failed} ❌`)
    console.log(`  Overall Score: ${report.summary.overallScore}%`)
    
    console.log(`\n📋 Detailed Metrics:`)
    report.metrics.forEach(metric => {
      const status = metric.passed ? '✅' : '❌'
      const value = metric.unit === 'bytes' 
        ? `${(metric.value / 1024).toFixed(2)} KB`
        : `${metric.value.toFixed(2)} ${metric.unit}`
      const threshold = metric.unit === 'bytes'
        ? `${(metric.threshold / 1024).toFixed(2)} KB`
        : `${metric.threshold} ${metric.unit}`
      
      console.log(`  ${status} ${metric.name}: ${value} (threshold: ${threshold})`)
    })
  }

  /**
   * Clear all metrics
   */
  clear(): void {
    this.metrics = []
  }
}

/**
 * Load testing utilities
 */
export class LoadTester {
  private baseUrl: string
  private concurrent: number
  private duration: number

  constructor(baseUrl: string, concurrent: number = 10, duration: number = 30000) {
    this.baseUrl = baseUrl
    this.concurrent = concurrent
    this.duration = duration
  }

  /**
   * Run load test on an endpoint
   */
  async runLoadTest(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<{
    totalRequests: number
    successfulRequests: number
    failedRequests: number
    averageResponseTime: number
    requestsPerSecond: number
    errorRate: number
  }> {
    const url = `${this.baseUrl}${endpoint}`
    const startTime = Date.now()
    const results: { success: boolean; responseTime: number }[] = []
    
    const makeRequest = async (): Promise<{ success: boolean; responseTime: number }> => {
      const requestStart = performance.now()
      try {
        const response = await fetch(url, options)
        const requestEnd = performance.now()
        return {
          success: response.ok,
          responseTime: requestEnd - requestStart
        }
      } catch (error) {
        const requestEnd = performance.now()
        return {
          success: false,
          responseTime: requestEnd - requestStart
        }
      }
    }

    // Run concurrent requests for the specified duration
    const promises: Promise<void>[] = []
    
    for (let i = 0; i < this.concurrent; i++) {
      promises.push(this.runConcurrentRequests(makeRequest, results))
    }

    await Promise.all(promises)

    // Calculate statistics
    const totalRequests = results.length
    const successfulRequests = results.filter(r => r.success).length
    const failedRequests = totalRequests - successfulRequests
    const averageResponseTime = results.reduce((sum, r) => sum + r.responseTime, 0) / totalRequests
    const actualDuration = Date.now() - startTime
    const requestsPerSecond = (totalRequests / actualDuration) * 1000
    const errorRate = (failedRequests / totalRequests) * 100

    return {
      totalRequests,
      successfulRequests,
      failedRequests,
      averageResponseTime: Math.round(averageResponseTime * 100) / 100,
      requestsPerSecond: Math.round(requestsPerSecond * 100) / 100,
      errorRate: Math.round(errorRate * 100) / 100
    }
  }

  private async runConcurrentRequests(
    makeRequest: () => Promise<{ success: boolean; responseTime: number }>,
    results: { success: boolean; responseTime: number }[]
  ): Promise<void> {
    const endTime = Date.now() + this.duration
    
    while (Date.now() < endTime) {
      const result = await makeRequest()
      results.push(result)
      
      // Small delay to prevent overwhelming the server
      await new Promise(resolve => setTimeout(resolve, 10))
    }
  }
}

/**
 * Component performance testing utilities
 */
export class ComponentPerformanceTester {
  /**
   * Measure React component render time
   */
  static measureRenderTime(componentName: string): {
    startMeasure: () => void
    endMeasure: () => number
  } {
    let startTime: number

    return {
      startMeasure: () => {
        startTime = performance.now()
      },
      endMeasure: (): number => {
        const endTime = performance.now()
        const renderTime = endTime - startTime
        
        console.log(`🔄 ${componentName} render time: ${renderTime.toFixed(2)}ms`)
        return renderTime
      }
    }
  }

  /**
   * Profile component re-renders
   */
  static profileReRenders(componentName: string): {
    increment: () => void
    getCount: () => number
    reset: () => void
  } {
    let renderCount = 0

    return {
      increment: () => {
        renderCount++
        console.log(`🔄 ${componentName} re-render #${renderCount}`)
      },
      getCount: () => renderCount,
      reset: () => {
        renderCount = 0
      }
    }
  }
}

/**
 * Bundle analyzer utilities
 */
export class BundleAnalyzer {
  /**
   * Analyze bundle sizes
   */
  static async analyzeBundles(buildDir: string): Promise<{
    total: number
    chunks: Array<{ name: string; size: number }>
    largestChunks: Array<{ name: string; size: number }>
  }> {
    try {
      const files = await fs.readdir(buildDir, { recursive: true })
      const jsFiles = files.filter(file => 
        typeof file === 'string' && file.endsWith('.js')
      ) as string[]

      const chunks: Array<{ name: string; size: number }> = []
      let total = 0

      for (const file of jsFiles) {
        const filePath = path.join(buildDir, file)
        try {
          const stats = await fs.stat(filePath)
          chunks.push({
            name: file,
            size: stats.size
          })
          total += stats.size
        } catch (error) {
          console.warn(`Could not stat file ${filePath}:`, error)
        }
      }

      // Sort by size and get largest chunks
      const largestChunks = chunks
        .sort((a, b) => b.size - a.size)
        .slice(0, 10)

      return {
        total,
        chunks,
        largestChunks
      }
    } catch (error) {
      console.error('Bundle analysis failed:', error)
      return {
        total: 0,
        chunks: [],
        largestChunks: []
      }
    }
  }

  /**
   * Check for potential bundle optimizations
   */
  static suggestOptimizations(analysis: {
    total: number
    chunks: Array<{ name: string; size: number }>
    largestChunks: Array<{ name: string; size: number }>
  }): string[] {
    const suggestions: string[] = []

    // Check total bundle size
    if (analysis.total > 5 * 1024 * 1024) { // 5MB
      suggestions.push('Total bundle size is large (>5MB). Consider code splitting.')
    }

    // Check for large individual chunks
    analysis.largestChunks.forEach(chunk => {
      if (chunk.size > 1024 * 1024) { // 1MB
        suggestions.push(`Large chunk detected: ${chunk.name} (${(chunk.size / 1024 / 1024).toFixed(2)}MB)`)
      }
    })

    // Check for duplicate dependencies
    const chunkNames = analysis.chunks.map(c => c.name)
    const potentialDuplicates = chunkNames.filter(name => 
      name.includes('node_modules') || name.includes('vendor')
    )

    if (potentialDuplicates.length > 5) {
      suggestions.push('Consider optimizing vendor chunks to reduce duplication.')
    }

    return suggestions
  }
}

/**
 * Memory leak detection utilities
 */
export class MemoryLeakDetector {
  private initialMemory: number
  private snapshots: Array<{ timestamp: Date; memory: number }> = []

  constructor() {
    this.initialMemory = process.memoryUsage().heapUsed
  }

  /**
   * Take a memory snapshot
   */
  takeSnapshot(label?: string): void {
    const memory = process.memoryUsage().heapUsed
    this.snapshots.push({
      timestamp: new Date(),
      memory
    })

    if (label) {
      console.log(`📸 Memory snapshot (${label}): ${(memory / 1024 / 1024).toFixed(2)} MB`)
    }
  }

  /**
   * Analyze memory usage patterns
   */
  analyzeMemoryUsage(): {
    initialMemory: number
    currentMemory: number
    peakMemory: number
    memoryGrowth: number
    possibleLeak: boolean
    trend: 'increasing' | 'decreasing' | 'stable'
  } {
    const currentMemory = process.memoryUsage().heapUsed
    const peakMemory = Math.max(...this.snapshots.map(s => s.memory), currentMemory)
    const memoryGrowth = currentMemory - this.initialMemory
    
    // Analyze trend
    let trend: 'increasing' | 'decreasing' | 'stable' = 'stable'
    if (this.snapshots.length >= 3) {
      const recent = this.snapshots.slice(-3)
      const isIncreasing = recent.every((snapshot, i) => 
        i === 0 || snapshot.memory > recent[i - 1].memory
      )
      const isDecreasing = recent.every((snapshot, i) => 
        i === 0 || snapshot.memory < recent[i - 1].memory
      )
      
      if (isIncreasing) trend = 'increasing'
      else if (isDecreasing) trend = 'decreasing'
    }

    // Simple leak detection: growing memory over time
    const possibleLeak = memoryGrowth > 50 * 1024 * 1024 && trend === 'increasing' // 50MB growth

    return {
      initialMemory: this.initialMemory,
      currentMemory,
      peakMemory,
      memoryGrowth,
      possibleLeak,
      trend
    }
  }

  /**
   * Force garbage collection if available
   */
  forceGC(): void {
    if (global.gc) {
      global.gc()
      console.log('🗑️ Forced garbage collection')
    } else {
      console.log('⚠️ Garbage collection not available (run with --expose-gc)')
    }
  }
}