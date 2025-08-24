# Deployment and Operations Guide

## Marketing CMS Builder - Production Operations

### Table of Contents
1. [Production Deployment](#production-deployment)
2. [Environment Management](#environment-management)
3. [Database Operations](#database-operations)
4. [Monitoring Setup](#monitoring-setup)
5. [Scheduled Tasks](#scheduled-tasks)
6. [Security Operations](#security-operations)
7. [Troubleshooting](#troubleshooting)

---

## Production Deployment

### Initial Production Setup

#### 1. Supabase Project Setup
```bash
# Create new Supabase project
supabase projects create marketing-cms-prod --region us-east-1

# Initialize local project
supabase init

# Link to remote project
supabase link --project-ref YOUR_PROD_PROJECT_REF

# Deploy database schema
supabase db push

# Set up RLS policies
supabase db reset
```

#### 2. Environment Variables (Vercel)
```bash
# Set production environment variables
vercel env add NEXT_PUBLIC_SUPABASE_URL production
vercel env add SUPABASE_SERVICE_ROLE_KEY production
vercel env add NEXT_PUBLIC_APP_URL production
vercel env add NODE_ENV production
```

#### 3. Initial Data Setup
```sql
-- Create default system data
INSERT INTO organizations (id, name, subdomain, created_at) VALUES
  ('00000000-0000-0000-0000-000000000001', 'System Admin', 'admin', now());

-- Create notification rules templates
INSERT INTO notification_rules (organization_id, type, enabled, conditions, channels) VALUES
  ('00000000-0000-0000-0000-000000000001', 'INVENTORY_LOW', true, '{"percentage_threshold": 20}', ARRAY['DASHBOARD']),
  ('00000000-0000-0000-0000-000000000001', 'CAMPAIGN_EXPIRING', true, '{"days_before": 7}', ARRAY['DASHBOARD']);
```

### Deployment Process

#### 1. Pre-deployment Checklist
- [ ] All tests passing
- [ ] Database migrations ready
- [ ] Environment variables configured
- [ ] Backup taken
- [ ] Rollback plan prepared

#### 2. Deployment Steps
```bash
# 1. Deploy database changes
supabase db push

# 2. Deploy application
vercel --prod

# 3. Run post-deployment verification
curl -f https://your-production-url.com/api/health

# 4. Run smoke tests
npm run test:smoke
```

#### 3. Post-deployment Verification
```bash
#!/bin/bash
# Post-deployment health check

echo "Verifying deployment..."

# Check application health
HEALTH_STATUS=$(curl -s https://your-app.com/api/health | jq -r '.status')
if [ "$HEALTH_STATUS" != "HEALTHY" ]; then
  echo "ERROR: Application health check failed"
  exit 1
fi

# Check database connectivity
if ! curl -f https://your-app.com/api/admin/organizations > /dev/null 2>&1; then
  echo "ERROR: Database connectivity check failed"
  exit 1
fi

# Check file upload functionality
# (Add specific checks for your application)

echo "Deployment verification completed successfully"
```

---

## Environment Management

### Environment Configuration

#### Development Environment
```env
# .env.local (development)
NEXT_PUBLIC_SUPABASE_URL=https://your-dev-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-dev-service-role-key
NEXT_PUBLIC_APP_URL=http://localhost:3000
NODE_ENV=development
```

#### Staging Environment
```env
# Vercel environment variables (staging)
NEXT_PUBLIC_SUPABASE_URL=https://your-staging-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-staging-service-role-key
NEXT_PUBLIC_APP_URL=https://staging.your-app.com
NODE_ENV=staging
```

#### Production Environment
```env
# Vercel environment variables (production)
NEXT_PUBLIC_SUPABASE_URL=https://your-prod-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-prod-service-role-key
NEXT_PUBLIC_APP_URL=https://your-app.com
NODE_ENV=production
```

### Environment Promotion

#### Staging to Production Data Sync
```bash
#!/bin/bash
# Sync selected data from staging to production

# Export staging data (specific tables only)
pg_dump \
  --host=db.staging-ref.supabase.co \
  --port=5432 \
  --username=postgres \
  --table=organizations \
  --table=notification_rules \
  --data-only \
  --inserts \
  --file=staging_data.sql

# Import to production (with caution)
# psql --host=db.prod-ref.supabase.co ... --file=staging_data.sql
```

---

## Database Operations

### Database Maintenance

#### Daily Maintenance Script
```bash
#!/bin/bash
# Daily database maintenance

echo "Starting daily database maintenance..."

# 1. Update table statistics
psql --host=db.YOUR_PROJECT_REF.supabase.co \
     --port=5432 \
     --username=postgres \
     --dbname=postgres \
     -c "ANALYZE;"

# 2. Clean up old audit logs (older than 90 days)
psql --host=db.YOUR_PROJECT_REF.supabase.co \
     --port=5432 \
     --username=postgres \
     --dbname=postgres \
     -c "DELETE FROM audit_logs WHERE created_at < now() - INTERVAL '90 days';"

# 3. Clean up old health checks
psql --host=db.YOUR_PROJECT_REF.supabase.co \
     --port=5432 \
     --username=postgres \
     --dbname=postgres \
     -c "SELECT cleanup_old_health_checks();"

# 4. Clean up dismissed notifications (older than 30 days)
psql --host=db.YOUR_PROJECT_REF.supabase.co \
     --port=5432 \
     --username=postgres \
     --dbname=postgres \
     -c "DELETE FROM notification_alerts WHERE status = 'DISMISSED' AND dismissed_at < now() - INTERVAL '30 days';"

echo "Daily maintenance completed"
```

#### Database Performance Monitoring
```sql
-- Check table sizes
SELECT 
  schemaname,
  tablename,
  pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) AS size
FROM pg_tables 
WHERE schemaname = 'public'
ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC;

-- Check slow queries
SELECT 
  query,
  calls,
  total_time,
  mean_time,
  rows
FROM pg_stat_statements 
ORDER BY mean_time DESC 
LIMIT 10;

-- Check index usage
SELECT 
  schemaname,
  tablename,
  indexname,
  idx_scan,
  idx_tup_read,
  idx_tup_fetch
FROM pg_stat_user_indexes 
ORDER BY idx_scan DESC;
```

### Migration Scripts

#### Database Migration Template
```sql
-- Migration: Add new feature
-- Date: 2024-01-15
-- Author: Dev Team

BEGIN;

-- Add new table
CREATE TABLE IF NOT EXISTS new_feature (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  config JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Add indexes
CREATE INDEX IF NOT EXISTS idx_new_feature_org ON new_feature(organization_id);

-- Enable RLS
ALTER TABLE new_feature ENABLE ROW LEVEL SECURITY;

-- Add RLS policy
CREATE POLICY "new_feature_org_access" ON new_feature
  FOR ALL USING (
    organization_id IN (
      SELECT id FROM organizations 
      WHERE id = organization_id
    )
  );

-- Grant permissions
GRANT ALL ON new_feature TO authenticated;

-- Update existing data (if needed)
-- UPDATE campaigns SET new_field = 'default_value' WHERE new_field IS NULL;

COMMIT;
```

---

## Monitoring Setup

### Application Monitoring

#### Health Check Endpoint Monitoring
```bash
#!/bin/bash
# Monitor application health

ENDPOINTS=(
  "https://your-app.com/api/health"
  "https://your-app.com/api/admin/organizations"
)

for endpoint in "${ENDPOINTS[@]}"; do
  response=$(curl -s -w "%{http_code}" -o /dev/null "$endpoint")
  
  if [ "$response" != "200" ]; then
    echo "ALERT: $endpoint returned $response"
    # Send alert to monitoring system
  else
    echo "OK: $endpoint"
  fi
done
```

#### Supabase Monitoring
```javascript
// Monitor Supabase connection and performance
const { createClient } = require('@supabase/supabase-js');

async function monitorSupabase() {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
  );

  try {
    // Test database connection
    const start = Date.now();
    const { data, error } = await supabase
      .from('organizations')
      .select('count', { count: 'exact', head: true });

    const responseTime = Date.now() - start;

    if (error) {
      console.error('Database error:', error);
      return { status: 'ERROR', error: error.message };
    }

    return {
      status: 'OK',
      response_time: responseTime,
      record_count: data?.length || 0
    };

  } catch (error) {
    console.error('Monitoring error:', error);
    return { status: 'ERROR', error: error.message };
  }
}

// Run monitoring
monitorSupabase().then(result => {
  console.log('Supabase monitoring result:', result);
});
```

---

## Scheduled Tasks

### Cron Jobs Setup

#### System Cron Jobs
```bash
# /etc/crontab

# Daily backup (2 AM)
0 2 * * * root /opt/backup-scripts/backup_database.sh >> /var/log/backup.log 2>&1

# Health checks (every 15 minutes)
*/15 * * * * root /opt/monitoring/health_check.sh >> /var/log/monitoring.log 2>&1

# Notification cycle (every hour)
0 * * * * root /opt/scripts/run_notifications.sh >> /var/log/notifications.log 2>&1

# Daily maintenance (3 AM)
0 3 * * * root /opt/scripts/daily_maintenance.sh >> /var/log/maintenance.log 2>&1

# Weekly backup validation (Sunday 1 AM)
0 1 * * 0 root /opt/backup-scripts/validate_backups.sh >> /var/log/backup.log 2>&1
```

#### Notification Cycle Script
```bash
#!/bin/bash
# Run notification cycle for all organizations

echo "Starting notification cycle..."

# Get all organization IDs
ORG_IDS=$(psql --host=db.YOUR_PROJECT_REF.supabase.co \
               --port=5432 \
               --username=postgres \
               --dbname=postgres \
               --tuples-only \
               -c "SELECT id FROM organizations;")

# Run notification cycle for each organization
for org_id in $ORG_IDS; do
  echo "Processing notifications for organization: $org_id"
  
  # Call the notification API
  curl -X POST https://your-app.com/api/admin/notifications \
    -H "Content-Type: application/json" \
    -d "{\"organization_id\": \"$org_id\", \"action\": \"run_cycle\"}"
done

echo "Notification cycle completed"
```

---

## Security Operations

### Security Monitoring

#### Audit Log Analysis
```sql
-- Check for suspicious activities
SELECT 
  action,
  COUNT(*) as count,
  COUNT(DISTINCT user_id) as unique_users
FROM audit_logs 
WHERE created_at > now() - INTERVAL '24 hours'
GROUP BY action
ORDER BY count DESC;

-- Check for failed login attempts
SELECT 
  user_id,
  COUNT(*) as failed_attempts,
  MAX(created_at) as last_attempt
FROM audit_logs 
WHERE action = 'AUTH_FAILED' 
  AND created_at > now() - INTERVAL '1 hour'
GROUP BY user_id
HAVING COUNT(*) > 5;
```

#### Security Headers Check
```bash
#!/bin/bash
# Check security headers

URL="https://your-app.com"

echo "Checking security headers for $URL"

# Check CSP header
CSP=$(curl -s -I "$URL" | grep -i content-security-policy)
if [ -n "$CSP" ]; then
  echo "✓ CSP header present: $CSP"
else
  echo "✗ CSP header missing"
fi

# Check other security headers
HEADERS=(
  "strict-transport-security"
  "x-frame-options"
  "x-content-type-options"
  "referrer-policy"
)

for header in "${HEADERS[@]}"; do
  if curl -s -I "$URL" | grep -i "$header" > /dev/null; then
    echo "✓ $header header present"
  else
    echo "✗ $header header missing"
  fi
done
```

### Access Control Audit
```sql
-- Review RLS policies
SELECT 
  schemaname,
  tablename,
  policyname,
  cmd,
  qual
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, policyname;

-- Check user permissions
SELECT 
  r.rolname as role_name,
  r.rolsuper as is_superuser,
  r.rolcreaterole as can_create_roles,
  r.rolcreatedb as can_create_db
FROM pg_roles r
WHERE r.rolcanlogin = true;
```

---

## Troubleshooting

### Common Issues

#### Database Connection Issues
```bash
# Test database connectivity
psql --host=db.YOUR_PROJECT_REF.supabase.co \
     --port=5432 \
     --username=postgres \
     --dbname=postgres \
     -c "SELECT version();"

# Check connection pool status
psql --host=db.YOUR_PROJECT_REF.supabase.co \
     --port=5432 \
     --username=postgres \
     --dbname=postgres \
     -c "SELECT * FROM pg_stat_activity WHERE state = 'active';"
```

#### Application Performance Issues
```javascript
// Check API response times
const checkApiPerformance = async () => {
  const endpoints = [
    '/api/admin/organizations',
    '/api/admin/campaigns',
    '/api/health'
  ];

  for (const endpoint of endpoints) {
    const start = Date.now();
    try {
      const response = await fetch(`https://your-app.com${endpoint}`);
      const duration = Date.now() - start;
      
      console.log(`${endpoint}: ${response.status} (${duration}ms)`);
      
      if (duration > 5000) {
        console.warn(`SLOW RESPONSE: ${endpoint} took ${duration}ms`);
      }
    } catch (error) {
      console.error(`ERROR: ${endpoint} failed:`, error.message);
    }
  }
};
```

#### Storage Issues
```bash
# Check storage usage
supabase storage ls --project-ref YOUR_PROJECT_REF

# Test file upload
curl -X POST https://YOUR_PROJECT_REF.supabase.co/storage/v1/object/test-bucket/test.txt \
  -H "Authorization: Bearer YOUR_SERVICE_ROLE_KEY" \
  -H "Content-Type: text/plain" \
  -d "test content"
```

### Log Analysis

#### Application Logs (Vercel)
```bash
# View recent logs
vercel logs your-deployment-url.vercel.app

# Filter logs
vercel logs your-deployment-url.vercel.app --since 1h
vercel logs your-deployment-url.vercel.app --follow
```

#### Database Logs (Supabase)
```sql
-- Check recent errors
SELECT 
  log_time,
  message
FROM pg_log 
WHERE log_time > now() - INTERVAL '1 hour'
  AND log_level = 'ERROR'
ORDER BY log_time DESC;
```

### Performance Optimization

#### Database Query Optimization
```sql
-- Find slow queries
SELECT 
  query,
  calls,
  total_time / calls as avg_time,
  rows / calls as avg_rows
FROM pg_stat_statements 
WHERE calls > 100
ORDER BY avg_time DESC
LIMIT 10;

-- Check missing indexes
SELECT 
  schemaname,
  tablename,
  seq_scan,
  seq_tup_read,
  idx_scan,
  idx_tup_fetch
FROM pg_stat_user_tables
WHERE seq_scan > idx_scan
  AND seq_tup_read > 10000;
```

#### Application Performance
```javascript
// Monitor memory usage
const monitorMemory = () => {
  const usage = process.memoryUsage();
  
  console.log({
    rss: Math.round(usage.rss / 1024 / 1024) + ' MB',
    heapTotal: Math.round(usage.heapTotal / 1024 / 1024) + ' MB',
    heapUsed: Math.round(usage.heapUsed / 1024 / 1024) + ' MB',
    external: Math.round(usage.external / 1024 / 1024) + ' MB'
  });
};

// Run every 30 seconds
setInterval(monitorMemory, 30000);
```

---

*Last Updated: December 2024*
*Version: 1.0*
*Review Schedule: Monthly*