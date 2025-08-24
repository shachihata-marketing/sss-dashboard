# SSS Dashboard - Comprehensive Documentation

## Table of Contents

1. [Project Overview](#project-overview)
2. [Architecture](#architecture)
3. [Getting Started](#getting-started)
4. [API Documentation](#api-documentation)
5. [Component Library](#component-library)
6. [Testing Strategy](#testing-strategy)
7. [Deployment](#deployment)
8. [Contributing](#contributing)
9. [Troubleshooting](#troubleshooting)

## Project Overview

The SSS Dashboard is a comprehensive campaign management system built with Next.js 15, React 19, and TypeScript. It provides organizations with tools to create, manage, and analyze interactive campaigns with features like stamp collections, QR code scanning, and sound recognition.

### Key Features

- **Campaign Management**: Create and manage interactive campaigns with various checkpoint types
- **Organization Management**: Multi-tenant architecture supporting multiple organizations
- **Real-time Analytics**: Comprehensive analytics and reporting dashboard
- **User Authentication**: Secure authentication with role-based access control
- **Mobile-first Design**: Responsive design optimized for mobile devices
- **Sound Recognition**: AI-powered sound recognition for interactive checkpoints
- **QR Code Integration**: Built-in QR code scanning capabilities
- **Reward System**: Configurable reward policies and coupon management

### Technology Stack

- **Frontend**: Next.js 15, React 19, TypeScript, Tailwind CSS
- **Backend**: Next.js API Routes, Supabase, Node.js
- **Database**: PostgreSQL (via Supabase)
- **Authentication**: Supabase Auth
- **Testing**: Jest, React Testing Library, Playwright
- **Deployment**: Vercel (recommended)

## Architecture

### Project Structure

```
sss_dashboard/
├── app/                    # Next.js App Router pages
├── components/             # Reusable UI components
│   ├── ui/                # Base UI components
│   ├── forms/             # Form components
│   └── site/              # Site-specific components
├── features/              # Feature-based organization
│   ├── campaigns/         # Campaign-related code
│   ├── organizations/     # Organization management
│   └── auth/              # Authentication features
├── hooks/                 # Custom React hooks
├── lib/                   # Utility libraries
│   ├── api/               # API utilities
│   ├── auth/              # Authentication utilities
│   ├── errors/            # Error handling
│   ├── middleware/        # API middleware
│   ├── monitoring/        # Logging and monitoring
│   ├── repositories/      # Data access layer
│   ├── services/          # Business logic layer
│   ├── types/             # TypeScript type definitions
│   └── validation/        # Zod schemas
├── e2e/                   # End-to-end tests
└── public/                # Static assets
```

### Architecture Patterns

#### 1. Feature-Based Architecture
The codebase is organized around business features rather than technical layers, promoting modularity and maintainability.

#### 2. Repository Pattern
Data access is abstracted through repositories, providing a clean separation between business logic and data persistence.

#### 3. Service Layer
Business logic is encapsulated in service classes, ensuring single responsibility and testability.

#### 4. Middleware Chain
API routes use a composable middleware system for cross-cutting concerns like authentication, validation, and error handling.

#### 5. Type Safety
Comprehensive TypeScript usage with branded types and discriminated unions for enhanced type safety.

### Key Architectural Decisions

1. **Next.js App Router**: Leverages the latest Next.js features for better performance and developer experience
2. **Supabase Integration**: Provides real-time capabilities and simplified backend management
3. **Component Decomposition**: Large components are split into smaller, focused units for better maintainability
4. **Custom Hooks**: Common logic is extracted into reusable hooks
5. **Error Boundaries**: Comprehensive error handling with graceful degradation

## Getting Started

### Prerequisites

- Node.js 20.17.0 or later
- npm or yarn
- PostgreSQL database (or Supabase account)

### Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd sss_dashboard
```

2. Install dependencies:
```bash
npm install
```

3. Set up environment variables:
```bash
cp .env.example .env.local
```

4. Configure your environment variables:
```env
# Supabase Configuration
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key

# NextAuth Configuration
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=your_nextauth_secret

# Application Configuration
NODE_ENV=development
```

5. Run database migrations:
```bash
npm run db:migrate
```

6. Start the development server:
```bash
npm run dev
```

7. Open [http://localhost:3000](http://localhost:3000) in your browser.

### Development Commands

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run start` - Start production server
- `npm run test` - Run unit tests
- `npm run test:watch` - Run tests in watch mode
- `npm run test:e2e` - Run end-to-end tests
- `npm run lint` - Run ESLint

## API Documentation

### Authentication Endpoints

#### POST /api/auth/login
```typescript
// Request
{
  email: string
  password: string
}

// Response
{
  success: true,
  data: {
    user: User,
    session: Session
  }
}
```

#### POST /api/auth/register
```typescript
// Request
{
  email: string
  password: string
  name: string
}

// Response
{
  success: true,
  data: {
    user: User,
    session: Session
  }
}
```

### Campaign Endpoints

#### GET /api/campaigns
```typescript
// Query Parameters
{
  page?: number
  limit?: number
  status?: 'draft' | 'published' | 'paused' | 'ended'
  organizationId?: string
  search?: string
}

// Response
{
  success: true,
  data: Campaign[],
  meta: {
    pagination: PaginationMeta
  }
}
```

#### POST /api/campaigns
```typescript
// Request
{
  title: string
  description: string
  slug: string
  organizationId: string
  completionPolicy: CompletionPolicy
  rewardPolicy: RewardPolicy
}

// Response
{
  success: true,
  data: Campaign
}
```

#### GET /api/campaigns/[id]
```typescript
// Response
{
  success: true,
  data: Campaign
}
```

#### PUT /api/campaigns/[id]
```typescript
// Request
{
  title?: string
  description?: string
  status?: CampaignStatus
  completionPolicy?: CompletionPolicy
  rewardPolicy?: RewardPolicy
}

// Response
{
  success: true,
  data: Campaign
}
```

### Organization Endpoints

#### GET /api/organizations
```typescript
// Response
{
  success: true,
  data: Organization[]
}
```

#### POST /api/organizations
```typescript
// Request
{
  name: string
  slug: string
  description?: string
  brand?: BrandConfig
  options?: OrganizationOptions
}

// Response
{
  success: true,
  data: Organization
}
```

### Error Responses

All API endpoints return consistent error responses:

```typescript
{
  success: false,
  error: string,
  code: string,
  statusCode: number,
  timestamp: string,
  details?: any
}
```

## Component Library

### Core Components

#### Button
A versatile button component with multiple variants and sizes.

```tsx
import { Button } from '@/components/ui/button'

<Button variant="primary" size="medium" onClick={handleClick}>
  Click me
</Button>
```

**Props:**
- `variant`: 'primary' | 'secondary' | 'danger' | 'ghost'
- `size`: 'small' | 'medium' | 'large'
- `disabled`: boolean
- `loading`: boolean

#### Input
Form input component with validation support.

```tsx
import { Input } from '@/components/ui/input'

<Input
  label="Email"
  type="email"
  value={email}
  onChange={setEmail}
  error={emailError}
  required
/>
```

**Props:**
- `label`: string
- `type`: InputType
- `value`: string
- `onChange`: (value: string) => void
- `error`: string | undefined
- `required`: boolean

#### Modal
Accessible modal component with backdrop and keyboard navigation.

```tsx
import { Modal } from '@/components/ui/modal'

<Modal isOpen={isOpen} onClose={onClose} title="Modal Title">
  <p>Modal content goes here</p>
</Modal>
```

**Props:**
- `isOpen`: boolean
- `onClose`: () => void
- `title`: string
- `children`: ReactNode

### Form Components

#### CampaignForm
Comprehensive form for creating and editing campaigns.

```tsx
import { CampaignForm } from '@/components/forms/CampaignForm'

<CampaignForm
  initialData={campaign}
  onSubmit={handleSubmit}
  onCancel={handleCancel}
/>
```

#### OrganizationForm
Form component for organization management.

```tsx
import { OrganizationForm } from '@/components/forms/OrganizationForm'

<OrganizationForm
  initialData={organization}
  onSubmit={handleSubmit}
/>
```

### Campaign Components

#### CampaignBuilder
Visual campaign builder with drag-and-drop functionality.

```tsx
import { CampaignBuilder } from '@/components/campaign/CampaignBuilder'

<CampaignBuilder
  campaign={campaign}
  onSave={handleSave}
  onPublish={handlePublish}
/>
```

#### BuilderCanvas
Canvas component for visual campaign editing.

```tsx
import { BuilderCanvas } from '@/components/campaign/BuilderCanvas'

<BuilderCanvas
  checkpoints={checkpoints}
  onCheckpointAdd={handleAdd}
  onCheckpointUpdate={handleUpdate}
/>
```

### Custom Hooks

#### useCampaignOperations
Hook for campaign CRUD operations.

```tsx
const {
  campaigns,
  createCampaign,
  updateCampaign,
  deleteCampaign,
  isLoading,
  error
} = useCampaignOperations()
```

#### useOrganizationContext
Hook for organization context management.

```tsx
const {
  currentOrganization,
  switchOrganization,
  isLoading
} = useOrganizationContext()
```

#### useFormValidation
Hook for form validation with Zod schemas.

```tsx
const {
  values,
  errors,
  isValid,
  handleChange,
  handleSubmit
} = useFormValidation(schema, onSubmit)
```

## Testing Strategy

### Unit Testing

Unit tests are written using Jest and React Testing Library:

```typescript
// Example component test
import { render, screen, fireEvent } from '@testing-library/react'
import { Button } from '@/components/ui/button'

describe('Button', () => {
  it('renders correctly', () => {
    render(<Button>Click me</Button>)
    expect(screen.getByText('Click me')).toBeInTheDocument()
  })

  it('handles click events', () => {
    const handleClick = jest.fn()
    render(<Button onClick={handleClick}>Click me</Button>)
    
    fireEvent.click(screen.getByText('Click me'))
    expect(handleClick).toHaveBeenCalledTimes(1)
  })
})
```

### Integration Testing

Integration tests verify API endpoints and database interactions:

```typescript
// Example API test
import { testApiHandler } from 'next-test-api-route-handler'
import handler from '@/pages/api/campaigns'

describe('/api/campaigns', () => {
  it('returns campaigns list', async () => {
    await testApiHandler({
      handler,
      test: async ({ fetch }) => {
        const res = await fetch({ method: 'GET' })
        const data = await res.json()
        
        expect(res.status).toBe(200)
        expect(data.success).toBe(true)
        expect(Array.isArray(data.data)).toBe(true)
      }
    })
  })
})
```

### End-to-End Testing

E2E tests use Playwright to test complete user workflows:

```typescript
// Example E2E test
import { test, expect } from '@playwright/test'

test('create campaign flow', async ({ page }) => {
  // Login
  await page.goto('/login')
  await page.fill('[name="email"]', 'test@example.com')
  await page.fill('[name="password"]', 'password')
  await page.click('button[type="submit"]')

  // Navigate to campaigns
  await page.goto('/campaigns')
  await page.click('text=New Campaign')

  // Fill campaign form
  await page.fill('[name="title"]', 'Test Campaign')
  await page.fill('[name="description"]', 'Test Description')
  await page.click('button[type="submit"]')

  // Verify creation
  await expect(page.locator('text=Campaign created')).toBeVisible()
})
```

### Test Commands

- `npm run test` - Run all unit tests
- `npm run test:watch` - Run tests in watch mode
- `npm run test:coverage` - Run tests with coverage report
- `npm run test:e2e` - Run end-to-end tests
- `npm run test:e2e:ui` - Run E2E tests with UI
- `npm run test:all` - Run all tests

## Deployment

### Vercel Deployment (Recommended)

1. Connect your repository to Vercel
2. Configure environment variables in Vercel dashboard
3. Deploy automatically on push to main branch

### Manual Deployment

1. Build the application:
```bash
npm run build
```

2. Start the production server:
```bash
npm run start
```

### Environment Variables

Required environment variables for production:

```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

# Authentication
NEXTAUTH_URL=
NEXTAUTH_SECRET=

# Optional: Analytics
NEXT_PUBLIC_GA_ID=
```

### Database Setup

1. Create Supabase project
2. Run database migrations
3. Configure Row Level Security (RLS) policies
4. Set up storage buckets for file uploads

## Contributing

### Development Workflow

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/new-feature`
3. Make your changes
4. Write or update tests
5. Run the test suite: `npm run test:all`
6. Commit your changes: `git commit -m "Add new feature"`
7. Push to your fork: `git push origin feature/new-feature`
8. Create a Pull Request

### Code Style

- Use TypeScript for all new code
- Follow ESLint configuration
- Use Prettier for code formatting
- Write descriptive commit messages
- Add JSDoc comments for complex functions

### Pull Request Guidelines

- Include a clear description of changes
- Add tests for new functionality
- Update documentation as needed
- Ensure all tests pass
- Follow the existing code style

## Troubleshooting

### Common Issues

#### 1. Supabase Connection Issues
```
Error: Invalid API key
```
**Solution**: Verify your Supabase URL and API keys in `.env.local`

#### 2. Build Errors
```
Error: Cannot resolve module
```
**Solution**: Clear `.next` directory and reinstall dependencies:
```bash
rm -rf .next node_modules
npm install
npm run dev
```

#### 3. Authentication Issues
```
Error: Session not found
```
**Solution**: Check NextAuth configuration and ensure cookies are enabled

#### 4. Database Migration Errors
```
Error: Migration failed
```
**Solution**: Check database permissions and connectivity

### Debug Mode

Enable debug logging:
```env
DEBUG=true
LOG_LEVEL=debug
```

### Performance Issues

1. Check bundle size: `npm run analyze`
2. Monitor Core Web Vitals
3. Use React DevTools Profiler
4. Check database query performance

### Getting Help

- Check the [GitHub Issues](repository-url/issues)
- Join our Discord community
- Review the FAQ section
- Contact support: support@example.com

---

## Changelog

### Version 2.0.0 (Current)
- Complete refactoring with feature-based architecture
- Enhanced type safety with branded types
- Comprehensive middleware system
- Improved error handling
- Full E2E test coverage
- Performance optimizations

### Version 1.0.0
- Initial release
- Basic campaign management
- User authentication
- Organization support

---

*Last updated: December 2024*