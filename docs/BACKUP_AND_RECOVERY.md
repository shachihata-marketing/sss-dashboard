# Backup and Recovery Procedures

## Marketing CMS Builder System - Disaster Recovery Guide

### Table of Contents
1. [Overview](#overview)
2. [Backup Strategy](#backup-strategy)
3. [Database Backup Procedures](#database-backup-procedures)
4. [File Storage Backup](#file-storage-backup)
5. [Application Backup](#application-backup)
6. [Recovery Procedures](#recovery-procedures)
7. [Testing & Validation](#testing--validation)
8. [Monitoring & Alerting](#monitoring--alerting)
9. [Emergency Contacts](#emergency-contacts)
10. [Appendices](#appendices)

---

## Overview

The Marketing CMS Builder is a multi-tenant SaaS platform built on:
- **Database**: Supabase (PostgreSQL)
- **File Storage**: Supabase Storage
- **Application**: Next.js 15.5.0 deployed on Vercel
- **External Dependencies**: EFP2Kit WebSDK, Third-party APIs

### Recovery Time Objectives (RTO)
- **Critical Systems**: 2 hours
- **Standard Systems**: 8 hours
- **Non-critical Systems**: 24 hours

### Recovery Point Objectives (RPO)
- **Database**: 15 minutes (transaction log backup)
- **File Storage**: 1 hour (incremental backup)
- **Configuration**: 24 hours

---

## Backup Strategy

### Backup Schedule
```
├── Real-time
│   ├── Database transaction logs (Supabase automatic)
│   └── File uploads (immediate replication)
├── Every 15 minutes
│   ├── Database incremental backup
│   └── Critical configuration changes
├── Hourly
│   ├── File storage incremental backup
│   └── Application logs
├── Daily (2:00 AM UTC)
│   ├── Full database backup
│   ├── Full file storage backup
│   ├── Configuration backup
│   └── Application code backup
├── Weekly (Sunday 1:00 AM UTC)
│   ├── Full system backup verification
│   └── Backup integrity testing
└── Monthly
    ├── Archive old backups
    └── Disaster recovery testing
```

### Backup Retention Policy
- **Hourly backups**: 7 days
- **Daily backups**: 30 days
- **Weekly backups**: 3 months
- **Monthly backups**: 1 year
- **Annual backups**: 7 years (compliance)

---

## Database Backup Procedures

### Supabase Database Backup

#### Automatic Backups (Supabase Managed)
```bash
# Supabase provides automatic backups:
# - Continuous backup of transaction logs
# - Daily full backups retained for 7 days
# - Point-in-time recovery available

# Verify backup status via Supabase CLI
supabase db backup list --project-ref YOUR_PROJECT_REF
```

#### Manual Database Backup
```bash
#!/bin/bash
# Manual database backup script

# Set variables
BACKUP_DIR="/var/backups/database"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
DB_NAME="postgres"
BACKUP_FILE="db_backup_${TIMESTAMP}.sql"

# Create backup directory
mkdir -p $BACKUP_DIR

# Create database backup
pg_dump \
  --host=db.YOUR_PROJECT_REF.supabase.co \
  --port=5432 \
  --username=postgres \
  --dbname=$DB_NAME \
  --verbose \
  --clean \
  --no-owner \
  --no-privileges \
  --format=custom \
  --file=$BACKUP_DIR/$BACKUP_FILE

# Compress backup
gzip $BACKUP_DIR/$BACKUP_FILE

# Upload to secure storage
aws s3 cp $BACKUP_DIR/${BACKUP_FILE}.gz s3://your-backup-bucket/database/

# Clean up local files older than 7 days
find $BACKUP_DIR -name "*.gz" -mtime +7 -delete

echo "Database backup completed: ${BACKUP_FILE}.gz"
```

#### Schema-Only Backup
```bash
#!/bin/bash
# Backup database schema only

pg_dump \
  --host=db.YOUR_PROJECT_REF.supabase.co \
  --port=5432 \
  --username=postgres \
  --dbname=postgres \
  --schema-only \
  --verbose \
  --clean \
  --no-owner \
  --no-privileges \
  --file=schema_backup_$(date +"%Y%m%d").sql
```

#### Organization-Specific Backup
```sql
-- Create organization-specific backup
-- This script exports data for a specific organization

-- Export organization data
COPY (
  SELECT * FROM organizations WHERE id = 'ORGANIZATION_ID'
) TO '/tmp/org_backup.csv' WITH CSV HEADER;

-- Export campaigns
COPY (
  SELECT * FROM campaigns WHERE organization_id = 'ORGANIZATION_ID'
) TO '/tmp/campaigns_backup.csv' WITH CSV HEADER;

-- Export all related data...
-- (checkpoints, pages, coupons, roulette_sets, etc.)
```

---

## File Storage Backup

### Supabase Storage Backup

#### Manual Storage Backup Script
```bash
#!/bin/bash
# Backup Supabase Storage buckets

BACKUP_DIR="/var/backups/storage"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
PROJECT_REF="YOUR_PROJECT_REF"
SUPABASE_URL="https://${PROJECT_REF}.supabase.co"

# Create backup directory
mkdir -p $BACKUP_DIR/$TIMESTAMP

# List all buckets
BUCKETS=$(supabase storage ls --project-ref $PROJECT_REF)

# Backup each bucket
for BUCKET in $BUCKETS; do
  echo "Backing up bucket: $BUCKET"
  
  # Create bucket directory
  mkdir -p $BACKUP_DIR/$TIMESTAMP/$BUCKET
  
  # Download all files from bucket
  supabase storage download \
    --project-ref $PROJECT_REF \
    --bucket $BUCKET \
    --recursive \
    --destination $BACKUP_DIR/$TIMESTAMP/$BUCKET/
done

# Create archive
tar -czf $BACKUP_DIR/storage_backup_$TIMESTAMP.tar.gz -C $BACKUP_DIR $TIMESTAMP

# Upload to external storage
aws s3 cp $BACKUP_DIR/storage_backup_$TIMESTAMP.tar.gz s3://your-backup-bucket/storage/

# Clean up
rm -rf $BACKUP_DIR/$TIMESTAMP
find $BACKUP_DIR -name "*.tar.gz" -mtime +30 -delete

echo "Storage backup completed: storage_backup_$TIMESTAMP.tar.gz"
```

#### Organization Storage Backup
```bash
#!/bin/bash
# Backup storage for specific organization

ORG_ID="$1"
BACKUP_DIR="/var/backups/storage/organizations"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")

if [ -z "$ORG_ID" ]; then
  echo "Usage: $0 <organization_id>"
  exit 1
fi

# Create organization backup directory
mkdir -p $BACKUP_DIR/$ORG_ID/$TIMESTAMP

# Backup organization files
# - Campaign assets (hero images, etc.)
# - Checkpoint images
# - Organization logos
# - Page builder content images

echo "Backing up organization $ORG_ID storage..."

# Download organization-specific files
supabase storage download \
  --project-ref YOUR_PROJECT_REF \
  --bucket campaign-assets \
  --prefix "organizations/$ORG_ID/" \
  --recursive \
  --destination $BACKUP_DIR/$ORG_ID/$TIMESTAMP/

# Create archive
tar -czf $BACKUP_DIR/$ORG_ID/org_${ORG_ID}_storage_$TIMESTAMP.tar.gz \
  -C $BACKUP_DIR/$ORG_ID $TIMESTAMP

# Clean up temporary files
rm -rf $BACKUP_DIR/$ORG_ID/$TIMESTAMP

echo "Organization storage backup completed"
```

---

## Application Backup

### Source Code Backup
```bash
#!/bin/bash
# Application source code backup

BACKUP_DIR="/var/backups/application"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
REPO_URL="https://github.com/your-org/marketing-cms-builder.git"

# Clone latest code
git clone $REPO_URL $BACKUP_DIR/source_$TIMESTAMP

# Create archive
tar -czf $BACKUP_DIR/source_backup_$TIMESTAMP.tar.gz \
  -C $BACKUP_DIR source_$TIMESTAMP

# Upload to storage
aws s3 cp $BACKUP_DIR/source_backup_$TIMESTAMP.tar.gz \
  s3://your-backup-bucket/application/

# Clean up
rm -rf $BACKUP_DIR/source_$TIMESTAMP
find $BACKUP_DIR -name "*.tar.gz" -mtime +90 -delete
```

### Environment Configuration Backup
```bash
#!/bin/bash
# Backup environment configuration

BACKUP_DIR="/var/backups/config"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")

# Create config backup
cat > $BACKUP_DIR/env_backup_$TIMESTAMP.txt << EOF
# Environment Configuration Backup
# Generated: $(date)

# Supabase Configuration
NEXT_PUBLIC_SUPABASE_URL=$NEXT_PUBLIC_SUPABASE_URL
SUPABASE_SERVICE_ROLE_KEY=***MASKED***

# Application Configuration
NEXT_PUBLIC_APP_URL=$NEXT_PUBLIC_APP_URL
NODE_ENV=$NODE_ENV

# Third-party Services
# (Add other service configurations)

EOF

# Encrypt backup
gpg --cipher-algo AES256 --compress-algo 1 --s2k-mode 3 \
  --s2k-digest-algo SHA512 --s2k-count 65536 --symmetric \
  --output $BACKUP_DIR/env_backup_${TIMESTAMP}.txt.gpg \
  $BACKUP_DIR/env_backup_$TIMESTAMP.txt

# Remove unencrypted file
rm $BACKUP_DIR/env_backup_$TIMESTAMP.txt

# Upload encrypted backup
aws s3 cp $BACKUP_DIR/env_backup_${TIMESTAMP}.txt.gpg \
  s3://your-backup-bucket/config/
```

---

## Recovery Procedures

### Database Recovery

#### Point-in-Time Recovery (Supabase)
```bash
# Recovery using Supabase point-in-time recovery
# Available through Supabase Dashboard or CLI

# 1. Access Supabase Dashboard
# 2. Navigate to Database -> Backups
# 3. Select point-in-time recovery
# 4. Choose recovery time
# 5. Confirm recovery

# Or via CLI (if available)
supabase db recovery start \
  --project-ref YOUR_PROJECT_REF \
  --recovery-time "2024-01-15T10:30:00Z"
```

#### Full Database Restore
```bash
#!/bin/bash
# Full database restore from backup

BACKUP_FILE="$1"
DB_HOST="db.YOUR_PROJECT_REF.supabase.co"
DB_NAME="postgres"

if [ -z "$BACKUP_FILE" ]; then
  echo "Usage: $0 <backup_file.sql.gz>"
  exit 1
fi

# Extract backup if compressed
if [[ $BACKUP_FILE == *.gz ]]; then
  gunzip -c $BACKUP_FILE > /tmp/restore.sql
  RESTORE_FILE="/tmp/restore.sql"
else
  RESTORE_FILE=$BACKUP_FILE
fi

# Stop application (if applicable)
echo "Stopping application services..."
# systemctl stop your-app-service

# Restore database
echo "Restoring database from $BACKUP_FILE..."
pg_restore \
  --host=$DB_HOST \
  --port=5432 \
  --username=postgres \
  --dbname=$DB_NAME \
  --clean \
  --if-exists \
  --verbose \
  $RESTORE_FILE

# Verify restoration
echo "Verifying database restoration..."
psql --host=$DB_HOST --port=5432 --username=postgres --dbname=$DB_NAME \
  -c "SELECT COUNT(*) FROM organizations;"

# Restart application
echo "Restarting application services..."
# systemctl start your-app-service

# Clean up
rm -f /tmp/restore.sql

echo "Database restoration completed"
```

#### Schema-Only Restore
```bash
#!/bin/bash
# Restore database schema only

SCHEMA_FILE="$1"
DB_HOST="db.YOUR_PROJECT_REF.supabase.co"

psql --host=$DB_HOST --port=5432 --username=postgres --dbname=postgres \
  --file=$SCHEMA_FILE
```

### Storage Recovery

#### Full Storage Restore
```bash
#!/bin/bash
# Restore Supabase Storage from backup

BACKUP_ARCHIVE="$1"
TEMP_DIR="/tmp/storage_restore"

if [ -z "$BACKUP_ARCHIVE" ]; then
  echo "Usage: $0 <storage_backup.tar.gz>"
  exit 1
fi

# Extract backup
mkdir -p $TEMP_DIR
tar -xzf $BACKUP_ARCHIVE -C $TEMP_DIR

# Restore each bucket
for BUCKET_DIR in $TEMP_DIR/*/; do
  BUCKET_NAME=$(basename $BUCKET_DIR)
  echo "Restoring bucket: $BUCKET_NAME"
  
  # Upload files to bucket
  supabase storage upload \
    --project-ref YOUR_PROJECT_REF \
    --bucket $BUCKET_NAME \
    --source $BUCKET_DIR \
    --recursive
done

# Clean up
rm -rf $TEMP_DIR

echo "Storage restoration completed"
```

### Application Recovery

#### Vercel Deployment Recovery
```bash
#!/bin/bash
# Redeploy application from Git

# 1. Verify Git repository state
git status
git log --oneline -5

# 2. Deploy to Vercel
vercel --prod

# 3. Verify deployment
curl -f https://your-app-url.com/api/health

# 4. Run post-deployment checks
npm run test:integration
```

#### Environment Recovery
```bash
#!/bin/bash
# Restore environment configuration

CONFIG_BACKUP="$1"

if [ -z "$CONFIG_BACKUP" ]; then
  echo "Usage: $0 <env_backup.txt.gpg>"
  exit 1
fi

# Decrypt configuration
gpg --decrypt $CONFIG_BACKUP > /tmp/env_config.txt

# Manually update environment variables in:
# - Vercel Dashboard (for production)
# - Local .env files (for development)
# - CI/CD pipelines

echo "Environment configuration restored. Update deployment platforms manually."
rm /tmp/env_config.txt
```

---

## Testing & Validation

### Backup Validation Script
```bash
#!/bin/bash
# Validate backup integrity

BACKUP_TYPE="$1" # database, storage, or application
BACKUP_FILE="$2"

validate_database_backup() {
  echo "Validating database backup: $1"
  
  # Test backup file integrity
  if [[ $1 == *.gz ]]; then
    gunzip -t $1
  fi
  
  # Test SQL syntax (if plain SQL)
  if [[ $1 == *.sql ]]; then
    psql --set ON_ERROR_STOP=on \
      --host=localhost \
      --dbname=test_db \
      --file=$1 \
      --single-transaction \
      --dry-run
  fi
}

validate_storage_backup() {
  echo "Validating storage backup: $1"
  
  # Test archive integrity
  tar -tzf $1 > /dev/null
  
  # Verify file count
  FILE_COUNT=$(tar -tzf $1 | wc -l)
  echo "Backup contains $FILE_COUNT files"
}

case $BACKUP_TYPE in
  database)
    validate_database_backup $BACKUP_FILE
    ;;
  storage)
    validate_storage_backup $BACKUP_FILE
    ;;
  *)
    echo "Usage: $0 {database|storage} <backup_file>"
    exit 1
    ;;
esac
```

### Recovery Testing Procedure
```bash
#!/bin/bash
# Disaster recovery testing

TEST_ENV="staging"
echo "Starting disaster recovery test on $TEST_ENV environment"

# 1. Create test backup
./backup_database.sh --environment=$TEST_ENV

# 2. Simulate disaster (delete test data)
echo "Simulating data loss..."

# 3. Perform recovery
echo "Testing recovery procedures..."
./restore_database.sh latest_backup.sql.gz

# 4. Validate recovery
echo "Validating recovered data..."
npm run test:recovery

# 5. Generate report
echo "Recovery test completed successfully"
```

---

## Monitoring & Alerting

### Backup Monitoring
```bash
#!/bin/bash
# Monitor backup status and send alerts

BACKUP_DIR="/var/backups"
ALERT_EMAIL="admin@yourcompany.com"

check_backup_age() {
  BACKUP_TYPE="$1"
  MAX_AGE_HOURS="$2"
  
  LATEST_BACKUP=$(find $BACKUP_DIR/$BACKUP_TYPE -name "*.gz" -type f -printf '%T@ %p\n' | sort -n | tail -1 | cut -d' ' -f2-)
  
  if [ -z "$LATEST_BACKUP" ]; then
    echo "ERROR: No $BACKUP_TYPE backups found"
    return 1
  fi
  
  BACKUP_AGE=$(( ($(date +%s) - $(stat -c %Y "$LATEST_BACKUP")) / 3600 ))
  
  if [ $BACKUP_AGE -gt $MAX_AGE_HOURS ]; then
    echo "WARNING: Latest $BACKUP_TYPE backup is $BACKUP_AGE hours old"
    return 1
  fi
  
  echo "OK: Latest $BACKUP_TYPE backup is $BACKUP_AGE hours old"
  return 0
}

# Check all backup types
ALERTS=""

if ! check_backup_age "database" 25; then
  ALERTS="$ALERTS\n- Database backup is outdated"
fi

if ! check_backup_age "storage" 25; then
  ALERTS="$ALERTS\n- Storage backup is outdated"
fi

# Send alert if issues found
if [ -n "$ALERTS" ]; then
  echo -e "Backup monitoring alerts:$ALERTS" | \
    mail -s "Backup Alert: Marketing CMS Builder" $ALERT_EMAIL
fi
```

### Health Check Integration
```javascript
// Add backup status to health check endpoint
// File: /app/api/health/route.ts

export async function GET() {
  const checks = {
    // ... existing checks
    
    backup_status: await checkBackupStatus()
  };
  
  return NextResponse.json({
    status: overallStatus,
    checks
  });
}

async function checkBackupStatus() {
  try {
    // Check last backup times
    const lastDbBackup = await getLastBackupTime('database');
    const lastStorageBackup = await getLastBackupTime('storage');
    
    const now = new Date();
    const dbAge = (now - lastDbBackup) / (1000 * 60 * 60); // hours
    const storageAge = (now - lastStorageBackup) / (1000 * 60 * 60);
    
    if (dbAge > 25 || storageAge > 25) {
      return {
        status: 'FAIL',
        message: `Backups outdated: DB ${dbAge.toFixed(1)}h, Storage ${storageAge.toFixed(1)}h`
      };
    }
    
    return {
      status: 'PASS',
      message: `Backups current: DB ${dbAge.toFixed(1)}h, Storage ${storageAge.toFixed(1)}h`
    };
  } catch (error) {
    return {
      status: 'FAIL',
      message: `Backup check failed: ${error.message}`
    };
  }
}
```

---

## Emergency Contacts

### Primary Contacts
- **Technical Lead**: tech-lead@yourcompany.com, +1-555-0101
- **DevOps Engineer**: devops@yourcompany.com, +1-555-0102
- **Database Administrator**: dba@yourcompany.com, +1-555-0103

### Service Providers
- **Supabase Support**: support@supabase.io
- **Vercel Support**: support@vercel.com
- **AWS Support**: (your support case URL)

### Escalation Matrix
1. **L1 - Service Degradation**: Tech Lead → DevOps
2. **L2 - Service Outage**: DevOps → Management
3. **L3 - Data Loss**: DBA → CTO → CEO

---

## Appendices

### A. Backup Scripts Location
```
/opt/backup-scripts/
├── backup_database.sh
├── backup_storage.sh
├── backup_application.sh
├── restore_database.sh
├── restore_storage.sh
├── validate_backup.sh
└── monitor_backups.sh
```

### B. Cron Jobs Configuration
```bash
# Database backups
0 2 * * * /opt/backup-scripts/backup_database.sh >> /var/log/backup.log 2>&1

# Storage backups
0 3 * * * /opt/backup-scripts/backup_storage.sh >> /var/log/backup.log 2>&1

# Backup monitoring
0 8 * * * /opt/backup-scripts/monitor_backups.sh >> /var/log/backup.log 2>&1

# Weekly backup validation
0 1 * * 0 /opt/backup-scripts/validate_backup.sh database latest >> /var/log/backup.log 2>&1
```

### C. Recovery Checklist
- [ ] Identify scope of data loss
- [ ] Notify stakeholders
- [ ] Stop application services
- [ ] Restore database from backup
- [ ] Restore file storage
- [ ] Verify data integrity
- [ ] Restart application services
- [ ] Validate functionality
- [ ] Update monitoring dashboards
- [ ] Document incident

### D. Compliance Requirements
- **Data Retention**: 7 years for financial records
- **Geographic Restrictions**: EU data must remain in EU
- **Encryption**: All backups encrypted at rest and in transit
- **Access Logging**: All backup/restore operations logged

---

*Last Updated: December 2024*
*Version: 1.0*
*Review Schedule: Quarterly*