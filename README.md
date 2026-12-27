# CleanPaste

[![CI](https://github.com/aguirre546/clean-paste/actions/workflows/ci.yml/badge.svg)](https://github.com/aguirre546/clean-paste/actions/workflows/ci.yml)

CleanPaste is a zero-dependency, local-first browser utility for cleaning messy copied text and tabular data. Paste on the left, get cleaned output on the right, then copy or download the result. Nothing is uploaded.

## Features

- Split-pane UI with live or one-click cleaning, copy, download, and light/dark mode
- Whitespace cleanup: trim lines, collapse extra spaces, remove blank lines, normalize line endings
- Deduplicate lines (case-sensitive or case-insensitive) and sort A-Z, Z-A, or naturally
- Extract emails, URLs, or phone numbers into a clean list or CSV
- Convert between CSV, JSON, and Markdown tables, including quoted CSV fields
- Normalize messy `Name - email` lines or delimited lists into clean CSV
- Live stats: lines, words, characters, unique lines, and a rough token estimate
- Sample presets so you can try the tool in one click

## Quick start

```bash
npm start
```

Then open [http://127.0.0.1:3000](http://127.0.0.1:3000).

You can also serve the `public/` folder with any static file server. The app is plain HTML, CSS, and ES modules, so it works as a static site.

```bash
npm test
```

`npm test` uses Node's built-in test runner. There are no npm dependencies to install.

## Usage

1. Paste text into the left pane, or click a sample preset.
2. Choose a transformation: clean whitespace, dedupe, sort, extract, convert, or normalize a list. Choosing a transformation always updates the right pane.
3. Leave **Live clean** on to update the right pane as you type, or turn it off and click **Clean now**.
4. To chain steps, click **Use output as input**, then pick the next transformation.
5. Copy the result or download it as `.txt`, `.csv`, `.json`, or `.md`.

Keyboard shortcut: `Ctrl/Cmd+Enter` runs the current transformation.

## Examples

**Messy notes**

```text
  Meeting notes

Follow   up    with   design     team
```

Clean whitespace produces:

```text
Meeting notes
Follow up with design team
```

**Messy contacts**

```text
Alice Johnson  -  alice@example.com
Bob Smith, bob@example.com
Eve Adams <eve@example.com>
```

Normalize list produces:

```csv
name,email
Alice Johnson,alice@example.com
Bob Smith,bob@example.com
Eve Adams,eve@example.com
```

**CSV to Markdown**

```csv
name,email
"Smith, John",john@example.com
```

becomes:

```markdown
| name | email |
| --- | --- |
| Smith, John | john@example.com |
```

## Project layout

```text
public/lib/cleanpaste.js   Core transformations (ES module)
public/                    Static UI
server.js                  Tiny Node static server
tests/                     Unit tests using node:test
```

## Privacy

CleanPaste runs entirely in the browser. Pasted text is not sent to a server.

## License

MIT
