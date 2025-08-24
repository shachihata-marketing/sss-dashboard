# API Reference

## Overview

The SSS Dashboard API provides RESTful endpoints for managing campaigns, organizations, users, and analytics. All endpoints return JSON responses with consistent structure.

## Base URL

```
Production: https://your-domain.com/api
Development: http://localhost:3000/api
```

## Authentication

Most endpoints require authentication using JWT tokens. Include the token in the Authorization header:

```http
Authorization: Bearer <your-jwt-token>
```

## Response Format

### Success Response
```json
{
  "success": true,
  "data": any,
  "message": "Optional success message",
  "meta": {
    "timestamp": "2024-12-28T10:00:00Z",
    "requestId": "req_123456",
    "version": "1.0",
    "pagination": {
      "page": 1,
      "limit": 10,
      "total": 100,
      "totalPages": 10,
      "hasNext": true,
      "hasPrev": false
    }
  }
}
```

### Error Response
```json
{
  "success": false,
  "error": "Error message",
  "code": "ERROR_CODE",
  "statusCode": 400,
  "timestamp": "2024-12-28T10:00:00Z",
  "requestId": "req_123456",
  "details": {
    "field": ["Field-specific error messages"]
  }
}
```

## Authentication Endpoints

### POST /api/auth/login
Authenticate a user with email and password.

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "password123"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "user_123",
      "email": "user@example.com",
      "name": "John Doe",
      "role": "admin"
    },
    "session": {
      "token": "jwt_token_here",
      "expiresAt": "2024-12-29T10:00:00Z"
    }
  }
}
```

**Status Codes:**
- `200` - Success
- `401` - Invalid credentials
- `422` - Validation error

### POST /api/auth/register
Register a new user account.

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "password123",
  "name": "John Doe"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "user_123",
      "email": "user@example.com",
      "name": "John Doe",
      "role": "user"
    }
  }
}
```

### POST /api/auth/logout
Logout the current user and invalidate the session.

**Headers:**
```http
Authorization: Bearer <jwt-token>
```

**Response:**
```json
{
  "success": true,
  "message": "Logged out successfully"
}
```

### POST /api/auth/forgot-password
Request a password reset email.

**Request Body:**
```json
{
  "email": "user@example.com"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Password reset email sent"
}
```

## Campaign Endpoints

### GET /api/campaigns
Retrieve a list of campaigns with optional filtering and pagination.

**Query Parameters:**
- `page` (number, optional) - Page number (default: 1)
- `limit` (number, optional) - Items per page (default: 10, max: 100)
- `status` (string, optional) - Filter by status: `draft`, `published`, `paused`, `ended`
- `organizationId` (string, optional) - Filter by organization
- `search` (string, optional) - Search in title and description
- `sortBy` (string, optional) - Sort field: `title`, `created_at`, `updated_at`
- `sortOrder` (string, optional) - Sort direction: `asc`, `desc`

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "campaign_123",
      "title": "Summer Campaign",
      "description": "A summer promotional campaign",
      "slug": "summer-campaign",
      "status": "published",
      "organizationId": "org_123",
      "createdAt": "2024-12-01T00:00:00Z",
      "updatedAt": "2024-12-15T00:00:00Z",
      "completionPolicy": {
        "mode": "ALL"
      },
      "rewardPolicy": {
        "onComplete": {
          "type": "COUPON",
          "couponId": "coupon_123",
          "limits": { "perUser": 1 }
        }
      }
    }
  ],
  "meta": {
    "pagination": {
      "page": 1,
      "limit": 10,
      "total": 25,
      "totalPages": 3,
      "hasNext": true,
      "hasPrev": false
    }
  }
}
```

### POST /api/campaigns
Create a new campaign.

**Request Body:**
```json
{
  "title": "New Campaign",
  "description": "Campaign description",
  "slug": "new-campaign",
  "organizationId": "org_123",
  "completionPolicy": {
    "mode": "ALL"
  },
  "rewardPolicy": {
    "onComplete": {
      "type": "COUPON",
      "couponId": "coupon_123",
      "limits": { "perUser": 1 }
    },
    "onStamp": {
      "type": "POINTS",
      "points": 10,
      "enabled": true,
      "everyN": 1,
      "limits": { "perUserPerDay": 5 }
    }
  }
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "campaign_456",
    "title": "New Campaign",
    "status": "draft",
    // ... other campaign fields
  }
}
```

### GET /api/campaigns/[id]
Retrieve a specific campaign by ID.

**Path Parameters:**
- `id` - Campaign ID

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "campaign_123",
    "title": "Summer Campaign",
    // ... complete campaign data
    "checkpoints": [
      {
        "id": "checkpoint_123",
        "title": "First Checkpoint",
        "type": "basic",
        "position": { "x": 100, "y": 100 },
        "requiredAction": "visit"
      }
    ]
  }
}
```

### PUT /api/campaigns/[id]
Update an existing campaign.

**Path Parameters:**
- `id` - Campaign ID

**Request Body:**
```json
{
  "title": "Updated Campaign Title",
  "description": "Updated description",
  "status": "published"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "campaign_123",
    "title": "Updated Campaign Title",
    // ... updated campaign data
  }
}
```

### DELETE /api/campaigns/[id]
Delete a campaign (only if not published).

**Path Parameters:**
- `id` - Campaign ID

**Response:**
```json
{
  "success": true,
  "message": "Campaign deleted successfully"
}
```

### POST /api/campaigns/[id]/publish
Publish a draft campaign.

**Path Parameters:**
- `id` - Campaign ID

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "campaign_123",
    "status": "published",
    "publishedAt": "2024-12-28T10:00:00Z"
  }
}
```

### POST /api/campaigns/[id]/pause
Pause a published campaign.

**Path Parameters:**
- `id` - Campaign ID

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "campaign_123",
    "status": "paused",
    "pausedAt": "2024-12-28T10:00:00Z"
  }
}
```

### POST /api/campaigns/[id]/duplicate
Duplicate an existing campaign.

**Path Parameters:**
- `id` - Campaign ID to duplicate

**Request Body:**
```json
{
  "title": "Duplicated Campaign",
  "slug": "duplicated-campaign"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "campaign_456",
    "title": "Duplicated Campaign",
    "status": "draft"
    // ... duplicated campaign data
  }
}
```

### GET /api/campaigns/[id]/analytics
Retrieve campaign analytics data.

**Path Parameters:**
- `id` - Campaign ID

**Query Parameters:**
- `dateRange` (string, optional) - Date range: `7d`, `30d`, `90d`, `1y`
- `startDate` (string, optional) - Start date (ISO format)
- `endDate` (string, optional) - End date (ISO format)

**Response:**
```json
{
  "success": true,
  "data": {
    "overview": {
      "totalParticipants": 1250,
      "totalStamps": 5600,
      "completionRate": 78.5,
      "averageTimeToComplete": 1440
    },
    "participation": {
      "dailySignups": [
        { "date": "2024-12-01", "count": 45 },
        { "date": "2024-12-02", "count": 62 }
      ],
      "participantsByRegion": [
        { "region": "Tokyo", "count": 450 },
        { "region": "Osaka", "count": 320 }
      ]
    },
    "engagement": {
      "checkpointPopularity": [
        { "checkpointId": "cp_123", "visits": 890 }
      ],
      "dropoffPoints": [
        { "checkpointId": "cp_456", "dropoffRate": 15.2 }
      ]
    }
  }
}
```

## Organization Endpoints

### GET /api/organizations
Retrieve a list of organizations accessible to the current user.

**Query Parameters:**
- `page` (number, optional) - Page number
- `limit` (number, optional) - Items per page
- `search` (string, optional) - Search in name and description

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "org_123",
      "name": "Acme Corporation",
      "slug": "acme-corp",
      "description": "Leading technology company",
      "brand": {
        "name": "Acme Brand",
        "logoUrl": "https://example.com/logo.png",
        "colors": {
          "primary": "#3b82f6",
          "secondary": "#6b7280",
          "accent": "#f59e0b"
        }
      },
      "options": {
        "allowMultipleCampaigns": true,
        "enableAnalytics": true,
        "customBranding": true
      },
      "createdAt": "2024-01-01T00:00:00Z"
    }
  ]
}
```

### POST /api/organizations
Create a new organization.

**Request Body:**
```json
{
  "name": "New Organization",
  "slug": "new-org",
  "description": "Organization description",
  "brand": {
    "name": "Brand Name",
    "logoUrl": "https://example.com/logo.png",
    "colors": {
      "primary": "#3b82f6",
      "secondary": "#6b7280"
    }
  },
  "options": {
    "allowMultipleCampaigns": true,
    "enableAnalytics": true
  }
}
```

### GET /api/organizations/[id]
Retrieve a specific organization.

**Path Parameters:**
- `id` - Organization ID

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "org_123",
    "name": "Acme Corporation",
    // ... complete organization data
    "members": [
      {
        "userId": "user_123",
        "role": "owner",
        "joinedAt": "2024-01-01T00:00:00Z"
      }
    ]
  }
}
```

### PUT /api/organizations/[id]
Update an organization.

**Path Parameters:**
- `id` - Organization ID

**Request Body:**
```json
{
  "name": "Updated Organization Name",
  "description": "Updated description"
}
```

### DELETE /api/organizations/[id]
Delete an organization (only if no active campaigns).

**Path Parameters:**
- `id` - Organization ID

### POST /api/organizations/[id]/members/invite
Invite a user to join the organization.

**Path Parameters:**
- `id` - Organization ID

**Request Body:**
```json
{
  "email": "newmember@example.com",
  "role": "editor"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Invitation sent successfully"
}
```

## User Endpoints

### GET /api/users/me
Retrieve current user profile.

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "user_123",
    "email": "user@example.com",
    "name": "John Doe",
    "role": "admin",
    "organizations": [
      {
        "id": "org_123",
        "name": "Acme Corp",
        "role": "owner"
      }
    ],
    "preferences": {
      "theme": "dark",
      "language": "en"
    }
  }
}
```

### PUT /api/users/me
Update current user profile.

**Request Body:**
```json
{
  "name": "Updated Name",
  "preferences": {
    "theme": "light",
    "language": "ja"
  }
}
```

### PUT /api/users/me/password
Change user password.

**Request Body:**
```json
{
  "currentPassword": "current123",
  "newPassword": "newpassword123"
}
```

## File Upload Endpoints

### POST /api/upload
Upload files (images, documents).

**Request:** Multipart form data
- `file` - File to upload
- `type` - Upload type: `logo`, `image`, `document`
- `organizationId` - Organization ID (optional)

**Response:**
```json
{
  "success": true,
  "data": {
    "url": "https://storage.example.com/file123.jpg",
    "fileName": "uploaded-file.jpg",
    "fileSize": 1024000,
    "mimeType": "image/jpeg"
  }
}
```

## Analytics Endpoints

### GET /api/analytics/overview
System-wide analytics overview.

**Query Parameters:**
- `dateRange` (string, optional) - Date range filter
- `organizationId` (string, optional) - Filter by organization

**Response:**
```json
{
  "success": true,
  "data": {
    "totalUsers": 15000,
    "totalOrganizations": 150,
    "totalCampaigns": 450,
    "totalParticipants": 50000,
    "growthMetrics": {
      "usersGrowth": 12.5,
      "campaignsGrowth": 8.3,
      "participantsGrowth": 25.7
    }
  }
}
```

## Webhook Endpoints

### POST /api/webhooks/[organizationId]
Receive webhook events for an organization.

**Path Parameters:**
- `organizationId` - Target organization ID

**Headers:**
```http
X-Webhook-Signature: sha256=signature
Content-Type: application/json
```

**Request Body:**
```json
{
  "event": "campaign.completed",
  "data": {
    "campaignId": "campaign_123",
    "userId": "user_456",
    "completedAt": "2024-12-28T10:00:00Z"
  },
  "timestamp": "2024-12-28T10:00:00Z"
}
```

## Error Codes

| Code | Description |
|------|-------------|
| `VALIDATION_ERROR` | Request validation failed |
| `UNAUTHORIZED` | Authentication required |
| `FORBIDDEN` | Insufficient permissions |
| `NOT_FOUND` | Resource not found |
| `CONFLICT` | Resource conflict (e.g., duplicate slug) |
| `RATE_LIMITED` | Too many requests |
| `INTERNAL_SERVER_ERROR` | Server error |
| `SERVICE_UNAVAILABLE` | Service temporarily unavailable |

## Rate Limiting

API endpoints are rate limited to prevent abuse:

- **General endpoints**: 1000 requests per hour per user
- **Auth endpoints**: 10 requests per minute per IP
- **Upload endpoints**: 50 requests per hour per user

Rate limit headers are included in responses:
```http
X-RateLimit-Limit: 1000
X-RateLimit-Remaining: 999
X-RateLimit-Reset: 1640707200
```

## Pagination

List endpoints support pagination using the following parameters:

- `page` - Page number (1-based)
- `limit` - Items per page (max 100)

Pagination metadata is included in the `meta.pagination` field of responses.

## Filtering and Sorting

Many list endpoints support filtering and sorting:

**Filtering:**
- Use query parameters to filter results
- Multiple values can be provided for some filters
- Date ranges use ISO 8601 format

**Sorting:**
- `sortBy` - Field to sort by
- `sortOrder` - `asc` or `desc`

## WebSocket Events

Real-time updates are available via WebSocket connection:

```javascript
const ws = new WebSocket('wss://your-domain.com/api/ws')

ws.onmessage = (event) => {
  const data = JSON.parse(event.data)
  console.log('Received:', data)
}
```

**Event Types:**
- `campaign.created`
- `campaign.updated`
- `campaign.published`
- `stamp.collected`
- `campaign.completed`

## SDK and Libraries

Official SDKs are available for:
- JavaScript/TypeScript
- React hooks
- Node.js

```bash
npm install @sss-dashboard/sdk
```

```javascript
import { SSSClient } from '@sss-dashboard/sdk'

const client = new SSSClient({
  baseURL: 'https://your-domain.com/api',
  apiKey: 'your-api-key'
})

const campaigns = await client.campaigns.list()
```