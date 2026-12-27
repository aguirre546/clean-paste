import {
  ACTIONS,
  PRESETS,
  applyTransform,
  computeStats,
} from "./lib/cleanpaste.js";

const ACTION_GROUPS = [
  {
    label: "Clean",
    actions: [{ id: ACTIONS.CLEAN, label: "Clean whitespace" }],
  },
  {
    label: "Lines",
    actions: [
      { id: ACTIONS.DEDUPE, label: "Deduplicate" },
      { id: ACTIONS.SORT, label: "Sort" },
    ],
  },
  {
    label: "Extract",
    actions: [
      { id: ACTIONS.EXTRACT_EMAILS, label: "Emails" },
      { id: ACTIONS.EXTRACT_URLS, label: "URLs" },
      { id: ACTIONS.EXTRACT_PHONES, label: "Phones" },
    ],
  },
  {
    label: "Convert",
    actions: [
      { id: ACTIONS.CSV_TO_JSON, label: "CSV → JSON" },
      { id: ACTIONS.CSV_TO_MARKDOWN, label: "CSV → Markdown" },
      { id: ACTIONS.JSON_TO_CSV, label: "JSON → CSV" },
      { id: ACTIONS.JSON_TO_MARKDOWN, label: "JSON → Markdown" },
      { id: ACTIONS.MARKDOWN_TO_CSV, label: "Markdown → CSV" },
      { id: ACTIONS.MARKDOWN_TO_JSON, label: "Markdown → JSON" },
    ],
  },
  {
    label: "Lists",
    actions: [{ id: ACTIONS.NORMALIZE_LIST, label: "Normalize list" }],
  },
];

const DOWNLOAD_NAMES = {
  [ACTIONS.CSV_TO_JSON]: "cleanpaste.json",
  [ACTIONS.MARKDOWN_TO_JSON]: "cleanpaste.json",
  [ACTIONS.JSON_TO_CSV]: "cleanpaste.csv",
  [ACTIONS.MARKDOWN_TO_CSV]: "cleanpaste.csv",
  [ACTIONS.NORMALIZE_LIST]: "cleanpaste.csv",
  [ACTIONS.CSV_TO_MARKDOWN]: "cleanpaste.md",
  [ACTIONS.JSON_TO_MARKDOWN]: "cleanpaste.md",
};

const state = {
  action: ACTIONS.CLEAN,
  options: defaultOptions(ACTIONS.CLEAN),
};

const inputEl = document.querySelector("#input");
const outputEl = document.querySelector("#output");
const errorEl = document.querySelector("#error");
const liveToggle = document.querySelector("#live-toggle");
const themeToggle = document.querySelector("#theme-toggle");
const optionsEl = document.querySelector("#options");
const presetList = document.querySelector("#preset-list");
const actionGroups = document.querySelector("#action-groups");

function defaultOptions(action) {
  switch (action) {
    case ACTIONS.CLEAN:
      return { trim: true, collapse: true, blankLines: true };
    case ACTIONS.DEDUPE:
      return { caseInsensitive: false, sort: false, order: "az" };
    case ACTIONS.SORT:
      return { order: "az" };
    case ACTIONS.EXTRACT_EMAILS:
    case ACTIONS.EXTRACT_URLS:
    case ACTIONS.EXTRACT_PHONES:
      return { format: "list" };
    case ACTIONS.NORMALIZE_LIST:
      return { mode: "contacts" };
    default:
      return {};
  }
}

function currentSpec() {
  return { action: state.action, options: { ...state.options } };
}

function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  const dark = theme === "dark";
  themeToggle.setAttribute("aria-pressed", String(dark));
  themeToggle.textContent = dark ? "Light mode" : "Dark mode";
  localStorage.setItem("cleanpaste-theme", theme);
}

function initTheme() {
  const saved = localStorage.getItem("cleanpaste-theme");
  const preferred = window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
  setTheme(saved || preferred);
}

function renderPresets() {
  presetList.replaceChildren();
  for (const preset of Object.values(PRESETS)) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "chip";
    button.textContent = preset.label;
    button.addEventListener("click", () => {
      inputEl.value = preset.input;
      state.action = preset.action;
      state.options = { ...defaultOptions(preset.action), ...preset.options };
      renderActions();
      renderOptions();
      runTransform();
      inputEl.focus();
    });
    presetList.append(button);
  }
}

function renderActions() {
  actionGroups.replaceChildren();
  for (const group of ACTION_GROUPS) {
    const wrap = document.createElement("div");
    wrap.className = "group";
    const label = document.createElement("span");
    label.className = "group-label";
    label.textContent = group.label;
    wrap.append(label);
    for (const action of group.actions) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "action";
      button.textContent = action.label;
      button.setAttribute("aria-pressed", String(state.action === action.id));
      button.addEventListener("click", () => {
        state.action = action.id;
        state.options = defaultOptions(action.id);
        renderActions();
        renderOptions();
        runTransform();
      });
      wrap.append(button);
    }
    actionGroups.append(wrap);
  }
}

function addCheckbox(label, key) {
  const wrap = document.createElement("label");
  const input = document.createElement("input");
  input.type = "checkbox";
  input.checked = Boolean(state.options[key]);
  input.addEventListener("change", () => {
    state.options[key] = input.checked;
    runTransform();
  });
  wrap.append(input, document.createTextNode(label));
  optionsEl.append(wrap);
}

function addSelect(label, key, choices) {
  const wrap = document.createElement("label");
  wrap.append(document.createTextNode(label));
  const select = document.createElement("select");
  for (const choice of choices) {
    const option = document.createElement("option");
    option.value = choice.value;
    option.textContent = choice.label;
    option.selected = state.options[key] === choice.value;
    select.append(option);
  }
  select.addEventListener("change", () => {
    state.options[key] = select.value;
    runTransform();
  });
  wrap.append(select);
  optionsEl.append(wrap);
}

function renderOptions() {
  optionsEl.replaceChildren();
  if (state.action === ACTIONS.CLEAN) {
    addCheckbox("Trim lines", "trim");
    addCheckbox("Collapse spaces", "collapse");
    addCheckbox("Remove blank lines", "blankLines");
  } else if (state.action === ACTIONS.DEDUPE) {
    addCheckbox("Case-insensitive", "caseInsensitive");
    addCheckbox("Also sort", "sort");
    addSelect("Order", "order", [
      { value: "az", label: "A-Z" },
      { value: "za", label: "Z-A" },
      { value: "natural", label: "Natural" },
      { value: "natural-za", label: "Natural Z-A" },
    ]);
  } else if (state.action === ACTIONS.SORT) {
    addSelect("Order", "order", [
      { value: "az", label: "A-Z" },
      { value: "za", label: "Z-A" },
      { value: "natural", label: "Natural" },
      { value: "natural-za", label: "Natural Z-A" },
    ]);
  } else if (
    state.action === ACTIONS.EXTRACT_EMAILS ||
    state.action === ACTIONS.EXTRACT_URLS ||
    state.action === ACTIONS.EXTRACT_PHONES
  ) {
    addSelect("Format", "format", [
      { value: "list", label: "Clean list" },
      { value: "csv", label: "CSV" },
    ]);
  } else if (state.action === ACTIONS.NORMALIZE_LIST) {
    addSelect("Mode", "mode", [
      { value: "contacts", label: "Name / email contacts" },
      { value: "delimited", label: "Delimited rows" },
    ]);
  }
}

function formatStat(stats, prefix) {
  document.querySelector(`[data-stat="${prefix}-lines"]`).textContent = `${stats.lines} lines`;
  document.querySelector(`[data-stat="${prefix}-words"]`).textContent = `${stats.words} words`;
  document.querySelector(`[data-stat="${prefix}-chars"]`).textContent = `${stats.characters} characters`;
  document.querySelector(`[data-stat="${prefix}-unique"]`).textContent = `${stats.uniqueLines} unique lines`;
  document.querySelector(`[data-stat="${prefix}-tokens"]`).textContent = `~${stats.tokens} tokens`;
}

function updateStats() {
  formatStat(computeStats(inputEl.value), "in");
  formatStat(computeStats(outputEl.value), "out");
}

function runTransform() {
  const result = applyTransform(inputEl.value, currentSpec());
  if (!result.ok) {
    outputEl.value = "";
    errorEl.hidden = false;
    errorEl.textContent = result.error;
  } else {
    outputEl.value = result.output;
    errorEl.hidden = true;
    errorEl.textContent = "";
  }
  updateStats();
}

function downloadOutput() {
  const blob = new Blob([outputEl.value], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const extractCsv =
    (state.action === ACTIONS.EXTRACT_EMAILS ||
      state.action === ACTIONS.EXTRACT_URLS ||
      state.action === ACTIONS.EXTRACT_PHONES) &&
    state.options.format === "csv";
  link.href = url;
  link.download = extractCsv ? "cleanpaste.csv" : DOWNLOAD_NAMES[state.action] || "cleanpaste.txt";
  link.click();
  URL.revokeObjectURL(url);
}

async function copyOutput() {
  const button = document.querySelector("#copy-btn");
  let copied = false;
  try {
    await navigator.clipboard.writeText(outputEl.value);
    copied = true;
  } catch {
    outputEl.focus();
    outputEl.select();
    copied = document.execCommand("copy");
  }
  button.textContent = copied ? "Copied" : "Copy failed";
  setTimeout(() => {
    button.textContent = "Copy";
  }, 1200);
}

function bindEvents() {
  inputEl.addEventListener("input", () => {
    updateStats();
    if (liveToggle.checked) runTransform();
  });

  liveToggle.addEventListener("change", () => {
    if (liveToggle.checked) runTransform();
  });

  document.querySelector("#apply-btn").addEventListener("click", runTransform);
  document.querySelector("#copy-btn").addEventListener("click", copyOutput);
  document.querySelector("#download-btn").addEventListener("click", downloadOutput);
  document.querySelector("#clear-btn").addEventListener("click", () => {
    inputEl.value = "";
    outputEl.value = "";
    errorEl.hidden = true;
    updateStats();
    inputEl.focus();
  });
  document.querySelector("#swap-btn").addEventListener("click", () => {
    inputEl.value = outputEl.value;
    runTransform();
    inputEl.focus();
  });
  themeToggle.addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    setTheme(next);
  });

  document.addEventListener("keydown", (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
      event.preventDefault();
      runTransform();
    }
  });
}

initTheme();
renderPresets();
renderActions();
renderOptions();
bindEvents();
updateStats();
