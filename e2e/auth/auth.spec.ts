import { test, expect } from '@playwright/test'
import { TestHelpers } from '../utils/test-helpers'
import { testUsers, testRoutes, testMessages } from '../fixtures/test-data'

test.describe('Authentication', () => {
  let helpers: TestHelpers

  test.beforeEach(async ({ page }) => {
    helpers = new TestHelpers(page)
  })

  test.describe('Login', () => {
    test('should successfully log in with valid credentials', async ({ page }) => {
      await helpers.navigateAndWaitForLoad(testRoutes.auth.login)
      
      // Fill login form
      await helpers.fillByLabel('Email', testUsers.admin.email)
      await helpers.fillByLabel('Password', testUsers.admin.password)
      
      // Submit form
      await helpers.clickButton('Sign In')
      
      // Wait for redirect to dashboard
      await page.waitForURL(testRoutes.dashboard.home)
      await helpers.waitForLoadingToComplete()
      
      // Verify successful login
      await expect(page.getByTestId('user-menu')).toBeVisible()
      await expect(page.getByText(testUsers.admin.name)).toBeVisible()
    })

    test('should show error for invalid credentials', async ({ page }) => {
      await helpers.navigateAndWaitForLoad(testRoutes.auth.login)
      
      // Fill form with invalid credentials
      await helpers.fillByLabel('Email', 'invalid@example.com')
      await helpers.fillByLabel('Password', 'wrongpassword')
      
      // Submit form
      await helpers.clickButton('Sign In')
      
      // Wait for error message
      await expect(page.getByTestId('error-message')).toBeVisible()
      await expect(page.getByTestId('error-message')).toContainText('Invalid credentials')
      
      // Verify still on login page
      await expect(page).toHaveURL(testRoutes.auth.login)
    })

    test('should show validation errors for empty fields', async ({ page }) => {
      await helpers.navigateAndWaitForLoad(testRoutes.auth.login)
      
      // Try to submit empty form
      await helpers.clickButton('Sign In')
      
      // Check validation errors
      await helpers.expectFormError('Email', testMessages.validation.required)
      await helpers.expectFormError('Password', testMessages.validation.required)
    })

    test('should show validation error for invalid email format', async ({ page }) => {
      await helpers.navigateAndWaitForLoad(testRoutes.auth.login)
      
      // Fill invalid email
      await helpers.fillByLabel('Email', 'invalid-email')
      await helpers.fillByLabel('Password', 'password123')
      
      // Submit form
      await helpers.clickButton('Sign In')
      
      // Check email validation error
      await helpers.expectFormError('Email', testMessages.validation.emailInvalid)
    })

    test('should handle forgotten password flow', async ({ page }) => {
      await helpers.navigateAndWaitForLoad(testRoutes.auth.login)
      
      // Click forgot password link
      await page.getByText('Forgot password?').click()
      
      // Verify navigation to forgot password page
      await page.waitForURL(testRoutes.auth.forgotPassword)
      
      // Fill email and submit
      await helpers.fillByLabel('Email', testUsers.admin.email)
      await helpers.clickButton('Send Reset Link')
      
      // Verify success message
      await helpers.expectFormSuccess()
      await expect(page.getByText('Password reset link sent')).toBeVisible()
    })
  })

  test.describe('Registration', () => {
    test('should successfully register new user', async ({ page }) => {
      await helpers.navigateAndWaitForLoad(testRoutes.auth.register)
      
      // Fill registration form
      await helpers.fillByLabel('Name', 'New Test User')
      await helpers.fillByLabel('Email', 'newuser@example.com')
      await helpers.fillByLabel('Password', 'newpassword123')
      await helpers.fillByLabel('Confirm Password', 'newpassword123')
      
      // Submit form
      await helpers.clickButton('Create Account')
      
      // Wait for redirect or success message
      await page.waitForURL(testRoutes.dashboard.home)
      await helpers.waitForLoadingToComplete()
      
      // Verify successful registration
      await expect(page.getByTestId('user-menu')).toBeVisible()
    })

    test('should show error for mismatched passwords', async ({ page }) => {
      await helpers.navigateAndWaitForLoad(testRoutes.auth.register)
      
      // Fill form with mismatched passwords
      await helpers.fillByLabel('Name', 'Test User')
      await helpers.fillByLabel('Email', 'test@example.com')
      await helpers.fillByLabel('Password', 'password123')
      await helpers.fillByLabel('Confirm Password', 'different123')
      
      // Submit form
      await helpers.clickButton('Create Account')
      
      // Check validation error
      await helpers.expectFormError('Confirm Password', 'Passwords do not match')
    })

    test('should show error for weak password', async ({ page }) => {
      await helpers.navigateAndWaitForLoad(testRoutes.auth.register)
      
      // Fill form with weak password
      await helpers.fillByLabel('Name', 'Test User')
      await helpers.fillByLabel('Email', 'test@example.com')
      await helpers.fillByLabel('Password', '123')
      await helpers.fillByLabel('Confirm Password', '123')
      
      // Submit form
      await helpers.clickButton('Create Account')
      
      // Check validation error
      await helpers.expectFormError('Password', testMessages.validation.passwordTooShort)
    })

    test('should show error for existing email', async ({ page }) => {
      await helpers.navigateAndWaitForLoad(testRoutes.auth.register)
      
      // Fill form with existing email
      await helpers.fillByLabel('Name', 'Test User')
      await helpers.fillByLabel('Email', testUsers.admin.email)
      await helpers.fillByLabel('Password', 'password123')
      await helpers.fillByLabel('Confirm Password', 'password123')
      
      // Submit form
      await helpers.clickButton('Create Account')
      
      // Check error message
      await expect(page.getByTestId('error-message')).toContainText('Email already exists')
    })
  })

  test.describe('Logout', () => {
    test('should successfully log out', async ({ page }) => {
      // Login first
      await helpers.loginAsTestUser(testUsers.admin.email, testUsers.admin.password)
      
      // Verify logged in
      await expect(page.getByTestId('user-menu')).toBeVisible()
      
      // Logout
      await helpers.logout()
      
      // Verify redirect to login page
      await page.waitForURL(testRoutes.auth.login)
      await expect(page.getByTestId('user-menu')).not.toBeVisible()
    })
  })

  test.describe('Protected Routes', () => {
    test('should redirect to login when accessing protected route without authentication', async ({ page }) => {
      // Try to access protected route directly
      await page.goto(testRoutes.dashboard.campaigns)
      
      // Should be redirected to login
      await page.waitForURL(testRoutes.auth.login)
      
      // Should show message about authentication required
      await expect(page.getByText('Please sign in to continue')).toBeVisible()
    })

    test('should redirect to intended page after login', async ({ page }) => {
      // Try to access protected route
      await page.goto(testRoutes.dashboard.campaigns)
      
      // Should be redirected to login
      await page.waitForURL(testRoutes.auth.login)
      
      // Login
      await helpers.fillByLabel('Email', testUsers.admin.email)
      await helpers.fillByLabel('Password', testUsers.admin.password)
      await helpers.clickButton('Sign In')
      
      // Should be redirected to originally intended page
      await page.waitForURL(testRoutes.dashboard.campaigns)
    })
  })

  test.describe('Session Management', () => {
    test('should maintain session across page refreshes', async ({ page }) => {
      // Login
      await helpers.loginAsTestUser(testUsers.admin.email, testUsers.admin.password)
      
      // Navigate to a page
      await helpers.navigateAndWaitForLoad(testRoutes.dashboard.campaigns)
      
      // Refresh page
      await page.reload()
      await helpers.waitForLoadingToComplete()
      
      // Should still be logged in
      await expect(page.getByTestId('user-menu')).toBeVisible()
      await expect(page).toHaveURL(testRoutes.dashboard.campaigns)
    })

    test('should handle expired session gracefully', async ({ page }) => {
      // Login
      await helpers.loginAsTestUser(testUsers.admin.email, testUsers.admin.password)
      
      // Mock expired session response
      await helpers.mockAPIResponse(/\/api\/auth\/session/, {
        success: false,
        error: 'Session expired',
        code: 'SESSION_EXPIRED'
      }, 401)
      
      // Try to access protected content
      await helpers.navigateAndWaitForLoad(testRoutes.dashboard.campaigns)
      
      // Should be redirected to login
      await page.waitForURL(testRoutes.auth.login)
      await expect(page.getByText('Your session has expired')).toBeVisible()
    })
  })

  test.describe('Mobile Authentication', () => {
    test('should work correctly on mobile viewport', async ({ page }) => {
      await helpers.setMobileViewport()
      
      // Test mobile login
      await helpers.navigateAndWaitForLoad(testRoutes.auth.login)
      
      // Form should be visible and usable
      await expect(page.getByLabel('Email')).toBeVisible()
      await expect(page.getByLabel('Password')).toBeVisible()
      
      // Login should work
      await helpers.fillByLabel('Email', testUsers.admin.email)
      await helpers.fillByLabel('Password', testUsers.admin.password)
      await helpers.clickButton('Sign In')
      
      // Should redirect to dashboard
      await page.waitForURL(testRoutes.dashboard.home)
      await helpers.waitForLoadingToComplete()
      
      // Mobile navigation should be visible
      await expect(page.getByTestId('mobile-menu-button')).toBeVisible()
    })
  })

  test.describe('Network Conditions', () => {
    test('should handle slow network during login', async ({ page }) => {
      await helpers.simulateSlowNetwork()
      
      await helpers.navigateAndWaitForLoad(testRoutes.auth.login)
      
      // Fill and submit form
      await helpers.fillByLabel('Email', testUsers.admin.email)
      await helpers.fillByLabel('Password', testUsers.admin.password)
      await helpers.clickButton('Sign In')
      
      // Should show loading state
      await expect(page.getByTestId('loading')).toBeVisible()
      
      // Eventually should complete
      await page.waitForURL(testRoutes.dashboard.home, { timeout: 30000 })
    })

    test('should handle offline state gracefully', async ({ page }) => {
      await helpers.navigateAndWaitForLoad(testRoutes.auth.login)
      
      // Go offline
      await helpers.simulateOffline()
      
      // Try to login
      await helpers.fillByLabel('Email', testUsers.admin.email)
      await helpers.fillByLabel('Password', testUsers.admin.password)
      await helpers.clickButton('Sign In')
      
      // Should show offline message
      await expect(page.getByText('You appear to be offline')).toBeVisible()
      
      // Restore online and retry
      await helpers.restoreOnline()
      await helpers.clickButton('Retry')
      
      // Should complete login
      await page.waitForURL(testRoutes.dashboard.home)
    })
  })
})