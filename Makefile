.PHONY: build serve validate test export

build:
	python3 scripts/build.py

serve: build
	python3 -m http.server 8000 --directory dist

validate:
	python3 scripts/validate_catalog.py

test: validate
	python3 scripts/test_validate.py

export:
	python3 scripts/export_catalog_csv.py
