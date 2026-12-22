TANGSEL 2 — ACV COMPARISON MODULE

Folder contents:
- index.html: standalone report dashboard.
- style.css: responsive dark-blue styling.
- app.js: navigation, charts, tables, store details, Excel import, and per-menu export.
- data.js: local snapshot extracted from TEMPLATE TS2, sheet Years.
- menu-link-snippet.html: example navigation link for the main website.

LOCAL PREVIEW
- Open the main index.html and select Report Years, or open this folder's index.html directly.
- The report is local-only and has not been published online.

DATA AND CALCULATIONS
- ACV 2025, Est ACV 2026, Actual ACV 2026, and Target 2027 are read from the Years sheet.
- ASP 2025 and ASP 2026 are shown for overall results and each store/category/brand/channel/segment. ASP 2026 uses actual ACV 2026.
- ASP gap (Rp) = ASP 2026 − ASP 2025. ASP gap (%) = (ASP 2026 − ASP 2025) ÷ ASP 2025 × 100%.
- Achievement = Est ACV 2026 ÷ ACV 2025 × 100%.
- Growth = (Est ACV 2026 − ACV 2025) ÷ ACV 2025 × 100%.
- Target 2027 is shown for future planning and is never used as an achievement baseline.
- Actual ACV 2026 is displayed separately from the estimate-based comparison.
- Download Excel exports the selected menu; the Full Report menu exports all report sections.
- Import updates only the preview in the current browser session. It does not modify the source workbook or data.js.

An internet connection is required to load Chart.js, SheetJS, and Google Fonts from their CDNs.
