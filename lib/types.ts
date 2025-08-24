import { z } from 'zod'

// Base types
export const UUIDSchema = z.string().uuid()
export const TimestampSchema = z.string().datetime()

// Organization brand schema
export const OrganizationBrandSchema = z.object({
  logoUrl: z.string().url().optional(),
  colors: z.object({
    primary: z.string().optional(),
    secondary: z.string().optional(),
    accent: z.string().optional(),
    text: z.string().optional(),
    background: z.string().optional(),
  }).optional(),
})

// Organization options schema
export const OrganizationOptionsSchema = z.object({
  smsAuth: z.boolean().default(false),
  coupons: z.boolean().default(true),
  roulette: z.boolean().default(true),
  analytics: z.boolean().default(false),
})

// Organization schemas
export const OrganizationSchema = z.object({
  id: UUIDSchema,
  name: z.string().min(1, 'Organization name is required'),
  subdomain: z.string()
    .min(1, 'Subdomain is required')
    .regex(/^[a-z0-9-]+$/, 'Subdomain must contain only lowercase letters, numbers, and hyphens'),
  brand: OrganizationBrandSchema.default({}),
  options: OrganizationOptionsSchema.default({}),
  note: z.string().nullable(),
  created_at: TimestampSchema,
})

export const CreateOrganizationSchema = OrganizationSchema.omit({ 
  id: true, 
  created_at: true 
})

export const UpdateOrganizationSchema = CreateOrganizationSchema.partial()

// Organization contact schemas
export const OrgContactSchema = z.object({
  id: UUIDSchema,
  organization_id: UUIDSchema,
  role: z.enum(['main', 'billing', 'ops', 'creative', 'support']),
  name: z.string().min(1, 'Contact name is required'),
  email: z.string().email().optional(),
  phone: z.string().optional(),
  dept: z.string().optional(),
  remarks: z.string().optional(),
  is_primary: z.boolean().default(false),
  created_at: TimestampSchema,
})

export const CreateOrgContactSchema = OrgContactSchema.omit({ 
  id: true, 
  created_at: true 
})

// Completion policy schemas
export const CompletionPolicySchema = z.discriminatedUnion('mode', [
  z.object({ mode: z.literal('ALL') }),
  z.object({ 
    mode: z.literal('AT_LEAST'), 
    n: z.number().int().min(1, 'Must require at least 1 stamp') 
  }),
  z.object({ 
    mode: z.literal('SPECIFIC_SET'), 
    required_checkpoint_ids: z.array(UUIDSchema).min(1, 'Must specify at least one checkpoint') 
  }),
  z.object({ 
    mode: z.literal('PER_CATEGORY_AT_LEAST'), 
    per_category: z.record(z.string(), z.number().int().min(1)) 
  }),
  z.object({ 
    mode: z.literal('SEQUENCE'), 
    sequence_ids: z.array(UUIDSchema).min(1, 'Must specify sequence order') 
  }),
])

// Reward policy schemas
export const RewardPolicySchema = z.object({
  on_complete: z.object({
    type: z.enum(['NONE', 'COUPON', 'ROULETTE']),
    coupon_id: UUIDSchema.nullable(),
    roulette_set_id: UUIDSchema.nullable(),
    limits: z.object({ 
      per_user: z.number().int().min(0).default(1) 
    })
  }),
  on_stamp: z.object({
    enabled: z.boolean().default(false),
    every_n: z.number().int().min(0).default(0),
    type: z.enum(['NONE', 'COUPON', 'ROULETTE']),
    coupon_id: UUIDSchema.nullable(),
    roulette_set_id: UUIDSchema.nullable(),
    limits: z.object({ 
      per_user_per_day: z.number().int().min(0).default(0) 
    })
  })
})

// Campaign schemas
export const CampaignPeriodSchema = z.object({
  start: z.date(),
  end: z.date(),
}).refine(({ start, end }) => start < end, {
  message: 'Start date must be before end date',
})

export const CampaignSchema = z.object({
  id: UUIDSchema,
  organization_id: UUIDSchema,
  slug: z.string()
    .min(1, 'Campaign slug is required')
    .regex(/^[a-z0-9-]+$/, 'Slug must contain only lowercase letters, numbers, and hyphens'),
  title: z.string().min(1, 'Campaign title is required'),
  summary: z.string().optional(),
  hero_image: z.string().optional(),
  rules_md: z.string().optional(),
  period: z.string().optional(), // TSTZRANGE as string from database
  min_stamps: z.number().int().min(0).default(0),
  fp_db_url: z.string()
    .url('Must be a valid URL')
    .refine((url) => url.startsWith('https://'), 'Must use HTTPS')
    .refine((url) => url.endsWith('/packed.db'), 'Must end with /packed.db'),
  status: z.enum(['draft', 'published']).default('draft'),
  completion_policy: CompletionPolicySchema.default({ mode: 'ALL' }),
  reward_policy: RewardPolicySchema.default({
    on_complete: { type: 'NONE', coupon_id: null, roulette_set_id: null, limits: { per_user: 1 } },
    on_stamp: { enabled: false, every_n: 0, type: 'NONE', coupon_id: null, roulette_set_id: null, limits: { per_user_per_day: 0 } }
  }),
  created_at: TimestampSchema,
})

export const CreateCampaignSchema = CampaignSchema.omit({ 
  id: true, 
  created_at: true 
})

export const UpdateCampaignSchema = CreateCampaignSchema.partial()

// Checkpoint schemas
export const CheckpointGeoSchema = z.object({
  lat: z.number(),
  lng: z.number(),
  radiusM: z.number().min(1, 'Radius must be at least 1 meter'),
})

export const CheckpointSchema = z.object({
  id: UUIDSchema,
  campaign_id: UUIDSchema,
  title: z.string().min(1, 'Checkpoint title is required'),
  description: z.string().optional(),
  image: z.string().optional(),
  type: z.enum(['SOUND', 'QR', 'NFC', 'GPS']),
  meta: z.string().optional(),
  category: z.string().optional(),
  geo: CheckpointGeoSchema.optional(),
  nfc_uid: z.string().optional(),
  qr_payload: z.string().optional(),
  sort_order: z.number().int().default(0),
  created_at: TimestampSchema,
}).refine((data) => {
  // SOUND type must have meta
  if (data.type === 'SOUND') {
    return data.meta && data.meta.length >= 1 && data.meta.length <= 256
  }
  // GPS type must have geo
  if (data.type === 'GPS') {
    return data.geo !== undefined
  }
  // QR type must have qr_payload
  if (data.type === 'QR') {
    return data.qr_payload && data.qr_payload.length > 0
  }
  // NFC type must have nfc_uid
  if (data.type === 'NFC') {
    return data.nfc_uid && data.nfc_uid.length > 0
  }
  return true
}, {
  message: 'Type-specific fields are required',
})

export const CreateCheckpointSchema = CheckpointSchema.omit({ 
  id: true, 
  created_at: true 
})

// Coupon schemas
export const CouponSchema = z.object({
  id: UUIDSchema,
  campaign_id: UUIDSchema,
  title: z.string().min(1, 'Coupon title is required'),
  description: z.string().optional(),
  image: z.string().optional(),
  type: z.enum(['discount', 'free', 'goods', 'lottery']),
  valid_from: TimestampSchema.optional(),
  valid_until: TimestampSchema.optional(),
  inventory: z.number().int().min(0).nullable(),
  redeem_type: z.enum(['one_time', 'show', 'pin']),
  staff_pin_hash: z.string().optional(),
  created_at: TimestampSchema,
})

export const CreateCouponSchema = CouponSchema.omit({ 
  id: true, 
  created_at: true 
})

// Roulette schemas
export const RouletteSetSchema = z.object({
  id: UUIDSchema,
  campaign_id: UUIDSchema,
  title: z.string().min(1, 'Roulette set title is required'),
  spins_per_user: z.number().int().min(1).optional(),
  created_at: TimestampSchema,
})

export const CreateRouletteSetSchema = RouletteSetSchema.omit({ 
  id: true, 
  created_at: true 
})

export const RouletteItemSchema = z.object({
  id: UUIDSchema,
  set_id: UUIDSchema,
  title: z.string().min(1, 'Roulette item title is required'),
  image: z.string().optional(),
  weight: z.number().int().min(1).default(1),
  inventory: z.number().int().min(0).optional(),
  coupon_id: UUIDSchema.optional(),
  created_at: TimestampSchema,
})

export const CreateRouletteItemSchema = RouletteItemSchema.omit({ 
  id: true, 
  created_at: true 
})

// Block builder schemas
export const HeroBlockSchema = z.object({
  id: z.string(),
  type: z.literal('HERO'),
  props: z.object({
    title: z.string().min(1, 'Hero title is required'),
    subtitle: z.string().optional(),
    backgroundImage: z.string().optional(),
    backgroundColor: z.string().optional(),
    textColor: z.string().optional(),
    alignment: z.enum(['left', 'center', 'right']).default('center'),
  }),
})

export const TextBlockSchema = z.object({
  id: z.string(),
  type: z.literal('TEXT'),
  props: z.object({
    content: z.string().min(1, 'Text content is required'),
    fontSize: z.enum(['sm', 'md', 'lg', 'xl']).default('md'),
    textAlign: z.enum(['left', 'center', 'right']).default('left'),
    color: z.string().optional(),
  }),
})

export const ImageBlockSchema = z.object({
  id: z.string(),
  type: z.literal('IMAGE'),
  props: z.object({
    src: z.string().min(1, 'Image source is required'),
    alt: z.string().min(1, 'Image alt text is required'),
    caption: z.string().optional(),
    width: z.number().int().min(1).optional(),
    height: z.number().int().min(1).optional(),
    alignment: z.enum(['left', 'center', 'right']).default('center'),
  }),
})

export const GalleryBlockSchema = z.object({
  id: z.string(),
  type: z.literal('GALLERY'),
  props: z.object({
    images: z.array(z.object({
      src: z.string().min(1),
      alt: z.string().min(1),
      caption: z.string().optional(),
    })).min(1, 'Gallery must have at least one image'),
    columns: z.enum([2, 3, 4]).default(3),
    spacing: z.enum(['sm', 'md', 'lg']).default('md'),
  }),
})

export const CTABlockSchema = z.object({
  id: z.string(),
  type: z.literal('CTA'),
  props: z.object({
    text: z.string().min(1, 'CTA text is required'),
    href: z.string().optional(),
    onClick: z.enum(['START_COLLECTION', 'VIEW_REWARDS', 'CUSTOM']).optional(),
    style: z.enum(['primary', 'secondary', 'outline']).default('primary'),
    size: z.enum(['sm', 'md', 'lg']).default('md'),
  }),
})

export const SpacerBlockSchema = z.object({
  id: z.string(),
  type: z.literal('SPACER'),
  props: z.object({
    height: z.number().int().min(8).max(200, 'Spacer height must be between 8px and 200px'),
  }),
})

export const BuilderBlockSchema = z.discriminatedUnion('type', [
  HeroBlockSchema,
  TextBlockSchema,
  ImageBlockSchema,
  GalleryBlockSchema,
  CTABlockSchema,
  SpacerBlockSchema,
])

// Page schemas
export const PageSchema = z.object({
  id: UUIDSchema,
  organization_id: UUIDSchema,
  campaign_id: UUIDSchema.optional(),
  slug: z.string()
    .min(1, 'Page slug is required')
    .regex(/^[a-z0-9-]+$/, 'Slug must contain only lowercase letters, numbers, and hyphens'),
  title: z.string().min(1, 'Page title is required'),
  builder: z.array(BuilderBlockSchema).default([]),
  status: z.enum(['draft', 'published']).default('draft'),
  created_at: TimestampSchema,
  updated_at: TimestampSchema,
})

export const CreatePageSchema = PageSchema.omit({ 
  id: true, 
  created_at: true, 
  updated_at: true 
})

// Audit log schemas
export const AuditLogSchema = z.object({
  id: z.number(),
  actor_user: UUIDSchema.optional(),
  action: z.string(),
  entity: z.string(),
  entity_id: UUIDSchema.optional(),
  details: z.record(z.any()).optional(),
  created_at: TimestampSchema,
})

// API response schemas
export const SuccessResponseSchema = z.object({
  success: z.literal(true),
  data: z.any().optional(),
  message: z.string().optional(),
})

export const ErrorResponseSchema = z.object({
  success: z.literal(false),
  error: z.string(),
  details: z.any().optional(),
})

export const ApiResponseSchema = z.union([SuccessResponseSchema, ErrorResponseSchema])

// Validation result schema
export const ValidationResultSchema = z.object({
  valid: z.boolean(),
  errors: z.array(z.string()),
})

// Export TypeScript types
export type Organization = z.infer<typeof OrganizationSchema>
export type CreateOrganization = z.infer<typeof CreateOrganizationSchema>
export type UpdateOrganization = z.infer<typeof UpdateOrganizationSchema>
export type OrganizationBrand = z.infer<typeof OrganizationBrandSchema>
export type OrganizationOptions = z.infer<typeof OrganizationOptionsSchema>

export type OrgContact = z.infer<typeof OrgContactSchema>
export type CreateOrgContact = z.infer<typeof CreateOrgContactSchema>

export type Campaign = z.infer<typeof CampaignSchema>
export type CreateCampaign = z.infer<typeof CreateCampaignSchema>
export type UpdateCampaign = z.infer<typeof UpdateCampaignSchema>
export type CompletionPolicy = z.infer<typeof CompletionPolicySchema>
export type RewardPolicy = z.infer<typeof RewardPolicySchema>

export type Checkpoint = z.infer<typeof CheckpointSchema>
export type CreateCheckpoint = z.infer<typeof CreateCheckpointSchema>
export type CheckpointGeo = z.infer<typeof CheckpointGeoSchema>

export type Coupon = z.infer<typeof CouponSchema>
export type CreateCoupon = z.infer<typeof CreateCouponSchema>

export type RouletteSet = z.infer<typeof RouletteSetSchema>
export type CreateRouletteSet = z.infer<typeof CreateRouletteSetSchema>
export type RouletteItem = z.infer<typeof RouletteItemSchema>
export type CreateRouletteItem = z.infer<typeof CreateRouletteItemSchema>

export type BuilderBlock = z.infer<typeof BuilderBlockSchema>
export type HeroBlock = z.infer<typeof HeroBlockSchema>
export type TextBlock = z.infer<typeof TextBlockSchema>
export type ImageBlock = z.infer<typeof ImageBlockSchema>
export type GalleryBlock = z.infer<typeof GalleryBlockSchema>
export type CTABlock = z.infer<typeof CTABlockSchema>
export type SpacerBlock = z.infer<typeof SpacerBlockSchema>

export type Page = z.infer<typeof PageSchema>
export type CreatePage = z.infer<typeof CreatePageSchema>

export type AuditLog = z.infer<typeof AuditLogSchema>
export type ApiResponse = z.infer<typeof ApiResponseSchema>
export type ValidationResult = z.infer<typeof ValidationResultSchema>

// Reward execution schemas for idempotency
export const RewardExecutionRequestSchema = z.object({
  campaign_id: UUIDSchema,
  anon_id: z.string().optional(),
  user_id: UUIDSchema.optional(),
  trigger_type: z.enum(['COMPLETION', 'STAMP']),
  stamps_count: z.number().int().min(0).optional(), // Required for STAMP type
})

export const RewardExecutionResultSchema = z.object({
  success: z.boolean(),
  reward_type: z.enum(['NONE', 'COUPON', 'ROULETTE']),
  coupon_id: UUIDSchema.optional(),
  roulette_result: z.object({
    set_id: UUIDSchema,
    won_item_id: UUIDSchema,
    spin_id: z.number(),
  }).optional(),
  message: z.string(),
  already_executed: z.boolean().default(false),
})

export type RewardExecutionRequest = z.infer<typeof RewardExecutionRequestSchema>
export type RewardExecutionResult = z.infer<typeof RewardExecutionResultSchema>