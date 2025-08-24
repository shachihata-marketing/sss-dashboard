-- Health Checks Table
CREATE TABLE IF NOT EXISTS health_checks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  url TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('HEALTHY', 'WARNING', 'CRITICAL', 'UNKNOWN')),
  checks JSONB NOT NULL DEFAULT '{}',
  overall_score INTEGER DEFAULT 0 CHECK (overall_score >= 0 AND overall_score <= 100),
  checked_at TIMESTAMPTZ DEFAULT now(),
  next_check_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  
  -- Ensure one health check record per campaign
  UNIQUE(campaign_id)
);

-- Indexes for better performance
CREATE INDEX IF NOT EXISTS idx_health_checks_campaign ON health_checks(campaign_id);
CREATE INDEX IF NOT EXISTS idx_health_checks_status ON health_checks(status);
CREATE INDEX IF NOT EXISTS idx_health_checks_checked_at ON health_checks(checked_at DESC);
CREATE INDEX IF NOT EXISTS idx_health_checks_next_check ON health_checks(next_check_at) WHERE next_check_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_health_checks_score ON health_checks(overall_score);

-- Row Level Security (RLS) policy
ALTER TABLE health_checks ENABLE ROW LEVEL SECURITY;

-- RLS policy for health_checks - accessible by organization members
CREATE POLICY "health_checks_org_access" ON health_checks
  FOR ALL USING (
    campaign_id IN (
      SELECT id FROM campaigns 
      WHERE organization_id IN (
        SELECT id FROM organizations 
        WHERE id = (
          SELECT organization_id FROM campaigns WHERE id = campaign_id
        )
      )
    )
  );

-- Grant necessary permissions
GRANT ALL ON health_checks TO authenticated;

-- Update trigger for updated_at
CREATE TRIGGER update_health_checks_updated_at 
  BEFORE UPDATE ON health_checks 
  FOR EACH ROW 
  EXECUTE FUNCTION update_updated_at_column();

-- Function to clean up old health check records
CREATE OR REPLACE FUNCTION cleanup_old_health_checks()
RETURNS INTEGER AS $$
DECLARE
  deleted_count INTEGER;
BEGIN
  -- Delete health check records older than 90 days
  DELETE FROM health_checks 
  WHERE checked_at < now() - INTERVAL '90 days';
  
  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  
  RETURN deleted_count;
END;
$$ LANGUAGE plpgsql;

-- Function to get health check statistics for organization
CREATE OR REPLACE FUNCTION get_health_check_stats(org_id UUID)
RETURNS TABLE(
  total_campaigns INTEGER,
  healthy INTEGER,
  warning INTEGER,
  critical INTEGER,
  unknown INTEGER,
  avg_score NUMERIC,
  last_check TIMESTAMPTZ
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    COUNT(*)::INTEGER as total_campaigns,
    COUNT(CASE WHEN hc.status = 'HEALTHY' THEN 1 END)::INTEGER as healthy,
    COUNT(CASE WHEN hc.status = 'WARNING' THEN 1 END)::INTEGER as warning,
    COUNT(CASE WHEN hc.status = 'CRITICAL' THEN 1 END)::INTEGER as critical,
    COUNT(CASE WHEN hc.status = 'UNKNOWN' THEN 1 END)::INTEGER as unknown,
    ROUND(AVG(hc.overall_score), 1) as avg_score,
    MAX(hc.checked_at) as last_check
  FROM health_checks hc
  INNER JOIN campaigns c ON c.id = hc.campaign_id
  WHERE c.organization_id = org_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permission on the function
GRANT EXECUTE ON FUNCTION get_health_check_stats(UUID) TO authenticated;

-- Function to mark campaigns needing health checks
CREATE OR REPLACE FUNCTION get_campaigns_needing_health_check()
RETURNS TABLE(
  campaign_id UUID,
  campaign_title TEXT,
  fp_db_url TEXT,
  organization_id UUID
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    c.id as campaign_id,
    c.title as campaign_title,
    c.fp_db_url,
    c.organization_id
  FROM campaigns c
  LEFT JOIN health_checks hc ON c.id = hc.campaign_id
  WHERE 
    c.fp_db_url IS NOT NULL 
    AND c.status = 'published'
    AND (
      hc.campaign_id IS NULL 
      OR hc.next_check_at < now()
      OR hc.checked_at < now() - INTERVAL '24 hours'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permission on the function
GRANT EXECUTE ON FUNCTION get_campaigns_needing_health_check() TO authenticated;