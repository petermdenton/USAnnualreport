# USAnnual.report starter catalog: notes

Generated 2026-12-15 (America/Los_Angeles). Files in this folder: `catalog.json` (primary, 18 entries), `catalog.csv` (flat copy), `notes.md` (this file). Working files (downloaded circulars, URL check log) are in `/workspace/usannual-report/src` and `/workspace/usannual-report/tools`.

## Method
- Legal basis and due dates: statute text read from the U.S. Code as hosted by govinfo.gov (2024/2025 editions, via `https://www.govinfo.gov/link/uscode/<title>/<section>`).
- Latest edition and release date: agency .gov pages, govinfo.gov record pages, PDF cover/letter text, and HTTP `Last-Modified` headers (used only as supporting evidence, labelled as such).
- URL resolution: every landing and PDF URL was requested with curl (HTTP 200/206 counted as resolving). Where curl got 403/406 I retried with the WebFetch tool; those entries say "WebFetch content retrieved". URLs that neither could load are marked "unverified" in `url_checks`.
- The literal string `unverified` marks any field I could not confirm. No value was guessed.
- `typical_release_months` is deliberately thin: it combines the statutory due month with the month of the latest verified edition (basis stated per entry). I did not research multi-year release history, so do not present it as a historical average.

## Entries (18)
Budget/fiscal: President's Budget; Mid-Session Review; Financial Report of the U.S. Government; Combined Statement of Receipts, Outlays, and Balances; CBO Budget and Economic Outlook; CBO Long-Term Budget Outlook.
Economic: Economic Report of the President.
Social insurance: Social Security Trustees Report; Medicare Trustees Report; SSI Annual Report.
Oversight/audit: GAO audit of the consolidated financial statements; Inspector General Semiannual Reports.
Performance/accountability: Agency Financial Reports/PARs; Annual (Agency) Performance Reports.
National security: National Security Strategy.
Monetary/financial: Federal Reserve Annual Report; Monetary Policy Report; FSOC Annual Report.

IG, AFR/PAR and APR entries are "general requirement" entries with an `examples` array of agency instances (State OIG, DOE OIG; Treasury, VA, DOT; SEC, FCC, USDA).

## Surprising or notable findings
1. **Most flagship reports ran late in 2026.** FY2027 President's Budget was due Feb 2, 2026 and issued Apr 3, 2026. The Mid-Session Review was due before Jul 16 and issued Sep 4, 2026. Social Security and Medicare Trustees Reports were due Apr 1 and issued Jun 9, 2026. SSI Annual Report was due May 30 and issued Jul 22-24, 2026. The ERP came out Apr 13, 2026, exactly 10 days after the budget, so it was on time under its own statutory clock. The FY2025 Financial Report (Mar 19, 2026) and CBO's outlook (Feb 11, 2026) were on time.
2. **The Fed's 2025 Annual Report appears to have been published in November 2026** (PDF created Nov 16, modified Nov 19, HTTP Last-Modified Nov 20) and the Board's page lists only a PDF for 2025. The page gives no release date, so I left it unverified.
3. **Monetary Policy Report:** the 2026 listing shows only a July edition (PDF dated Jul 10, 2026). I did not find a Feb/Mar 2026 edition listed. Whether one is missing or the page is just incomplete is not resolved.
4. **CBO Long-Term Budget Outlook 2026**: third-party sites (CRFB Mar 2, 2026; Peterson Foundation) describe CBO long-term projections for 2026-2056 released about Feb 25 - Mar 2, 2026, but I could not confirm a 2026 edition on any .gov page, so the catalog lists the 2025-2055 edition (Mar 27, 2025) as the latest confirmed. Also, I found no statute requiring an annual long-term outlook.
5. **OMB Circular A-11 PDF path vs. content:** the file at `/wp-content/uploads/2025/08/a11.pdf` contains Transmittal Memorandum No. 100 dated Nov 6, 2026. The URL is stable but the content has changed under it; the site should store the retrieval date.
6. **Financial Report PDF naming:** the FY2025 PDF is named `FY-2025-Financial-Report-3-19-2025(Final).pdf` (year typo; it is the March 19, 2026 report) and its URL contains parentheses; encode them in links.
7. **Medicare Trustees PDF URL** (`https://www.cms.gov/oact/tr/2026`) is a path that serves the PDF without a `.pdf` filename.
8. **National Security Strategy** is statutorily annual but I verified only the 2025 edition (cover says November 2025; whitehouse.gov file header Dec 4, 2025; no whitehouse.gov announcement page found). Treat its `frequency` as "irregular in practice" pending a check of earlier editions.
9. **Agency Financial Report statutory vs. practical deadline:** 31 U.S.C. 3515(a) says March 1, but OMB Circular A-136 (revised May 29, 2026) sets Nov 16, 2026 for FY2026. Use A-136 for "due date" on the site and show the statute in the basis.

## Gaps (unverified)
- CBO pages (`cbo.gov`) returned 403 to curl and timed out in WebFetch, so CBO landing URLs (publication 62105 / 61882 / 61270) are taken from search-index results and are **unverified as resolving**; the Budget and Economic Outlook PDF is verified through its govinfo copy. CBO's own PDF URL and the LTBO PDF are unverified. Also unverified: CBO office name, and any statutory basis for the LTBO.
- Combined Statement FY2025: release date unverified (file Last-Modified Feb 12, 2026 only).
- Fed Annual Report: release date and usual window unverified; no statutory date.
- FSOC: only the 2026 date (Dec 10, 2026) verified; no statutory date.
- NSS: landing page not found; release date inferred from file header.
- Treasury FY2026 AFR: exact posting date unverified (PDF Last-Modified Dec 2, 2026; indexed Nov 16).
- DOT FY2026 AFR direct PDF URL (from a search result) did not resolve for me; the DOT landing page lists a different file name (`DOT-AFR-FY26-2026.12.01.pdf`), so the PDF is unverified.
- State OIG's SAR PDF link not extracted; exact day only "December 2026". DOE OIG's Sep 30, 2026 report not checked. Number of OIGs not verified.
- SEC and FCC APR PDF links and USDA APR release date unverified.
- Several sites (ssa.gov, gao.gov, sec.gov, stateoig.gov, usda.gov, ed.gov, transportation.gov, cbo.gov) returned 403 to curl. A browser check (not available to me) would settle the unverified ones. I have not found a case where WebFetch showed a page not existing.

## Ambiguities to settle before launch
- **What counts as an "edition":** the Trustees Reports are labelled by calendar year; Budget/AFR/Financial Report by fiscal year. The schema below separates `edition_label`, `period_type` and `period_value`.
- **Combined entries:** the Medicare entry covers two Boards (HI and SMI) in one report; the IG, AFR and APR entries are many reports each. Decide whether examples become their own catalog rows (recommended: child rows keyed by `parent_id`).
- **Same report, several publishers:** the Budget exists on whitehouse.gov and govinfo.gov. I put the govinfo PDF as the primary direct link when it exists, because its URL pattern is stable, and the agency PDF in `alt_urls`. Change if you prefer agency-first.
- **Release date vs. issue date:** for govinfo-sourced items "release date" is govinfo's issue/publication date, which can lag the agency's own date by a day or more.

## Suggested next reports (not researched or verified)
- ODNI Annual Threat Assessment (a 2026 page exists on dni.gov, dated Mar 18, 2026 in search; statutory basis not checked).
- State Department Country Reports on Human Rights Practices; Trafficking in Persons Report.
- Treasury semiannual report on macroeconomic and foreign exchange policies.
- GAO High-Risk List (biennial) and GAO annual duplication/overlap report; GAO Priority Open Recommendations.
- OMB: Annual FISMA report; Federal Financial Management report; improper payments data (paymentaccuracy.gov).
- CBO: Analysis of the President's Budget; Budget Options volume (a new volume was released Dec 10, 2026).
- Joint Economic Committee annual report on the ERP and JCT tax expenditure estimates (these are congressional, not executive).
- Agency annual reports: SEC, FDIC, CFPB (director's annual report), FERC, FTC, and the Postal Service (Form 10-K / annual report to Congress).
- SSA Annual Statistical Supplement; Federal Reserve Report on the Economic Well-Being of U.S. Households (published by the Board; not statutory-checked).
- DoD China Military Power Report; Annual Report to Congress on Federal Information Security.

## Suggested site schema
See the final chat report; the JSON keys in `catalog.json` already follow it. Core keys per report: `id` (slug), `name`, `category`, `frequency`, `typical_release_months`, `publisher{agency,office}`, `legal_basis{citation,summary}`, `due{rule,next_due,statutory}`, `latest_edition{label,period,release_date,release_date_note}`, `landing_url`, `pdf_url`, `alt_urls`, `verification[{field,source,note}]`, `unverified_fields[]`, `examples[]`, `url_checks[{label,url,status}]`.
