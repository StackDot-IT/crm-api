# Closure date release check

The CRM distinguishes the target close date on an opportunity from the actual
close date on its won deal. The actual date is mandatory when marking a deal
Won and determines the month attributed in the opportunity and KPI reports.

## Production configuration

Before the next replacement of the API image, preserve the approved sales-owner
exceptions by configuring `CRM_CLOSURE_DATE_EDITOR_GRANTS` from the current
environment's approved grants. Its value is a comma-separated list of
`companyId:userId` pairs. Configure it in private deployment settings; do not
commit identifiers. An empty value denies individual exceptions. Managers and
admins retain their normal scope. Individual exceptions apply only to the
account's own won deals and confer no other editing permissions.

No migration, bulk backfill, payment change, or live rollout is part of this
source reconciliation.

## Staging checks (synthetic records only)

1. Close an open opportunity as Won. Reject blank, impossible, and future
   dates. Set a date in the previous month and keep its target date unchanged.
2. Check that the same-company approved owner can correct the closure date
   on their own won deal, while an unapproved owner and a different company
   cannot. Confirm the audit event and verify that product, amount, payments,
   owner, target date, and status did not change during the correction.
3. Compare both months in opportunity reports and revenue KPIs. The deal
   should appear only in the month of the corrected date.
4. Verify the Next follow-up in Pipeline, Opportunities board and list, and
   that scheduling or editing follows the existing permissions.
