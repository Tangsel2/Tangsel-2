# DOS Stock Monitoring

Daily Of Stock MultiBrand reads data automatically from `../TEMPLATE TS2 xlsx.xlsx`, sheet `Stock`. The page includes TSH, LOB, and Category filters. After the first successful load, parsed stock data is cached in IndexedDB and shown immediately on later visits while the workbook is checked for updates. The dashboard opens Stock Monitoring in an overlay so its loaded state is preserved; the back button closes the overlay. Serve it over HTTP(S) for reliable workbook loading; `file://` behavior may vary by browser.
