# USAnnual.report

USAnnual.report is an open-source catalog of the official annual reports the United States federal government publishes each year.

The catalog includes the President's Budget, the Economic Report of the President, the Financial Report of the U.S. Government, the Social Security and Medicare Trustees Reports, agency financial and performance reports, inspector general semiannual reports, and other recurring official publications.

## Data

The source of truth is [`data/catalog.json`](data/catalog.json): 18 entries whose facts were checked against official .gov sources on December 15, 2026. [`data/catalog.csv`](data/catalog.csv) is a flat export of the same records. Research notes, gaps, and reports to add next are in [`docs/research-notes.md`](docs/research-notes.md).

A value of `unverified` means that fact could not be confirmed. Nothing in the catalog was guessed.

## License

[MIT](LICENSE). Copyright 2026 Peter Denton.
