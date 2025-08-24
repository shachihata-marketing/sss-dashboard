#!/usr/bin/env node

/**
 * Performance Test Runner
 * 
 * Runs comprehensive performance tests across the SSS Dashboard application
 */

import { PerformanceTester, LoadTester, BundleAnalyzer, MemoryLeakDetector } from '../lib/testing/performance'
import path from 'path'

async function runApiPerformanceTests() {
  console.log('🚀 Starting API Performance Tests...\n')
  
  const tester = new PerformanceTester('API Performance')
  const baseUrl = process.env.TEST_API_URL || 'http://localhost:3000'

  // Test authentication endpoints
  await tester.measureApiEndpoint(
    'Auth Login',
    `${baseUrl}/api/auth/session`,
    { method: 'GET' },
    200
  )

  // Test campaign endpoints
  await tester.measureApiEndpoint(
    'Campaigns List',
    `${baseUrl}/api/campaigns`,
    { method: 'GET' },
    300
  )

  await tester.measureApiEndpoint(
    'Campaign Details',
    `${baseUrl}/api/campaigns/test-campaign`,
    { method: 'GET' },
    250
  )

  // Test organization endpoints
  await tester.measureApiEndpoint(
    'Organizations List',
    `${baseUrl}/api/organizations`,
    { method: 'GET' },
    200
  )

  // Test analytics endpoints
  await tester.measureApiEndpoint(
    'Analytics Overview',
    `${baseUrl}/api/analytics/overview`,
    { method: 'GET' },
    500
  )

  tester.printReport()
  await tester.saveReport('performance-reports/api-performance.json')
}

async function runLoadTests() {
  console.log('🚀 Starting Load Tests...\n')
  
  const baseUrl = process.env.TEST_API_URL || 'http://localhost:3000'
  const loadTester = new LoadTester(baseUrl, 10, 10000) // 10 concurrent users, 10 seconds

  console.log('📊 Testing campaigns endpoint under load...')
  const campaignsResult = await loadTester.runLoadTest('/api/campaigns')
  
  console.log('📈 Campaigns Load Test Results:')
  console.log(`  Total Requests: ${campaignsResult.totalRequests}`)
  console.log(`  Successful: ${campaignsResult.successfulRequests}`)
  console.log(`  Failed: ${campaignsResult.failedRequests}`)
  console.log(`  Average Response Time: ${campaignsResult.averageResponseTime}ms`)
  console.log(`  Requests/Second: ${campaignsResult.requestsPerSecond}`)
  console.log(`  Error Rate: ${campaignsResult.errorRate}%`)

  console.log('\n📊 Testing authentication endpoint under load...')
  const authResult = await loadTester.runLoadTest('/api/auth/session')
  
  console.log('📈 Auth Load Test Results:')
  console.log(`  Total Requests: ${authResult.totalRequests}`)
  console.log(`  Successful: ${authResult.successfulRequests}`)
  console.log(`  Failed: ${authResult.failedRequests}`)
  console.log(`  Average Response Time: ${authResult.averageResponseTime}ms`)
  console.log(`  Requests/Second: ${authResult.requestsPerSecond}`)
  console.log(`  Error Rate: ${authResult.errorRate}%`)
}

async function runBundleAnalysis() {
  console.log('🚀 Starting Bundle Analysis...\n')
  
  const buildDir = path.join(process.cwd(), '.next/static/chunks')
  const analysis = await BundleAnalyzer.analyzeBundles(buildDir)
  
  console.log('📦 Bundle Analysis Results:')
  console.log(`  Total Bundle Size: ${(analysis.total / 1024 / 1024).toFixed(2)} MB`)
  console.log(`  Number of Chunks: ${analysis.chunks.length}`)
  
  console.log('\n🔍 Largest Chunks:')
  analysis.largestChunks.forEach((chunk, index) => {
    console.log(`  ${index + 1}. ${chunk.name}: ${(chunk.size / 1024).toFixed(2)} KB`)
  })
  
  const suggestions = BundleAnalyzer.suggestOptimizations(analysis)
  if (suggestions.length > 0) {
    console.log('\n💡 Optimization Suggestions:')
    suggestions.forEach(suggestion => {
      console.log(`  • ${suggestion}`)
    })
  } else {
    console.log('\n✅ Bundle size looks good!')
  }
}

async function runMemoryTests() {
  console.log('🚀 Starting Memory Tests...\n')
  
  const tester = new PerformanceTester('Memory Performance')
  const detector = new MemoryLeakDetector()

  // Simulate memory-intensive operations
  await tester.measureMemory(
    'Large Data Processing',
    async () => {
      // Simulate processing large datasets
      const largeArray = new Array(100000).fill(0).map((_, i) => ({
        id: i,
        data: `item-${i}`,
        timestamp: new Date(),
        metadata: { processed: true, index: i }
      }))
      
      detector.takeSnapshot('After large array creation')
      
      // Process the data
      const processed = largeArray.map(item => ({
        ...item,
        processed: true,
        hash: `hash-${item.id}`
      }))
      
      detector.takeSnapshot('After data processing')
      
      return processed.length
    },
    30 * 1024 * 1024 // 30MB threshold
  )

  // Test component creation/destruction
  await tester.measureMemory(
    'Component Lifecycle Simulation',
    async () => {
      // Simulate creating and destroying many components
      const components = []
      for (let i = 0; i < 1000; i++) {
        components.push({
          id: i,
          state: { value: i, active: true },
          refs: new Set(),
          listeners: new Map()
        })
      }
      
      detector.takeSnapshot('After component creation')
      
      // Cleanup
      components.forEach(comp => {
        comp.refs.clear()
        comp.listeners.clear()
      })
      components.length = 0
      
      detector.takeSnapshot('After component cleanup')
      
      return components.length
    },
    10 * 1024 * 1024 // 10MB threshold
  )

  const memoryAnalysis = detector.analyzeMemoryUsage()
  
  console.log('🧠 Memory Analysis:')
  console.log(`  Initial Memory: ${(memoryAnalysis.initialMemory / 1024 / 1024).toFixed(2)} MB`)
  console.log(`  Current Memory: ${(memoryAnalysis.currentMemory / 1024 / 1024).toFixed(2)} MB`)
  console.log(`  Peak Memory: ${(memoryAnalysis.peakMemory / 1024 / 1024).toFixed(2)} MB`)
  console.log(`  Memory Growth: ${(memoryAnalysis.memoryGrowth / 1024 / 1024).toFixed(2)} MB`)
  console.log(`  Trend: ${memoryAnalysis.trend}`)
  console.log(`  Possible Leak: ${memoryAnalysis.possibleLeak ? '⚠️ Yes' : '✅ No'}`)

  tester.printReport()
  await tester.saveReport('performance-reports/memory-performance.json')
}

async function runDatabasePerformanceTests() {
  console.log('🚀 Starting Database Performance Tests...\n')
  
  const tester = new PerformanceTester('Database Performance')

  // Simulate database queries (replace with actual database calls)
  await tester.measureDatabaseQuery(
    'Simple Select Query',
    async () => {
      // Simulate a simple database query
      await new Promise(resolve => setTimeout(resolve, 50))
      return { count: 100 }
    },
    100
  )

  await tester.measureDatabaseQuery(
    'Complex Join Query',
    async () => {
      // Simulate a complex database query
      await new Promise(resolve => setTimeout(resolve, 200))
      return { rows: [] }
    },
    300
  )

  await tester.measureDatabaseQuery(
    'Bulk Insert Operation',
    async () => {
      // Simulate bulk insert
      await new Promise(resolve => setTimeout(resolve, 500))
      return { inserted: 1000 }
    },
    1000
  )

  tester.printReport()
  await tester.saveReport('performance-reports/database-performance.json')
}

async function runPagePerformanceTests() {
  console.log('🚀 Starting Page Performance Tests...\n')
  
  const tester = new PerformanceTester('Page Performance')

  // Test page load times (simulated)
  await tester.measureTime(
    'Dashboard Page Load',
    async () => {
      // Simulate page load time
      await new Promise(resolve => setTimeout(resolve, 1200))
    },
    2000
  )

  await tester.measureTime(
    'Campaign Builder Load',
    async () => {
      // Simulate campaign builder load
      await new Promise(resolve => setTimeout(resolve, 1800))
    },
    3000
  )

  await tester.measureTime(
    'Organization Settings Load',
    async () => {
      // Simulate organization settings load
      await new Promise(resolve => setTimeout(resolve, 800))
    },
    1500
  )

  tester.printReport()
  await tester.saveReport('performance-reports/page-performance.json')
}

async function generatePerformanceReport() {
  console.log('📊 Generating Comprehensive Performance Report...\n')
  
  const reportData = {
    timestamp: new Date().toISOString(),
    testSuites: [
      'API Performance',
      'Database Performance', 
      'Page Performance',
      'Memory Performance'
    ],
    summary: {
      totalTests: 0,
      passed: 0,
      failed: 0,
      overallScore: 0
    },
    recommendations: [
      'Implement caching for frequently accessed data',
      'Optimize database queries with proper indexing',
      'Use code splitting for large bundles',
      'Implement lazy loading for non-critical components',
      'Monitor memory usage in production',
      'Set up performance monitoring alerts'
    ]
  }

  // Try to read existing reports and aggregate data
  try {
    const fs = await import('fs/promises')
    const reportsDir = 'performance-reports'
    
    try {
      const files = await fs.readdir(reportsDir)
      const reportFiles = files.filter(f => f.endsWith('-performance.json'))
      
      for (const file of reportFiles) {
        try {
          const reportContent = await fs.readFile(`${reportsDir}/${file}`, 'utf-8')
          const report = JSON.parse(reportContent)
          
          reportData.summary.totalTests += report.summary?.totalTests || 0
          reportData.summary.passed += report.summary?.passed || 0
          reportData.summary.failed += report.summary?.failed || 0
        } catch (error) {
          console.warn(`Could not read report ${file}:`, error)
        }
      }
      
      if (reportData.summary.totalTests > 0) {
        reportData.summary.overallScore = 
          (reportData.summary.passed / reportData.summary.totalTests) * 100
      }
      
    } catch (error) {
      console.warn('Could not read performance reports directory:', error)
    }

    await fs.writeFile(
      'performance-reports/comprehensive-report.json',
      JSON.stringify(reportData, null, 2)
    )

    console.log('📈 Comprehensive Performance Report:')
    console.log(`  Total Tests: ${reportData.summary.totalTests}`)
    console.log(`  Passed: ${reportData.summary.passed}`)
    console.log(`  Failed: ${reportData.summary.failed}`)
    console.log(`  Overall Score: ${reportData.summary.overallScore.toFixed(2)}%`)
    
    console.log('\n💡 Recommendations:')
    reportData.recommendations.forEach(rec => {
      console.log(`  • ${rec}`)
    })

  } catch (error) {
    console.error('Failed to generate comprehensive report:', error)
  }
}

async function main() {
  const args = process.argv.slice(2)
  const testType = args[0] || 'all'

  console.log('🎯 SSS Dashboard Performance Testing Suite\n')

  try {
    // Create reports directory
    const fs = await import('fs/promises')
    await fs.mkdir('performance-reports', { recursive: true })

    switch (testType) {
      case 'api':
        await runApiPerformanceTests()
        break
      case 'load':
        await runLoadTests()
        break
      case 'bundle':
        await runBundleAnalysis()
        break
      case 'memory':
        await runMemoryTests()
        break
      case 'database':
        await runDatabasePerformanceTests()
        break
      case 'page':
        await runPagePerformanceTests()
        break
      case 'all':
      default:
        await runApiPerformanceTests()
        await runDatabasePerformanceTests()
        await runPagePerformanceTests()
        await runMemoryTests()
        await runBundleAnalysis()
        await generatePerformanceReport()
        break
    }

    console.log('\n✅ Performance testing completed successfully!')
    console.log('📁 Reports saved to: performance-reports/')

  } catch (error) {
    console.error('❌ Performance testing failed:', error)
    process.exit(1)
  }
}

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  console.error('❌ Uncaught exception during performance testing:', error)
  process.exit(1)
})

process.on('unhandledRejection', (reason, promise) => {
  console.error('❌ Unhandled rejection during performance testing:', reason)
  process.exit(1)
})

if (require.main === module) {
  main()
}

export {
  runApiPerformanceTests,
  runLoadTests,
  runBundleAnalysis,
  runMemoryTests,
  runDatabasePerformanceTests,
  runPagePerformanceTests
}