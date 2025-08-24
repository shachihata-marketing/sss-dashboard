-- Notification Rules Table
CREATE TABLE IF NOT EXISTS notification_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('INVENTORY_LOW', 'INVENTORY_EMPTY', 'CAMPAIGN_EXPIRING', 'CAMPAIGN_EXPIRED')),
  enabled BOOLEAN DEFAULT true,
  conditions JSONB NOT NULL DEFAULT '{}',
  channels TEXT[] NOT NULL DEFAULT ARRAY['DASHBOARD'],
  recipients TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  
  -- Ensure one rule per type per organization
  UNIQUE(organization_id, type)
);

-- Notification Alerts Table
CREATE TABLE IF NOT EXISTS notification_alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  rule_id UUID REFERENCES notification_rules(id) ON DELETE SET NULL,
  type TEXT NOT NULL CHECK (type IN ('INVENTORY_LOW', 'INVENTORY_EMPTY', 'CAMPAIGN_EXPIRING', 'CAMPAIGN_EXPIRED')),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
  entity_type TEXT NOT NULL CHECK (entity_type IN ('campaign', 'coupon', 'roulette_item')),
  entity_id UUID NOT NULL,
  entity_name TEXT NOT NULL,
  data JSONB DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'SENT', 'FAILED', 'DISMISSED')),
  triggered_at TIMESTAMPTZ DEFAULT now(),
  sent_at TIMESTAMPTZ,
  dismissed_at TIMESTAMPTZ
);

-- Indexes for better performance
CREATE INDEX IF NOT EXISTS idx_notification_rules_org_type ON notification_rules(organization_id, type);
CREATE INDEX IF NOT EXISTS idx_notification_rules_enabled ON notification_rules(enabled) WHERE enabled = true;

CREATE INDEX IF NOT EXISTS idx_notification_alerts_org_status ON notification_alerts(organization_id, status);
CREATE INDEX IF NOT EXISTS idx_notification_alerts_triggered ON notification_alerts(triggered_at DESC);
CREATE INDEX IF NOT EXISTS idx_notification_alerts_entity ON notification_alerts(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_notification_alerts_type ON notification_alerts(type);

-- Row Level Security (RLS) policies
ALTER TABLE notification_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_alerts ENABLE ROW LEVEL SECURITY;

-- RLS policies for notification_rules
CREATE POLICY "notification_rules_org_access" ON notification_rules
  FOR ALL USING (
    organization_id IN (
      SELECT id FROM organizations 
      WHERE id = organization_id
    )
  );

-- RLS policies for notification_alerts  
CREATE POLICY "notification_alerts_org_access" ON notification_alerts
  FOR ALL USING (
    organization_id IN (
      SELECT id FROM organizations 
      WHERE id = organization_id
    )
  );

-- Grant necessary permissions
GRANT ALL ON notification_rules TO authenticated;
GRANT ALL ON notification_alerts TO authenticated;

-- Update triggers for updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_notification_rules_updated_at 
  BEFORE UPDATE ON notification_rules 
  FOR EACH ROW 
  EXECUTE FUNCTION update_updated_at_column();

-- Sample notification rules for testing
INSERT INTO notification_rules (organization_id, type, enabled, conditions, channels, recipients)
SELECT 
  id as organization_id,
  'INVENTORY_LOW' as type,
  true as enabled,
  '{"percentage_threshold": 20}' as conditions,
  ARRAY['DASHBOARD', 'EMAIL'] as channels,
  ARRAY['admin@example.com'] as recipients
FROM organizations
ON CONFLICT (organization_id, type) DO NOTHING;

INSERT INTO notification_rules (organization_id, type, enabled, conditions, channels, recipients)
SELECT 
  id as organization_id,
  'CAMPAIGN_EXPIRING' as type,
  true as enabled,
  '{"days_before": 7}' as conditions,
  ARRAY['DASHBOARD', 'EMAIL'] as channels,
  ARRAY['admin@example.com'] as recipients
FROM organizations
ON CONFLICT (organization_id, type) DO NOTHING;