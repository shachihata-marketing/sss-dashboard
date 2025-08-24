-- Marketing CMS Builder Database Schema
-- This schema supports multi-tenant marketing campaigns with stamp collection mechanics

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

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

-- Coupon redemptions tracking
CREATE TABLE coupon_redemptions (
  id BIGSERIAL PRIMARY KEY,
  coupon_id UUID NOT NULL REFERENCES coupons(id) ON DELETE CASCADE,
  anon_id TEXT,                      -- Anonymous device ID
  user_id UUID,                      -- SMS auth user
  redeemed_at TIMESTAMPTZ,           -- NULL = issued but not redeemed
  staff_confirmed_at TIMESTAMPTZ,    -- For PIN-based redemptions
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX ix_redemptions_coupon ON coupon_redemptions(coupon_id, created_at);
CREATE INDEX ix_redemptions_user ON coupon_redemptions(user_id, created_at);
CREATE INDEX ix_redemptions_anon ON coupon_redemptions(anon_id, created_at);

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

-- Stamp collection tracking
CREATE TABLE stamp_collections (
  id BIGSERIAL PRIMARY KEY,
  campaign_id UUID NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  checkpoint_id UUID NOT NULL REFERENCES checkpoints(id) ON DELETE CASCADE,
  anon_id TEXT,                      -- Anonymous device ID
  user_id UUID,                      -- SMS auth user
  collected_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (campaign_id, checkpoint_id, anon_id) DEFERRABLE INITIALLY DEFERRED,
  UNIQUE (campaign_id, checkpoint_id, user_id) DEFERRABLE INITIALLY DEFERRED
);

CREATE INDEX ix_stamps_campaign_anon ON stamp_collections(campaign_id, anon_id, collected_at);
CREATE INDEX ix_stamps_campaign_user ON stamp_collections(campaign_id, user_id, collected_at);

-- Campaign completions tracking
CREATE TABLE campaign_completions (
  id BIGSERIAL PRIMARY KEY,
  campaign_id UUID NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  anon_id TEXT,                      -- Anonymous device ID
  user_id UUID,                      -- SMS auth user
  completed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  reward_issued BOOLEAN NOT NULL DEFAULT false,
  UNIQUE (campaign_id, anon_id) DEFERRABLE INITIALLY DEFERRED,
  UNIQUE (campaign_id, user_id) DEFERRABLE INITIALLY DEFERRED
);

CREATE INDEX ix_completions_campaign ON campaign_completions(campaign_id, completed_at);

-- Stamp reward execution tracking for idempotency
CREATE TABLE stamp_reward_executions (
  id BIGSERIAL PRIMARY KEY,
  campaign_id UUID NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  anon_id TEXT,                      -- Anonymous device ID
  user_id UUID,                      -- SMS auth user
  stamps_count INT NOT NULL,         -- Number of stamps when reward was triggered
  reward_type TEXT NOT NULL CHECK (reward_type IN ('COUPON', 'ROULETTE')),
  coupon_id UUID REFERENCES coupons(id) ON DELETE SET NULL,
  roulette_set_id UUID REFERENCES roulette_sets(id) ON DELETE SET NULL,
  execution_date DATE NOT NULL DEFAULT CURRENT_DATE,  -- For per_user_per_day limits
  executed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- Unique constraint to prevent duplicate rewards on same day for same stamp count
  UNIQUE (campaign_id, anon_id, execution_date, stamps_count) DEFERRABLE INITIALLY DEFERRED,
  UNIQUE (campaign_id, user_id, execution_date, stamps_count) DEFERRABLE INITIALLY DEFERRED
);

CREATE INDEX ix_stamp_rewards_campaign ON stamp_reward_executions(campaign_id, executed_at);
CREATE INDEX ix_stamp_rewards_user ON stamp_reward_executions(user_id, execution_date);
CREATE INDEX ix_stamp_rewards_anon ON stamp_reward_executions(anon_id, execution_date);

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

CREATE INDEX ix_audit_logs_entity ON audit_logs(entity, entity_id, created_at);
CREATE INDEX ix_audit_logs_actor ON audit_logs(actor_user, created_at);

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Trigger to automatically update updated_at on pages
CREATE TRIGGER update_pages_updated_at 
    BEFORE UPDATE ON pages 
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

-- Initial indexes for performance
CREATE INDEX ix_campaigns_org_status ON campaigns(organization_id, status);
CREATE INDEX ix_campaigns_slug ON campaigns(slug);
CREATE INDEX ix_checkpoints_campaign ON checkpoints(campaign_id, sort_order);
CREATE INDEX ix_coupons_campaign ON coupons(campaign_id);
CREATE INDEX ix_roulette_sets_campaign ON roulette_sets(campaign_id);
CREATE INDEX ix_pages_org_campaign ON pages(organization_id, campaign_id);

-- Comments for documentation
COMMENT ON TABLE organizations IS 'Multi-tenant organization/client management';
COMMENT ON TABLE campaigns IS 'Marketing campaigns with stamp collection mechanics';
COMMENT ON TABLE checkpoints IS 'Stamp collection points (SOUND/QR/NFC/GPS)';
COMMENT ON TABLE coupons IS 'Reward coupons with inventory tracking';
COMMENT ON TABLE roulette_sets IS 'Roulette reward system configuration';
COMMENT ON TABLE pages IS 'Block-based page builder content';
COMMENT ON TABLE stamp_collections IS 'User stamp collection tracking';
COMMENT ON TABLE campaign_completions IS 'Campaign completion tracking with rewards';
COMMENT ON TABLE audit_logs IS 'Security and operation audit trail';

-- Stored procedures for atomic reward execution

-- Execute completion reward atomically
CREATE OR REPLACE FUNCTION execute_completion_reward(
  p_campaign_id UUID,
  p_anon_id TEXT DEFAULT NULL,
  p_user_id UUID DEFAULT NULL,
  p_reward_type TEXT DEFAULT 'NONE',
  p_coupon_id UUID DEFAULT NULL,
  p_roulette_set_id UUID DEFAULT NULL,
  p_organization_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
AS $$
DECLARE
  v_completion_id BIGINT;
  v_redemption_id BIGINT;
  v_spin_id BIGINT;
  v_won_item_id UUID;
  v_result JSONB := '{}'::JSONB;
BEGIN
  -- Insert or update campaign completion
  INSERT INTO campaign_completions (campaign_id, anon_id, user_id, reward_issued)
  VALUES (p_campaign_id, p_anon_id, p_user_id, true)
  ON CONFLICT (campaign_id, COALESCE(anon_id, ''), COALESCE(user_id::text, ''))
  DO UPDATE SET 
    reward_issued = true,
    completed_at = now()
  RETURNING id INTO v_completion_id;

  -- Execute reward based on type
  IF p_reward_type = 'COUPON' AND p_coupon_id IS NOT NULL THEN
    -- Check coupon inventory
    UPDATE coupons 
    SET inventory = CASE 
      WHEN inventory IS NULL THEN NULL  -- Unlimited inventory
      WHEN inventory > 0 THEN inventory - 1
      ELSE NULL  -- This will cause an exception below
    END
    WHERE id = p_coupon_id AND (inventory IS NULL OR inventory > 0);
    
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Coupon not available or out of stock';
    END IF;

    -- Create coupon redemption record
    INSERT INTO coupon_redemptions (coupon_id, anon_id, user_id)
    VALUES (p_coupon_id, p_anon_id, p_user_id)
    RETURNING id INTO v_redemption_id;

    v_result := jsonb_build_object(
      'completion_id', v_completion_id,
      'redemption_id', v_redemption_id,
      'coupon_id', p_coupon_id
    );

  ELSIF p_reward_type = 'ROULETTE' AND p_roulette_set_id IS NOT NULL THEN
    -- Execute roulette spin
    SELECT * INTO v_spin_id, v_won_item_id 
    FROM execute_roulette_spin(p_roulette_set_id, p_anon_id, p_user_id);

    v_result := jsonb_build_object(
      'completion_id', v_completion_id,
      'roulette_set_id', p_roulette_set_id,
      'spin_id', v_spin_id,
      'won_item_id', v_won_item_id
    );
  END IF;

  -- Create audit log
  INSERT INTO audit_logs (action, entity, entity_id, details)
  VALUES (
    'COMPLETION_REWARD_EXECUTE',
    'campaign',
    p_campaign_id,
    jsonb_build_object(
      'organization_id', p_organization_id,
      'reward_type', p_reward_type,
      'anon_id', p_anon_id,
      'user_id', p_user_id,
      'result', v_result
    )
  );

  RETURN v_result;
END;
$$;

-- Execute roulette spin with weighted selection
CREATE OR REPLACE FUNCTION execute_roulette_spin(
  p_set_id UUID,
  p_anon_id TEXT DEFAULT NULL,
  p_user_id UUID DEFAULT NULL
)
RETURNS TABLE(spin_id BIGINT, won_item_id UUID)
LANGUAGE plpgsql
AS $$
DECLARE
  v_spin_id BIGINT;
  v_won_item_id UUID;
  v_total_weight INTEGER := 0;
  v_random_number INTEGER;
  v_current_weight INTEGER := 0;
  item_record RECORD;
BEGIN
  -- Calculate total weight of available items
  SELECT SUM(weight) INTO v_total_weight
  FROM roulette_items
  WHERE set_id = p_set_id
    AND (inventory IS NULL OR inventory > 0);

  IF v_total_weight = 0 THEN
    RAISE EXCEPTION 'No available items in roulette set';
  END IF;

  -- Generate random number between 1 and total_weight
  v_random_number := floor(random() * v_total_weight) + 1;

  -- Find winning item using weighted selection
  FOR item_record IN
    SELECT id, weight, inventory
    FROM roulette_items
    WHERE set_id = p_set_id
      AND (inventory IS NULL OR inventory > 0)
    ORDER BY id  -- Consistent ordering for deterministic results
  LOOP
    v_current_weight := v_current_weight + item_record.weight;
    
    IF v_random_number <= v_current_weight THEN
      v_won_item_id := item_record.id;
      
      -- Update inventory if not unlimited
      IF item_record.inventory IS NOT NULL THEN
        UPDATE roulette_items
        SET inventory = inventory - 1
        WHERE id = item_record.id;
      END IF;
      
      EXIT;
    END IF;
  END LOOP;

  -- Record the spin
  INSERT INTO roulette_spins (set_id, anon_id, user_id, result_item_id)
  VALUES (p_set_id, p_anon_id, p_user_id, v_won_item_id)
  RETURNING id INTO v_spin_id;

  -- If won item is linked to a coupon, create redemption record
  INSERT INTO coupon_redemptions (coupon_id, anon_id, user_id)
  SELECT ri.coupon_id, p_anon_id, p_user_id
  FROM roulette_items ri
  WHERE ri.id = v_won_item_id
    AND ri.coupon_id IS NOT NULL;

  RETURN QUERY SELECT v_spin_id, v_won_item_id;
END;
$$;

-- Execute stamp reward atomically
CREATE OR REPLACE FUNCTION execute_stamp_reward(
  p_campaign_id UUID,
  p_anon_id TEXT DEFAULT NULL,
  p_user_id UUID DEFAULT NULL,
  p_stamps_count INTEGER,
  p_reward_type TEXT DEFAULT 'NONE',
  p_coupon_id UUID DEFAULT NULL,
  p_roulette_set_id UUID DEFAULT NULL,
  p_organization_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
AS $$
DECLARE
  v_execution_id BIGINT;
  v_redemption_id BIGINT;
  v_spin_id BIGINT;
  v_won_item_id UUID;
  v_result JSONB := '{}'::JSONB;
BEGIN
  -- Insert stamp reward execution record
  INSERT INTO stamp_reward_executions (
    campaign_id, anon_id, user_id, stamps_count, reward_type, 
    coupon_id, roulette_set_id
  )
  VALUES (
    p_campaign_id, p_anon_id, p_user_id, p_stamps_count, p_reward_type,
    p_coupon_id, p_roulette_set_id
  )
  RETURNING id INTO v_execution_id;

  -- Execute reward based on type
  IF p_reward_type = 'COUPON' AND p_coupon_id IS NOT NULL THEN
    -- Check coupon inventory
    UPDATE coupons 
    SET inventory = CASE 
      WHEN inventory IS NULL THEN NULL  -- Unlimited inventory
      WHEN inventory > 0 THEN inventory - 1
      ELSE NULL  -- This will cause an exception below
    END
    WHERE id = p_coupon_id AND (inventory IS NULL OR inventory > 0);
    
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Coupon not available or out of stock';
    END IF;

    -- Create coupon redemption record
    INSERT INTO coupon_redemptions (coupon_id, anon_id, user_id)
    VALUES (p_coupon_id, p_anon_id, p_user_id)
    RETURNING id INTO v_redemption_id;

    v_result := jsonb_build_object(
      'execution_id', v_execution_id,
      'redemption_id', v_redemption_id,
      'coupon_id', p_coupon_id
    );

  ELSIF p_reward_type = 'ROULETTE' AND p_roulette_set_id IS NOT NULL THEN
    -- Execute roulette spin
    SELECT * INTO v_spin_id, v_won_item_id 
    FROM execute_roulette_spin(p_roulette_set_id, p_anon_id, p_user_id);

    v_result := jsonb_build_object(
      'execution_id', v_execution_id,
      'roulette_set_id', p_roulette_set_id,
      'spin_id', v_spin_id,
      'won_item_id', v_won_item_id
    );
  END IF;

  -- Create audit log
  INSERT INTO audit_logs (action, entity, entity_id, details)
  VALUES (
    'STAMP_REWARD_EXECUTE',
    'campaign',
    p_campaign_id,
    jsonb_build_object(
      'organization_id', p_organization_id,
      'stamps_count', p_stamps_count,
      'reward_type', p_reward_type,
      'anon_id', p_anon_id,
      'user_id', p_user_id,
      'result', v_result
    )
  );

  RETURN v_result;
END;
$$;