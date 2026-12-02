# Supabase setup

This dashboard keeps the existing no-login, read-only user view. Admins sign in with Supabase Auth. Row-level security restricts dashboard writes and file uploads to user IDs listed in `dashboard_admins`.

## Important visibility warning

The dashboard data is intentionally public because the user view does not require login. The `dashboard-files` bucket is public too, so uploaded Master Data, payment workbooks, and PPT files can be downloaded by anyone. Do not use this setup for confidential or personal data. For restricted data, change the dashboard to require user authentication before enabling this backend.

## Create the Supabase project

1. Create a Supabase project.
2. In **SQL Editor**, run all of `supabase-setup.sql`.
3. In **Authentication → Users**, create the Admin account and verify its email.
4. Copy that user's UUID and register the user as an Admin in SQL Editor:

   ```sql
   insert into public.dashboard_admins (user_id)
   values ('PASTE-ADMIN-USER-UUID-HERE');
   ```

5. In **Project Settings → API**, copy the Project URL and the publishable key (or legacy anon key). Never use the `service_role` secret key in this website.
6. Put those two public values in `supabase-config.js`:

   ```js
   window.TS2_SUPABASE_CONFIG = {
     url: "https://YOUR-PROJECT.supabase.co",
     anonKey: "YOUR-PUBLISHABLE-OR-ANON-KEY"
   };
   ```

7. Publish the updated dashboard files to the GitHub Pages repository. The website loads shared data from Supabase; the first Admin upload of a Master Data workbook creates the initial shared dashboard state.

## Data behavior

- Master Data, optional payment workbooks, and public presentations are stored in Supabase Storage.
- Admins can upload and delete `.ppt`/`.pptx` files from the standalone **PPT Publik** page. Files and the JSON catalog are stored under `public-ppt/` in the public `dashboard-files` bucket, separate from Report Years data. Visitors can preview presentations with Microsoft Office Online or download them.
- Targets, promo information, promo images, display settings, and the selected theme (light, dark, or Navy reference) are stored in the `dashboard_state` row.
- Public visitors can read the dashboard and download the stored workbooks and promo images.
- Admin setting changes saved to the shared dashboard state are checked by open user pages every five seconds, including theme changes; selecting a promo opens its linked image folder.
- Only an authenticated user registered in `dashboard_admins` can replace the data or edit settings.
- The previous browser-only Admin password is no longer used.
