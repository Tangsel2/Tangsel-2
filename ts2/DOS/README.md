# DOS Stock Monitoring

Daily Of Stock MultiBrand reads the `Stock` sheet from the latest Master Data workbook supplied by the dashboard backend. The backend is currently not configured, so uploaded stock data is unavailable. Rotation suggestions, transfer quantities, source-store stock, filters, and exports work when data is available. The dashboard opens Stock Monitoring in an overlay so its loaded state is preserved; its theme, accent colors, font, and background are synchronized with the dashboard. Serve it over HTTP(S) for reliable loading; `file://` behavior may vary by browser.
