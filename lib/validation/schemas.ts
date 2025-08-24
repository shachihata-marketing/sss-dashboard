import { z } from 'zod'

/**
 * Enhanced validation schemas for comprehensive API validation
 */

// Common validation patterns
const EmailSchema = z.string().email('Invalid email format')
const UrlSchema = z.string().url('Invalid URL format')
const UUIDSchema = z.string().uuid('Invalid UUID format')
const TimestampSchema = z.string().datetime('Invalid timestamp format')
const SlugSchema = z.string()
  .min(1, 'Slug is required')
  .max(100, 'Slug must be 100 characters or less')
  .regex(/^[a-z0-9-]+$/, 'Slug must contain only lowercase letters, numbers, and hyphens')
  .refine(slug => !slug.startsWith('-') && !slug.endsWith('-'), {
    message: 'Slug cannot start or end with a hyphen'
  })

const SubdomainSchema = z.string()
  .min(1, 'Subdomain is required')
  .max(63, 'Subdomain must be 63 characters or less')
  .regex(/^[a-z0-9-]+$/, 'Subdomain must contain only lowercase letters, numbers, and hyphens')
  .refine(subdomain => !subdomain.startsWith('-') && !subdomain.endsWith('-'), {
    message: 'Subdomain cannot start or end with a hyphen'
  })
  .refine(subdomain => !['www', 'api', 'admin', 'app', 'staging', 'test', 'dev'].includes(subdomain), {
    message: 'Subdomain is reserved'
  })

const ColorSchema = z.string().regex(/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/, 'Invalid color format')

const PasswordSchema = z.string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password must be 128 characters or less')
  .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[@$!%*?&])[A-Za-z\\d@$!%*?&]/, 
    'Password must contain at least one lowercase letter, one uppercase letter, one number, and one special character'
  )

// Pagination schemas
export const PaginationQuerySchema = z.object({
  page: z.string().regex(/^\\d+$/).transform(Number).default('1').refine(n => n >= 1, {
    message: 'Page must be a positive integer'
  }),
  limit: z.string().regex(/^\\d+$/).transform(Number).default('10').refine(n => n >= 1 && n <= 100, {
    message: 'Limit must be between 1 and 100'
  }),
  offset: z.string().regex(/^\\d+$/).transform(Number).optional().refine(n => !n || n >= 0, {
    message: 'Offset must be a non-negative integer'
  })
})

export const SortQuerySchema = z.object({
  sortBy: z.string().optional(),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
  orderBy: z.string().optional() // Alternative to sortBy
})

export const SearchQuerySchema = z.object({
  q: z.string().min(1, 'Search query cannot be empty').optional(),
  search: z.string().min(1, 'Search query cannot be empty').optional() // Alternative to q
})

// Enhanced Organization schemas
export const OrganizationBrandSchema = z.object({
  logoUrl: UrlSchema.optional(),
  colors: z.object({
    primary: ColorSchema.optional(),
    secondary: ColorSchema.optional(),
    accent: ColorSchema.optional(),
    text: ColorSchema.optional(),
    background: ColorSchema.optional()
  }).optional()
}).strict()

export const OrganizationOptionsSchema = z.object({
  smsAuth: z.boolean().default(false),
  coupons: z.boolean().default(true),
  roulette: z.boolean().default(true),
  analytics: z.boolean().default(false),
  customDomain: z.boolean().default(false),
  apiAccess: z.boolean().default(false)
}).strict()

export const CreateOrganizationSchema = z.object({
  name: z.string().min(1, 'Organization name is required').max(255, 'Name too long'),
  subdomain: SubdomainSchema,
  brand: OrganizationBrandSchema.default({}),
  options: OrganizationOptionsSchema.default({}),
  note: z.string().max(1000, 'Note too long').nullable().optional()
}).strict()

export const UpdateOrganizationSchema = CreateOrganizationSchema.partial().strict()

// Enhanced Campaign schemas
export const CompletionPolicySchema = z.discriminatedUnion('mode', [
  z.object({ mode: z.literal('ALL') }),
  z.object({ 
    mode: z.literal('AT_LEAST'), 
    n: z.number().int().min(1, 'Must require at least 1 stamp').max(100, 'Too many required stamps')
  }),
  z.object({ 
    mode: z.literal('SPECIFIC_SET'), 
    required_checkpoint_ids: z.array(UUIDSchema).min(1, 'Must specify at least one checkpoint').max(50, 'Too many required checkpoints')
  }),
  z.object({ 
    mode: z.literal('PER_CATEGORY_AT_LEAST'), 
    per_category: z.record(z.string(), z.number().int().min(1).max(50))
  }),
  z.object({ 
    mode: z.literal('SEQUENCE'), 
    sequence_ids: z.array(UUIDSchema).min(1, 'Must specify sequence order').max(50, 'Sequence too long')
  })
])

export const RewardPolicySchema = z.object({
  on_complete: z.object({
    type: z.enum(['NONE', 'COUPON', 'ROULETTE']),
    coupon_id: UUIDSchema.nullable().optional(),
    roulette_set_id: UUIDSchema.nullable().optional(),
    limits: z.object({ 
      per_user: z.number().int().min(0).max(1000).default(1)
    })
  }),
  on_stamp: z.object({
    enabled: z.boolean().default(false),
    every_n: z.number().int().min(0).max(100).default(0),
    type: z.enum(['NONE', 'COUPON', 'ROULETTE']),
    coupon_id: UUIDSchema.nullable().optional(),
    roulette_set_id: UUIDSchema.nullable().optional(),
    limits: z.object({ 
      per_user_per_day: z.number().int().min(0).max(100).default(0)
    })
  })
}).strict()

export const CreateCampaignSchema = z.object({
  organization_id: UUIDSchema,
  slug: SlugSchema,
  title: z.string().min(1, 'Campaign title is required').max(255, 'Title too long'),
  summary: z.string().max(500, 'Summary too long').optional(),
  hero_image: UrlSchema.optional(),
  rules_md: z.string().max(10000, 'Rules too long').optional(),
  period: z.string().optional(), // TSTZRANGE as string from database
  min_stamps: z.number().int().min(0).max(1000).default(0),
  fp_db_url: z.string()
    .url('Must be a valid URL')
    .refine(url => url.startsWith('https://'), 'Must use HTTPS')
    .refine(url => url.endsWith('/packed.db'), 'Must end with /packed.db'),
  status: z.enum(['draft', 'published']).default('draft'),
  completion_policy: CompletionPolicySchema.default({ mode: 'ALL' }),
  reward_policy: RewardPolicySchema.default({
    on_complete: { type: 'NONE', coupon_id: null, roulette_set_id: null, limits: { per_user: 1 } },
    on_stamp: { enabled: false, every_n: 0, type: 'NONE', coupon_id: null, roulette_set_id: null, limits: { per_user_per_day: 0 } }
  })
}).strict()

export const UpdateCampaignSchema = CreateCampaignSchema.omit({ organization_id: true }).partial().strict()

// Enhanced Checkpoint schemas
export const CheckpointGeoSchema = z.object({
  lat: z.number().min(-90, 'Invalid latitude').max(90, 'Invalid latitude'),
  lng: z.number().min(-180, 'Invalid longitude').max(180, 'Invalid longitude'),
  radiusM: z.number().min(1, 'Radius must be at least 1 meter').max(10000, 'Radius too large')
}).strict()

export const CreateCheckpointSchema = z.object({
  campaign_id: UUIDSchema,
  title: z.string().min(1, 'Checkpoint title is required').max(255, 'Title too long'),
  description: z.string().max(1000, 'Description too long').optional(),
  image: UrlSchema.optional(),
  type: z.enum(['SOUND', 'QR', 'NFC', 'GPS']),
  meta: z.string().min(1).max(256).optional(),
  category: z.string().max(100).optional(),
  geo: CheckpointGeoSchema.optional(),
  nfc_uid: z.string().min(1).max(255).optional(),
  qr_payload: z.string().min(1).max(1000).optional(),
  sort_order: z.number().int().min(0).max(9999).default(0)
}).strict().refine((data) => {
  // Type-specific validation
  if (data.type === 'SOUND') {
    return data.meta && data.meta.length >= 1 && data.meta.length <= 256
  }
  if (data.type === 'GPS') {
    return data.geo !== undefined
  }
  if (data.type === 'QR') {
    return data.qr_payload && data.qr_payload.length > 0
  }
  if (data.type === 'NFC') {
    return data.nfc_uid && data.nfc_uid.length > 0
  }
  return true
}, {
  message: 'Type-specific fields are required'
})

export const UpdateCheckpointSchema = CreateCheckpointSchema.omit({ campaign_id: true }).partial().strict()

// Enhanced Coupon schemas
export const CreateCouponSchema = z.object({
  campaign_id: UUIDSchema,
  title: z.string().min(1, 'Coupon title is required').max(255, 'Title too long'),
  description: z.string().max(1000, 'Description too long').optional(),
  image: UrlSchema.optional(),
  type: z.enum(['discount', 'free', 'goods', 'lottery']),
  valid_from: TimestampSchema.optional(),
  valid_until: TimestampSchema.optional(),
  inventory: z.number().int().min(0).max(1000000).nullable().optional(),
  redeem_type: z.enum(['one_time', 'show', 'pin']),
  staff_pin_hash: z.string().min(6).max(255).optional()
}).strict().refine((data) => {
  // Pin validation for pin redeem type
  if (data.redeem_type === 'pin') {
    return data.staff_pin_hash && data.staff_pin_hash.length >= 6
  }
  return true
}, {
  message: 'Staff PIN is required for PIN redeem type'
}).refine((data) => {
  // Date validation
  if (data.valid_from && data.valid_until) {
    return new Date(data.valid_from) < new Date(data.valid_until)
  }
  return true
}, {
  message: 'Valid from date must be before valid until date'
})

export const UpdateCouponSchema = CreateCouponSchema.omit({ campaign_id: true }).partial().strict()

// Enhanced User schemas
export const CreateUserSchema = z.object({
  email: EmailSchema,
  password: PasswordSchema,
  name: z.string().min(1, 'Name is required').max(255, 'Name too long'),
  role: z.enum(['user', 'admin', 'super_admin']).default('user')
}).strict()

export const UpdateUserSchema = z.object({
  email: EmailSchema.optional(),
  name: z.string().min(1, 'Name is required').max(255, 'Name too long').optional(),
  role: z.enum(['user', 'admin', 'super_admin']).optional()
}).strict()

export const ChangePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: PasswordSchema,
  confirmPassword: z.string().min(1, 'Password confirmation is required')
}).strict().refine(data => data.newPassword === data.confirmPassword, {
  message: 'New password and confirmation must match',
  path: ['confirmPassword']
})

// File upload schemas
export const FileUploadSchema = z.object({
  file: z.any().refine(file => file instanceof File, 'Must be a file'),
  folder: z.string().max(100).optional(),
  filename: z.string().max(255).optional()
}).strict()

export const ImageUploadSchema = FileUploadSchema.extend({
  file: z.any().refine(file => {
    if (!(file instanceof File)) return false
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
    return allowedTypes.includes(file.type)
  }, 'Must be a valid image file (JPEG, PNG, WebP, or GIF)').refine(file => {
    if (!(file instanceof File)) return false
    return file.size <= 10 * 1024 * 1024 // 10MB
  }, 'File size must be 10MB or less')
}).strict()

// API request schemas
export const BulkOperationSchema = z.object({
  ids: z.array(UUIDSchema).min(1, 'At least one ID is required').max(100, 'Too many IDs'),
  action: z.enum(['delete', 'publish', 'unpublish', 'archive'])
}).strict()

export const ExportRequestSchema = z.object({
  format: z.enum(['csv', 'json', 'xlsx']).default('csv'),
  filters: z.record(z.any()).optional(),
  fields: z.array(z.string()).optional()
}).strict()

// Webhook schemas
export const WebhookConfigSchema = z.object({
  url: UrlSchema.refine(url => url.startsWith('https://'), 'Webhook URL must use HTTPS'),
  events: z.array(z.string()).min(1, 'At least one event is required'),
  secret: z.string().min(16, 'Webhook secret must be at least 16 characters').max(255),
  active: z.boolean().default(true)
}).strict()

// Analytics schemas
export const AnalyticsQuerySchema = z.object({
  startDate: z.string().datetime('Invalid start date'),
  endDate: z.string().datetime('Invalid end date'),
  granularity: z.enum(['hour', 'day', 'week', 'month']).default('day'),
  metrics: z.array(z.string()).optional(),
  dimensions: z.array(z.string()).optional()
}).strict().refine(data => {
  return new Date(data.startDate) < new Date(data.endDate)
}, {
  message: 'Start date must be before end date'
})

// Common response schemas
export const SuccessResponseSchema = z.object({
  success: z.literal(true),
  data: z.any().optional(),
  message: z.string().optional(),
  meta: z.object({
    timestamp: TimestampSchema,
    requestId: z.string().optional(),
    version: z.string().optional(),
    pagination: z.object({
      page: z.number().int().positive(),
      limit: z.number().int().positive(),
      total: z.number().int().nonnegative(),
      totalPages: z.number().int().nonnegative(),
      hasNext: z.boolean(),
      hasPrev: z.boolean()
    }).optional()
  }).optional()
})

export const ErrorResponseSchema = z.object({
  success: z.literal(false),
  error: z.string(),
  code: z.string(),
  statusCode: z.number().int().min(400).max(599),
  timestamp: TimestampSchema,
  requestId: z.string().optional(),
  details: z.any().optional(),
  stack: z.string().optional()
})