# Tangsel 2 dashboard

The public dashboard uses Supabase Auth, Postgres, and Storage. Admin actions are restricted to user IDs registered in `dashboard_admins`. The DOS Stock Monitoring page reads the latest Master Data workbook from the public `dashboard-files` Storage bucket.

See [SUPABASE_SETUP.md](./SUPABASE_SETUP.md) and run [supabase-setup.sql](./supabase-setup.sql) in the Supabase SQL Editor before the first upload.
