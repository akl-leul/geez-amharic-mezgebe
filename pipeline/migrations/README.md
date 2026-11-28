# Schema migrations

The content schema (`../schema.sql`) was **locked as version 1 on 2026-11-28**.

To change it:
1. Add `NNN_short_name.sql` here, with the statements that turn version N-1 into version N.
2. Apply the same change to `schema.sql`, so fresh builds match.
3. Bump `SCHEMA_VERSION` in `build_db.py`. The app compares `db_meta.schema_version` with the version it was built for, and refuses DB patches it can't read.
