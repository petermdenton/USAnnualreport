(function () {
  "use strict";

  var MONTHS = [
    null,
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December"
  ];

  var CATEGORY_LABELS = {
    "budget-fiscal": "Budget and fiscal",
    economic: "Economic",
    "social-insurance": "Social insurance",
    "performance-accountability": "Performance and accountability",
    "oversight-audit": "Oversight and audit",
    "national-security": "National security",
    "monetary-financial": "Monetary and financial"
  };

  var content = document.getElementById("content");
  var catalog = null;
  var byId = new Map();
  var searchIndex = [];
  var listMounted = false;
  var renderedView = null;

  function esc(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function str(value) {
    if (value === undefined || value === null) return "";
    return String(value);
  }

  function safeUrl(value) {
    if (typeof value !== "string") return null;
    var trimmed = value.trim();
    if (!/^https?:\/\//i.test(trimmed)) return null;
    var url;
    try {
      url = new URL(trimmed);
    } catch (err) {
      return null;
    }
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.href.replace(/\(/g, "%28").replace(/\)/g, "%29");
  }

  function categoryLabel(slug) {
    if (CATEGORY_LABELS[slug]) return CATEGORY_LABELS[slug];
    return String(slug)
      .split("-")
      .map(function (word) {
        return word.charAt(0).toUpperCase() + word.slice(1);
      })
      .join(" ");
  }

  function fact(value) {
    var raw = str(value).trim();
    if (!raw) return '<span class="missing">Not recorded</span>';
    if (raw === "unverified") return '<span class="badge unverified">Unverified</span>';
    return esc(raw);
  }

  function formatWhen(value) {
    var raw = str(value).trim();
    if (raw === "unverified") return '<span class="badge unverified">Unverified</span>';
    var match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
    if (!match) return esc(raw);
    var date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
    var pretty = new Intl.DateTimeFormat("en-US", {
      timeZone: "UTC",
      month: "long",
      day: "numeric",
      year: "numeric"
    }).format(date);
    return '<time datetime="' + match[1] + "-" + match[2] + "-" + match[3] + '">' + esc(pretty) + "</time>";
  }

  function monthPhrase(entry) {
    var names = (entry.typical_release_months || [])
      .map(function (month) {
        return MONTHS[month];
      })
      .filter(Boolean);
    if (!names.length) return "No typical month recorded";
    if (names.length === 1) return names[0];
    if (names.length === 2) return names[0] + " and " + names[1];
    return names.slice(0, -1).join(", ") + ", and " + names[names.length - 1];
  }

  function walkStrings(value, parts) {
    if (typeof value === "string") parts.push(value);
    else if (Array.isArray(value)) value.forEach(function (item) { walkStrings(item, parts); });
    else if (value && typeof value === "object") {
      Object.keys(value).forEach(function (key) { walkStrings(value[key], parts); });
    }
  }

  function haystack(entry) {
    var parts = [];
    walkStrings(entry, parts);
    parts.push(categoryLabel(entry.category));
    (entry.typical_release_months || []).forEach(function (month) {
      if (MONTHS[month]) parts.push(MONTHS[month]);
    });
    parts.push(entry.due && entry.due.statutory ? "statutory" : "not statutory");
    if ((entry.unverified_fields || []).length) parts.push("unverified");
    return parts.join(" ").toLowerCase();
  }

  function unverifiedBadge(entry) {
    var count = (entry.unverified_fields || []).length;
    if (!count) return "";
    var label = count === 1 ? "1 unverified field" : count + " unverified fields";
    return '<span class="badge unverified">' + esc(label) + "</span>";
  }

  function hostOf(url) {
    try {
      return new URL(url).hostname.replace(/^www\./, "");
    } catch (err) {
      return "";
    }
  }

  function statusBits(status) {
    var text = str(status);
    var lower = text.toLowerCase();
    if (!text) return { cls: "", label: "Not checked", detail: "" };
    if (lower.indexOf("unverified") !== -1) return { cls: "unverified", label: "Unverified", detail: text };
    if (lower.indexOf("ok") === 0) return { cls: "ok", label: "Reachable", detail: text };
    return { cls: "", label: "Checked", detail: text };
  }

  function checkFor(entry, url) {
    var checks = entry.url_checks || [];
    for (var i = 0; i < checks.length; i += 1) {
      if (checks[i].url === url) return checks[i];
    }
    return null;
  }

  function parseRoute() {
    var raw = location.hash || "#/";
    if (raw.charAt(0) === "#") raw = raw.slice(1);
    if (raw.charAt(0) !== "/") raw = "/" + raw;
    var queryAt = raw.indexOf("?");
    var path = (queryAt === -1 ? raw : raw.slice(0, queryAt)).replace(/\/+$/, "") || "/";
    var params = new URLSearchParams(queryAt === -1 ? "" : raw.slice(queryAt + 1));
    var parts = path.split("/").filter(Boolean);
    if (!parts.length) return { view: "list", params: params };
    if (parts[0] === "calendar" && parts.length === 1) return { view: "calendar", params: params };
    if (parts[0] === "report" && parts.length === 2) {
      try {
        return { view: "report", id: decodeURIComponent(parts[1]), params: params };
      } catch (err) {
        return { view: "missing", params: params };
      }
    }
    return { view: "missing", params: params };
  }

  function filtersFromParams(params) {
    var month = params.get("month") || "";
    if (month && !/^(?:[1-9]|1[0-2])$/.test(month)) month = "";
    return {
      q: params.get("q") || "",
      category: params.get("category") || "",
      publisher: params.get("publisher") || "",
      frequency: params.get("frequency") || "",
      month: month
    };
  }

  function buildListHash(filters) {
    var params = new URLSearchParams();
    if (filters.q.trim()) params.set("q", filters.q.trim());
    if (filters.category) params.set("category", filters.category);
    if (filters.publisher) params.set("publisher", filters.publisher);
    if (filters.frequency) params.set("frequency", filters.frequency);
    if (filters.month) params.set("month", filters.month);
    var query = params.toString();
    return query ? "#/?" + query : "#/";
  }

  function readForm() {
    return {
      q: document.getElementById("q").value,
      category: document.getElementById("category").value,
      publisher: document.getElementById("publisher").value,
      frequency: document.getElementById("frequency").value,
      month: document.getElementById("month").value
    };
  }

  function setControl(id, value) {
    var el = document.getElementById(id);
    if (!value) {
      if (el.value !== "") el.value = "";
      return;
    }
    var exists = Array.prototype.some.call(el.options || [], function (option) {
      return option.value === value;
    });
    if (el.tagName === "SELECT" && !exists) {
      var option = document.createElement("option");
      option.value = value;
      option.textContent = value;
      el.appendChild(option);
    }
    if (el.value !== value) el.value = value;
  }

  function applyForm(filters) {
    setControl("q", filters.q);
    setControl("category", filters.category);
    setControl("publisher", filters.publisher);
    setControl("frequency", filters.frequency);
    setControl("month", filters.month);
  }

  function matches(entry, text, filters) {
    if (filters.category && entry.category !== filters.category) return false;
    if (filters.publisher && entry.publisher.agency !== filters.publisher) return false;
    if (filters.frequency && entry.frequency !== filters.frequency) return false;
    if (filters.month && (entry.typical_release_months || []).indexOf(Number(filters.month)) === -1) return false;
    var tokens = filters.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return tokens.every(function (token) { return text.indexOf(token) !== -1; });
  }

  function filteredEntries(filters) {
    return searchIndex
      .filter(function (item) { return matches(item.entry, item.text, filters); })
      .map(function (item) { return item.entry; });
  }

  function countLabel(shown, total) {
    if (shown === total) return total + (total === 1 ? " report" : " reports");
    return shown + " of " + total + " reports";
  }

  function setNav(view) {
    var current = view === "calendar" ? "calendar" : view === "missing" ? "" : "list";
    document.querySelectorAll(".nav a").forEach(function (link) {
      if (link.getAttribute("data-nav") === current) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
  }

  function focusHeading() {
    var heading = content.querySelector("h1");
    if (!heading) {
      content.focus();
      return;
    }
    if (!heading.hasAttribute("tabindex")) heading.setAttribute("tabindex", "-1");
    heading.focus();
  }

  function optionList(select, choices) {
    var html = '<option value="">' + esc(choices.all) + "</option>";
    choices.items.forEach(function (item) {
      html += '<option value="' + esc(item.value) + '">' + esc(item.label) + "</option>";
    });
    select.innerHTML = html;
  }

  function mountList() {
    var agencies = [];
    var frequencies = [];
    catalog.entries.forEach(function (entry) {
      if (agencies.indexOf(entry.publisher.agency) === -1) agencies.push(entry.publisher.agency);
      if (frequencies.indexOf(entry.frequency) === -1) frequencies.push(entry.frequency);
    });
    agencies.sort(function (a, b) { return a.localeCompare(b); });

    content.innerHTML =
      '<h1>Catalog</h1>' +
      '<p class="lede">Official annual and semiannual reports published by the U.S. federal government: budgets, economic and trustees reports, financial statements, and oversight reports.</p>' +
      '<p class="caveat">Release months combine the statutory due month and the month of the latest verified edition. They are not a multi-year average.</p>' +
      '<div class="layout">' +
      '<form id="filters" aria-labelledby="filter-heading" autocomplete="off">' +
      '<h2 id="filter-heading" class="filter-title">Find a report</h2>' +
      '<div class="field"><label for="q">Search</label>' +
      '<input id="q" name="q" type="search" placeholder="Name, agency, citation" autocomplete="off" aria-describedby="search-hint">' +
      '<p id="search-hint" class="hint">Searches names, agencies, citations, notes, and examples.</p></div>' +
      '<div class="field"><label for="category">Category</label><select id="category" name="category"></select></div>' +
      '<div class="field"><label for="publisher">Publisher</label><select id="publisher" name="publisher"></select></div>' +
      '<div class="field"><label for="frequency">Frequency</label><select id="frequency" name="frequency"></select></div>' +
      '<div class="field"><label for="month">Release month</label><select id="month" name="month"></select></div>' +
      '<button type="button" id="clear">Clear filters</button>' +
      "</form>" +
      '<div class="results"><p class="count" id="result-count" aria-live="polite" aria-atomic="true"></p><div id="results"></div></div>' +
      "</div>";

    optionList(document.getElementById("category"), {
      all: "All categories",
      items: catalog.categories.map(function (slug) {
        return { value: slug, label: categoryLabel(slug) };
      })
    });
    optionList(document.getElementById("publisher"), {
      all: "All publishers",
      items: agencies.map(function (agency) { return { value: agency, label: agency }; })
    });
    optionList(document.getElementById("frequency"), {
      all: "All frequencies",
      items: frequencies.map(function (frequency) { return { value: frequency, label: frequency }; })
    });
    optionList(document.getElementById("month"), {
      all: "All months",
      items: MONTHS.slice(1).map(function (name, index) {
        return { value: String(index + 1), label: name };
      })
    });

    var form = document.getElementById("filters");
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      onFilterChange();
    });
    document.getElementById("q").addEventListener("input", onFilterChange);
    ["category", "publisher", "frequency", "month"].forEach(function (id) {
      document.getElementById(id).addEventListener("change", onFilterChange);
    });
    document.getElementById("clear").addEventListener("click", function () {
      applyForm({ q: "", category: "", publisher: "", frequency: "", month: "" });
      onFilterChange();
      document.getElementById("q").focus();
    });
    listMounted = true;
  }

  function onFilterChange() {
    var filters = readForm();
    var next = buildListHash(filters);
    var current = location.hash || "#/";
    if (current !== next) history.replaceState(null, "", next);
    paintResults(filters);
  }

  function renderCard(entry) {
    return (
      "<li><a class=\"card\" href=\"#/report/" + encodeURIComponent(entry.id) + "\">" +
      '<div class="card-top"><span class="pill">' + esc(entry.frequency) + "</span>" +
      unverifiedBadge(entry) + "</div>" +
      "<h3>" + esc(entry.name) + "</h3>" +
      '<p class="pub">' + fact(entry.publisher.agency) + "</p>" +
      '<p class="line"><span class="k">Due</span> ' + fact(entry.due.rule) + "</p>" +
      '<p class="line"><span class="k">Latest</span> ' + fact(entry.latest_edition.label) +
      " · " + formatWhen(entry.latest_edition.release_date) + "</p>" +
      '<p class="line"><span class="k">Months</span> ' + esc(monthPhrase(entry)) + "</p>" +
      "</a></li>"
    );
  }

  function paintResults(filters) {
    var entries = filteredEntries(filters);
    var total = catalog.entries.length;
    document.getElementById("result-count").textContent = countLabel(entries.length, total);
    var clear = document.getElementById("clear");
    var active = Boolean(
      filters.q.trim() || filters.category || filters.publisher || filters.frequency || filters.month
    );
    clear.disabled = !active;

    if (!entries.length) {
      document.getElementById("results").innerHTML =
        '<p class="empty">No reports match this search and these filters.</p>';
      return;
    }

    var groups = new Map();
    catalog.categories.forEach(function (category) { groups.set(category, []); });
    var extras = new Map();
    entries.forEach(function (entry) {
      if (groups.has(entry.category)) groups.get(entry.category).push(entry);
      else {
        if (!extras.has(entry.category)) extras.set(entry.category, []);
        extras.get(entry.category).push(entry);
      }
    });

    var html = "";
    function addGroup(category, items) {
      if (!items.length) return;
      html += '<section class="group"><h2>' + esc(categoryLabel(category)) + "</h2><ul class=\"cards\">";
      items.forEach(function (entry) { html += renderCard(entry); });
      html += "</ul></section>";
    }
    catalog.categories.forEach(function (category) { addGroup(category, groups.get(category)); });
    extras.forEach(function (items, category) { addGroup(category, items); });
    document.getElementById("results").innerHTML = html;
  }

  function renderList(route, focus) {
    if (!listMounted) mountList();
    var filters = filtersFromParams(route.params);
    applyForm(filters);
    paintResults(readForm());
    if (focus) focusHeading();
  }

  function renderCalendar(focus) {
    listMounted = false;
    var buckets = MONTHS.map(function () { return []; });
    var unscheduled = [];
    catalog.entries.forEach(function (entry) {
      var months = entry.typical_release_months || [];
      if (!months.length) unscheduled.push(entry);
      months.forEach(function (month) {
        if (buckets[month]) buckets[month].push(entry);
      });
    });

    var html =
      "<h1>Release calendar</h1>" +
      '<p class="lede">Reports are placed in the statutory due month and in the month of the latest verified edition, when those months are known.</p>' +
      '<p class="caveat">This is not a historical average. Open a report to read the basis for its months. Reports with no month on record are listed after the year.</p>' +
      '<div class="months">';

    for (var month = 1; month <= 12; month += 1) {
      var items = buckets[month];
      var count = items.length === 1 ? "1 report" : items.length + " reports";
      html += '<section class="month" aria-labelledby="month-' + month + '">';
      html += '<h2 id="month-' + month + '">' + MONTHS[month] + "</h2>";
      html += '<p class="count-label">' + (items.length ? count : "None listed") + "</p>";
      if (items.length) {
        html += '<ul class="month-list">';
        items.forEach(function (entry) {
          html += "<li><a href=\"#/report/" + encodeURIComponent(entry.id) + "\">" + esc(entry.name) + "</a>";
          html += '<p class="agency-line">' + esc(entry.publisher.agency) + "</p>";
          if ((entry.unverified_fields || []).length) html += unverifiedBadge(entry);
          html += "</li>";
        });
        html += "</ul>";
      }
      html += "</section>";
    }
    html += "</div>";

    if (unscheduled.length) {
      html += '<section class="panel wide unscheduled"><h2>No typical month recorded</h2><ul class="month-list">';
      unscheduled.forEach(function (entry) {
        html += "<li><a href=\"#/report/" + encodeURIComponent(entry.id) + "\">" + esc(entry.name) + "</a>";
        html += '<p class="agency-line">' + esc(entry.publisher.agency) + "</p></li>";
      });
      html += "</ul></section>";
    }

    content.innerHTML = html;
    if (focus) focusHeading();
  }

  function linkRow(entry, label, url, shown) {
    if (url) shown.add(url);
    var check = url ? checkFor(entry, url) : null;
    var bits = check ? statusBits(check.status) : null;
    var html = '<div class="linkrow"><div class="linkrow-head"><span class="link-label">' + esc(label) + "</span>";
    if (bits) html += '<span class="badge ' + bits.cls + '">' + esc(bits.label) + "</span>";
    html += "</div>";
    if (url === "unverified") {
      html += '<p><span class="badge unverified">Unverified</span> <span class="sr-only">' + esc(label) + " was not confirmed.</span></p>";
    } else {
      var href = safeUrl(url);
      if (!href) {
        html += "<p>" + fact(url) + "</p>";
      } else {
        var host = hostOf(url);
        var text = host ? label + " on " + host : label;
        html += '<p><a href="' + esc(href) + '">' + esc(text) + "</a></p>";
        html += '<p class="url">' + esc(url) + "</p>";
      }
    }
    if (bits && bits.detail) html += '<p class="check">' + esc(bits.detail) + "</p>";
    html += "</div>";
    return html;
  }

  function labelize(key) {
    var words = {
      pdf: "PDF",
      url: "URL",
      govinfo: "GovInfo",
      whitehouse: "White House",
      a11: "A-11",
      fsoc: "FSOC",
      cbo: "CBO",
      omb: "OMB"
    };
    return String(key)
      .split("_")
      .map(function (word) {
        return words[word] || word.charAt(0).toUpperCase() + word.slice(1);
      })
      .join(" ");
  }

  function renderReport(id, focus) {
    listMounted = false;
    var entry = byId.get(id);
    if (!entry) {
      content.innerHTML =
        "<h1>Report not found</h1>" +
        "<p>No catalog entry matches that link.</p>" +
        '<p class="back"><a href="#/">Back to the catalog</a></p>';
      document.title = "Report not found — USAnnual.report";
      if (focus) focusHeading();
      return;
    }

    document.title = entry.name + " — USAnnual.report";
    var shown = new Set();
    var links = linkRow(entry, "Landing page", entry.landing_url, shown) +
      linkRow(entry, "PDF", entry.pdf_url, shown);
    var notes = "";
    Object.keys(entry.alt_urls || {}).forEach(function (key) {
      var value = entry.alt_urls[key];
      if (typeof value === "string" && /^https?:\/\//i.test(value.trim())) {
        links += linkRow(entry, labelize(key), value, shown);
      } else {
        notes += '<p class="note"><strong>' + esc(labelize(key)) + ".</strong> " + esc(value) + "</p>";
      }
    });

    var banner = "";
    if ((entry.unverified_fields || []).length) {
      banner = '<aside class="unverified-banner" role="note"><h2>Unverified fields</h2>' +
        "<p>These facts could not be confirmed on an official .gov source. They were not guessed.</p><ul>";
      entry.unverified_fields.forEach(function (field) {
        banner += "<li>" + esc(field) + "</li>";
      });
      banner += "</ul></aside>";
    }

    var examples = "";
    if ((entry.examples || []).length) {
      examples = '<section class="panel wide"><h2>Agency examples</h2><ul class="examples">';
      entry.examples.forEach(function (example) {
        examples += "<li><h3>" + esc(example.agency) + "</h3>";
        examples += "<p>" + fact(example.edition) + "</p>";
        examples += '<p class="line"><span class="k">Released</span> ' + formatWhen(example.release_date) + "</p>";
        examples += linkRow(entry, "Example landing page", example.landing_url, shown);
        examples += linkRow(entry, "Example PDF", example.pdf_url, shown);
        if (example.note) examples += '<p class="note">' + esc(example.note) + "</p>";
        examples += "</li>";
      });
      examples += "</ul></section>";
    }

    var sources = '<section class="panel wide"><h2>Verification</h2><ul class="sources">';
    (entry.verification || []).forEach(function (item) {
      var href = safeUrl(item.source);
      sources += "<li><span class=\"field-path\">" + esc(item.field) + "</span>";
      if (href) {
        sources += '<p><a href="' + esc(href) + '">' + esc(item.source) + "</a></p>";
      } else {
        sources += "<p>" + esc(item.source) + "</p>";
      }
      sources += '<p class="note">' + esc(item.note) + "</p></li>";
    });
    sources += "</ul></section>";

    var leftover = (entry.url_checks || []).filter(function (check) { return !shown.has(check.url); });
    var other = "";
    if (leftover.length) {
      other = '<section class="panel wide"><h2>Other link checks</h2>';
      leftover.forEach(function (check) {
        other += linkRow(entry, check.label, check.url, shown);
      });
      other += "</section>";
    }

    var statutory = entry.due.statutory ? "Required by statute" : "Not a statutory due date";

    content.innerHTML =
      '<nav class="crumb" aria-label="Breadcrumb"><a href="#/">Catalog</a>' +
      '<span aria-hidden="true">/</span><span aria-current="page">' + esc(entry.name) + "</span></nav>" +
      '<p class="eyebrow">' + esc(categoryLabel(entry.category)) + " · " + esc(entry.frequency) + "</p>" +
      "<h1>" + esc(entry.name) + "</h1>" +
      '<p class="publisher"><span class="k">Publisher</span> ' + fact(entry.publisher.agency) +
      " · " + fact(entry.publisher.office) + "</p>" +
      banner +
      '<div class="facts">' +
      '<section class="panel"><h2>Legal basis</h2><p class="citation">' + fact(entry.legal_basis.citation) + "</p>" +
      "<p>" + fact(entry.legal_basis.summary) + "</p></section>" +
      '<section class="panel"><h2>Due</h2><p>' + fact(entry.due.rule) + "</p>" +
      "<dl><dt>Next due</dt><dd>" + fact(entry.due.next_due) + "</dd>" +
      "<dt>Statutory</dt><dd>" + esc(statutory) + "</dd></dl></section>" +
      '<section class="panel"><h2>Latest edition</h2>' +
      "<dl><dt>Edition</dt><dd>" + fact(entry.latest_edition.label) + "</dd>" +
      "<dt>Period</dt><dd>" + fact(entry.latest_edition.period) + "</dd>" +
      "<dt>Release date</dt><dd>" + formatWhen(entry.latest_edition.release_date) + "</dd></dl>" +
      '<p class="note">' + esc(entry.latest_edition.release_date_note) + "</p></section>" +
      '<section class="panel"><h2>Official links</h2>' + links + notes + "</section>" +
      "</div>" +
      '<section class="panel wide"><h2>Release months</h2><p>' + esc(monthPhrase(entry)) + "</p>" +
      '<p class="note">' + esc(entry.typical_release_months_basis) + "</p></section>" +
      examples +
      sources +
      other +
      '<p class="back"><a href="#/">Back to the catalog</a></p>';

    if (focus) focusHeading();
  }

  function renderMissing(focus) {
    listMounted = false;
    document.title = "Page not found — USAnnual.report";
    content.innerHTML =
      "<h1>Page not found</h1><p>That address is not part of this catalog.</p>" +
      '<p class="back"><a href="#/">Back to the catalog</a></p>';
    if (focus) focusHeading();
  }

  function renderError(err) {
    listMounted = false;
    var hint = location.protocol === "file:"
      ? "Open the built site with a local web server. From the repository: python3 scripts/build.py, then python3 -m http.server 8000 --directory dist."
      : "Rebuild with python3 scripts/build.py and serve the dist directory.";
    content.innerHTML = "<h1>Catalog unavailable</h1><p>" + esc(err.message) + "</p><p>" + esc(hint) + "</p>";
  }

  function render() {
    try {
      var route = parseRoute();
      var first = renderedView === null;
      var focus = first ? route.view !== "list" : renderedView !== route.view;
      renderedView = route.view;
      setNav(route.view);
      if (route.view === "list") {
        document.title = "USAnnual.report — Official annual reports of the U.S. government";
        renderList(route, focus);
      } else if (route.view === "calendar") {
        document.title = "Release calendar — USAnnual.report";
        renderCalendar(focus);
      } else if (route.view === "report") {
        renderReport(route.id, focus);
      } else {
        renderMissing(focus);
      }
    } catch (err) {
      renderError(err);
    }
  }

  function init() {
    fetch("data/catalog.json", { cache: "no-cache" })
      .then(function (response) {
        if (!response.ok) throw new Error("Could not load data/catalog.json (HTTP " + response.status + ").");
        return response.json();
      })
      .then(function (data) {
        if (!data || !Array.isArray(data.entries)) throw new Error("Catalog has no entries array.");
        catalog = data;
        byId = new Map(data.entries.map(function (entry) { return [entry.id, entry]; }));
        searchIndex = data.entries.map(function (entry) {
          return { entry: entry, text: haystack(entry) };
        });
        if (!location.hash) history.replaceState(null, "", "#/");
        window.addEventListener("hashchange", render);
        render();
      })
      .catch(function (err) {
        renderError(err);
      });
  }

  init();
})();
