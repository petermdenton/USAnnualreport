# USAnnual.report

USAnnual.report is an open-source catalog of the official annual reports the United States federal government publishes each year.

The catalog includes the President's Budget, the Economic Report of the President, the Financial Report of the U.S. Government, the Social Security and Medicare Trustees Reports, agency financial and performance reports, inspector general semiannual reports, and other recurring official publications.

This repository is the catalog and a static site for searching it. Nothing here is deployed. Hosting is a later decision.

## Run the site locally

Python 3.10 or newer is enough. The site has no Node.js dependency and no install step.

```bash
python3 scripts/build.py
python3 -m http.server 8000 --directory dist
```

Open http://localhost:8000

`scripts/build.py` copies `site/` and `data/catalog.json` into `dist/`. Any static host can serve `dist/` as the site root. The pages use hash URLs (`#/report/presidents-budget`, `#/calendar`), so the host does not need rewrite rules.

`make serve` builds and starts the same local server.

Search covers names, agencies, citations, notes, and examples. Filters narrow by category, publisher, frequency, and release month. Each report has a detail page with the legal citation, the due rule, the latest edition, the official links, and a banner when any field is unverified. The release calendar lists reports by month.

## Data

[`data/catalog.json`](data/catalog.json) is the source of truth: 18 entries whose facts were checked against official .gov sources on December 15, 2026. [`data/catalog.csv`](data/catalog.csv) is a flat export of the same records. Research notes, gaps, and reports not yet cataloged are in [`docs/research-notes.md`](docs/research-notes.md).

The exact string `unverified` means that fact could not be confirmed. Nothing in the catalog was guessed. `unverified_fields` names those gaps in plain language. Some gaps keep a displayed value (for example a date inferred from a file header) and are listed in `unverified_fields` instead of replacing the value.

`typical_release_months` combines the statutory due month with the month of the latest verified edition. It is not a multi-year average. `typical_release_months_basis` says which is which.

### Data model

The catalog object:

| Field | Meaning |
| --- | --- |
| `schema_version` | `1.0` |
| `project` | `USAnnual.report` |
| `generated` | Date the file was reviewed (`YYYY-MM-DD`) |
| `timezone_note` | How dates should be read |
| `entry_count` | Number of entries. Must match `entries` |
| `categories` | Allowed category slugs, in display order |
| `conventions` | Short notes on unverified values, dates, and URL checks |
| `entries` | One object per report |

Each entry:

| Field | Meaning |
| --- | --- |
| `id` | Stable kebab-case slug. Detail URL is `#/report/<id>` |
| `name` | Official name of the report |
| `category` | A slug from `categories` |
| `frequency` | How often it is issued, including a longer note when practice and statute differ |
| `typical_release_months` | Integers 1–12, or empty when no month is confirmed |
| `typical_release_months_basis` | Why those months were recorded |
| `publisher.agency`, `publisher.office` | Who issues the report |
| `legal_basis.citation`, `legal_basis.summary` | Statute or other authority, and what it requires |
| `due.rule` | The deadline in words |
| `due.next_due` | Next deadline, as a date or a short description |
| `due.statutory` | `true` when a statute sets the deadline |
| `latest_edition.label`, `period`, `release_date`, `release_date_note` | Newest confirmed edition. `release_date` is `YYYY-MM-DD` when the day is known |
| `landing_url`, `pdf_url` | Official page and PDF, or `unverified` |
| `alt_urls` | More official URLs, or a short note when the value is not a URL |
| `verification` | `{field, source, note}`. `source` is an `https` `.gov` URL |
| `unverified_fields` | Facts that could not be confirmed |
| `examples` | Agency instances for a general requirement (inspector general reports, AFRs, APRs) |
| `url_checks` | Retrieval result for every URL on the entry |

Categories in this edition: `budget-fiscal`, `economic`, `social-insurance`, `performance-accountability`, `oversight-audit`, `national-security`, `monetary-financial`.

The JSON Schema is [`data/catalog.schema.json`](data/catalog.schema.json).

## Validate

```bash
python3 -m pip install -r requirements.txt
python3 scripts/validate_catalog.py
python3 scripts/test_validate.py
```

Validation checks the schema, unique ids, `entry_count`, categories, `.gov` `https` sources, a `url_checks` row for every URL, and that `catalog.csv` matches the JSON. GitHub Actions runs the same steps on pull requests.

After editing `catalog.json`, regenerate the CSV instead of editing it by hand:

```bash
python3 scripts/export_catalog_csv.py
```

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Every fact needs an official `.gov` source (govinfo.gov and congress.gov included). If a fact cannot be confirmed, mark it `unverified`. Do not guess.

## License

[MIT](LICENSE). Copyright 2026 Peter Denton.
