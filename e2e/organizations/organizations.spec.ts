import { test, expect } from '@playwright/test'
import { TestHelpers } from '../utils/test-helpers'
import { testUsers, testOrganizations, testRoutes, testMessages, testSelectors } from '../fixtures/test-data'

test.describe('Organization Management', () => {
  let helpers: TestHelpers

  test.beforeEach(async ({ page }) => {
    helpers = new TestHelpers(page)
    
    // Login as admin before each test
    await helpers.loginAsTestUser(testUsers.admin.email, testUsers.admin.password)
  })

  test.describe('Organization List', () => {
    test('should display organization list correctly', async ({ page }) => {
      await helpers.navigateAndWaitForLoad(testRoutes.organizations.list)
      
      // Mock organizations API response
      await helpers.mockAPIResponse(/\/api\/organizations/, {
        success: true,
        data: [testOrganizations.primary, testOrganizations.secondary],
        meta: {
          pagination: {
            page: 1,
            limit: 10,
            total: 2,
            totalPages: 1,
            hasNext: false,
            hasPrev: false
          }
        }
      })

      await page.reload()
      await helpers.waitForLoadingToComplete()

      // Check that organizations are displayed
      await helpers.expectTableRowCount(2)
      
      // Check organization names
      await expect(page.getByText(testOrganizations.primary.name)).toBeVisible()
      await expect(page.getByText(testOrganizations.secondary.name)).toBeVisible()
      
      // Check organization cards
      await expect(page.locator(testSelectors.organizations.card)).toHaveCount(2)
    })

    test('should search organizations by name', async ({ page }) => {
      await helpers.navigateAndWaitForLoad(testRoutes.organizations.list)
      
      // Enter search term
      await page.getByTestId('search-input').fill('Primary')
      await page.getByTestId('search-button').click()
      
      // Wait for search results
      await helpers.waitForSuccessfulAPIResponse(/\/api\/organizations\?.*search=Primary/)
      
      // Should only show matching organizations
      await expect(page.getByText(testOrganizations.primary.name)).toBeVisible()
      await expect(page.getByText(testOrganizations.secondary.name)).not.toBeVisible()
    })

    test('should filter organizations by features', async ({ page }) => {
      await helpers.navigateAndWaitForLoad(testRoutes.organizations.list)
      
      // Select feature filter
      await page.getByTestId('feature-filter').click()
      await page.getByRole('option', { name: 'Custom Branding' }).click()
      
      // Wait for filtered results
      await helpers.waitForSuccessfulAPIResponse(/\/api\/organizations\?.*features=customBranding/)
      
      // Should only show organizations with the feature
      await helpers.expectTableRowCount(1)
      await expect(page.getByText(testOrganizations.primary.name)).toBeVisible()
    })
  })

  test.describe('Organization Creation', () => {
    test('should create new organization successfully', async ({ page }) => {
      await helpers.navigateAndWaitForLoad(testRoutes.organizations.list)
      
      // Click create button
      await helpers.clickButton('New Organization')
      
      // Should navigate to create page
      await page.waitForURL(testRoutes.organizations.create)
      
      // Fill organization form
      await helpers.fillByLabel('Organization Name', 'Test New Organization')
      await helpers.fillByLabel('Slug', 'test-new-org')
      await helpers.fillByLabel('Description', 'A test organization for E2E testing')
      
      // Configure brand settings
      await page.getByTestId('brand-tab').click()
      await helpers.fillByLabel('Brand Name', 'Test Brand')
      await helpers.fillByLabel('Primary Color', '#ff0000')
      await helpers.fillByLabel('Secondary Color', '#00ff00')
      
      // Configure features
      await page.getByTestId('features-tab').click()
      await page.getByLabel('Allow Multiple Campaigns').check()
      await page.getByLabel('Enable Analytics').check()
      await page.getByLabel('Custom Branding').check()
      
      // Save organization
      await helpers.clickButton('Create Organization')
      
      // Wait for creation
      await helpers.waitForSuccessfulAPIResponse(/\/api\/organizations/)
      
      // Should redirect to organization settings
      await page.waitForURL(/\/organizations\/.*\/settings/)
      
      // Should show success message
      await expect(page.getByText(testMessages.success.organizationCreated)).toBeVisible()
    })

    test('should validate required fields', async ({ page }) => {
      await helpers.navigateAndWaitForLoad(testRoutes.organizations.create)
      
      // Try to save without filling required fields
      await helpers.clickButton('Create Organization')
      
      // Should show validation errors
      await helpers.expectFormError('Organization Name', testMessages.validation.required)
      await helpers.expectFormError('Slug', testMessages.validation.required)
    })

    test('should validate unique slug', async ({ page }) => {
      await helpers.navigateAndWaitForLoad(testRoutes.organizations.create)
      
      // Fill form with existing slug
      await helpers.fillByLabel('Organization Name', 'Another Organization')
      await helpers.fillByLabel('Slug', testOrganizations.primary.slug)
      
      // Mock validation error response
      await helpers.mockAPIResponse(/\/api\/organizations/, {
        success: false,
        error: 'Slug already exists',
        code: 'VALIDATION_ERROR',
        details: { slug: ['Slug already exists'] }
      }, 422)
      
      await helpers.clickButton('Create Organization')
      
      // Should show slug validation error
      await helpers.expectFormError('Slug', 'Slug already exists')
    })

    test('should upload organization logo', async ({ page }) => {
      await helpers.navigateAndWaitForLoad(testRoutes.organizations.create)
      
      // Fill basic information
      await helpers.fillByLabel('Organization Name', 'Logo Test Org')
      await helpers.fillByLabel('Slug', 'logo-test-org')
      
      // Go to brand tab
      await page.getByTestId('brand-tab').click()
      
      // Upload logo
      await helpers.uploadFile('[data-testid="logo-upload"]', 'test-files/test-logo.png')
      
      // Should show logo preview
      await expect(page.getByTestId('logo-preview')).toBeVisible()
      
      // Save organization
      await helpers.clickButton('Create Organization')
      
      // Logo should be saved
      await helpers.waitForSuccessfulAPIResponse(/\/api\/organizations/)
    })
  })

  test.describe('Organization Settings', () => {
    test('should update organization basic information', async ({ page }) => {
      await helpers.navigateAndWaitForLoad(testRoutes.organizations.edit('test-org'))
      
      // Update basic information
      await helpers.fillByLabel('Organization Name', 'Updated Organization Name')
      await helpers.fillByLabel('Description', 'Updated description for the organization')
      
      // Save changes
      await helpers.clickButton('Save Changes')
      
      // Wait for update
      await helpers.waitForSuccessfulAPIResponse(/\/api\/organizations\/.*/, 'PUT')
      
      // Should show success message
      await expect(page.getByText(testMessages.success.organizationUpdated)).toBeVisible()
    })

    test('should update organization branding', async ({ page }) => {
      await helpers.navigateAndWaitForLoad(testRoutes.organizations.settings('test-org'))
      
      // Navigate to branding tab
      await page.getByTestId('branding-tab').click()
      
      // Update brand colors
      await page.getByTestId('primary-color-picker').click()
      await page.getByTestId('color-picker-input').fill('#3366cc')
      await page.getByTestId('color-picker-apply').click()
      
      await page.getByTestId('secondary-color-picker').click()
      await page.getByTestId('color-picker-input').fill('#666666')
      await page.getByTestId('color-picker-apply').click()
      
      // Update brand name
      await helpers.fillByLabel('Brand Name', 'Updated Brand Name')
      
      // Save branding changes
      await helpers.clickButton('Save Branding')
      
      // Wait for update
      await helpers.waitForSuccessfulAPIResponse(/\/api\/organizations\/.*\/brand/)
      
      // Should show success message
      await expect(page.getByText('Branding updated successfully')).toBeVisible()
      
      // Should see color preview update
      await expect(page.getByTestId('brand-preview')).toHaveCSS('background-color', 'rgb(51, 102, 204)')
    })

    test('should update organization features', async ({ page }) => {
      await helpers.navigateAndWaitForLoad(testRoutes.organizations.settings('test-org'))
      
      // Navigate to features tab
      await page.getByTestId('features-tab').click()
      
      // Toggle features
      await page.getByLabel('Allow Multiple Campaigns').uncheck()
      await page.getByLabel('Enable Analytics').check()
      await page.getByLabel('Custom Branding').check()
      
      // Save feature changes
      await helpers.clickButton('Save Features')
      
      // Wait for update
      await helpers.waitForSuccessfulAPIResponse(/\/api\/organizations\/.*\/features/)
      
      // Should show success message
      await expect(page.getByText('Features updated successfully')).toBeVisible()
    })

    test('should manage organization members', async ({ page }) => {
      await helpers.navigateAndWaitForLoad(testRoutes.organizations.settings('test-org'))
      
      // Navigate to members tab
      await page.getByTestId('members-tab').click()
      
      // Should show current members
      await expect(page.getByTestId('members-list')).toBeVisible()
      
      // Add new member
      await helpers.clickButton('Invite Member')
      await helpers.expectModalOpen('invite-member-modal')
      
      await helpers.fillByLabel('Email', 'newmember@example.com')
      await page.getByTestId('role-select').click()
      await page.getByRole('option', { name: 'Editor' }).click()
      
      await helpers.clickButton('Send Invitation')
      
      // Wait for invitation
      await helpers.waitForSuccessfulAPIResponse(/\/api\/organizations\/.*\/members\/invite/)
      
      // Should show success message
      await expect(page.getByText('Invitation sent successfully')).toBeVisible()
    })

    test('should configure organization integrations', async ({ page }) => {
      await helpers.navigateAndWaitForLoad(testRoutes.organizations.settings('test-org'))
      
      // Navigate to integrations tab
      await page.getByTestId('integrations-tab').click()
      
      // Configure webhook integration
      await page.getByTestId('webhook-integration').click()
      await helpers.fillByLabel('Webhook URL', 'https://api.example.com/webhook')
      await helpers.fillByLabel('Secret Key', 'secret123')
      
      // Select events
      await page.getByLabel('Campaign Completed').check()
      await page.getByLabel('Stamp Collected').check()
      
      // Save integration
      await helpers.clickButton('Save Integration')
      
      // Wait for save
      await helpers.waitForSuccessfulAPIResponse(/\/api\/organizations\/.*\/integrations/)
      
      // Should show success message
      await expect(page.getByText('Integration configured successfully')).toBeVisible()
    })
  })

  test.describe('Organization Switching', () => {
    test('should switch between organizations', async ({ page }) => {
      await helpers.navigateAndWaitForLoad(testRoutes.dashboard.home)
      
      // Open organization selector
      await page.getByTestId('organization-selector').click()
      
      // Should show available organizations
      await expect(page.getByText(testOrganizations.primary.name)).toBeVisible()
      await expect(page.getByText(testOrganizations.secondary.name)).toBeVisible()
      
      // Switch to secondary organization
      await page.getByText(testOrganizations.secondary.name).click()
      
      // Wait for context switch
      await helpers.waitForSuccessfulAPIResponse(/\/api\/organizations\/.*\/switch/)
      
      // Should update UI to reflect new organization
      await expect(page.getByTestId('current-organization')).toContainText(testOrganizations.secondary.name)
      
      // Navigation should update to show correct context
      await helpers.navigateAndWaitForLoad(testRoutes.campaigns.list)
      await expect(page.getByTestId('organization-context')).toContainText(testOrganizations.secondary.name)
    })

    test('should maintain organization context across navigation', async ({ page }) => {
      await helpers.navigateAndWaitForLoad(testRoutes.dashboard.home)
      
      // Switch to specific organization
      await helpers.selectOrganization(testOrganizations.primary.name)
      
      // Navigate to different pages
      await helpers.navigateAndWaitForLoad(testRoutes.campaigns.list)
      await expect(page.getByTestId('organization-context')).toContainText(testOrganizations.primary.name)
      
      await helpers.navigateAndWaitForLoad(testRoutes.dashboard.analytics)
      await expect(page.getByTestId('organization-context')).toContainText(testOrganizations.primary.name)
      
      // Context should persist after page refresh
      await page.reload()
      await helpers.waitForLoadingToComplete()
      await expect(page.getByTestId('organization-context')).toContainText(testOrganizations.primary.name)
    })
  })

  test.describe('Organization Permissions', () => {
    test('should enforce role-based permissions', async ({ page }) => {
      // Login as viewer role
      await helpers.logout()
      await helpers.loginAsTestUser(testUsers.viewer.email, testUsers.viewer.password)
      
      await helpers.navigateAndWaitForLoad(testRoutes.organizations.list)
      
      // Should not see create button
      await expect(page.getByRole('button', { name: 'New Organization' })).not.toBeVisible()
      
      // Should not be able to access organization settings
      await page.goto(testRoutes.organizations.settings('test-org'))
      
      // Should be redirected or show access denied
      await expect(page.getByText('Access denied')).toBeVisible()
    })

    test('should allow organization owner to manage settings', async ({ page }) => {
      // Login as organization owner
      await helpers.logout()
      await helpers.loginAsTestUser(testUsers.orgOwner.email, testUsers.orgOwner.password)
      
      await helpers.navigateAndWaitForLoad(testRoutes.organizations.settings('test-org'))
      
      // Should be able to access all settings tabs
      await expect(page.getByTestId('branding-tab')).toBeVisible()
      await expect(page.getByTestId('features-tab')).toBeVisible()
      await expect(page.getByTestId('members-tab')).toBeVisible()
      
      // Should be able to make changes
      await page.getByTestId('branding-tab').click()
      await expect(page.getByTestId('primary-color-picker')).toBeEnabled()
    })
  })

  test.describe('Organization Analytics', () => {
    test('should display organization-level analytics', async ({ page }) => {
      await helpers.navigateAndWaitForLoad(testRoutes.organizations.edit('test-org'))
      
      // Navigate to analytics tab
      await page.getByTestId('analytics-tab').click()
      
      // Should show organization metrics
      await expect(page.getByTestId('total-campaigns')).toBeVisible()
      await expect(page.getByTestId('total-participants')).toBeVisible()
      await expect(page.getByTestId('total-stamps-collected')).toBeVisible()
      
      // Should show charts
      await expect(page.getByTestId('campaigns-over-time-chart')).toBeVisible()
      await expect(page.getByTestId('participation-trends-chart')).toBeVisible()
    })

    test('should filter analytics by date range', async ({ page }) => {
      await helpers.navigateAndWaitForLoad(testRoutes.organizations.edit('test-org'))
      await page.getByTestId('analytics-tab').click()
      
      // Select date range
      await page.getByTestId('date-range-picker').click()
      await page.getByText('Last 30 days').click()
      
      // Should update analytics data
      await helpers.waitForSuccessfulAPIResponse(/\/api\/organizations\/.*\/analytics\?.*dateRange=30d/)
      
      // Charts should update
      await expect(page.getByTestId('analytics-updated')).toBeVisible()
    })
  })

  test.describe('Organization Deletion', () => {
    test('should delete organization with confirmation', async ({ page }) => {
      await helpers.navigateAndWaitForLoad(testRoutes.organizations.list)
      
      // Click delete button for organization
      await helpers.clickTableActionButton(1, 'delete')
      
      // Should open confirmation modal
      await helpers.expectModalOpen('delete-organization-modal')
      
      // Should require typing organization name
      await helpers.fillByLabel('Confirmation', testOrganizations.secondary.name)
      
      // Confirm deletion
      await helpers.clickButton('Delete Organization')
      
      // Wait for deletion
      await helpers.waitForSuccessfulAPIResponse(/\/api\/organizations\/.*/, 'DELETE')
      
      // Should show success message
      await expect(page.getByText('Organization deleted successfully')).toBeVisible()
      
      // Organization should be removed from list
      await helpers.expectTableRowCount(1)
    })

    test('should prevent deletion if organization has active campaigns', async ({ page }) => {
      await helpers.navigateAndWaitForLoad(testRoutes.organizations.list)
      
      // Try to delete organization with active campaigns
      await helpers.clickTableActionButton(0, 'delete')
      
      // Should show warning message
      await expect(page.getByText('Cannot delete organization with active campaigns')).toBeVisible()
      
      // Delete button should be disabled
      await expect(page.getByTestId('confirm-delete-button')).toBeDisabled()
    })
  })

  test.describe('Mobile Organization Management', () => {
    test('should work correctly on mobile', async ({ page }) => {
      await helpers.setMobileViewport()
      
      // Navigate to organizations
      await helpers.navigateAndWaitForLoad(testRoutes.organizations.list)
      
      // Should show mobile-optimized layout
      await expect(page.getByTestId('mobile-organization-list')).toBeVisible()
      
      // Organization selector should work on mobile
      await page.getByTestId('mobile-org-selector').click()
      await expect(page.getByTestId('organization-menu')).toBeVisible()
      
      // Should be able to create new organization
      await helpers.clickButton('New Org')
      await page.waitForURL(testRoutes.organizations.create)
      
      // Form should be mobile-friendly
      await expect(page.getByLabel('Organization Name')).toBeVisible()
    })
  })
})