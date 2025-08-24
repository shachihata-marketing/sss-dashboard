/**
 * Test fixtures for E2E tests
 * These provide consistent test data across different test suites
 */

export const testUsers = {
  admin: {
    email: 'admin@example.com',
    password: 'adminpassword123',
    role: 'admin',
    name: 'Test Admin'
  },
  orgOwner: {
    email: 'owner@example.com',
    password: 'ownerpassword123',
    role: 'owner',
    name: 'Organization Owner'
  },
  editor: {
    email: 'editor@example.com',
    password: 'editorpassword123',
    role: 'editor',
    name: 'Campaign Editor'
  },
  viewer: {
    email: 'viewer@example.com',
    password: 'viewerpassword123',
    role: 'viewer',
    name: 'Campaign Viewer'
  }
}

export const testOrganizations = {
  primary: {
    name: 'Test Organization',
    slug: 'test-org',
    brand: {
      name: 'Test Brand',
      logoUrl: 'https://example.com/logo.png',
      colors: {
        primary: '#3b82f6',
        secondary: '#6b7280',
        accent: '#f59e0b'
      }
    },
    options: {
      allowMultipleCampaigns: true,
      enableAnalytics: true,
      customBranding: true
    }
  },
  secondary: {
    name: 'Secondary Test Org',
    slug: 'secondary-org',
    brand: {
      name: 'Secondary Brand',
      logoUrl: 'https://example.com/logo2.png',
      colors: {
        primary: '#ef4444',
        secondary: '#64748b',
        accent: '#eab308'
      }
    },
    options: {
      allowMultipleCampaigns: false,
      enableAnalytics: false,
      customBranding: false
    }
  }
}

export const testCampaigns = {
  draft: {
    title: 'Test Draft Campaign',
    slug: 'test-draft-campaign',
    description: 'A test campaign in draft status',
    status: 'draft' as const,
    completionPolicy: {
      mode: 'ALL' as const
    },
    rewardPolicy: {
      onComplete: {
        type: 'COUPON' as const,
        couponId: 'test-coupon-id',
        limits: { perUser: 1 }
      },
      onStamp: {
        type: 'POINTS' as const,
        points: 10,
        enabled: true,
        everyN: 1,
        limits: { perUserPerDay: 5 }
      }
    }
  },
  published: {
    title: 'Test Published Campaign',
    slug: 'test-published-campaign',
    description: 'A test campaign that is published',
    status: 'published' as const,
    completionPolicy: {
      mode: 'AT_LEAST' as const,
      n: 3
    },
    rewardPolicy: {
      onComplete: {
        type: 'ROULETTE' as const,
        rouletteSetId: 'test-roulette-id',
        limits: { perUser: 2 }
      },
      onStamp: {
        type: 'NONE' as const,
        enabled: false,
        everyN: 1,
        limits: { perUserPerDay: 0 }
      }
    }
  }
}

export const testCheckpoints = {
  basic: {
    title: 'Test Checkpoint 1',
    description: 'First test checkpoint',
    type: 'basic' as const,
    position: { x: 100, y: 100 },
    requiredAction: 'visit'
  },
  soundRecognition: {
    title: 'Sound Recognition Checkpoint',
    description: 'Checkpoint with sound recognition',
    type: 'sound_recognition' as const,
    position: { x: 200, y: 150 },
    requiredAction: 'sound_match',
    soundConfig: {
      targetSound: 'test-sound.wav',
      threshold: 0.8
    }
  },
  qrCode: {
    title: 'QR Code Checkpoint',
    description: 'Checkpoint with QR code scanning',
    type: 'qr_code' as const,
    position: { x: 150, y: 200 },
    requiredAction: 'qr_scan',
    qrConfig: {
      targetCode: 'TEST_QR_CODE_123'
    }
  }
}

export const testAPIResponses = {
  success: {
    campaigns: {
      success: true,
      data: [testCampaigns.draft, testCampaigns.published],
      meta: {
        timestamp: new Date().toISOString(),
        pagination: {
          page: 1,
          limit: 10,
          total: 2,
          totalPages: 1,
          hasNext: false,
          hasPrev: false
        }
      }
    },
    organization: {
      success: true,
      data: testOrganizations.primary,
      meta: {
        timestamp: new Date().toISOString()
      }
    }
  },
  error: {
    unauthorized: {
      success: false,
      error: 'Unauthorized access',
      code: 'UNAUTHORIZED',
      statusCode: 401,
      timestamp: new Date().toISOString()
    },
    notFound: {
      success: false,
      error: 'Resource not found',
      code: 'NOT_FOUND',
      statusCode: 404,
      timestamp: new Date().toISOString()
    },
    validationError: {
      success: false,
      error: 'Validation failed',
      code: 'VALIDATION_ERROR',
      statusCode: 422,
      timestamp: new Date().toISOString(),
      details: {
        title: ['Title is required'],
        description: ['Description must be at least 10 characters']
      }
    }
  }
}

export const testRoutes = {
  auth: {
    login: '/login',
    register: '/register',
    forgotPassword: '/forgot-password',
    resetPassword: '/reset-password'
  },
  dashboard: {
    home: '/dashboard',
    campaigns: '/dashboard/campaigns',
    analytics: '/dashboard/analytics',
    settings: '/dashboard/settings'
  },
  campaigns: {
    list: '/dashboard/campaigns',
    create: '/dashboard/campaigns/new',
    edit: (id: string) => `/dashboard/campaigns/${id}/edit`,
    view: (id: string) => `/dashboard/campaigns/${id}`,
    builder: (id: string) => `/dashboard/campaigns/${id}/builder`
  },
  organizations: {
    list: '/dashboard/organizations',
    create: '/dashboard/organizations/new',
    edit: (id: string) => `/dashboard/organizations/${id}/edit`,
    settings: (id: string) => `/dashboard/organizations/${id}/settings`
  },
  site: {
    home: '/',
    campaign: (slug: string) => `/${slug}`,
    about: '/about',
    contact: '/contact'
  }
}

export const testSelectors = {
  // Common UI elements
  buttons: {
    primary: '[data-testid="primary-button"]',
    secondary: '[data-testid="secondary-button"]',
    danger: '[data-testid="danger-button"]',
    submit: '[type="submit"]',
    cancel: '[data-testid="cancel-button"]'
  },
  forms: {
    input: 'input',
    textarea: 'textarea',
    select: 'select',
    checkbox: 'input[type="checkbox"]',
    radio: 'input[type="radio"]',
    fileInput: 'input[type="file"]'
  },
  navigation: {
    header: '[data-testid="header"]',
    sidebar: '[data-testid="sidebar"]',
    breadcrumbs: '[data-testid="breadcrumbs"]',
    pagination: '[data-testid="pagination"]'
  },
  modals: {
    overlay: '[data-testid="modal-overlay"]',
    content: '[data-testid="modal-content"]',
    close: '[data-testid="modal-close"]'
  },
  tables: {
    container: '[data-testid="table"]',
    header: '[data-testid="table-header"]',
    row: '[data-testid="table-row"]',
    cell: '[data-testid="table-cell"]',
    actions: '[data-testid="table-actions"]'
  },
  // Campaign specific
  campaigns: {
    card: '[data-testid="campaign-card"]',
    title: '[data-testid="campaign-title"]',
    status: '[data-testid="campaign-status"]',
    builder: '[data-testid="campaign-builder"]',
    canvas: '[data-testid="builder-canvas"]',
    propertyPanel: '[data-testid="property-panel"]',
    checkpoint: '[data-testid="checkpoint"]'
  },
  // Organization specific
  organizations: {
    card: '[data-testid="organization-card"]',
    selector: '[data-testid="organization-selector"]',
    brandingPanel: '[data-testid="branding-panel"]',
    colorPicker: '[data-testid="color-picker"]'
  }
}

export const testMessages = {
  success: {
    campaignCreated: 'Campaign created successfully',
    campaignUpdated: 'Campaign updated successfully',
    campaignDeleted: 'Campaign deleted successfully',
    campaignPublished: 'Campaign published successfully',
    organizationCreated: 'Organization created successfully',
    organizationUpdated: 'Organization updated successfully',
    settingsSaved: 'Settings saved successfully'
  },
  error: {
    campaignNotFound: 'Campaign not found',
    organizationNotFound: 'Organization not found',
    unauthorized: 'You are not authorized to perform this action',
    validationFailed: 'Please check the form for errors',
    networkError: 'Network error occurred. Please try again.',
    serverError: 'Server error occurred. Please contact support.'
  },
  validation: {
    required: 'This field is required',
    emailInvalid: 'Please enter a valid email address',
    passwordTooShort: 'Password must be at least 8 characters',
    titleTooShort: 'Title must be at least 3 characters',
    descriptionTooShort: 'Description must be at least 10 characters'
  }
}
