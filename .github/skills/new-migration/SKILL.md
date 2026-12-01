---
name: new-migration
description: Use when adding or changing a database table, column, constraint, or index ("add a column", "new table", "schema change"). Not for seed data.
---

Create one append-only Flyway migration for the requested schema change.

1. Inspect `backend/src/main/resources/db/migration/` and choose the next unused version.
2. Name the file `V<version>__<short_description>.sql`.
3. Do not edit an existing migration.
4. Keep the SQL compatible with PostgreSQL 14.
5. Run the smallest relevant backend test or validation command.

Report the migration path, the schema change, and the validation result.
