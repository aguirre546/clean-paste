/**
 * CleanPaste core transformations.
 * Zero-dependency ES module — usable in the browser and in Node tests.
 */

const EMAIL_RE =
  /[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+/g;

const URL_RE =
  /\b(?:https?:\/\/|www\.)[^\s<>"'`]+/gi;

const PHONE_CANDIDATE_RE =
  /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,4}\)?[\s.-]?)?\d{3}[\s.-]?\d{4}(?:\s*(?:x|ext\.?)\s*\d{1,6})?/gi;

export const ACTIONS = Object.freeze({
  CLEAN: "clean",
  DEDUPE: "dedupe",
  SORT: "sort",
  EXTRACT_EMAILS: "extract-emails",
  EXTRACT_URLS: "extract-urls",
  EXTRACT_PHONES: "extract-phones",
  CSV_TO_JSON: "csv-to-json",
  CSV_TO_MARKDOWN: "csv-to-markdown",
  JSON_TO_CSV: "json-to-csv",
  JSON_TO_MARKDOWN: "json-to-markdown",
  MARKDOWN_TO_CSV: "markdown-to-csv",
  MARKDOWN_TO_JSON: "markdown-to-json",
  NORMALIZE_LIST: "normalize-list",
});

export function normalizeLineEndings(text) {
  return String(text ?? "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
}

export function trimWhitespace(text) {
  const normalized = normalizeLineEndings(text);
  return normalized
    .split("\n")
    .map((line) => line.trim())
    .join("\n")
    .trim();
}

export function collapseSpaces(text) {
  return normalizeLineEndings(text)
    .split("\n")
    .map((line) => line.replace(/[^\S\n]+/g, " "))
    .join("\n");
}

export function removeBlankLines(text) {
  return normalizeLineEndings(text)
    .split("\n")
    .filter((line) => line.trim() !== "")
    .join("\n");
}

export function cleanText(text, options = {}) {
  const {
    trim = true,
    collapse = true,
    blankLines = true,
  } = options;

  let result = normalizeLineEndings(text);
  if (collapse) result = collapseSpaces(result);
  if (trim) result = trimWhitespace(result);
  if (blankLines) result = removeBlankLines(result);
  return result;
}

function splitLines(text) {
  const normalized = normalizeLineEndings(text);
  if (normalized === "") return [];
  return normalized.split("\n");
}

function joinLines(lines) {
  return lines.join("\n");
}

export function dedupeLines(text, options = {}) {
  const { caseInsensitive = false, trim = true } = options;
  const seen = new Set();
  const kept = [];

  for (const raw of splitLines(text)) {
    const comparable = trim ? raw.trim() : raw;
    if (comparable === "" && trim) {
      continue;
    }
    const key = caseInsensitive ? comparable.toLowerCase() : comparable;
    if (seen.has(key)) continue;
    seen.add(key);
    kept.push(trim ? comparable : raw);
  }

  return joinLines(kept);
}

function naturalCompare(a, b) {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
}

function lexicalCompare(a, b) {
  return a.localeCompare(b, undefined, { sensitivity: "variant" });
}

export function sortLines(text, options = {}) {
  const {
    order = "az",
    natural = false,
    caseInsensitive = false,
    trim = true,
    dropBlank = true,
  } = options;
  const lines = splitLines(text)
    .map((line) => (trim ? line.trim() : line))
    .filter((line) => !(dropBlank && line.trim() === ""));
  const compare = natural || order === "natural" || order === "natural-za"
    ? naturalCompare
    : lexicalCompare;

  const sorted = [...lines].sort((left, right) => {
    const a = caseInsensitive ? left.toLowerCase() : left;
    const b = caseInsensitive ? right.toLowerCase() : right;
    return compare(a, b);
  });

  if (order === "za" || order === "natural-za") {
    sorted.reverse();
  }

  return joinLines(sorted);
}

function uniquePreserve(items, caseInsensitive = false) {
  const seen = new Set();
  const out = [];
  for (const item of items) {
    const key = caseInsensitive ? item.toLowerCase() : item;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

function stripTrailingPunctuation(value) {
  return value.replace(/[),.;:!?]+$/g, "");
}

export function extractEmails(text) {
  const matches = normalizeLineEndings(text).match(EMAIL_RE) ?? [];
  return uniquePreserve(matches.map((item) => item.replace(/[.,;:]+$/g, "")), true);
}

export function extractUrls(text) {
  const matches = normalizeLineEndings(text).match(URL_RE) ?? [];
  const cleaned = matches.map((item) => {
    let url = stripTrailingPunctuation(item);
    if (url.endsWith(")") && (url.match(/\(/g) ?? []).length < (url.match(/\)/g) ?? []).length) {
      url = url.slice(0, -1);
    }
    return url;
  });
  return uniquePreserve(cleaned, true);
}

function digitCount(value) {
  return (value.match(/\d/g) ?? []).length;
}

export function extractPhones(text) {
  const source = normalizeLineEndings(text);
  const matches = source.match(PHONE_CANDIDATE_RE) ?? [];
  const phones = [];

  for (const match of matches) {
    const digits = digitCount(match);
    if (digits < 10 || digits > 15) continue;
    phones.push(match.trim().replace(/\s+/g, " "));
  }

  return uniquePreserve(phones, true);
}

export function toList(items) {
  return items.join("\n");
}

export function escapeCsvField(value) {
  const text = value == null ? "" : String(value);
  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function toCsv(rows) {
  return rows.map((row) => row.map(escapeCsvField).join(",")).join("\n");
}

export function itemsToCsv(items, header = "value") {
  const rows = [[header], ...items.map((item) => [item])];
  return toCsv(rows);
}

export function parseCsv(text, options = {}) {
  const { delimiter = "," } = options;
  const source = normalizeLineEndings(text);
  if (source.trim() === "") return [];

  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;
  let i = 0;

  while (i < source.length) {
    const char = source[i];

    if (inQuotes) {
      if (char === '"') {
        if (source[i + 1] === '"') {
          field += '"';
          i += 2;
          continue;
        }
        inQuotes = false;
        i += 1;
        continue;
      }
      field += char;
      i += 1;
      continue;
    }

    if (char === '"') {
      inQuotes = true;
      i += 1;
      continue;
    }

    if (char === delimiter) {
      row.push(field);
      field = "";
      i += 1;
      continue;
    }

    if (char === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
      i += 1;
      continue;
    }

    field += char;
    i += 1;
  }

  if (inQuotes) {
    throw new Error("Unclosed quoted field in CSV input.");
  }

  row.push(field);
  if (row.length > 1 || row[0] !== "" || rows.length === 0) {
    rows.push(row);
  }

  return rows;
}

function detectDelimiter(text) {
  const sample = normalizeLineEndings(text).split("\n").find((line) => line.trim() !== "") ?? "";
  const candidates = [",", "\t", ";", "|"];
  let best = ",";
  let bestCount = -1;

  for (const delimiter of candidates) {
    const count = parseCsv(sample, { delimiter })[0]?.length ?? 0;
    if (count > bestCount) {
      best = delimiter;
      bestCount = count;
    }
  }

  return best;
}

function rowsToObjects(rows) {
  if (rows.length === 0) return [];
  const headers = rows[0].map((header, index) => {
    const name = String(header ?? "").trim();
    return name === "" ? `column_${index + 1}` : name;
  });

  return rows.slice(1).map((row) => {
    const obj = {};
    headers.forEach((header, index) => {
      obj[header] = row[index] ?? "";
    });
    return obj;
  });
}

function collectHeaders(objects) {
  const headers = [];
  const seen = new Set();
  for (const obj of objects) {
    for (const key of Object.keys(obj)) {
      if (seen.has(key)) continue;
      seen.add(key);
      headers.push(key);
    }
  }
  return headers;
}

function cellValue(value) {
  if (value == null) return "";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

function objectsToRows(objects) {
  if (!Array.isArray(objects) || objects.length === 0) return [];
  const headers = collectHeaders(objects);
  const rows = [headers];
  for (const obj of objects) {
    rows.push(headers.map((header) => cellValue(obj?.[header])));
  }
  return rows;
}

function parseJsonTable(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("Input is not valid JSON.");
  }

  if (Array.isArray(data)) {
    if (data.length === 0) return [];
    if (data.every((item) => item && typeof item === "object" && !Array.isArray(item))) {
      return objectsToRows(data);
    }
    if (data.every((item) => Array.isArray(item))) {
      return data.map((row) => row.map(cellValue));
    }
    return [["value"], ...data.map((item) => [cellValue(item)])];
  }

  if (data && typeof data === "object") {
    return objectsToRows([data]);
  }

  return [["value"], [cellValue(data)]];
}

function escapeMarkdownCell(value) {
  return String(value ?? "").replace(/\|/g, "\\|").replace(/\n/g, " ");
}

export function rowsToMarkdown(rows) {
  if (rows.length === 0) return "";
  const width = Math.max(...rows.map((row) => row.length), 1);
  const padded = rows.map((row) => {
    const next = [...row];
    while (next.length < width) next.push("");
    return next.map(escapeMarkdownCell);
  });

  const header = padded[0];
  const separator = header.map(() => "---");
  const body = padded.slice(1);
  const lines = [
    `| ${header.join(" | ")} |`,
    `| ${separator.join(" | ")} |`,
    ...body.map((row) => `| ${row.join(" | ")} |`),
  ];
  return lines.join("\n");
}

export function parseMarkdownTable(text) {
  const lines = splitLines(text)
    .map((line) => line.trim())
    .filter((line) => line !== "");

  const tableLines = lines.filter((line) => line.includes("|"));
  if (tableLines.length === 0) {
    throw new Error("No Markdown table found in the input.");
  }

  const rows = [];
  for (const line of tableLines) {
    if (/^\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?$/.test(line)) {
      continue;
    }
    const trimmed = line.replace(/^\|/, "").replace(/\|$/, "");
    const cells = [];
    let current = "";
    for (let i = 0; i < trimmed.length; i += 1) {
      const char = trimmed[i];
      if (char === "\\" && trimmed[i + 1] === "|") {
        current += "|";
        i += 1;
        continue;
      }
      if (char === "|") {
        cells.push(current.trim());
        current = "";
        continue;
      }
      current += char;
    }
    cells.push(current.trim());
    rows.push(cells);
  }

  if (rows.length === 0) {
    throw new Error("No Markdown table found in the input.");
  }

  return rows;
}

function assertNotJson(text, hint) {
  const trimmed = normalizeLineEndings(text).trim();
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    throw new Error(`Input looks like JSON. ${hint}`);
  }
}

export function csvToJson(text) {
  assertNotJson(text, "Use JSON → CSV or JSON → Markdown instead.");
  const delimiter = detectDelimiter(text);
  const rows = parseCsv(text, { delimiter });
  return JSON.stringify(rowsToObjects(rows), null, 2);
}

export function jsonToCsv(text) {
  return toCsv(parseJsonTable(text));
}

export function csvToMarkdown(text) {
  assertNotJson(text, "Use JSON → Markdown instead.");
  const delimiter = detectDelimiter(text);
  return rowsToMarkdown(parseCsv(text, { delimiter }));
}

export function markdownToCsv(text) {
  return toCsv(parseMarkdownTable(text));
}

export function jsonToMarkdown(text) {
  return rowsToMarkdown(parseJsonTable(text));
}

export function markdownToJson(text) {
  return JSON.stringify(rowsToObjects(parseMarkdownTable(text)), null, 2);
}

const CONTACT_SPLIT_RE = /\s*(?:[-–—|,;/\t]|<>)\s*/;

function extractEmailFromLine(line) {
  const matches = line.match(EMAIL_RE);
  return matches ? matches[0] : null;
}

function looksLikeHeader(line) {
  const lower = line.toLowerCase();
  return (
    /^(name|full name|contact)\s*[,|\t;-]\s*(e-?mail|email address)/.test(lower) ||
    /^(e-?mail|email address)\s*[,|\t;-]\s*(name|full name|contact)/.test(lower)
  );
}

function parseContactLine(line) {
  const trimmed = line.trim();
  if (!trimmed) return null;

  const angle = trimmed.match(/^(.*)<\s*([^>]+)\s*>\s*$/);
  if (angle) {
    const email = extractEmailFromLine(angle[2]) ?? angle[2].trim();
    const name = angle[1].trim().replace(/^["']|["']$/g, "").trim();
    return { name, email };
  }

  const email = extractEmailFromLine(trimmed);
  if (email) {
    let name = trimmed.replace(email, " ");
    name = name.replace(/[<>]/g, " ");
    name = name.replace(CONTACT_SPLIT_RE, " ");
    name = name.replace(/\s+/g, " ").trim();
    name = name.replace(/^["']|["']$/g, "").trim();
    return { name, email };
  }

  const parts = trimmed.split(CONTACT_SPLIT_RE).map((part) => part.trim()).filter(Boolean);
  if (parts.length >= 2) {
    return { name: parts[0], email: parts.slice(1).join(" ") };
  }

  const csvParts = parseCsv(trimmed)[0] ?? [];
  if (csvParts.length >= 2) {
    return { name: csvParts[0].trim(), email: csvParts.slice(1).join(", ").trim() };
  }

  return { name: trimmed, email: "" };
}

export function normalizeContactList(text) {
  const lines = splitLines(text);
  const rows = [["name", "email"]];
  const seen = new Set();

  for (const line of lines) {
    if (line.trim() === "") continue;
    if (looksLikeHeader(line.trim()) && rows.length === 1) continue;
    const parsed = parseContactLine(line);
    if (!parsed) continue;
    const key = `${parsed.name.toLowerCase()}|${parsed.email.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    rows.push([parsed.name, parsed.email]);
  }

  return toCsv(rows);
}

export function normalizeDelimitedList(text, options = {}) {
  const source = normalizeLineEndings(text).trim();
  if (!source) return "";

  const delimiter = options.delimiter ?? detectDelimiter(source);
  const rows = parseCsv(source, { delimiter }).map((row) =>
    row.map((cell) => cell.trim()),
  );
  return toCsv(rows);
}

export function computeStats(text) {
  const normalized = normalizeLineEndings(text);
  const characters = normalized.length;
  const lines = normalized === "" ? 0 : normalized.split("\n").length;
  const words = normalized.trim() === "" ? 0 : normalized.trim().split(/\s+/).length;
  const uniqueLines = new Set(
    splitLines(normalized).map((line) => line),
  ).size;
  const tokens = characters === 0 ? 0 : Math.ceil(characters / 4);

  return { lines, words, characters, uniqueLines, tokens };
}

function formatExtract(items, options, header) {
  if (options.format === "csv") {
    return itemsToCsv(items, header);
  }
  return toList(items);
}

export function applyTransform(input, spec = {}) {
  const action = spec.action ?? ACTIONS.CLEAN;
  const options = spec.options ?? {};

  try {
    let output = "";

    switch (action) {
      case ACTIONS.CLEAN:
        output = cleanText(input, options);
        break;
      case ACTIONS.DEDUPE:
        output = dedupeLines(input, options);
        if (options.sort) {
          output = sortLines(output, options);
        }
        break;
      case ACTIONS.SORT:
        output = sortLines(input, options);
        break;
      case ACTIONS.EXTRACT_EMAILS:
        output = formatExtract(extractEmails(input), options, "email");
        break;
      case ACTIONS.EXTRACT_URLS:
        output = formatExtract(extractUrls(input), options, "url");
        break;
      case ACTIONS.EXTRACT_PHONES:
        output = formatExtract(extractPhones(input), options, "phone");
        break;
      case ACTIONS.CSV_TO_JSON:
        output = csvToJson(input);
        break;
      case ACTIONS.CSV_TO_MARKDOWN:
        output = csvToMarkdown(input);
        break;
      case ACTIONS.JSON_TO_CSV:
        output = jsonToCsv(input);
        break;
      case ACTIONS.JSON_TO_MARKDOWN:
        output = jsonToMarkdown(input);
        break;
      case ACTIONS.MARKDOWN_TO_CSV:
        output = markdownToCsv(input);
        break;
      case ACTIONS.MARKDOWN_TO_JSON:
        output = markdownToJson(input);
        break;
      case ACTIONS.NORMALIZE_LIST:
        output = options.mode === "delimited"
          ? normalizeDelimitedList(input, options)
          : normalizeContactList(input);
        break;
      default:
        throw new Error(`Unknown action: ${action}`);
    }

    return { ok: true, output, error: null };
  } catch (error) {
    return {
      ok: false,
      output: "",
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

export const PRESETS = Object.freeze({
  messyContacts: {
    id: "messy-contacts",
    label: "Messy Contact List",
    action: ACTIONS.NORMALIZE_LIST,
    options: { mode: "contacts" },
    input: `  Alice Johnson  -  alice@example.com
Bob Smith, bob@example.com
  CAROL WHITE | carol@example.com

Dave  Brown   dave.brown@example.com
Eve Adams <eve@example.com>
alice johnson - ALICE@example.com
Frank O'Brien; frank.obrien@example.com
  Gina  Lopez, gina.lopez@example.com  
`,
  },
  csvToMarkdown: {
    id: "csv-to-markdown",
    label: "Raw CSV to Markdown Table",
    action: ACTIONS.CSV_TO_MARKDOWN,
    options: {},
    input: `name,email,role
"Smith, John",john@example.com,Engineer
"O""Brien, Pat",pat@example.com,"Product, Design"
Ada Lovelace,ada@example.com,Analyst
"Line
Break",notes@example.com,Writer
`,
  },
  jsonToCsv: {
    id: "json-to-csv",
    label: "JSON to CSV",
    action: ACTIONS.JSON_TO_CSV,
    options: {},
    input: `[
  {"name": "Ada Lovelace", "email": "ada@example.com", "city": "London"},
  {"name": "Alan Turing", "email": "alan@example.com", "city": "Manchester"},
  {"name": "Grace Hopper", "email": "grace@example.com", "city": "New York"}
]
`,
  },
  messyNotes: {
    id: "messy-notes",
    label: "Messy Pasted Notes",
    action: ACTIONS.CLEAN,
    options: { trim: true, collapse: true, blankLines: true },
    input: `  Meeting notes


Follow   up    with   design     team
Follow   up    with   design     team

Ship   the    draft     on   Friday


`,
  },
});
