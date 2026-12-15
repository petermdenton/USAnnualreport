# Contributing to USAnnual.report

USAnnual.report catalogs official reports the United States federal government publishes on a recurring schedule. Additions and corrections are welcome.

## Every fact needs an official source

Every fact in a catalog entry must be supported by an official U.S. government source:

- a host whose name is `gov` or ends in `.gov`
- including [govinfo.gov](https://www.govinfo.gov) and [congress.gov](https://www.congress.gov)

Use the statute text on govinfo or congress.gov for legal citations and due dates. Use the agency's own `.gov` page or PDF, or the govinfo record, for editions, release dates, and links.

These are not sources for a fact in the catalog:

- news articles
- Wikipedia
- think tanks, advocacy groups, and other third parties
- a search snippet you could not open
- the absence of a contradiction

A third-party mention may appear in a note about what you looked for. It cannot establish a date, a citation, an office, or a URL.

If you cannot confirm a fact, set that value to the exact lowercase string `unverified`, add a plain-language entry to `unverified_fields`, and say what you tried in `verification` or in [`docs/research-notes.md`](docs/research-notes.md). Do not guess a date, a citation, an office, or a URL.

`typical_release_months` is the statutory due month plus the month of the latest verified edition. It is not a multi-year average. Say that in `typical_release_months_basis`. Leave the array empty when no month is confirmed.

## Add a report

1. Add one object to `entries` in [`data/catalog.json`](data/catalog.json). Copy a similar entry and keep every required field. The shape is [`data/catalog.schema.json`](data/catalog.schema.json).
2. Choose a stable `id` in kebab case (`presidents-budget`). Detail pages use `#/report/<id>`. Do not rename an id once it has been published unless the old id was wrong.
3. Set `category` to a slug listed in the catalog's `categories` array. Add a new slug there first if the report needs one.
4. Set `entry_count` to the number of entries.
5. Add at least one `verification` object. `source` must be an `https` URL on a `.gov` host.
6. Put every `https` URL (`landing_url`, `pdf_url`, URL values in `alt_urls`, and example URLs) in `url_checks`, copied exactly, with the date and result of the check. A value in `alt_urls` that does not start with `http://` or `https://` is a note, not a link.
7. For a requirement that covers many agencies, keep one catalog entry and put agency instances in `examples`.
8. Regenerate the flat export:

   ```bash
   python3 scripts/export_catalog_csv.py
   ```

9. Validate:

   ```bash
   python3 -m pip install -r requirements.txt
   python3 scripts/validate_catalog.py
   ```

10. Open a pull request. The site reads `data/catalog.json` at build time, so you do not edit HTML for a new report.

The validator rejects a non-`.gov` verification source, a URL that is not `https` on a `.gov` host, a category that is not listed, a duplicate id, an `entry_count` that does not match, a literal `unverified` value with an empty `unverified_fields` list, and a CSV that has drifted from the JSON.

## New fields

`additionalProperties` is false. If a report needs a new field, add it to the schema, the validator's CSV export if it should appear there, and the data-model section of the README in the same pull request.

## Preview

```bash
python3 scripts/build.py
python3 -m http.server 8000 --directory dist
```

Open http://localhost:8000 and check the new report's detail page, including any unverified fields.
