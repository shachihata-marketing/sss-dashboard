import { Page, expect } from '@playwright/test'

export class TestHelpers {
  constructor(private page: Page) {}

  /**
   * Navigate to a page and wait for it to load
   */
  async navigateAndWaitForLoad(path: string) {
    await this.page.goto(path)
    await this.page.waitForLoadState('networkidle')
  }

  /**
   * Fill form field by label
   */
  async fillByLabel(label: string, value: string) {
    await this.page.getByLabel(label).fill(value)
  }

  /**
   * Click button by role and name
   */
  async clickButton(name: string) {
    await this.page.getByRole('button', { name }).click()
  }

  /**
   * Wait for API response
   */
  async waitForAPIResponse(urlPattern: string | RegExp, timeout = 30000) {
    return await this.page.waitForResponse(
      response => {
        const url = response.url()
        return typeof urlPattern === 'string' 
          ? url.includes(urlPattern)
          : urlPattern.test(url)
      },
      { timeout }
    )
  }

  /**
   * Wait for successful API response
   */
  async waitForSuccessfulAPIResponse(urlPattern: string | RegExp) {
    const response = await this.waitForAPIResponse(urlPattern)
    expect(response.status()).toBe(200)
    return response
  }

  /**
   * Check for loading state
   */
  async waitForLoadingToComplete() {
    // Wait for any loading spinners to disappear
    await this.page.waitForSelector('[data-testid="loading"]', { 
      state: 'detached',
      timeout: 10000 
    })
  }

  /**
   * Check for error messages
   */
  async expectNoErrors() {
    const errorElements = await this.page.locator('[data-testid="error"]').count()
    expect(errorElements).toBe(0)
  }

  /**
   * Take screenshot with timestamp
   */
  async takeScreenshot(name: string) {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
    await this.page.screenshot({ 
      path: `test-results/screenshots/${name}-${timestamp}.png`,
      fullPage: true
    })
  }

  /**
   * Mock API response
   */
  async mockAPIResponse(urlPattern: string | RegExp, responseData: any, status = 200) {
    await this.page.route(urlPattern, route => {
      route.fulfill({
        status,
        contentType: 'application/json',
        body: JSON.stringify(responseData)
      })
    })
  }

  /**
   * Authentication helpers
   */
  async loginAsTestUser(email = 'test@example.com', password = 'testpassword') {
    await this.navigateAndWaitForLoad('/login')
    await this.fillByLabel('Email', email)
    await this.fillByLabel('Password', password)
    await this.clickButton('Sign In')
    await this.waitForLoadingToComplete()
  }

  async logout() {
    await this.clickButton('Logout')
    await this.waitForLoadingToComplete()
  }

  /**
   * Organization helpers
   */
  async selectOrganization(organizationName: string) {
    await this.page.getByTestId('organization-selector').click()
    await this.page.getByText(organizationName).click()
    await this.waitForLoadingToComplete()
  }

  /**
   * Form validation helpers
   */
  async expectFormError(fieldLabel: string, errorMessage: string) {
    const field = this.page.getByLabel(fieldLabel)
    const errorElement = this.page.locator(`[data-testid="${fieldLabel.toLowerCase().replace(' ', '-')}-error"]`)
    await expect(errorElement).toContainText(errorMessage)
  }

  async expectFormSuccess() {
    await expect(this.page.getByTestId('success-message')).toBeVisible()
  }

  /**
   * Table helpers
   */
  async expectTableRowCount(count: number) {
    await expect(this.page.locator('[data-testid="table-row"]')).toHaveCount(count)
  }

  async clickTableActionButton(rowIndex: number, action: string) {
    await this.page.locator('[data-testid="table-row"]').nth(rowIndex)
      .locator(`[data-testid="${action}-button"]`).click()
  }

  /**
   * Modal helpers
   */
  async expectModalOpen(modalId: string) {
    await expect(this.page.getByTestId(modalId)).toBeVisible()
  }

  async expectModalClosed(modalId: string) {
    await expect(this.page.getByTestId(modalId)).not.toBeVisible()
  }

  async closeModal() {
    await this.page.keyboard.press('Escape')
  }

  /**
   * Drag and drop helpers
   */
  async dragAndDrop(sourceSelector: string, targetSelector: string) {
    const source = this.page.locator(sourceSelector)
    const target = this.page.locator(targetSelector)
    
    await source.dragTo(target)
    await this.page.waitForTimeout(500) // Wait for drag animation
  }

  /**
   * File upload helpers
   */
  async uploadFile(inputSelector: string, filePath: string) {
    await this.page.setInputFiles(inputSelector, filePath)
    await this.waitForLoadingToComplete()
  }

  /**
   * Mobile viewport helpers
   */
  async setMobileViewport() {
    await this.page.setViewportSize({ width: 375, height: 667 })
  }

  async setDesktopViewport() {
    await this.page.setViewportSize({ width: 1280, height: 720 })
  }

  /**
   * Network condition helpers
   */
  async simulateSlowNetwork() {
    await this.page.route('**/*', (route) => {
      setTimeout(() => route.continue(), 2000) // 2 second delay
    })
  }

  async simulateOffline() {
    await this.page.setOffline(true)
  }

  async restoreOnline() {
    await this.page.setOffline(false)
  }
}