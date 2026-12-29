# Titan Yard database schema

All tables use InnoDB and utf8mb4. The initial migrations define the public catalog and the foundations for later workflows.

```mermaid
erDiagram
    PLANS ||--o{ PLAN_FEATURES : lists
    PLANS o|--o{ ENQUIRIES : interests
    ENQUIRIES ||--o{ ENQUIRY_NOTES : records
    STAFF_USERS ||--o{ ENQUIRY_NOTES : writes
    ENQUIRIES ||--o{ APPOINTMENTS : requests
    STAFF_USERS o|--o{ APPOINTMENTS : assigned
    ENQUIRIES o|--o{ MEMBERS : originates
    MEMBERS ||--o{ MEMBERSHIPS : holds
    PLANS ||--o{ MEMBERSHIPS : originates
    MEMBERSHIPS ||--o{ PAYMENTS : receives
    STAFF_USERS ||--o{ PAYMENTS : records
    STAFF_USERS o|--o{ AUDIT_EVENTS : acts
    BUSINESS_SETTINGS {
        tinyint id PK
        char currency
        varchar business_timezone
    }
    FAQ_ENTRIES {
        bigint id PK
        varchar slug UK
    }
    SCHEMA_MIGRATIONS {
        varchar migration PK
        char checksum
    }
```

| Migration | Table | Keys, constraints and common indexes |
| --- | --- | --- |
| 001, 004 | staff_users | ID, unique email, owner/manager/reception role, password hash and active flag. Existing staff-role accounts migrate to reception. |
| 004 | login_limits | Hashed email or address bucket, attempt count and indexed UTC expiry |
| 001 | business_settings | Singleton ID 1. Nullable public address, email, phone and hours. Currency, locale, business timezone and demo flag |
| 001 | plans | Stable ASCII plan ID. Positive monthly and annual amounts in integer minor units. Currency and minor unit precision. Indexed by publication and display order |
| 001 | plan_features | Composite key of plan, kind and feature key. Indexed by display order. Features follow plan deletion. Includes and excludes carry labels. Comparison rows also carry a public value |
| 001 | faq_entries | ID, unique slug and publication/display order index |
| 002 | enquiries | ID, unique public reference and retry ID, optional plan FK. Status/date, date and email indexes |
| 002 | enquiry_notes | ID, enquiry FK, staff FK, enquiry/date index |
| 002 | appointments | ID, unique reference and retry ID, enquiry FK, optional staff FK. End time must follow start time. Status/date, staff/date and date indexes |
| 003 | members | ID, unique member number, optional originating enquiry FK, email/name/date indexes |
| 003 | memberships | ID, unique membership number and retry ID, member FK and plan FK. Member/status and status/expiry indexes. Agreement snapshots retain plan name, amount, currency, precision and billing period |
| 003 | payments | ID, unique receipt number and retry ID, membership FK and recording staff FK. Positive amount snapshot with currency and precision. Membership/date and date indexes |
| 003 | audit_events | ID, optional staff FK, event code and entity reference. Event/date, entity/date and date indexes. Store minimal identifiers for actions |
| Runner | schema_migrations | Migration filename primary key, checksum and applied time |

Foreign keys default to restricting deletion, apart from feature rows tied to a plan. A referenced plan can be unpublished. Existing agreements and receipts can then continue to reference the original plan while retaining their recorded values. Future membership and payment operations need to write their snapshots in the same transaction as the related records. Store appointment and payment times in UTC and use the business timezone for display.
