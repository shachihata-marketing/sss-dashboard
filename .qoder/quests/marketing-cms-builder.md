# Marketing CMS Builder Design Document

## 1. Overview

The Marketing CMS Builder is a multi-tenant SaaS platform that enables sales teams (non-engineers) to independently create and manage marketing campaigns with stamp collection mechanics. The system integrates with EFP2Kit for sound recognition and provides a block-based page builder for campaign landing pages.

### Key Features

- **Multi-tenant Architecture**: Each client gets their own subdomain (e.g., acme.company.com)
- **Block-based Page Builder**: Drag & drop interface for creating campaign pages
- **Stamp Collection System**: Integration with EFP2Kit + packed.db for sound recognition
- **Flexible Completion Conditions**: Support for various completion criteria (ALL, AT_LEAST, SPECIFIC_SET, etc.)
- **Reward Management**: Coupon and roulette systems with inventory control
- **Preview & Publishing**: Draft preview with signed URLs and instant ISR deployment

### Stakeholders & Roles

- **Admin**: Full permissions, brand/domain/RLS configuration, publishing approval
- **Sales**: Campaign creation and management, non-engineer focused workflow
- **Ops**: Daily operations (inventory/PIN/alert management)

## 2. Technology Stack & Dependencies

### Frontend

- **Next.js 15.5.0** with App Router (SSR/ISR for multi-tenant support)
- **React 19.1.0** with Server Components
- **TypeScript ^5** for type safety
- **Tailwind CSS ^4** for styling
- **EFP2Kit WebSDK** for sound recognition

### Backend & Database

- **Supabase** (Postgres + Auth + Storage + RLS)
- **Service Role** for admin operations (RLS bypass)
- **Anonymous/SMS Auth** for public users (optional per campaign)

### Infrastructure

- **Vercel/Cloudflare** for wildcard subdomain routing (\*.company.com)
- **ISR (Incremental Static Regeneration)** for instant content updates
- **Edge Functions/Route Handlers** for atomic operations (lottery, inventory)

### External Dependencies

- **EFP2Kit CDN**: WebSDK and fingerprint processing
- **External CMS**: Packed.db file generation and management
- **Storage**: Supabase Storage for images and assets

## 3. System Architecture

### Multi-tenant Request Flow

```mermaid
graph TB
    A[Client Request: acme.company.com/campaign] --> B[Cloudflare/Vercel]
    B --> C[Next.js Middleware]
    C --> D[Host Header Analysis]
    D --> E[Organization Lookup]
    E --> F[Campaign Resolution]
    F --> G[SSR/ISR Rendering]
    G --> H[Public Page Delivery]

    I[Admin Dashboard] --> J[Service Role Auth]
    J --> K[Supabase Admin API]
    K --> L[RLS Bypass Operations]
    L --> M[ISR Revalidation]
```

### Component Architecture

```mermaid
graph LR
    A[Admin Web App] --> B[Supabase Service Role]
    C[Public Web App] --> D[Supabase Public API]
    E[EFP2Kit WebSDK] --> F[Packed.db Files]
    G[Block Builder] --> H[Supabase Storage]

    B --> I[Postgres + RLS]
    D --> I
    J[Route Handlers] --> I
    K[Edge Functions] --> I
```

### Data Flow Architecture

```mermaid
sequenceDiagram
    participant S as Sales User
    participant A as Admin Dashboard
    participant DB as Supabase DB
    participant CDN as External CMS
    participant P as Public Site
    participant U as End User

    S->>A: Create Campaign
    A->>CDN: Validate fp_db_url
    CDN-->>A: 200 OK
    A->>DB: Save Campaign (draft)
    S->>A: Configure Checkpoints
    A->>DB: Save Checkpoints + Completion Policy
    S->>A: Publish Campaign
    A->>DB: Update status = 'published'
    A->>P: ISR Revalidation
    U->>P: Visit acme.company.com/campaign
    P->>DB: Fetch Published Campaign
    P-->>U: Render Campaign Page
```

## 4. Data Models & Database Schema

### Organizations & Contacts

```sql
-- Organizations table for multi-tenant support
CREATE TABLE organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  subdomain TEXT NOT NULL UNIQUE,              -- acme (for acme.company.com)
  brand JSONB NOT NULL DEFAULT '{}'::JSONB,    -- {logoUrl, colors{primary,...}}
  options JSONB NOT NULL DEFAULT '{}'::JSONB,  -- {smsAuth:boolean, coupons:boolean}
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Organization contacts for multi-role management
CREATE TABLE org_contacts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  role TEXT NOT NULL,          -- 'main'|'billing'|'ops'|'creative'
  name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  dept TEXT,
  remarks TEXT,
  is_primary BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX ix_contacts_org ON org_contacts(organization_id, is_primary DESC);
```

### Campaigns & Checkpoints

```sql
-- Main campaigns table
CREATE TABLE campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  slug TEXT NOT NULL,                             -- unique within org
  title TEXT NOT NULL,
  summary TEXT,
  hero_image TEXT,                                -- Storage path
  rules_md TEXT,                                  -- Markdown rules display
  period TSTZRANGE,                               -- [start, end)
  min_stamps INT NOT NULL DEFAULT 0,
  fp_db_url TEXT NOT NULL,                        -- Complete packed.db URL
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published')),
  completion_policy JSONB NOT NULL DEFAULT '{}'::JSONB,
  reward_policy JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (organization_id, slug)
);

-- Checkpoints for stamp collection
CREATE TABLE checkpoints (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  image TEXT,
  type TEXT NOT NULL CHECK (type IN ('SOUND','QR','NFC','GPS')),
  meta TEXT,                          -- Required for SOUND type
  category TEXT,
  geo JSONB,                          -- GPS: {lat,lng,radiusM}
  nfc_uid TEXT,
  qr_payload TEXT,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_sound_meta CHECK (type <> 'SOUND' OR (meta IS NOT NULL AND length(meta) BETWEEN 1 AND 256))
);

CREATE UNIQUE INDEX uq_checkpoint_meta_per_campaign ON checkpoints(campaign_id, meta) WHERE meta IS NOT NULL;
```

### Completion & Reward Policies (JSONB Schemas)

```typescript
// Completion Policy Types
type CompletionPolicy =
  | { mode: 'ALL' }
  | { mode: 'AT_LEAST'; n: number }
  | { mode: 'SPECIFIC_SET'; required_checkpoint_ids: string[] }
  | { mode: 'PER_CATEGORY_AT_LEAST'; per_category: Record<string, number> }
  | { mode: 'SEQUENCE'; sequence_ids: string[] };

// Reward Policy Types
type RewardPolicy = {
  on_complete: {
    type: 'NONE' | 'COUPON' | 'ROULETTE';
    coupon_id?: string;
    roulette_set_id?: string;
    limits: { per_user: number };
  };
  on_stamp: {
    enabled: boolean;
    every_n: number;
    type: 'NONE' | 'COUPON' | 'ROULETTE';
    coupon_id?: string;
    roulette_set_id?: string;
    limits: { per_user_per_day: number };
  };
};
```

### Rewards System

```sql
-- Coupons table
CREATE TABLE coupons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  image TEXT,
  type TEXT NOT NULL CHECK (type IN ('discount','free','goods','lottery')),
  valid_from TIMESTAMPTZ,
  valid_until TIMESTAMPTZ,
  inventory INT,                               -- null = unlimited
  redeem_type TEXT NOT NULL CHECK (redeem_type IN ('one_time','show','pin')),
  staff_pin_hash TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Roulette system
CREATE TABLE roulette_sets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  spins_per_user INT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE roulette_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  set_id UUID NOT NULL REFERENCES roulette_sets(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  image TEXT,
  weight INT NOT NULL DEFAULT 1,
  inventory INT,
  coupon_id UUID REFERENCES coupons(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE roulette_spins (
  id BIGSERIAL PRIMARY KEY,
  set_id UUID NOT NULL REFERENCES roulette_sets(id) ON DELETE CASCADE,
  anon_id TEXT,                      -- Anonymous device ID
  user_id UUID,                      -- SMS auth user
  result_item_id UUID REFERENCES roulette_items(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX ix_spins_user ON roulette_spins(user_id, created_at);
CREATE INDEX ix_spins_anon ON roulette_spins(anon_id, created_at);
```

### Page Builder & Content Management

```sql
-- Block-based page builder
CREATE TABLE pages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  campaign_id UUID REFERENCES campaigns(id) ON DELETE SET NULL,
  slug TEXT NOT NULL,                            -- 'index'|'about'...
  title TEXT NOT NULL,
  builder JSONB NOT NULL DEFAULT '{}'::JSONB,    -- Builder blocks JSON
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (organization_id, campaign_id, slug)
);

-- Preview links for draft sharing
CREATE TABLE preview_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  token TEXT NOT NULL UNIQUE,
  expire_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Audit logging
CREATE TABLE audit_logs (
  id BIGSERIAL PRIMARY KEY,
  actor_user UUID,                 -- supabase.auth.users.id
  action TEXT NOT NULL,            -- 'ORG_CREATE'|'CAMP_UPDATE'|'PUBLISH_ON' etc
  entity TEXT NOT NULL,            -- 'organization'|'campaign'|'checkpoint'
  entity_id UUID,
  details JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

## 5. API Endpoints & Business Logic

### Public API (Multi-tenant)

```typescript
// Campaign data retrieval
GET /api/public/campaign?host={subdomain}&slug={campaign_slug}
Response: {
  campaign: Campaign;
  checkpoints: Checkpoint[];
  pages: Page[];
  completion_policy: CompletionPolicy;
  reward_policy: RewardPolicy;
  fp_db_url: string;
}

// Page content for SSR/ISR
GET /api/public/page?host={subdomain}&slug={page_slug}
Response: {
  builder: BuilderBlock[];
  organization: OrganizationBrand;
}
```

### Reward & Completion API

```typescript
// Completion check utility (shared client/server)
function isCompleted(policy: CompletionPolicy, collected: string[]): {
  completed: boolean;
  remaining?: any;
} {
  switch (policy.mode) {
    case 'ALL':
      return { completed: collected.length === allCheckpoints.length };
    case 'AT_LEAST':
      return {
        completed: collected.length >= policy.n,
        remaining: Math.max(0, policy.n - collected.length)
      };
    case 'SPECIFIC_SET':
      const hasRequired = policy.required_checkpoint_ids.every(id => collected.includes(id));
      return { completed: hasRequired };
    case 'PER_CATEGORY_AT_LEAST':
      // Check each category has minimum stamps
      break;
    case 'SEQUENCE':
      // Check stamps collected in exact order
      break;
  }
}

// Complete campaign reward
POST /api/rewards/complete
Request: { campaignId: string; anonId?: string; userId?: string }
Process:
  1. Re-verify completion status
  2. Check for duplicate completion (idempotency)
  3. Execute on_complete reward (COUPON/ROULETTE)
  4. Create audit log

// Intermediate stamp rewards
POST /api/rewards/on-stamp
Request: { campaignId: string; count: number; anonId?: string; userId?: string }
Process:
  1. Check if on_stamp.enabled && count % every_n === 0
  2. Execute intermediate reward
  3. Rate limiting per user/day
```

### Roulette System

```typescript
POST /api/roulette/spin
Request: { rouletteSetId: string; anonId?: string; userId?: string }
Process:
  1. Validate spin limits (per user/set)
  2. Get weighted items (exclude zero inventory)
  3. Weighted random selection
  4. Atomic inventory decrement
  5. Create spin record
  6. If winner links to coupon, issue coupon
```

### Admin Operations

```typescript
// Preview link generation
POST /api/admin/preview-link
Request: { campaignId: string }
Response: { url: string; expireAt: string; token: string }

// ISR revalidation
POST /api/revalidate
Request: { tags: string[] }
Process: revalidateTag() for campaign/page specific tags

// fp_db_url validation
POST /api/admin/validate-packed-db
Request: { url: string }
Process:
  1. Check URL format (https://, ends with /packed.db)
  2. HEAD request to verify accessibility
  3. Validate against allowlist domains
```

## 6. Block-Based Page Builder

### Builder Block Types

```typescript
type BuilderBlock = HeroBlock | TextBlock | ImageBlock | GalleryBlock | CTABlock | SpacerBlock;

interface HeroBlock {
  id: string;
  type: 'HERO';
  props: {
    title: string;
    subtitle?: string;
    backgroundImage?: string;
    backgroundColor?: string;
    textColor?: string;
    alignment: 'left' | 'center' | 'right';
  };
}

interface TextBlock {
  id: string;
  type: 'TEXT';
  props: {
    content: string; // Markdown support
    fontSize: 'sm' | 'md' | 'lg' | 'xl';
    textAlign: 'left' | 'center' | 'right';
    color?: string;
  };
}

interface ImageBlock {
  id: string;
  type: 'IMAGE';
  props: {
    src: string; // Supabase Storage path
    alt: string;
    caption?: string;
    width?: number;
    height?: number;
    alignment: 'left' | 'center' | 'right';
  };
}

interface GalleryBlock {
  id: string;
  type: 'GALLERY';
  props: {
    images: Array<{
      src: string;
      alt: string;
      caption?: string;
    }>;
    columns: 2 | 3 | 4;
    spacing: 'sm' | 'md' | 'lg';
  };
}

interface CTABlock {
  id: string;
  type: 'CTA';
  props: {
    text: string;
    href?: string;
    onClick?: 'START_COLLECTION' | 'VIEW_REWARDS' | 'CUSTOM';
    style: 'primary' | 'secondary' | 'outline';
    size: 'sm' | 'md' | 'lg';
  };
}

interface SpacerBlock {
  id: string;
  type: 'SPACER';
  props: {
    height: number; // in pixels
  };
}
```

### Builder UI Architecture

```mermaid
graph LR
    A[Block Palette] --> B[Canvas Area]
    B --> C[Property Panel]
    D[Drag & Drop Handler] --> B
    E[Image Upload] --> F[Supabase Storage]
    F --> C
    G[Preview Mode] --> H[Draft Render]
    I[Publish Button] --> J[ISR Revalidation]
```

## 7. Authentication & Security

### Role-Based Access Control (RLS)

```sql
-- Organizations RLS
CREATE POLICY "Admin full access to organizations"
ON organizations FOR ALL
TO authenticated
USING (auth.jwt() ->> 'role' = 'admin');

-- Campaigns RLS for public access
CREATE POLICY "Public can read published campaigns"
ON campaigns FOR SELECT
TO anon
USING (
  status = 'published'
  AND now() <@ period
);

-- Service role bypasses all RLS for admin operations
```

### Security Measures

1. **HTTPS Enforcement**: Required for microphone permissions
2. **CSP Headers**: Allow only EFP2Kit CDN and own domains
3. **fp_db_url Validation**: Allowlist of external CMS domains only
4. **API Key Protection**: No client-side exposure of sensitive keys
5. **Atomic Operations**: All inventory/lottery operations server-side only
6. **Audit Logging**: All admin actions and sensitive operations logged

## 8. Validation & Business Rules

### Save-time Validations

```typescript
// fp_db_url validation
const fpDbUrlSchema = z
  .string()
  .url()
  .startsWith('https://')
  .endsWith('/packed.db')
  .refine(async (url) => {
    const response = await fetch(url, { method: 'HEAD' });
    return response.ok;
  }, 'packed.db file must be accessible');

// SOUND checkpoint validation
const soundCheckpointSchema = z
  .object({
    type: z.literal('SOUND'),
    meta: z.string().min(1).max(256),
  })
  .refine(async (data) => {
    // Check uniqueness within campaign
    const existing = await checkDuplicateMeta(data.meta, campaignId);
    return !existing;
  }, 'meta value must be unique within campaign');

// Campaign period validation
const campaignPeriodSchema = z.object({
  period: z.custom<[Date, Date]>().refine(([start, end]) => start < end, 'Start date must be before end date'),
});
```

### Publish-time Validations

```typescript
function validateForPublish(campaign: Campaign): ValidationResult {
  const errors = [];

  // Required fields
  if (!campaign.fp_db_url) errors.push('fp_db_url is required');
  if (!campaign.checkpoints.length) errors.push('At least one checkpoint required');

  // Completion policy validation
  switch (campaign.completion_policy.mode) {
    case 'AT_LEAST':
      if (campaign.completion_policy.n < 1) {
        errors.push('AT_LEAST requires n >= 1');
      }
      break;
    case 'SPECIFIC_SET':
      if (!campaign.completion_policy.required_checkpoint_ids.length) {
        errors.push('SPECIFIC_SET requires at least one checkpoint');
      }
      break;
  }

  // Reward validation
  if (campaign.reward_policy.on_complete.type === 'ROULETTE') {
    const roulette = getRouletteSet(campaign.reward_policy.on_complete.roulette_set_id);
    if (roulette.items.every((item) => item.inventory === 0)) {
      errors.push('Roulette must have at least one item with inventory > 0');
    }
  }

  return { valid: errors.length === 0, errors };
}
```

## 9. Multi-tenant Routing & Deployment

### Subdomain Resolution

```typescript
// middleware.ts
export function middleware(request: NextRequest) {
  const hostname = request.headers.get('host');
  const subdomain = hostname?.split('.')[0];

  if (subdomain && subdomain !== 'www') {
    // Rewrite to tenant-specific path
    const url = request.nextUrl.clone();
    url.pathname = `/tenant/${subdomain}${url.pathname}`;
    return NextResponse.rewrite(url);
  }
}

// app/tenant/[subdomain]/[campaign]/page.tsx
export async function generateStaticParams({ params }: { params: { subdomain: string } }) {
  const campaigns = await getPublishedCampaigns(params.subdomain);
  return campaigns.map((campaign) => ({ campaign: campaign.slug }));
}
```

### ISR Strategy

```typescript
// ISR tags for granular revalidation
const campaignTag = `campaign:${subdomain}-${slug}`;
const pageTag = `page:${orgId}:${campaignId}:${pageSlug}`;

// Automatic revalidation on publish
export async function publishCampaign(campaignId: string) {
  await updateCampaignStatus(campaignId, 'published');
  await revalidateTag(campaignTag);
  await revalidateTag(`org:${orgId}`);

  // Revalidate all related pages
  const pages = await getCampaignPages(campaignId);
  for (const page of pages) {
    await revalidateTag(`page:${orgId}:${campaignId}:${page.slug}`);
  }
}
```

## 10. Monitoring & Operations

### Key Metrics

```typescript
interface Metrics {
  // Usage metrics
  page_views: number;
  completion_rate: number;
  average_stamps_collected: number;

  // Business metrics
  campaigns_published: number;
  total_completions: number;
  rewards_issued: number;

  // Technical metrics
  api_response_time: number;
  error_rate: number;
  fp_db_availability: number;
}
```

### Alert Conditions

1. **fp_db_url Connectivity**: Failed HEAD requests to packed.db files
2. **Inventory Thresholds**: Coupon/roulette items below configurable limits
3. **Campaign Expiry**: Published campaigns approaching end date
4. **Authentication Failures**: Multiple PIN attempts or authentication errors
5. **Error Rates**: API endpoint error rates above thresholds

### Audit Trail

```typescript
interface AuditLog {
  actor_user: string;
  action: 'ORG_CREATE' | 'CAMP_UPDATE' | 'PUBLISH_ON' | 'PIN_CHANGE' | 'REWARD_ISSUE';
  entity: 'organization' | 'campaign' | 'checkpoint' | 'coupon' | 'roulette';
  entity_id: string;
  details: Record<string, any>;
  created_at: Date;
}

// Log all sensitive operations
await createAuditLog({
  actor_user: userId,
  action: 'CAMP_UPDATE',
  entity: 'campaign',
  entity_id: campaignId,
  details: {
    field: 'status',
    old_value: 'draft',
    new_value: 'published',
    fp_db_url: campaign.fp_db_url,
  },
});
```

## 11. Integration Specifications

### EFP2Kit Integration

```typescript
// Client-side EFP2Kit setup
interface EFP2KitConfig {
  apiKey: string; // From environment
  packedDbUrl: string; // From campaign API
  onStampDetected: (meta: string) => void;
  onError: (error: Error) => void;
}

// Custom hook for EFP2Kit
function useEFP2Kit(config: EFP2KitConfig) {
  useEffect(() => {
    const efp = new EFP2Kit(config.apiKey);
    efp.loadPackedDb(config.packedDbUrl);
    efp.onDetection = config.onStampDetected;
    efp.onError = config.onError;

    return () => efp.cleanup();
  }, [config.packedDbUrl]);
}
```

### Supabase Integration Patterns

```typescript
// Service role client for admin operations
const supabaseAdmin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);

// Public client with RLS
const supabasePublic = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);

// Organization resolution
async function getOrganizationBySubdomain(subdomain: string) {
  const { data, error } = await supabasePublic.from('organizations').select('*').eq('subdomain', subdomain).single();

  if (error) throw new Error('Organization not found');
  return data;
}
```

## 12. Testing Strategy

### Unit Testing Focus Areas

```typescript
// Completion policy logic testing
describe('Completion Policy Evaluation', () => {
  test('ALL mode requires all checkpoints', () => {
    const policy = { mode: 'ALL' as const };
    const allCheckpoints = ['cp1', 'cp2', 'cp3'];
    const collected = ['cp1', 'cp2'];

    expect(isCompleted(policy, collected, allCheckpoints)).toEqual({
      completed: false,
      remaining: 1,
    });
  });

  test('AT_LEAST mode with sufficient stamps', () => {
    const policy = { mode: 'AT_LEAST' as const, n: 2 };
    const collected = ['cp1', 'cp2', 'cp3'];

    expect(isCompleted(policy, collected)).toEqual({
      completed: true,
    });
  });
});

// Roulette logic testing
describe('Roulette System', () => {
  test('excludes zero inventory items', () => {
    const items = [
      { id: '1', weight: 10, inventory: 0 },
      { id: '2', weight: 5, inventory: 10 },
      { id: '3', weight: 15, inventory: 5 },
    ];

    const availableItems = filterAvailableItems(items);
    expect(availableItems).toHaveLength(2);
    expect(availableItems.map((i) => i.id)).toEqual(['2', '3']);
  });
});
```

### Integration Testing

```typescript
// API endpoint testing
describe('Campaign API', () => {
  test('GET /api/public/campaign returns published campaign', async () => {
    const response = await fetch('/api/public/campaign?host=acme.company.com&slug=test-campaign');
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.campaign.status).toBe('published');
    expect(data.fp_db_url).toBeDefined();
  });

  test('POST /api/rewards/complete prevents duplicate completion', async () => {
    const payload = { campaignId: 'test-id', anonId: 'device-123' };

    // First completion
    const first = await fetch('/api/rewards/complete', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    expect(first.status).toBe(200);

    // Duplicate attempt
    const second = await fetch('/api/rewards/complete', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    expect(second.status).toBe(409); // Conflict
  });
});
```

This comprehensive design document provides the foundation for implementing a robust, scalable marketing CMS builder system with multi-tenant architecture, flexible campaign management, and seamless EFP2Kit integration.
