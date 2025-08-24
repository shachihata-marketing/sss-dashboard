-- Row Level Security (RLS) Policies for Multi-tenant Marketing CMS
-- These policies ensure data isolation between organizations and proper access control

-- Enable RLS on all tables
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE org_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE checkpoints ENABLE ROW LEVEL SECURITY;
ALTER TABLE coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE roulette_sets ENABLE ROW LEVEL SECURITY;
ALTER TABLE roulette_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE roulette_spins ENABLE ROW LEVEL SECURITY;
ALTER TABLE coupon_redemptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE pages ENABLE ROW LEVEL SECURITY;
ALTER TABLE preview_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE stamp_collections ENABLE ROW LEVEL SECURITY;
ALTER TABLE campaign_completions ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- Helper function to get current user role from JWT
CREATE OR REPLACE FUNCTION auth.user_role() RETURNS TEXT AS $$
  SELECT COALESCE(
    auth.jwt() ->> 'role',
    CASE 
      WHEN auth.uid() IS NOT NULL THEN 'authenticated'
      ELSE 'anon'
    END
  );
$$ LANGUAGE SQL STABLE;

-- Helper function to check if user is admin
CREATE OR REPLACE FUNCTION auth.is_admin() RETURNS BOOLEAN AS $$
  SELECT auth.user_role() = 'admin';
$$ LANGUAGE SQL STABLE;

-- Helper function to get organization ID from subdomain context
-- This would be set by the application middleware
CREATE OR REPLACE FUNCTION get_current_org_id() RETURNS UUID AS $$
DECLARE
  org_id UUID;
BEGIN
  -- Try to get organization ID from app setting (set by middleware)
  BEGIN
    org_id := (current_setting('app.current_org_id', true))::uuid;
    IF org_id IS NOT NULL THEN
      RETURN org_id;
    END IF;
  EXCEPTION
    WHEN OTHERS THEN
      -- Continue to try other methods
      NULL;
  END;
  
  -- Try to get from request headers (for API calls)
  BEGIN
    org_id := (current_setting('request.headers', true)::json->>'x-organization-id')::uuid;
    IF org_id IS NOT NULL THEN
      RETURN org_id;
    END IF;
  EXCEPTION
    WHEN OTHERS THEN
      -- Continue to next method
      NULL;
  END;
  
  -- Return NULL if no organization context is found
  RETURN NULL;
END;
$$ LANGUAGE plpgsql STABLE;

--
-- ORGANIZATIONS POLICIES
--

-- Admins can do everything with organizations
CREATE POLICY "Admin full access to organizations"
ON organizations FOR ALL
TO authenticated
USING (auth.is_admin())
WITH CHECK (auth.is_admin());

-- Public can read organization info for published content (via subdomain)
CREATE POLICY "Public can read organizations for published content"
ON organizations FOR SELECT
TO anon
USING (
  id = get_current_org_id()
);

--
-- ORG_CONTACTS POLICIES
--

-- Admins can manage all contacts
CREATE POLICY "Admin full access to org_contacts"
ON org_contacts FOR ALL
TO authenticated
USING (auth.is_admin())
WITH CHECK (auth.is_admin());

-- Public cannot access contacts
-- No additional policies needed

--
-- CAMPAIGNS POLICIES
--

-- Admins can manage all campaigns
CREATE POLICY "Admin full access to campaigns"
ON campaigns FOR ALL
TO authenticated
USING (auth.is_admin())
WITH CHECK (auth.is_admin());

-- Public can read published campaigns within campaign period
CREATE POLICY "Public can read published campaigns"
ON campaigns FOR SELECT
TO anon
USING (
  organization_id = get_current_org_id()
  AND status = 'published'
  AND (
    period IS NULL 
    OR now() <@ period
  )
);

-- Authenticated users can also read published campaigns
CREATE POLICY "Authenticated can read published campaigns"
ON campaigns FOR SELECT
TO authenticated
USING (
  organization_id = get_current_org_id()
  AND status = 'published'
  AND (
    period IS NULL 
    OR now() <@ period
  )
);

--
-- CHECKPOINTS POLICIES
--

-- Admins can manage all checkpoints
CREATE POLICY "Admin full access to checkpoints"
ON checkpoints FOR ALL
TO authenticated
USING (auth.is_admin())
WITH CHECK (auth.is_admin());

-- Public can read checkpoints for published campaigns
CREATE POLICY "Public can read checkpoints for published campaigns"
ON checkpoints FOR SELECT
TO anon
USING (
  EXISTS (
    SELECT 1 FROM campaigns c
    WHERE c.id = checkpoints.campaign_id
    AND c.organization_id = get_current_org_id()
    AND c.status = 'published'
    AND (c.period IS NULL OR now() <@ c.period)
  )
);

-- Authenticated users can also read checkpoints for published campaigns
CREATE POLICY "Authenticated can read checkpoints for published campaigns"
ON checkpoints FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM campaigns c
    WHERE c.id = checkpoints.campaign_id
    AND c.organization_id = get_current_org_id()
    AND c.status = 'published'
    AND (c.period IS NULL OR now() <@ c.period)
  )
);

--
-- COUPONS POLICIES
--

-- Admins can manage all coupons
CREATE POLICY "Admin full access to coupons"
ON coupons FOR ALL
TO authenticated
USING (auth.is_admin())
WITH CHECK (auth.is_admin());

-- Public can read coupons for published campaigns (for reward display)
CREATE POLICY "Public can read coupons for published campaigns"
ON coupons FOR SELECT
TO anon
USING (
  EXISTS (
    SELECT 1 FROM campaigns c
    WHERE c.id = coupons.campaign_id
    AND c.organization_id = get_current_org_id()
    AND c.status = 'published'
    AND (c.period IS NULL OR now() <@ c.period)
  )
);

--
-- ROULETTE POLICIES
--

-- Admins can manage all roulette sets and items
CREATE POLICY "Admin full access to roulette_sets"
ON roulette_sets FOR ALL
TO authenticated
USING (auth.is_admin())
WITH CHECK (auth.is_admin());

CREATE POLICY "Admin full access to roulette_items"
ON roulette_items FOR ALL
TO authenticated
USING (auth.is_admin())
WITH CHECK (auth.is_admin());

-- Public can read roulette data for published campaigns
CREATE POLICY "Public can read roulette_sets for published campaigns"
ON roulette_sets FOR SELECT
TO anon
USING (
  EXISTS (
    SELECT 1 FROM campaigns c
    WHERE c.id = roulette_sets.campaign_id
    AND c.organization_id = get_current_org_id()
    AND c.status = 'published'
    AND (c.period IS NULL OR now() <@ c.period)
  )
);

CREATE POLICY "Public can read roulette_items for published campaigns"
ON roulette_items FOR SELECT
TO anon
USING (
  EXISTS (
    SELECT 1 FROM roulette_sets rs
    JOIN campaigns c ON c.id = rs.campaign_id
    WHERE rs.id = roulette_items.set_id
    AND c.organization_id = get_current_org_id()
    AND c.status = 'published'
    AND (c.period IS NULL OR now() <@ c.period)
  )
);

--
-- PAGES POLICIES
--

-- Admins can manage all pages
CREATE POLICY "Admin full access to pages"
ON pages FOR ALL
TO authenticated
USING (auth.is_admin())
WITH CHECK (auth.is_admin());

-- Public can read published pages
CREATE POLICY "Public can read published pages"
ON pages FOR SELECT
TO anon
USING (
  organization_id = get_current_org_id()
  AND status = 'published'
);

--
-- USER DATA POLICIES (Stamps, Completions, Redemptions, Spins)
--

-- Stamp collections: Users can insert their own stamps, read their own data
CREATE POLICY "Users can manage their own stamp collections"
ON stamp_collections FOR ALL
TO anon
USING (
  anon_id = current_setting('app.current_anon_id', true)
  OR user_id::text = current_setting('app.current_user_id', true)
)
WITH CHECK (
  anon_id = current_setting('app.current_anon_id', true)
  OR user_id::text = current_setting('app.current_user_id', true)
);

-- Allow anonymous users to insert stamps for published campaigns
CREATE POLICY "Anonymous users can collect stamps for published campaigns"
ON stamp_collections FOR INSERT
TO anon
WITH CHECK (
  EXISTS (
    SELECT 1 FROM checkpoints cp
    JOIN campaigns c ON c.id = cp.campaign_id
    WHERE cp.id = stamp_collections.checkpoint_id
    AND c.organization_id = get_current_org_id()
    AND c.status = 'published'
    AND (c.period IS NULL OR now() <@ c.period)
  )
);

-- Allow anonymous users to read their own stamps for published campaigns
CREATE POLICY "Anonymous users can read their own stamps for published campaigns"
ON stamp_collections FOR SELECT
TO anon
USING (
  EXISTS (
    SELECT 1 FROM checkpoints cp
    JOIN campaigns c ON c.id = cp.campaign_id
    WHERE cp.id = stamp_collections.checkpoint_id
    AND c.organization_id = get_current_org_id()
    AND c.status = 'published'
    AND (c.period IS NULL OR now() <@ c.period)
  )
);

-- Authenticated users can manage their stamp collections
CREATE POLICY "Authenticated users can manage their own stamp collections"
ON stamp_collections FOR ALL
TO authenticated
USING (
  user_id = auth.uid()
  OR anon_id = current_setting('app.current_anon_id', true)
)
WITH CHECK (
  user_id = auth.uid()
  OR anon_id = current_setting('app.current_anon_id', true)
);

-- Campaign completions: Similar policies
CREATE POLICY "Users can manage their own campaign completions"
ON campaign_completions FOR ALL
TO anon
USING (
  anon_id = current_setting('app.current_anon_id', true)
  OR user_id::text = current_setting('app.current_user_id', true)
)
WITH CHECK (
  anon_id = current_setting('app.current_anon_id', true)
  OR user_id::text = current_setting('app.current_user_id', true)
);

CREATE POLICY "Authenticated users can manage their own campaign completions"
ON campaign_completions FOR ALL
TO authenticated
USING (
  user_id = auth.uid()
  OR anon_id = current_setting('app.current_anon_id', true)
)
WITH CHECK (
  user_id = auth.uid()
  OR anon_id = current_setting('app.current_anon_id', true)
);

-- Coupon redemptions: Users can read/insert their own redemptions
CREATE POLICY "Users can manage their own coupon redemptions"
ON coupon_redemptions FOR ALL
TO anon
USING (
  anon_id = current_setting('app.current_anon_id', true)
  OR user_id::text = current_setting('app.current_user_id', true)
)
WITH CHECK (
  anon_id = current_setting('app.current_anon_id', true)
  OR user_id::text = current_setting('app.current_user_id', true)
);

CREATE POLICY "Authenticated users can manage their own coupon redemptions"
ON coupon_redemptions FOR ALL
TO authenticated
USING (
  user_id = auth.uid()
  OR anon_id = current_setting('app.current_anon_id', true)
)
WITH CHECK (
  user_id = auth.uid()
  OR anon_id = current_setting('app.current_anon_id', true)
);

-- Roulette spins: Users can read/insert their own spins
CREATE POLICY "Users can manage their own roulette spins"
ON roulette_spins FOR ALL
TO anon
USING (
  anon_id = current_setting('app.current_anon_id', true)
  OR user_id::text = current_setting('app.current_user_id', true)
)
WITH CHECK (
  anon_id = current_setting('app.current_anon_id', true)
  OR user_id::text = current_setting('app.current_user_id', true)
);

CREATE POLICY "Authenticated users can manage their own roulette spins"
ON roulette_spins FOR ALL
TO authenticated
USING (
  user_id = auth.uid()
  OR anon_id = current_setting('app.current_anon_id', true)
)
WITH CHECK (
  user_id = auth.uid()
  OR anon_id = current_setting('app.current_anon_id', true)
);

--
-- PREVIEW LINKS POLICIES
--

-- Admins can manage all preview links
CREATE POLICY "Admin full access to preview_links"
ON preview_links FOR ALL
TO authenticated
USING (auth.is_admin())
WITH CHECK (auth.is_admin());

-- Public can read non-expired preview links (for preview functionality)
CREATE POLICY "Public can read valid preview links"
ON preview_links FOR SELECT
TO anon
USING (
  expire_at > now()
  AND token = current_setting('app.preview_token', true)
);

--
-- AUDIT LOGS POLICIES
--

-- Only admins can read audit logs
CREATE POLICY "Admin can read audit logs"
ON audit_logs FOR SELECT
TO authenticated
USING (auth.is_admin());

-- System can insert audit logs (service role bypass)
-- No RLS policy needed for INSERT as it will be done via service role

-- Comments on the RLS strategy
COMMENT ON FUNCTION auth.user_role() IS 'Helper function to get user role from JWT';
COMMENT ON FUNCTION auth.is_admin() IS 'Helper function to check admin role';
COMMENT ON FUNCTION get_current_org_id() IS 'Get organization ID from request context (set by middleware)';

-- Enable real-time for specific tables (if needed)
-- Note: Be careful with real-time and RLS performance
-- ALTER PUBLICATION supabase_realtime ADD TABLE stamp_collections;
-- ALTER PUBLICATION supabase_realtime ADD TABLE campaign_completions;

--
-- STORAGE BUCKET POLICIES
--

-- Create storage buckets for image uploads
INSERT INTO storage.buckets (id, name, public) VALUES 
  ('page-images', 'page-images', true),
  ('campaign-images', 'campaign-images', true),
  ('checkpoint-images', 'checkpoint-images', true),
  ('coupon-images', 'coupon-images', true),
  ('organization-images', 'organization-images', true)
ON CONFLICT (id) DO NOTHING;

-- Storage policies for page-images bucket
CREATE POLICY "Admin can upload page images" ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'page-images' AND
  auth.is_admin() AND
  (storage.foldername(name))[1] = get_current_org_id()::text
);

CREATE POLICY "Admin can update page images" ON storage.objects
FOR UPDATE TO authenticated
USING (
  bucket_id = 'page-images' AND
  auth.is_admin() AND
  (storage.foldername(name))[1] = get_current_org_id()::text
);

CREATE POLICY "Admin can delete page images" ON storage.objects
FOR DELETE TO authenticated
USING (
  bucket_id = 'page-images' AND
  auth.is_admin() AND
  (storage.foldername(name))[1] = get_current_org_id()::text
);

CREATE POLICY "Public can view page images" ON storage.objects
FOR SELECT TO anon, authenticated
USING (bucket_id = 'page-images');

-- Storage policies for campaign-images bucket
CREATE POLICY "Admin can upload campaign images" ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'campaign-images' AND
  auth.is_admin() AND
  (storage.foldername(name))[1] = get_current_org_id()::text
);

CREATE POLICY "Admin can update campaign images" ON storage.objects
FOR UPDATE TO authenticated
USING (
  bucket_id = 'campaign-images' AND
  auth.is_admin() AND
  (storage.foldername(name))[1] = get_current_org_id()::text
);

CREATE POLICY "Admin can delete campaign images" ON storage.objects
FOR DELETE TO authenticated
USING (
  bucket_id = 'campaign-images' AND
  auth.is_admin() AND
  (storage.foldername(name))[1] = get_current_org_id()::text
);

CREATE POLICY "Public can view campaign images" ON storage.objects
FOR SELECT TO anon, authenticated
USING (bucket_id = 'campaign-images');

-- Storage policies for checkpoint-images bucket
CREATE POLICY "Admin can upload checkpoint images" ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'checkpoint-images' AND
  auth.is_admin() AND
  (storage.foldername(name))[1] = get_current_org_id()::text
);

CREATE POLICY "Admin can update checkpoint images" ON storage.objects
FOR UPDATE TO authenticated
USING (
  bucket_id = 'checkpoint-images' AND
  auth.is_admin() AND
  (storage.foldername(name))[1] = get_current_org_id()::text
);

CREATE POLICY "Admin can delete checkpoint images" ON storage.objects
FOR DELETE TO authenticated
USING (
  bucket_id = 'checkpoint-images' AND
  auth.is_admin() AND
  (storage.foldername(name))[1] = get_current_org_id()::text
);

CREATE POLICY "Public can view checkpoint images" ON storage.objects
FOR SELECT TO anon, authenticated
USING (bucket_id = 'checkpoint-images');

-- Storage policies for coupon-images bucket
CREATE POLICY "Admin can upload coupon images" ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'coupon-images' AND
  auth.is_admin() AND
  (storage.foldername(name))[1] = get_current_org_id()::text
);

CREATE POLICY "Admin can update coupon images" ON storage.objects
FOR UPDATE TO authenticated
USING (
  bucket_id = 'coupon-images' AND
  auth.is_admin() AND
  (storage.foldername(name))[1] = get_current_org_id()::text
);

CREATE POLICY "Admin can delete coupon images" ON storage.objects
FOR DELETE TO authenticated
USING (
  bucket_id = 'coupon-images' AND
  auth.is_admin() AND
  (storage.foldername(name))[1] = get_current_org_id()::text
);

CREATE POLICY "Public can view coupon images" ON storage.objects
FOR SELECT TO anon, authenticated
USING (bucket_id = 'coupon-images');

-- Storage policies for organization-images bucket
CREATE POLICY "Admin can upload organization images" ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'organization-images' AND
  auth.is_admin() AND
  (storage.foldername(name))[1] = get_current_org_id()::text
);

CREATE POLICY "Admin can update organization images" ON storage.objects
FOR UPDATE TO authenticated
USING (
  bucket_id = 'organization-images' AND
  auth.is_admin() AND
  (storage.foldername(name))[1] = get_current_org_id()::text
);

CREATE POLICY "Admin can delete organization images" ON storage.objects
FOR DELETE TO authenticated
USING (
  bucket_id = 'organization-images' AND
  auth.is_admin() AND
  (storage.foldername(name))[1] = get_current_org_id()::text
);

CREATE POLICY "Public can view organization images" ON storage.objects
FOR SELECT TO anon, authenticated
USING (bucket_id = 'organization-images');