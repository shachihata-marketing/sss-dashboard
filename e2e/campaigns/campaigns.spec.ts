import { test, expect } from '@playwright/test'
import { TestHelpers } from '../utils/test-helpers'
import { testUsers, testCampaigns, testRoutes, testMessages, testSelectors } from '../fixtures/test-data'

test.describe('Campaign Management', () => {
  let helpers: TestHelpers

  test.beforeEach(async ({ page }) => {
    helpers = new TestHelpers(page)
    
    // Login before each test
    await helpers.loginAsTestUser(testUsers.admin.email, testUsers.admin.password)
    
    // Navigate to campaigns page
    await helpers.navigateAndWaitForLoad(testRoutes.campaigns.list)
  })

  test.describe('Campaign List', () => {
    test('should display campaign list correctly', async ({ page }) => {
      // Mock campaigns API response
      await helpers.mockAPIResponse(/\/api\/campaigns/, {
        success: true,
        data: [testCampaigns.draft, testCampaigns.published],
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

      // Check that campaigns are displayed
      await helpers.expectTableRowCount(2)
      
      // Check campaign titles
      await expect(page.getByText(testCampaigns.draft.title)).toBeVisible()
      await expect(page.getByText(testCampaigns.published.title)).toBeVisible()
      
      // Check campaign statuses
      await expect(page.getByTestId('campaign-status').first()).toContainText('Draft')
      await expect(page.getByTestId('campaign-status').last()).toContainText('Published')
    })

    test('should filter campaigns by status', async ({ page }) => {
      // Select status filter
      await page.getByTestId('status-filter').click()
      await page.getByRole('option', { name: 'Published' }).click()
      
      // Wait for filtered results
      await helpers.waitForSuccessfulAPIResponse(/\/api\/campaigns\?.*status=published/)
      
      // Should only show published campaigns
      await helpers.expectTableRowCount(1)
      await expect(page.getByText(testCampaigns.published.title)).toBeVisible()
      await expect(page.getByText(testCampaigns.draft.title)).not.toBeVisible()
    })

    test('should search campaigns by title', async ({ page }) => {
      // Enter search term
      await page.getByTestId('search-input').fill('Draft')
      await page.getByTestId('search-button').click()
      
      // Wait for search results
      await helpers.waitForSuccessfulAPIResponse(/\/api\/campaigns\?.*search=Draft/)
      
      // Should only show matching campaigns
      await helpers.expectTableRowCount(1)
      await expect(page.getByText(testCampaigns.draft.title)).toBeVisible()
    })

    test('should sort campaigns by different fields', async ({ page }) => {
      // Sort by title ascending
      await page.getByTestId('sort-title').click()
      
      // Wait for sorted results
      await helpers.waitForSuccessfulAPIResponse(/\/api\/campaigns\?.*sortBy=title/)
      
      // Verify sort order
      const campaignTitles = await page.locator(testSelectors.campaigns.title).allTextContents()
      expect(campaignTitles).toEqual(campaignTitles.sort())
    })

    test('should paginate campaigns correctly', async ({ page }) => {
      // Mock response with pagination
      await helpers.mockAPIResponse(/\/api\/campaigns/, {
        success: true,
        data: [testCampaigns.draft],
        meta: {
          pagination: {
            page: 1,
            limit: 1,
            total: 2,
            totalPages: 2,
            hasNext: true,
            hasPrev: false
          }
        }
      })

      await page.reload()
      await helpers.waitForLoadingToComplete()

      // Should show pagination controls
      await expect(page.getByTestId('pagination')).toBeVisible()
      await expect(page.getByText('Next')).toBeVisible()
      
      // Click next page
      await page.getByText('Next').click()
      
      // Should request next page
      await helpers.waitForSuccessfulAPIResponse(/\/api\/campaigns\?.*page=2/)
    })
  })

  test.describe('Campaign Creation', () => {
    test('should create new campaign successfully', async ({ page }) => {
      // Click create button
      await helpers.clickButton('New Campaign')
      
      // Should navigate to create page
      await page.waitForURL(testRoutes.campaigns.create)
      
      // Fill campaign form
      await helpers.fillByLabel('Title', testCampaigns.draft.title)
      await helpers.fillByLabel('Description', testCampaigns.draft.description)
      await helpers.fillByLabel('Slug', testCampaigns.draft.slug)
      
      // Select completion policy
      await page.getByTestId('completion-policy-select').click()
      await page.getByRole('option', { name: 'All Checkpoints' }).click()
      
      // Save campaign
      await helpers.clickButton('Create Campaign')
      
      // Wait for creation
      await helpers.waitForSuccessfulAPIResponse(/\/api\/campaigns/, 'POST')
      
      // Should redirect to campaign builder
      await page.waitForURL(testRoutes.campaigns.builder(testCampaigns.draft.slug))
      
      // Should show success message
      await expect(page.getByText(testMessages.success.campaignCreated)).toBeVisible()
    })

    test('should validate required fields', async ({ page }) => {
      await helpers.clickButton('New Campaign')
      await page.waitForURL(testRoutes.campaigns.create)
      
      // Try to save without filling required fields
      await helpers.clickButton('Create Campaign')
      
      // Should show validation errors
      await helpers.expectFormError('Title', testMessages.validation.required)
      await helpers.expectFormError('Description', testMessages.validation.required)
      await helpers.expectFormError('Slug', testMessages.validation.required)
    })

    test('should validate field lengths', async ({ page }) => {
      await helpers.clickButton('New Campaign')
      await page.waitForURL(testRoutes.campaigns.create)
      
      // Fill with too short values
      await helpers.fillByLabel('Title', 'A')
      await helpers.fillByLabel('Description', 'Short')
      
      await helpers.clickButton('Create Campaign')
      
      // Should show validation errors
      await helpers.expectFormError('Title', testMessages.validation.titleTooShort)
      await helpers.expectFormError('Description', testMessages.validation.descriptionTooShort)
    })

    test('should validate unique slug', async ({ page }) => {
      await helpers.clickButton('New Campaign')
      await page.waitForURL(testRoutes.campaigns.create)
      
      // Fill form with existing slug
      await helpers.fillByLabel('Title', 'New Campaign')
      await helpers.fillByLabel('Description', 'A new test campaign')
      await helpers.fillByLabel('Slug', testCampaigns.published.slug)
      
      // Mock validation error response
      await helpers.mockAPIResponse(/\/api\/campaigns/, {
        success: false,
        error: 'Slug already exists',
        code: 'VALIDATION_ERROR',
        details: { slug: ['Slug already exists'] }
      }, 422)
      
      await helpers.clickButton('Create Campaign')
      
      // Should show slug validation error
      await helpers.expectFormError('Slug', 'Slug already exists')
    })
  })

  test.describe('Campaign Builder', () => {
    test('should open campaign builder correctly', async ({ page }) => {
      // Click edit button for first campaign
      await helpers.clickTableActionButton(0, 'edit')
      
      // Should navigate to builder
      await page.waitForURL(/\/campaigns\/.*\/builder/)
      
      // Should show builder components
      await expect(page.getByTestId('campaign-builder')).toBeVisible()
      await expect(page.getByTestId('builder-canvas')).toBeVisible()
      await expect(page.getByTestId('property-panel')).toBeVisible()
    })

    test('should add checkpoint to campaign', async ({ page }) => {
      await helpers.navigateAndWaitForLoad(testRoutes.campaigns.builder('test-campaign'))
      
      // Click add checkpoint button
      await helpers.clickButton('Add Checkpoint')
      
      // Select checkpoint type
      await page.getByTestId('checkpoint-type-basic').click()
      
      // Should add checkpoint to canvas
      await expect(page.locator(testSelectors.campaigns.checkpoint)).toHaveCount(1)
      
      // Fill checkpoint properties
      await helpers.fillByLabel('Checkpoint Title', 'New Checkpoint')
      await helpers.fillByLabel('Checkpoint Description', 'A test checkpoint')
      
      // Save changes
      await helpers.clickButton('Save')
      
      // Should show success message
      await expect(page.getByText('Campaign saved successfully')).toBeVisible()
    })

    test('should drag and drop checkpoint on canvas', async ({ page }) => {
      await helpers.navigateAndWaitForLoad(testRoutes.campaigns.builder('test-campaign'))
      
      // Add a checkpoint first
      await helpers.clickButton('Add Checkpoint')
      await page.getByTestId('checkpoint-type-basic').click()
      
      // Get initial position
      const checkpoint = page.locator(testSelectors.campaigns.checkpoint).first()
      const initialPosition = await checkpoint.boundingBox()
      
      // Drag checkpoint to new position
      await helpers.dragAndDrop(
        testSelectors.campaigns.checkpoint,
        `${testSelectors.campaigns.canvas} >> text="Drop here"`
      )
      
      // Verify position changed
      const newPosition = await checkpoint.boundingBox()
      expect(newPosition?.x).not.toBe(initialPosition?.x)
    })

    test('should configure checkpoint properties', async ({ page }) => {
      await helpers.navigateAndWaitForLoad(testRoutes.campaigns.builder('test-campaign'))
      
      // Add checkpoint
      await helpers.clickButton('Add Checkpoint')
      await page.getByTestId('checkpoint-type-sound').click()
      
      // Select checkpoint to open properties
      await page.locator(testSelectors.campaigns.checkpoint).first().click()
      
      // Configure sound recognition properties
      await helpers.fillByLabel('Target Sound', 'test-sound.wav')
      await helpers.fillByLabel('Confidence Threshold', '0.8')
      
      // Apply changes
      await helpers.clickButton('Apply')
      
      // Should update checkpoint configuration
      await expect(page.getByText('Sound recognition configured')).toBeVisible()
    })

    test('should delete checkpoint', async ({ page }) => {
      await helpers.navigateAndWaitForLoad(testRoutes.campaigns.builder('test-campaign'))
      
      // Add checkpoint first
      await helpers.clickButton('Add Checkpoint')
      await page.getByTestId('checkpoint-type-basic').click()
      
      // Select and delete checkpoint
      await page.locator(testSelectors.campaigns.checkpoint).first().click()
      await helpers.clickButton('Delete Checkpoint')
      
      // Confirm deletion
      await helpers.expectModalOpen('confirm-delete-modal')
      await helpers.clickButton('Confirm')
      
      // Should remove checkpoint from canvas
      await expect(page.locator(testSelectors.campaigns.checkpoint)).toHaveCount(0)
    })
  })

  test.describe('Campaign Publishing', () => {
    test('should publish campaign successfully', async ({ page }) => {
      // Navigate to draft campaign
      await helpers.navigateAndWaitForLoad(testRoutes.campaigns.edit('draft-campaign'))
      
      // Click publish button
      await helpers.clickButton('Publish Campaign')
      
      // Confirm publishing
      await helpers.expectModalOpen('publish-confirm-modal')
      await helpers.clickButton('Confirm Publish')
      
      // Wait for publish request
      await helpers.waitForSuccessfulAPIResponse(/\/api\/campaigns\/.*\/publish/)
      
      // Should show success message
      await expect(page.getByText(testMessages.success.campaignPublished)).toBeVisible()
      
      // Status should change to published
      await expect(page.getByTestId('campaign-status')).toContainText('Published')
    })

    test('should validate campaign before publishing', async ({ page }) => {
      // Navigate to incomplete campaign
      await helpers.navigateAndWaitForLoad(testRoutes.campaigns.edit('incomplete-campaign'))
      
      // Try to publish
      await helpers.clickButton('Publish Campaign')
      
      // Should show validation errors
      await expect(page.getByText('Campaign must have at least one checkpoint')).toBeVisible()
      await expect(page.getByText('Reward policy must be configured')).toBeVisible()
    })

    test('should pause published campaign', async ({ page }) => {
      // Navigate to published campaign
      await helpers.navigateAndWaitForLoad(testRoutes.campaigns.edit('published-campaign'))
      
      // Click pause button
      await helpers.clickButton('Pause Campaign')
      
      // Wait for pause request
      await helpers.waitForSuccessfulAPIResponse(/\/api\/campaigns\/.*\/pause/)
      
      // Status should change to paused
      await expect(page.getByTestId('campaign-status')).toContainText('Paused')
    })
  })

  test.describe('Campaign Analytics', () => {
    test('should display campaign analytics', async ({ page }) => {
      // Navigate to campaign analytics
      await helpers.navigateAndWaitForLoad(testRoutes.campaigns.view('published-campaign'))
      await page.getByText('Analytics').click()
      
      // Should show analytics charts
      await expect(page.getByTestId('analytics-overview')).toBeVisible()
      await expect(page.getByTestId('participation-chart')).toBeVisible()
      await expect(page.getByTestId('engagement-chart')).toBeVisible()
      
      // Should show key metrics
      await expect(page.getByTestId('total-participants')).toBeVisible()
      await expect(page.getByTestId('completion-rate')).toBeVisible()
      await expect(page.getByTestId('average-time')).toBeVisible()
    })

    test('should filter analytics by date range', async ({ page }) => {
      await helpers.navigateAndWaitForLoad(testRoutes.campaigns.view('published-campaign'))
      await page.getByText('Analytics').click()
      
      // Select date range
      await page.getByTestId('date-range-picker').click()
      await page.getByText('Last 7 days').click()
      
      // Should update analytics data
      await helpers.waitForSuccessfulAPIResponse(/\/api\/campaigns\/.*\/analytics\?.*dateRange=7d/)
      
      // Charts should update
      await expect(page.getByTestId('analytics-updated')).toBeVisible()
    })

    test('should export analytics data', async ({ page }) => {
      await helpers.navigateAndWaitForLoad(testRoutes.campaigns.view('published-campaign'))
      await page.getByText('Analytics').click()
      
      // Set up download listener
      const downloadPromise = page.waitForEvent('download')
      
      // Click export button
      await helpers.clickButton('Export Data')
      
      // Should download CSV file
      const download = await downloadPromise
      expect(download.suggestedFilename()).toMatch(/campaign-analytics-.*\.csv/)
    })
  })

  test.describe('Campaign Duplication', () => {
    test('should duplicate campaign successfully', async ({ page }) => {
      // Click duplicate button for first campaign
      await helpers.clickTableActionButton(0, 'duplicate')
      
      // Should open duplicate modal
      await helpers.expectModalOpen('duplicate-campaign-modal')
      
      // Fill new campaign details
      await helpers.fillByLabel('New Title', 'Duplicated Campaign')
      await helpers.fillByLabel('New Slug', 'duplicated-campaign')
      
      // Confirm duplication
      await helpers.clickButton('Duplicate')
      
      // Wait for duplication
      await helpers.waitForSuccessfulAPIResponse(/\/api\/campaigns\/.*\/duplicate/)
      
      // Should show success message
      await expect(page.getByText('Campaign duplicated successfully')).toBeVisible()
      
      // Should navigate to new campaign builder
      await page.waitForURL(testRoutes.campaigns.builder('duplicated-campaign'))
    })
  })

  test.describe('Campaign Deletion', () => {
    test('should delete campaign successfully', async ({ page }) => {
      // Click delete button for first campaign
      await helpers.clickTableActionButton(0, 'delete')
      
      // Should open confirmation modal
      await helpers.expectModalOpen('delete-campaign-modal')
      
      // Type confirmation text
      await helpers.fillByLabel('Confirmation', 'DELETE')
      
      // Confirm deletion
      await helpers.clickButton('Delete Campaign')
      
      // Wait for deletion
      await helpers.waitForSuccessfulAPIResponse(/\/api\/campaigns\/.*/, 'DELETE')
      
      // Should show success message
      await expect(page.getByText(testMessages.success.campaignDeleted)).toBeVisible()
      
      // Campaign should be removed from list
      await helpers.expectTableRowCount(1)
    })

    test('should prevent deletion of published campaign', async ({ page }) => {
      // Try to delete published campaign
      await helpers.clickTableActionButton(1, 'delete')
      
      // Should show warning message
      await expect(page.getByText('Cannot delete published campaign')).toBeVisible()
      
      // Delete button should be disabled
      await expect(page.getByTestId('confirm-delete-button')).toBeDisabled()
    })
  })

  test.describe('Mobile Campaign Management', () => {
    test('should work correctly on mobile', async ({ page }) => {
      await helpers.setMobileViewport()
      
      // Navigate to campaigns
      await helpers.navigateAndWaitForLoad(testRoutes.campaigns.list)
      
      // Should show mobile-optimized layout
      await expect(page.getByTestId('mobile-campaign-list')).toBeVisible()
      
      // Should be able to access campaign actions via menu
      await page.getByTestId('campaign-menu-button').first().click()
      await expect(page.getByTestId('campaign-actions-menu')).toBeVisible()
      
      // Should be able to create new campaign
      await helpers.clickButton('New Campaign')
      await page.waitForURL(testRoutes.campaigns.create)
      
      // Form should be mobile-friendly
      await expect(page.getByLabel('Title')).toBeVisible()
    })
  })
})