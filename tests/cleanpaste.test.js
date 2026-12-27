import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  ACTIONS,
  applyTransform,
  cleanText,
  collapseSpaces,
  computeStats,
  csvToJson,
  csvToMarkdown,
  dedupeLines,
  extractEmails,
  extractPhones,
  extractUrls,
  jsonToCsv,
  jsonToMarkdown,
  markdownToCsv,
  markdownToJson,
  normalizeContactList,
  normalizeDelimitedList,
  normalizeLineEndings,
  parseCsv,
  parseMarkdownTable,
  PRESETS,
  removeBlankLines,
  sortLines,
  toCsv,
  trimWhitespace,
} from "../public/lib/cleanpaste.js";

describe("line endings and whitespace", () => {
  it("normalizes CRLF and CR to LF", () => {
    assert.equal(normalizeLineEndings("a\r\nb\rc"), "a\nb\nc");
  });

  it("trims each line and the whole string", () => {
    assert.equal(trimWhitespace("  hello  \n  world  \n"), "hello\nworld");
  });

  it("collapses repeated spaces and tabs without removing newlines", () => {
    assert.equal(collapseSpaces("a   b\tc\n  d"), "a b c\n d");
  });

  it("removes blank lines", () => {
    assert.equal(removeBlankLines("a\n\n  \nb\n"), "a\nb");
  });

  it("runs the combined clean pipeline", () => {
    const input = "  Hello   world  \r\n\r\n\tSecond    line\t\r\n";
    assert.equal(cleanText(input), "Hello world\nSecond line");
  });

  it("can keep blank lines when asked", () => {
    assert.equal(
      cleanText("a\n\nb", { blankLines: false }),
      "a\n\nb",
    );
  });
});

describe("dedupe and sort", () => {
  it("deduplicates case-sensitively and keeps first occurrence", () => {
    assert.equal(dedupeLines("Apple\napple\nApple\nBanana"), "Apple\napple\nBanana");
  });

  it("deduplicates case-insensitively", () => {
    assert.equal(
      dedupeLines("Apple\napple\nBANANA\nbanana", { caseInsensitive: true }),
      "Apple\nBANANA",
    );
  });

  it("sorts A-Z and Z-A", () => {
    assert.equal(sortLines("pear\napple\nbanana", { order: "az" }), "apple\nbanana\npear");
    assert.equal(sortLines("pear\napple\nbanana", { order: "za" }), "pear\nbanana\napple");
  });

  it("trims lines and drops blanks when sorting", () => {
    assert.equal(
      sortLines("  pear\n\napple  \nbanana", { order: "az" }),
      "apple\nbanana\npear",
    );
  });

  it("sorts naturally so item2 comes before item10", () => {
    assert.equal(
      sortLines("item10\nitem2\nitem1", { order: "natural" }),
      "item1\nitem2\nitem10",
    );
    assert.equal(
      sortLines("item10\nitem2\nitem1", { order: "natural-za" }),
      "item10\nitem2\nitem1",
    );
  });

  it("can dedupe then sort through applyTransform", () => {
    const result = applyTransform("b\na\nb\nc", {
      action: ACTIONS.DEDUPE,
      options: { sort: true, order: "az" },
    });
    assert.equal(result.ok, true);
    assert.equal(result.output, "a\nb\nc");
  });
});

describe("extractors", () => {
  it("extracts unique emails", () => {
    const text = "Write to Ada@Example.com or ada@example.com, then bob@site.org.";
    assert.deepEqual(extractEmails(text), ["Ada@Example.com", "bob@site.org"]);
  });

  it("extracts URLs and strips trailing punctuation", () => {
    const text = "See https://example.com/path, and www.cleanpaste.dev/docs.";
    assert.deepEqual(extractUrls(text), [
      "https://example.com/path",
      "www.cleanpaste.dev/docs",
    ]);
  });

  it("extracts phone numbers with common punctuation", () => {
    const text = "Call (415) 555-2671 or +1 212-555-0199. Ignore 12345.";
    assert.deepEqual(extractPhones(text), ["(415) 555-2671", "+1 212-555-0199"]);
  });

  it("formats extracted values as CSV when requested", () => {
    const result = applyTransform("mail me at a@b.co and c@d.io", {
      action: ACTIONS.EXTRACT_EMAILS,
      options: { format: "csv" },
    });
    assert.equal(result.output, "email\na@b.co\nc@d.io");
  });
});

describe("CSV parsing and serialization", () => {
  it("parses quoted commas, escaped quotes, and embedded newlines", () => {
    const csv = 'name,note\n"Smith, John","He said ""hello"""\n"Line\nBreak",ok';
    assert.deepEqual(parseCsv(csv), [
      ["name", "note"],
      ["Smith, John", 'He said "hello"'],
      ["Line\nBreak", "ok"],
    ]);
  });

  it("round-trips CSV through toCsv", () => {
    const rows = [
      ["name", "city"],
      ["Ada, Countess", "London"],
      ['Quote "here"', "Paris"],
    ];
    assert.deepEqual(parseCsv(toCsv(rows)), rows);
  });

  it("throws on an unclosed quote", () => {
    assert.throws(() => parseCsv('a,"broken'), /Unclosed quoted field/);
  });
});

describe("CSV, JSON, and Markdown conversion", () => {
  const csv = 'name,email\n"Smith, John",john@example.com\nAda,ada@example.com';

  it("converts CSV to JSON objects", () => {
    assert.deepEqual(JSON.parse(csvToJson(csv)), [
      { name: "Smith, John", email: "john@example.com" },
      { name: "Ada", email: "ada@example.com" },
    ]);
  });

  it("converts JSON arrays of objects to CSV", () => {
    const json = JSON.stringify([
      { name: "Ada", city: "London" },
      { name: "Alan", city: "Manchester" },
    ]);
    assert.equal(jsonToCsv(json), "name,city\nAda,London\nAlan,Manchester");
  });

  it("converts CSV to a Markdown table and back", () => {
    const markdown = csvToMarkdown(csv);
    assert.equal(
      markdown,
      "| name | email |\n| --- | --- |\n| Smith, John | john@example.com |\n| Ada | ada@example.com |",
    );
    assert.equal(markdownToCsv(markdown), 'name,email\n"Smith, John",john@example.com\nAda,ada@example.com');
  });

  it("escapes pipes in Markdown cells", () => {
    const markdown = csvToMarkdown("expr,value\na|b,1");
    assert.match(markdown, /a\\\|b/);
    assert.deepEqual(parseMarkdownTable(markdown)[1], ["a|b", "1"]);
  });

  it("converts JSON to Markdown and Markdown to JSON", () => {
    const json = '[{"id":"1","task":"Write docs"}]';
    const markdown = jsonToMarkdown(json);
    assert.equal(markdown, "| id | task |\n| --- | --- |\n| 1 | Write docs |");
    assert.deepEqual(JSON.parse(markdownToJson(markdown)), [{ id: "1", task: "Write docs" }]);
  });

  it("detects tab-separated input when converting to JSON", () => {
    const tsv = "name\temail\nAda\tada@example.com";
    assert.deepEqual(JSON.parse(csvToJson(tsv)), [
      { name: "Ada", email: "ada@example.com" },
    ]);
  });

  it("returns a useful error for invalid JSON", () => {
    const result = applyTransform("{nope", { action: ACTIONS.JSON_TO_CSV });
    assert.equal(result.ok, false);
    assert.match(result.error, /valid JSON/);
  });

  it("rejects JSON input for CSV conversions", () => {
    const result = applyTransform('[{"name":"Ada"}]', { action: ACTIONS.CSV_TO_JSON });
    assert.equal(result.ok, false);
    assert.match(result.error, /looks like JSON/);
  });
});

describe("list normalization", () => {
  it("normalizes messy name/email lines into CSV", () => {
    const input = [
      "Alice Johnson  -  alice@example.com",
      "Bob Smith, bob@example.com",
      "CAROL WHITE | carol@example.com",
      "Eve Adams <eve@example.com>",
      "alice johnson - ALICE@example.com",
    ].join("\n");

    assert.equal(
      normalizeContactList(input),
      [
        "name,email",
        "Alice Johnson,alice@example.com",
        "Bob Smith,bob@example.com",
        "CAROL WHITE,carol@example.com",
        "Eve Adams,eve@example.com",
      ].join("\n"),
    );
  });

  it("quotes names that contain commas", () => {
    assert.equal(
      normalizeContactList(' "Smith, John" <john@example.com> '),
      'name,email\n"Smith, John",john@example.com',
    );
  });

  it("keeps apostrophes in names", () => {
    assert.equal(
      normalizeContactList("Frank O'Brien <frank.obrien@example.com>"),
      "name,email\nFrank O'Brien,frank.obrien@example.com",
    );
  });

  it("normalizes pipe-delimited rows into CSV", () => {
    assert.equal(
      normalizeDelimitedList("name | role\nAda | Analyst\nAlan | Researcher"),
      "name,role\nAda,Analyst\nAlan,Researcher",
    );
  });
});

describe("stats", () => {
  it("returns zeros for empty input", () => {
    assert.deepEqual(computeStats(""), {
      lines: 0,
      words: 0,
      characters: 0,
      uniqueLines: 0,
      tokens: 0,
    });
  });

  it("counts lines, words, characters, unique lines, and tokens", () => {
    const stats = computeStats("one two\none two\nthree");
    assert.equal(stats.lines, 3);
    assert.equal(stats.words, 5);
    assert.equal(stats.characters, 21);
    assert.equal(stats.uniqueLines, 2);
    assert.equal(stats.tokens, 6);
  });
});

describe("presets and applyTransform", () => {
  it("includes the required sample presets", () => {
    assert.equal(PRESETS.messyContacts.label, "Messy Contact List");
    assert.equal(PRESETS.csvToMarkdown.label, "Raw CSV to Markdown Table");
    assert.equal(PRESETS.jsonToCsv.label, "JSON to CSV");
  });

  it("cleans the messy notes preset", () => {
    const result = applyTransform(PRESETS.messyNotes.input, PRESETS.messyNotes);
    assert.equal(result.ok, true);
    assert.equal(
      result.output,
      "Meeting notes\nFollow up with design team\nFollow up with design team\nShip the draft on Friday",
    );
  });

  it("normalizes the messy contact preset", () => {
    const result = applyTransform(PRESETS.messyContacts.input, PRESETS.messyContacts);
    assert.equal(result.ok, true);
    assert.match(result.output, /^name,email\n/);
    assert.match(result.output, /Alice Johnson,alice@example.com/);
    assert.match(result.output, /Dave Brown,dave.brown@example.com/);
    assert.match(result.output, /Frank O'Brien,frank.obrien@example.com/);
    assert.equal(result.output.split("\n").length, 8);
    assert.equal(
      result.output.split("\n").filter((line) => /alice@example.com/i.test(line)).length,
      1,
    );
  });

  it("converts the CSV preset to a Markdown table", () => {
    const result = applyTransform(PRESETS.csvToMarkdown.input, PRESETS.csvToMarkdown);
    assert.equal(result.ok, true);
    assert.match(result.output, /^\| name \| email \| role \|/);
    assert.match(result.output, /Smith, John/);
    assert.match(result.output, /O"Brien, Pat/);
  });

  it("converts the JSON preset to CSV", () => {
    const result = applyTransform(PRESETS.jsonToCsv.input, PRESETS.jsonToCsv);
    assert.equal(result.ok, true);
    assert.equal(
      result.output.split("\n")[0],
      "name,email,city",
    );
    assert.match(result.output, /Grace Hopper,grace@example.com,New York/);
  });

  it("rejects unknown actions", () => {
    const result = applyTransform("hi", { action: "nope" });
    assert.equal(result.ok, false);
    assert.match(result.error, /Unknown action/);
  });
});
