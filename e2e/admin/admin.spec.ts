import { test, expect } from '@playwright/test'
import { TestHelpers } from '../utils/test-helpers'
import { testUsers, testRoutes, testSelectors } from '../fixtures/test-data'

test.describe('Admin Dashboard', () => {
  let helpers: TestHelpers

  test.beforeEach(async ({ page }) => {
    helpers = new TestHelpers(page)
    
    // Login as admin before each test
    await helpers.loginAsTestUser(testUsers.admin.email, testUsers.admin.password)
  })

  test.describe('Dashboard Overview', () => {
    test('should display dashboard metrics correctly', async ({ page }) => {
      await helpers.navigateAndWaitForLoad(testRoutes.dashboard.home)
      
      // Should show key metrics
      await expect(page.getByTestId('total-organizations')).toBeVisible()
      await expect(page.getByTestId('total-campaigns')).toBeVisible()
      await expect(page.getByTestId('total-participants')).toBeVisible()
      await expect(page.getByTestId('total-stamps')).toBeVisible()
      
      // Metrics should have values
      const totalOrgs = await page.getByTestId('total-organizations').textContent()
      const totalCampaigns = await page.getByTestId('total-campaigns').textContent()
      
      expect(parseInt(totalOrgs || '0')).toBeGreaterThanOrEqual(0)
      expect(parseInt(totalCampaigns || '0')).toBeGreaterThanOrEqual(0)
    })

    test('should display recent activity feed', async ({ page }) => {
      await helpers.navigateAndWaitForLoad(testRoutes.dashboard.home)
      
      // Should show activity feed
      await expect(page.getByTestId('activity-feed')).toBeVisible()
      
      // Should show activity items
      await expect(page.getByTestId('activity-item')).toHaveCount.greaterThan(0)
      
      // Activity items should have timestamps
      const activityItems = page.getByTestId('activity-item')
      const firstItem = activityItems.first()
      
      await expect(firstItem.getByTestId('activity-timestamp')).toBeVisible()
      await expect(firstItem.getByTestId('activity-description')).toBeVisible()
    })

    test('should display analytics charts', async ({ page }) => {
      await helpers.navigateAndWaitForLoad(testRoutes.dashboard.home)
      
      // Should show overview charts
      await expect(page.getByTestId('campaigns-chart')).toBeVisible()
      await expect(page.getByTestId('participation-chart')).toBeVisible()
      await expect(page.getByTestId('engagement-chart')).toBeVisible()
      
      // Charts should load data
      await page.waitForFunction(() => {
        const chart = document.querySelector('[data-testid="campaigns-chart"] canvas')
        return chart !== null
      })
    })

    test('should show system health status', async ({ page }) => {
      await helpers.navigateAndWaitForLoad(testRoutes.dashboard.home)
      
      // Should show system status indicators
      await expect(page.getByTestId('system-status')).toBeVisible()
      await expect(page.getByTestId('database-status')).toBeVisible()
      await expect(page.getByTestId('api-status')).toBeVisible()
      await expect(page.getByTestId('storage-status')).toBeVisible()
      
      // Status indicators should show green (healthy)
      await expect(page.getByTestId('database-status')).toHaveClass(/status-healthy/)
      await expect(page.getByTestId('api-status')).toHaveClass(/status-healthy/)
    })
  })

  test.describe('Navigation', () => {
    test('should navigate between dashboard sections', async ({ page }) => {
      await helpers.navigateAndWaitForLoad(testRoutes.dashboard.home)
      
      // Test navigation to campaigns
      await page.getByTestId('nav-campaigns').click()
      await page.waitForURL(testRoutes.campaigns.list)
      await expect(page.getByTestId('campaigns-page')).toBeVisible()
      
      // Test navigation to organizations
      await page.getByTestId('nav-organizations').click()
      await page.waitForURL(testRoutes.organizations.list)
      await expect(page.getByTestId('organizations-page')).toBeVisible()
      
      // Test navigation to analytics
      await page.getByTestId('nav-analytics').click()
      await page.waitForURL(testRoutes.dashboard.analytics)
      await expect(page.getByTestId('analytics-page')).toBeVisible()
      
      // Test navigation back to dashboard
      await page.getByTestId('nav-dashboard').click()
      await page.waitForURL(testRoutes.dashboard.home)
      await expect(page.getByTestId('dashboard-overview')).toBeVisible()
    })

    test('should show active navigation state', async ({ page }) => {
      await helpers.navigateAndWaitForLoad(testRoutes.campaigns.list)
      
      // Campaigns nav item should be active
      await expect(page.getByTestId('nav-campaigns')).toHaveClass(/nav-active/)
      
      // Other nav items should not be active
      await expect(page.getByTestId('nav-organizations')).not.toHaveClass(/nav-active/)
      await expect(page.getByTestId('nav-analytics')).not.toHaveClass(/nav-active/)
    })

    test('should show breadcrumbs correctly', async ({ page }) => {
      // Navigate to campaign builder
      await helpers.navigateAndWaitForLoad(testRoutes.campaigns.builder('test-campaign'))
      
      // Should show breadcrumb trail
      await expect(page.getByTestId('breadcrumbs')).toBeVisible()
      await expect(page.getByText('Dashboard')).toBeVisible()
      await expect(page.getByText('Campaigns')).toBeVisible()
      await expect(page.getByText('Builder')).toBeVisible()
      
      // Breadcrumb links should work
      await page.getByText('Campaigns').click()
      await page.waitForURL(testRoutes.campaigns.list)
    })
  })

  test.describe('Search Functionality', () => {
    test('should search across all content types', async ({ page }) => {
      await helpers.navigateAndWaitForLoad(testRoutes.dashboard.home)
      
      // Open global search
      await page.keyboard.press('Meta+K') // Cmd+K shortcut
      await expect(page.getByTestId('global-search-modal')).toBeVisible()
      
      // Search for campaigns
      await helpers.fillByLabel('Search', 'test campaign')
      
      // Should show search results
      await expect(page.getByTestId('search-results')).toBeVisible()
      await expect(page.getByTestId('campaign-results')).toBeVisible()
      
      // Click on a campaign result
      await page.getByTestId('campaign-result').first().click()
      
      // Should navigate to campaign
      await page.waitForURL(/\/campaigns\/.*/)
    })

    test('should filter search results by type', async ({ page }) => {
      await helpers.navigateAndWaitForLoad(testRoutes.dashboard.home)
      
      // Open global search
      await page.keyboard.press('Meta+K')
      await helpers.fillByLabel('Search', 'test')
      
      // Filter by organizations
      await page.getByTestId('filter-organizations').click()
      
      // Should only show organization results
      await expect(page.getByTestId('organization-results')).toBeVisible()
      await expect(page.getByTestId('campaign-results')).not.toBeVisible()
    })

    test('should show recent searches', async ({ page }) => {
      await helpers.navigateAndWaitForLoad(testRoutes.dashboard.home)
      
      // Perform a search
      await page.keyboard.press('Meta+K')
      await helpers.fillByLabel('Search', 'previous search')
      await page.keyboard.press('Enter')
      
      // Open search again
      await page.keyboard.press('Meta+K')
      
      // Should show recent searches
      await expect(page.getByTestId('recent-searches')).toBeVisible()
      await expect(page.getByText('previous search')).toBeVisible()
    })
  })

  test.describe('User Profile', () => {
    test('should display user profile information', async ({ page }) => {
      await helpers.navigateAndWaitForLoad(testRoutes.dashboard.home)
      
      // Open user menu
      await page.getByTestId('user-menu').click()
      
      // Should show user information
      await expect(page.getByText(testUsers.admin.name)).toBeVisible()
      await expect(page.getByText(testUsers.admin.email)).toBeVisible()
      await expect(page.getByText('Admin')).toBeVisible()
      
      // Should show profile options
      await expect(page.getByText('Profile Settings')).toBeVisible()
      await expect(page.getByText('Account Settings')).toBeVisible()
      await expect(page.getByText('Sign Out')).toBeVisible()
    })

    test('should update profile settings', async ({ page }) => {
      await helpers.navigateAndWaitForLoad(testRoutes.dashboard.home)
      
      // Navigate to profile settings
      await page.getByTestId('user-menu').click()
      await page.getByText('Profile Settings').click()
      
      // Should be on profile page
      await expect(page.getByTestId('profile-settings')).toBeVisible()
      
      // Update profile information
      await helpers.fillByLabel('Display Name', 'Updated Admin Name')
      await helpers.fillByLabel('Bio', 'Updated bio for admin user')
      
      // Save changes
      await helpers.clickButton('Save Profile')
      
      // Should show success message
      await expect(page.getByText('Profile updated successfully')).toBeVisible()
    })

    test('should change password', async ({ page }) => {
      await helpers.navigateAndWaitForLoad(testRoutes.dashboard.home)
      
      // Navigate to account settings
      await page.getByTestId('user-menu').click()
      await page.getByText('Account Settings').click()
      
      // Go to password tab
      await page.getByTestId('password-tab').click()
      
      // Fill password change form
      await helpers.fillByLabel('Current Password', testUsers.admin.password)
      await helpers.fillByLabel('New Password', 'newpassword123')
      await helpers.fillByLabel('Confirm Password', 'newpassword123')
      
      // Save password
      await helpers.clickButton('Change Password')
      
      // Should show success message
      await expect(page.getByText('Password changed successfully')).toBeVisible()
    })
  })

  test.describe('Notifications', () => {
    test('should display notification center', async ({ page }) => {
      await helpers.navigateAndWaitForLoad(testRoutes.dashboard.home)
      
      // Click notifications bell
      await page.getByTestId('notifications-button').click()
      
      // Should show notifications panel
      await expect(page.getByTestId('notifications-panel')).toBeVisible()
      
      // Should show notification items
      await expect(page.getByTestId('notification-item')).toHaveCount.greaterThan(0)
    })

    test('should mark notifications as read', async ({ page }) => {
      await helpers.navigateAndWaitForLoad(testRoutes.dashboard.home)
      
      // Open notifications
      await page.getByTestId('notifications-button').click()
      
      // Click on a notification
      await page.getByTestId('notification-item').first().click()
      
      // Should mark as read (remove unread indicator)
      await expect(page.getByTestId('notification-item').first().getByTestId('unread-indicator')).not.toBeVisible()
    })

    test('should clear all notifications', async ({ page }) => {
      await helpers.navigateAndWaitForLoad(testRoutes.dashboard.home)
      
      // Open notifications
      await page.getByTestId('notifications-button').click()
      
      // Clear all notifications
      await helpers.clickButton('Clear All')
      
      // Should show empty state
      await expect(page.getByText('No notifications')).toBeVisible()
    })
  })

  test.describe('Settings', () => {
    test('should access system settings', async ({ page }) => {
      await helpers.navigateAndWaitForLoad(testRoutes.dashboard.settings)
      
      // Should show settings categories
      await expect(page.getByTestId('general-settings')).toBeVisible()
      await expect(page.getByTestId('security-settings')).toBeVisible()
      await expect(page.getByTestId('integration-settings')).toBeVisible()
      await expect(page.getByTestId('email-settings')).toBeVisible()
    })

    test('should update general settings', async ({ page }) => {
      await helpers.navigateAndWaitForLoad(testRoutes.dashboard.settings)
      
      // Update general settings
      await helpers.fillByLabel('Site Name', 'Updated Site Name')
      await helpers.fillByLabel('Site Description', 'Updated site description')
      
      // Update timezone
      await page.getByTestId('timezone-select').click()
      await page.getByRole('option', { name: 'America/New_York' }).click()
      
      // Save settings
      await helpers.clickButton('Save General Settings')
      
      // Should show success message
      await expect(page.getByText(testMessages.success.settingsSaved)).toBeVisible()
    })

    test('should configure email settings', async ({ page }) => {
      await helpers.navigateAndWaitForLoad(testRoutes.dashboard.settings)
      
      // Go to email settings tab
      await page.getByTestId('email-settings-tab').click()
      
      // Configure SMTP settings
      await helpers.fillByLabel('SMTP Host', 'smtp.example.com')
      await helpers.fillByLabel('SMTP Port', '587')
      await helpers.fillByLabel('SMTP Username', 'user@example.com')
      await helpers.fillByLabel('SMTP Password', 'password123')
      
      // Test email configuration
      await helpers.clickButton('Test Email')
      
      // Should show test result
      await expect(page.getByText('Test email sent successfully')).toBeVisible()
      
      // Save email settings
      await helpers.clickButton('Save Email Settings')
      
      // Should show success message
      await expect(page.getByText('Email settings saved successfully')).toBeVisible()
    })
  })

  test.describe('Performance Monitoring', () => {
    test('should display performance metrics', async ({ page }) => {
      await helpers.navigateAndWaitForLoad(testRoutes.dashboard.home)
      
      // Navigate to performance monitoring
      await page.getByTestId('nav-monitoring').click()
      
      // Should show performance charts
      await expect(page.getByTestId('response-time-chart')).toBeVisible()
      await expect(page.getByTestId('throughput-chart')).toBeVisible()
      await expect(page.getByTestId('error-rate-chart')).toBeVisible()
      
      // Should show current metrics
      await expect(page.getByTestId('current-response-time')).toBeVisible()
      await expect(page.getByTestId('current-throughput')).toBeVisible()
      await expect(page.getByTestId('current-error-rate')).toBeVisible()
    })

    test('should filter performance data by time range', async ({ page }) => {
      await helpers.navigateAndWaitForLoad('/dashboard/monitoring')
      
      // Select time range
      await page.getByTestId('time-range-selector').click()
      await page.getByRole('option', { name: 'Last 24 hours' }).click()
      
      // Should update charts
      await helpers.waitForSuccessfulAPIResponse(/\/api\/monitoring\/metrics\?.*timeRange=24h/)
      
      // Charts should reflect new time range
      await expect(page.getByTestId('charts-updated')).toBeVisible()
    })
  })

  test.describe('Mobile Dashboard', () => {
    test('should work correctly on mobile', async ({ page }) => {
      await helpers.setMobileViewport()
      
      await helpers.navigateAndWaitForLoad(testRoutes.dashboard.home)
      
      // Should show mobile navigation
      await expect(page.getByTestId('mobile-nav')).toBeVisible()
      
      // Should collapse sidebar into hamburger menu
      await expect(page.getByTestId('mobile-menu-button')).toBeVisible()
      
      // Open mobile menu
      await page.getByTestId('mobile-menu-button').click()
      await expect(page.getByTestId('mobile-nav-menu')).toBeVisible()
      
      // Navigation should work
      await page.getByTestId('mobile-nav-campaigns').click()
      await page.waitForURL(testRoutes.campaigns.list)
      
      // Metrics should be stacked on mobile
      await helpers.navigateAndWaitForLoad(testRoutes.dashboard.home)
      await expect(page.getByTestId('mobile-metrics-stack')).toBeVisible()
    })
  })

  test.describe('Dark Mode', () => {
    test('should toggle dark mode correctly', async ({ page }) => {
      await helpers.navigateAndWaitForLoad(testRoutes.dashboard.home)
      
      // Toggle dark mode
      await page.getByTestId('theme-toggle').click()
      
      // Should apply dark theme
      await expect(page.locator('html')).toHaveClass(/dark/)
      
      // Components should update their appearance
      await expect(page.getByTestId('dashboard-overview')).toHaveClass(/dark:bg-gray-900/)
      
      // Toggle back to light mode
      await page.getByTestId('theme-toggle').click()
      
      // Should remove dark theme
      await expect(page.locator('html')).not.toHaveClass(/dark/)
    })

    test('should persist theme preference', async ({ page }) => {
      await helpers.navigateAndWaitForLoad(testRoutes.dashboard.home)
      
      // Set dark mode
      await page.getByTestId('theme-toggle').click()
      await expect(page.locator('html')).toHaveClass(/dark/)
      
      // Refresh page
      await page.reload()
      await helpers.waitForLoadingToComplete()
      
      // Should maintain dark mode
      await expect(page.locator('html')).toHaveClass(/dark/)
    })
  })
})