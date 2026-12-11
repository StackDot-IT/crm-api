# CRM Seed Data Generation Guide

## Overview

The seed data scripts generate realistic 1-year test data for the entire CRM system, allowing you to test all modules with meaningful volume and relationships.

## What Gets Generated

| Component | Count | Details |
|-----------|-------|---------|
| **Leads** | 300 | 25/month × 12 months, 40% qualified |
| **Opportunities** | 116 | From qualified leads (40% conversion) |
| **Deals** | 46 | From opportunities (40% conversion) |
| **Customers** | 46 | From deals (1:1 unique) |
| **Followups** | 888 | 2-4 per lead |
| **AI Conversations** | 64 | 8 per user |
| **KPI Targets** | 48 | 6 metrics per user |
| **Total Records** | **1,608** | Fully interconnected |

## Quick Start

### Step 1: Ensure Base Data Exists
```bash
cd crm-api
node scripts/setup-seed.js
```

This creates:
- Company (StackDot)
- Branch (Headquarters)
- 8 test users
- Roles & permissions
- Pipelines & stages
- Lead sources & statuses
- Teams

### Step 2: Generate 1-Year Seed Data
```bash
node scripts/seed-complete.js
```

Expected output:
```
════════════════════════════════════════════════════
🚀 CRM SEED DATA GENERATOR v2 - Complete
════════════════════════════════════════════════════
📋 Loading base data from database...
✅ Loaded base data:
   Company ID: 1
   Branch ID: 1
   Users: 8
   ...

🎯 Generating leads for 12 months...
   ✓ Created 50 leads...
   ✓ Created 100 leads...
   ...

✅ SEED DATA GENERATION COMPLETE!
📊 Summary:
   • Leads: 300
   • Opportunities: 116
   • Company: 1
   • Branch: 1
```

### Step 3: Verify Data Was Created
```bash
node scripts/verify-seed.js
```

This shows:
- Total counts for each entity
- Conversion metrics (Lead→Opp, Opp→Deal, etc.)
- Sample records from database

## Understanding the Data Flow

```
Leads (300)
    ↓ (40% qualified)
Opportunities (116)
    ↓ (40% become deals)
Deals (46)
    ↓ (1:1 customer per deal)
Customers (46)

+ Followups: 888 (2-4 per lead)
+ AI Conversations: 64 (8 per user)
+ KPI Targets: 48 (6 per user)
```

## Testing Each Module

### Leads Module
- View list of 300 leads
- Filter by status, source, pipeline stage
- Check lead qualification scores
- Verify assigned users
- Track lead creation dates across 12 months

### Opportunities Module
- View 116 opportunities from qualified leads
- Check expected revenue totals
- Track probability percentages
- Verify stage progression
- Monitor ownership assignments

### Deals Module
- View 46 closed/open deals
- Check final amounts (from opportunities)
- Track deal outcomes (WON/LOST/PENDING)
- Monitor closing dates
- Verify deal-to-customer relationships

### Customers Module
- View 46 customers created from deals
- Check customer-to-deal relationships
- Verify contact information
- Track customer status (ACTIVE/INACTIVE)
- Review owner assignments

### Followups Module
- View 888 total followups
- Filter by type (CALL, EMAIL, MEETING, SMS)
- Check status (PENDING, COMPLETED)
- Track scheduled dates
- Verify completion tracking

### AI Chat Module
- View 64 conversations
- Check message history (2-3 messages per conversation)
- Verify user-conversation relationships
- Test message role switching (USER/ASSISTANT)

### KPI Targets Module
- View 48 KPI targets (6 per user)
- Check target values:
  - Total Leads: 300
  - Qualified Leads: 120
  - Opportunities: 120
  - Deals: 48
  - Revenue: ₹50M
  - Conversion Rate: 40%
- Monitor achievement tracking

## Important Notes

### Database State
- Seed data persists until database reset
- All data is marked as created in 2024
- Timestamps are distributed across 12 months
- Do NOT use in production databases

### Resetting Seed Data
To clear all seed data and start fresh:
```bash
# Option 1: Full database reset
npx prisma migrate reset --force

# Option 2: Custom reset (if you have existing production data)
# Manually delete seed records or backup database first
```

### Customization
To modify seed data generation:
1. Edit `seed-complete.js`
2. Adjust constants at the top:
   ```javascript
   const MONTHS = 12;
   const LEADS_PER_MONTH = 25;
   const OPPORTUNITY_CONVERSION_RATE = 0.40;
   const DEAL_CONVERSION_RATE = 0.40;
   const CONVERSATIONS_PER_USER = 8;
   ```
3. Run generator again

## Troubleshooting

### "No company found" Error
```bash
# Run setup-seed.js first
node scripts/setup-seed.js
```

### "No users found" Error
Check if users are created in setup-seed.js:
```bash
# Verify database connection
npx prisma db execute --stdin
```

### Database Connection Error
1. Verify `.env` file has correct `DATABASE_URL`
2. Ensure PostgreSQL is running
3. Check database credentials

### Duplicate Constraint Errors
These are expected and handled:
- 1:1 unique relationship on Deal.opportunityId
- 1:1 unique relationship on Customer.dealId
- Scripts skip duplicates gracefully

## Performance Notes

- **Generation Time**: ~60 seconds for 1,608 records
- **Database Size**: ~2-5 MB additional data
- **API Response Time**: <100ms for typical queries
- **Large Queries**: <1s for aggregation queries

## Next Steps

After seeding:

1. **Start Backend & Frontend**
   ```bash
   # Terminal 1: Backend
   npm run dev
   
   # Terminal 2: Frontend (in crm-web)
   npm run dev
   ```

2. **Login & Explore**
   - Use test user credentials from setup-seed.js
   - Navigate to each module
   - Test filters and reports

3. **Run Tests**
   ```bash
   npm run test
   ```

4. **Check Performance**
   - Monitor API response times
   - Test report generation
   - Verify export functionality

5. **Document Issues**
   - Note any bugs or slowness
   - Test all features with realistic data volume
   - Prepare for production testing

## File Structure

```
crm-api/scripts/
├── setup-seed.js          # Base data setup (company, users, roles)
├── seed-complete.js       # Main 1-year data generator (1,608 records)
├── verify-seed.js         # Verification & reporting script
└── README_SEED.md         # This file
```

## Support

For issues with seed data generation:
1. Check `.env` file configuration
2. Verify PostgreSQL is running
3. Check database credentials
4. Review Prisma schema for field names
5. Check script error messages

---

**Last Updated**: 2024
**CRM Version**: 1.1
**Data Version**: 2024-12-months
