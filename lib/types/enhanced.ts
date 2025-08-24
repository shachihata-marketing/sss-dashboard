/**
 * Enhanced type definitions for SSS Dashboard
 * Provides stronger type safety with branded types, discriminated unions, and utility types
 */

// Branded types for better type safety
export type CampaignId = string & { readonly __brand: 'CampaignId' };
export type OrganizationId = string & { readonly __brand: 'OrganizationId' };
export type CheckpointId = string & { readonly __brand: 'CheckpointId' };
export type CouponId = string & { readonly __brand: 'CouponId' };
export type RouletteSetId = string & { readonly __brand: 'RouletteSetId' };
export type RouletteItemId = string & { readonly __brand: 'RouletteItemId' };
export type PageId = string & { readonly __brand: 'PageId' };
export type UserId = string & { readonly __brand: 'UserId' };
export type ContactId = string & { readonly __brand: 'ContactId' };

// Utility functions for creating branded types
export const createCampaignId = (id: string): CampaignId => id as CampaignId;
export const createOrganizationId = (id: string): OrganizationId => id as OrganizationId;
export const createCheckpointId = (id: string): CheckpointId => id as CheckpointId;
export const createCouponId = (id: string): CouponId => id as CouponId;
export const createRouletteSetId = (id: string): RouletteSetId => id as RouletteSetId;
export const createRouletteItemId = (id: string): RouletteItemId => id as RouletteItemId;
export const createPageId = (id: string): PageId => id as PageId;
export const createUserId = (id: string): UserId => id as UserId;
export const createContactId = (id: string): ContactId => id as ContactId;

// Base entity interface with proper typing
export interface BaseEntity {
  readonly id: string;
  readonly created_at: Date;
  readonly updated_at?: Date;
}

// Campaign status with proper state management
export type CampaignStatus = 
  | { readonly status: 'draft'; readonly published_at?: never; readonly ended_at?: never }
  | { readonly status: 'published'; readonly published_at: Date; readonly ended_at?: never }
  | { readonly status: 'ended'; readonly published_at: Date; readonly ended_at: Date };

// Enhanced Campaign type with branded IDs and discriminated status
export interface Campaign extends BaseEntity {
  readonly id: CampaignId;
  readonly organization_id: OrganizationId;
  readonly slug: string;
  readonly title: string;
  readonly summary?: string;
  readonly hero_image?: string;
  readonly rules_md?: string;
  readonly period?: string;
  readonly min_stamps: number;
  readonly fp_db_url: string;
  readonly completion_policy: CompletionPolicy;
  readonly reward_policy: RewardPolicy;
  readonly status_info: CampaignStatus;
}

// Enhanced Organization type
export interface Organization extends BaseEntity {
  readonly id: OrganizationId;
  readonly name: string;
  readonly subdomain: string;
  readonly brand: OrganizationBrand;
  readonly options: OrganizationOptions;
  readonly note?: string;
}

// Enhanced Checkpoint type with proper discriminated unions
export type Checkpoint = BaseCheckpoint & CheckpointTypeSpecific;

interface BaseCheckpoint extends BaseEntity {
  readonly id: CheckpointId;
  readonly campaign_id: CampaignId;
  readonly title: string;
  readonly description?: string;
  readonly image?: string;
  readonly category?: string;
  readonly sort_order: number;
}

type CheckpointTypeSpecific =
  | { readonly type: 'SOUND'; readonly meta: string; readonly geo?: never; readonly nfc_uid?: never; readonly qr_payload?: never }
  | { readonly type: 'GPS'; readonly geo: CheckpointGeo; readonly meta?: never; readonly nfc_uid?: never; readonly qr_payload?: never }
  | { readonly type: 'NFC'; readonly nfc_uid: string; readonly meta?: never; readonly geo?: never; readonly qr_payload?: never }
  | { readonly type: 'QR'; readonly qr_payload: string; readonly meta?: never; readonly geo?: never; readonly nfc_uid?: never };

export interface CheckpointGeo {
  readonly lat: number;
  readonly lng: number;
  readonly radiusM: number;
}

// Completion Policy with better discriminated unions
export type CompletionPolicy =
  | { readonly mode: 'ALL' }
  | { readonly mode: 'AT_LEAST'; readonly n: number }
  | { readonly mode: 'SPECIFIC_SET'; readonly required_checkpoint_ids: readonly CheckpointId[] }
  | { readonly mode: 'PER_CATEGORY_AT_LEAST'; readonly per_category: Readonly<Record<string, number>> }
  | { readonly mode: 'SEQUENCE'; readonly sequence_ids: readonly CheckpointId[] };

// Reward Policy types
export type RewardType = 'NONE' | 'COUPON' | 'ROULETTE';

export interface RewardPolicy {
  readonly on_complete: RewardConfig;
  readonly on_stamp: StampRewardConfig;
}

export interface RewardConfig {
  readonly type: RewardType;
  readonly coupon_id?: CouponId;
  readonly roulette_set_id?: RouletteSetId;
  readonly limits: { readonly per_user: number };
}

export interface StampRewardConfig extends RewardConfig {
  readonly enabled: boolean;
  readonly every_n: number;
  readonly limits: { readonly per_user_per_day: number };
}

// Coupon types
export type CouponType = 'discount' | 'free' | 'goods' | 'lottery';
export type RedeemType = 'one_time' | 'show' | 'pin';

export interface Coupon extends BaseEntity {
  readonly id: CouponId;
  readonly campaign_id: CampaignId;
  readonly title: string;
  readonly description?: string;
  readonly image?: string;
  readonly type: CouponType;
  readonly valid_from?: Date;
  readonly valid_until?: Date;
  readonly inventory?: number;
  readonly redeem_type: RedeemType;
  readonly staff_pin_hash?: string;
}

// Roulette types
export interface RouletteSet extends BaseEntity {
  readonly id: RouletteSetId;
  readonly campaign_id: CampaignId;
  readonly title: string;
  readonly spins_per_user?: number;
}

export interface RouletteItem extends BaseEntity {
  readonly id: RouletteItemId;
  readonly set_id: RouletteSetId;
  readonly title: string;
  readonly image?: string;
  readonly weight: number;
  readonly inventory?: number;
  readonly coupon_id?: CouponId;
}

// Organization Brand and Options
export interface OrganizationBrand {
  readonly logoUrl?: string;
  readonly colors?: {
    readonly primary?: string;
    readonly secondary?: string;
    readonly accent?: string;
    readonly text?: string;
    readonly background?: string;
  };
}

export interface OrganizationOptions {
  readonly smsAuth: boolean;
  readonly coupons: boolean;
  readonly roulette: boolean;
  readonly analytics: boolean;
}

// Contact types
export type ContactRole = 'main' | 'billing' | 'ops' | 'creative' | 'support';

export interface OrganizationContact extends BaseEntity {
  readonly id: ContactId;
  readonly organization_id: OrganizationId;
  readonly role: ContactRole;
  readonly name: string;
  readonly email?: string;
  readonly phone?: string;
  readonly dept?: string;
  readonly remarks?: string;
  readonly is_primary: boolean;
}

// Page Builder types with strict typing
export type BlockType = 'HERO' | 'TEXT' | 'IMAGE' | 'GALLERY' | 'CTA' | 'SPACER';

export interface BaseBlock {
  readonly id: string;
  readonly type: BlockType;
}

export type Block = 
  | HeroBlock
  | TextBlock 
  | ImageBlock
  | GalleryBlock
  | CTABlock
  | SpacerBlock;

export interface HeroBlock extends BaseBlock {
  readonly type: 'HERO';
  readonly props: {
    readonly title: string;
    readonly subtitle?: string;
    readonly backgroundImage?: string;
    readonly backgroundColor?: string;
    readonly textColor?: string;
    readonly alignment: 'left' | 'center' | 'right';
  };
}

export interface TextBlock extends BaseBlock {
  readonly type: 'TEXT';
  readonly props: {
    readonly content: string;
    readonly fontSize: 'sm' | 'md' | 'lg' | 'xl';
    readonly textAlign: 'left' | 'center' | 'right';
    readonly color?: string;
  };
}

export interface ImageBlock extends BaseBlock {
  readonly type: 'IMAGE';
  readonly props: {
    readonly src: string;
    readonly alt: string;
    readonly caption?: string;
    readonly width?: number;
    readonly height?: number;
    readonly alignment: 'left' | 'center' | 'right';
  };
}

export interface GalleryBlock extends BaseBlock {
  readonly type: 'GALLERY';
  readonly props: {
    readonly images: readonly {
      readonly src: string;
      readonly alt: string;
      readonly caption?: string;
    }[];
    readonly columns: 2 | 3 | 4;
    readonly spacing: 'sm' | 'md' | 'lg';
  };
}

export interface CTABlock extends BaseBlock {
  readonly type: 'CTA';
  readonly props: {
    readonly text: string;
    readonly href?: string;
    readonly onClick?: 'START_COLLECTION' | 'VIEW_REWARDS' | 'CUSTOM';
    readonly style: 'primary' | 'secondary' | 'outline';
    readonly size: 'sm' | 'md' | 'lg';
  };
}

export interface SpacerBlock extends BaseBlock {
  readonly type: 'SPACER';
  readonly props: {
    readonly height: number;
  };
}

// Page type
export type PageStatus = 'draft' | 'published';

export interface Page extends BaseEntity {
  readonly id: PageId;
  readonly organization_id: OrganizationId;
  readonly campaign_id?: CampaignId;
  readonly slug: string;
  readonly title: string;
  readonly builder: readonly Block[];
  readonly status: PageStatus;
}

// API Response types with better error handling
export type ApiResult<T> = 
  | { readonly success: true; readonly data: T; readonly meta?: unknown }
  | { readonly success: false; readonly error: ApiError };

export interface ApiError {
  readonly code: string;
  readonly message: string;
  readonly statusCode: number;
  readonly details?: unknown;
  readonly requestId?: string;
}

// Pagination and Query types
export interface PaginationParams {
  readonly page?: number;
  readonly limit?: number;
  readonly offset?: number;
}

export interface SortParams {
  readonly field: string;
  readonly direction: 'asc' | 'desc';
}

export interface FilterParams {
  readonly [key: string]: unknown;
}

export interface QueryParams {
  readonly pagination?: PaginationParams;
  readonly sort?: SortParams;
  readonly filters?: FilterParams;
  readonly include?: readonly string[];
}

export interface PaginationMeta {
  readonly total: number;
  readonly page: number;
  readonly limit: number;
  readonly totalPages: number;
  readonly hasNext: boolean;
  readonly hasPrev: boolean;
}

export interface PaginatedResponse<T> {
  readonly data: readonly T[];
  readonly meta: PaginationMeta;
}

// Audit Log types
export interface AuditLog extends BaseEntity {
  readonly id: number;
  readonly actor_user?: UserId;
  readonly action: string;
  readonly entity: string;
  readonly entity_id?: string;
  readonly details?: Readonly<Record<string, unknown>>;
}

// Validation types
export interface ValidationError {
  readonly field: string;
  readonly message: string;
  readonly code: string;
}

export interface ValidationResult {
  readonly valid: boolean;
  readonly errors: readonly ValidationError[];
}

// File Upload types
export interface UploadedFile {
  readonly id: string;
  readonly filename: string;
  readonly url: string;
  readonly size: number;
  readonly mimeType: string;
  readonly uploadedAt: Date;
}

export interface FileUploadOptions {
  readonly maxSize?: number;
  readonly allowedTypes?: readonly string[];
  readonly folder?: string;
}

// Event types for the application
export type DomainEvent<T = unknown> = {
  readonly type: string;
  readonly payload: T;
  readonly timestamp: Date;
  readonly source: string;
};

export type CampaignEvent = 
  | DomainEvent<{ campaignId: CampaignId; organizationId: OrganizationId }> & { type: 'CAMPAIGN_CREATED' }
  | DomainEvent<{ campaignId: CampaignId; organizationId: OrganizationId }> & { type: 'CAMPAIGN_PUBLISHED' }
  | DomainEvent<{ campaignId: CampaignId; organizationId: OrganizationId }> & { type: 'CAMPAIGN_UNPUBLISHED' }
  | DomainEvent<{ campaignId: CampaignId; organizationId: OrganizationId }> & { type: 'CAMPAIGN_DELETED' };

// Utility types for better DX
export type Prettify<T> = {
  [K in keyof T]: T[K];
} & {};

export type NonEmptyArray<T> = [T, ...T[]];

export type Optional<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>;

export type RequiredFields<T, K extends keyof T> = T & Required<Pick<T, K>>;

export type DeepReadonly<T> = {
  readonly [P in keyof T]: T[P] extends object ? DeepReadonly<T[P]> : T[P];
};

// Type guards for runtime type checking
export const isCampaignId = (value: unknown): value is CampaignId =>
  typeof value === 'string' && value.length > 0;

export const isOrganizationId = (value: unknown): value is OrganizationId =>
  typeof value === 'string' && value.length > 0;

export const isCheckpointId = (value: unknown): value is CheckpointId =>
  typeof value === 'string' && value.length > 0;

export const isCampaignStatus = (value: unknown): value is CampaignStatus['status'] =>
  typeof value === 'string' && ['draft', 'published', 'ended'].includes(value);

export const isCheckpointType = (value: unknown): value is Checkpoint['type'] =>
  typeof value === 'string' && ['SOUND', 'GPS', 'NFC', 'QR'].includes(value);

export const isBlockType = (value: unknown): value is BlockType =>
  typeof value === 'string' && ['HERO', 'TEXT', 'IMAGE', 'GALLERY', 'CTA', 'SPACER'].includes(value);