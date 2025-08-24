import { test as base, expect, Page } from '@playwright/test'
import { TestHelpers } from './utils/test-helpers'

// Define custom test fixtures
type TestFixtures = {
  helpers: TestHelpers
  authenticatedPage: Page
  adminPage: Page
  editorPage: Page
  viewerPage: Page
}

// Extend base test with custom fixtures
export const test = base.extend<TestFixtures>({
  // Basic helpers fixture
  helpers: async ({ page }, use) => {
    const helpers = new TestHelpers(page)
    await use(helpers)
  },

  // Authenticated page fixture (logs in automatically)
  authenticatedPage: async ({ page }, use) => {
    const helpers = new TestHelpers(page)
    await helpers.loginAsTestUser('test@example.com', 'testpassword')
    await use(page)
    await helpers.logout()
  },

  // Admin user page fixture
  adminPage: async ({ page }, use) => {
    const helpers = new TestHelpers(page)
    await helpers.loginAsTestUser('admin@example.com', 'adminpassword123')
    await use(page)
    await helpers.logout()
  },

  // Editor user page fixture
  editorPage: async ({ page }, use) => {
    const helpers = new TestHelpers(page)
    await helpers.loginAsTestUser('editor@example.com', 'editorpassword123')
    await use(page)
    await helpers.logout()
  },

  // Viewer user page fixture
  viewerPage: async ({ page }, use) => {
    const helpers = new TestHelpers(page)
    await helpers.loginAsTestUser('viewer@example.com', 'viewerpassword123')
    await use(page)
    await helpers.logout()
  }
})

// Export expect for consistency
export { expect }

// Global test setup
export const setupTestEnvironment = async () => {
  // Setup test database
  console.log('Setting up test environment...')
  
  // Create test users
  const testUsers = [
    {
      email: 'admin@example.com',
      password: 'adminpassword123',
      role: 'admin',
      name: 'Test Admin'
    },
    {
      email: 'editor@example.com',
      password: 'editorpassword123',
      role: 'editor',
      name: 'Test Editor'
    },
    {
      email: 'viewer@example.com',
      password: 'viewerpassword123',
      role: 'viewer',
      name: 'Test Viewer'
    }
  ]

  // Create test organizations
  const testOrganizations = [
    {
      name: 'Test Organization',
      slug: 'test-org',
      description: 'A test organization for E2E testing'
    },
    {
      name: 'Secondary Test Org',
      slug: 'secondary-org',
      description: 'A secondary test organization'
    }
  ]

  // Create test campaigns
  const testCampaigns = [
    {
      title: 'Test Draft Campaign',
      slug: 'test-draft-campaign',
      description: 'A test campaign in draft status',
      status: 'draft',
      organization_id: 'test-org-id'
    },
    {
      title: 'Test Published Campaign',
      slug: 'test-published-campaign',
      description: 'A test campaign that is published',
      status: 'published',
      organization_id: 'test-org-id'
    }
  ]

  console.log('Test environment setup complete')
}

// Global test teardown
export const teardownTestEnvironment = async () => {
  console.log('Tearing down test environment...')
  
  // Clean up test data
  // This would typically involve:
  // - Deleting test users
  // - Deleting test organizations
  // - Deleting test campaigns
  // - Cleaning up uploaded files
  
  console.log('Test environment teardown complete')
}

// Custom assertions
export const customExpect = {
  // Assert that an API response has the expected structure
  toHaveValidAPIResponse: async (response: any) => {
    expect(response).toHaveProperty('success')
    expect(response).toHaveProperty('data')
    expect(response).toHaveProperty('meta')
    expect(response.meta).toHaveProperty('timestamp')
  },

  // Assert that pagination metadata is valid
  toHaveValidPagination: async (pagination: any) => {
    expect(pagination).toHaveProperty('page')
    expect(pagination).toHaveProperty('limit')
    expect(pagination).toHaveProperty('total')
    expect(pagination).toHaveProperty('totalPages')
    expect(pagination).toHaveProperty('hasNext')
    expect(pagination).toHaveProperty('hasPrev')
    
    expect(typeof pagination.page).toBe('number')
    expect(typeof pagination.limit).toBe('number')
    expect(typeof pagination.total).toBe('number')
    expect(typeof pagination.totalPages).toBe('number')
    expect(typeof pagination.hasNext).toBe('boolean')
    expect(typeof pagination.hasPrev).toBe('boolean')
  },

  // Assert that a form validation error is displayed correctly
  toShowFormValidationError: async (page: Page, fieldName: string, errorMessage: string) => {
    const errorElement = page.getByTestId(`${fieldName.toLowerCase().replace(' ', '-')}-error`)
    await expect(errorElement).toBeVisible()
    await expect(errorElement).toContainText(errorMessage)
  },

  // Assert that a loading state is displayed
  toShowLoadingState: async (page: Page) => {
    await expect(page.getByTestId('loading')).toBeVisible()
  },

  // Assert that loading state is not displayed
  toNotShowLoadingState: async (page: Page) => {
    await expect(page.getByTestId('loading')).not.toBeVisible()
  },

  // Assert that a success message is displayed
  toShowSuccessMessage: async (page: Page, message?: string) => {
    const successElement = page.getByTestId('success-message')
    await expect(successElement).toBeVisible()
    
    if (message) {
      await expect(successElement).toContainText(message)
    }
  },

  // Assert that an error message is displayed
  toShowErrorMessage: async (page: Page, message?: string) => {
    const errorElement = page.getByTestId('error-message')
    await expect(errorElement).toBeVisible()
    
    if (message) {
      await expect(errorElement).toContainText(message)
    }
  },

  // Assert that a modal is open
  toHaveModalOpen: async (page: Page, modalId: string) => {
    await expect(page.getByTestId(modalId)).toBeVisible()
    await expect(page.getByTestId('modal-overlay')).toBeVisible()
  },

  // Assert that a modal is closed
  toHaveModalClosed: async (page: Page, modalId: string) => {
    await expect(page.getByTestId(modalId)).not.toBeVisible()
  },

  // Assert that user is authenticated
  toBeAuthenticated: async (page: Page) => {
    await expect(page.getByTestId('user-menu')).toBeVisible()
  },

  // Assert that user is not authenticated
  toNotBeAuthenticated: async (page: Page) => {
    await expect(page.getByTestId('user-menu')).not.toBeVisible()
  },

  // Assert that page has correct organization context
  toHaveOrganizationContext: async (page: Page, organizationName: string) => {
    await expect(page.getByTestId('organization-context')).toContainText(organizationName)
  },

  // Assert that table has expected number of rows
  toHaveTableRows: async (page: Page, count: number) => {
    await expect(page.locator('[data-testid="table-row"]')).toHaveCount(count)
  },

  // Assert that campaign builder is properly loaded
  toHaveCampaignBuilderLoaded: async (page: Page) => {
    await expect(page.getByTestId('campaign-builder')).toBeVisible()
    await expect(page.getByTestId('builder-canvas')).toBeVisible()
    await expect(page.getByTestId('property-panel')).toBeVisible()
  },

  // Assert that mobile layout is active
  toHaveMobileLayout: async (page: Page) => {
    await expect(page.getByTestId('mobile-menu-button')).toBeVisible()
    await expect(page.getByTestId('desktop-sidebar')).not.toBeVisible()
  },

  // Assert that desktop layout is active
  toHaveDesktopLayout: async (page: Page) => {
    await expect(page.getByTestId('desktop-sidebar')).toBeVisible()
    await expect(page.getByTestId('mobile-menu-button')).not.toBeVisible()
  }
}

// Performance testing utilities
export const performanceUtils = {
  // Measure page load time
  measurePageLoadTime: async (page: Page, url: string): Promise<number> => {
    const startTime = Date.now()
    await page.goto(url)
    await page.waitForLoadState('networkidle')
    const endTime = Date.now()
    return endTime - startTime
  },

  // Measure API response time
  measureAPIResponseTime: async (page: Page, apiPattern: string | RegExp): Promise<number> => {
    const startTime = Date.now()
    const response = await page.waitForResponse(apiPattern)
    const endTime = Date.now()
    return endTime - startTime
  },

  // Check for console errors
  checkConsoleErrors: async (page: Page): Promise<string[]> => {
    const errors: string[] = []
    
    page.on('console', msg => {
      if (msg.type() === 'error') {
        errors.push(msg.text())
      }
    })
    
    return errors
  },

  // Check for network failures
  checkNetworkFailures: async (page: Page): Promise<any[]> => {
    const failures: any[] = []
    
    page.on('response', response => {
      if (response.status() >= 400) {
        failures.push({
          url: response.url(),
          status: response.status(),
          statusText: response.statusText()
        })
      }
    })
    
    return failures
  }
}

// Test data utilities
export const testDataUtils = {
  // Generate unique test data
  generateUniqueTestData: (prefix: string) => {
    const timestamp = Date.now()
    return {
      email: `${prefix}+${timestamp}@example.com`,
      slug: `${prefix}-${timestamp}`,
      title: `${prefix} ${timestamp}`,
      name: `${prefix} ${timestamp}`
    }
  },

  // Create test file
  createTestFile: async (fileName: string, content: string): Promise<string> => {
    const path = `test-files/${fileName}`
    // In a real implementation, this would create the file
    return path
  },

  // Clean up test files
  cleanupTestFiles: async (): Promise<void> => {
    // In a real implementation, this would clean up created test files
  }
}