const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

async function testBrowserUtilities() {
  const source = fs.readFileSync("image-ocr.js", "utf8").replace(
    "window.imageOcrPage = { render };",
    "window.imageOcrPage = { render, zipStore, readZip, normalizeGrid, gridFromOcr, gridFromColumns, model, exportXlsx };",
  );
  let savedWorkbook;
  const statusNode = { textContent: "", classList: { toggle() {} } };
  const context = {
    window: {}, document: {
      querySelector: (selector) => selector === "#ocr-status" ? statusNode : null,
      createElement: () => ({ click() {} }),
    }, Blob, TextEncoder, TextDecoder, DataView, Uint8Array,
    setTimeout: () => {},
    URL: { createObjectURL: (blob) => { savedWorkbook = blob; return "blob:test"; }, revokeObjectURL() {} },
    console,
  };
  vm.createContext(context);
  vm.runInContext(source, context);
  const api = context.window.imageOcrPage;
  const zipped = api.zipStore({ "a.txt": "中文 Excel ✓", "folder/b.txt": "second" });
  const archive = await api.readZip(zipped);
  assert.equal(await archive.text("a.txt"), "中文 Excel ✓");
  assert.equal(await archive.text("folder/b.txt"), "second");
  assert.equal(await archive.text("missing.txt"), "");
  console.log("ZIP round-trip passed");

  const localDraft = api.gridFromOcr({ blocks: [
    { paragraphs: [
      { text: "公司", confidence: 96, bbox: { x0: 10, y0: 12, x1: 85, y1: 38 } },
      { text: "ARLA", confidence: 93, bbox: { x0: 220, y0: 12, x1: 310, y1: 38 } },
      { text: "特医营养", confidence: 61, bbox: { x0: 220, y0: 88, x1: 335, y1: 115 } },
    ] },
  ] }, 420, 220);
  assert.equal(localDraft.rows.length, 2);
  assert.equal(localDraft.rows[0][0], "公司");
  assert.equal(localDraft.rows[0][1], "ARLA");
  assert.equal(localDraft.rows[1][1], "特医营养");
  assert.equal(localDraft.cellMeta[1][1].confidence, 61);
  console.log("Local OCR layout draft passed");

  const word = (text, x0, x1, y0) => ({ text, confidence: 90, bbox: { x0, x1, y0, y1: y0 + 20 } });
  const full = { blocks: [{ paragraphs: [{ lines: [
    { text: "A B", bbox: { x0: 10, x1: 260, y0: 20, y1: 40 }, words: [word("A", 10, 50, 20), word("B", 220, 260, 20)] },
  ] }] }] };
  const pass = (text, x0) => ({ blocks: [{ paragraphs: [{ lines: [{ text, confidence: 82, bbox: { x0, x1: x0 + 40, y0: 100, y1: 120 } }] }] }] });
  const refined = api.gridFromColumns(full, [
    { data: pass("甲", 10), left: 0, top: 0, coreLeft: 0, coreRight: 135 },
    { data: pass("乙", 70), left: 150, top: 0, coreLeft: 135, coreRight: 420 },
  ], 420, 220);
  assert.equal(refined.rows[0][0], "甲");
  assert.equal(refined.rows[0][1], "乙");
  console.log("Per-column OCR refinement passed");

  api.model.file = { name: "consulting-slide.png" };
  api.model.rows = [["公司", "产品"], ["ARLA", "乳清蛋白"]];
  api.model.merges = [];
  api.exportXlsx();
  const workbook = await api.readZip(savedWorkbook);
  const sheet = await workbook.text("xl/worksheets/sheet1.xml");
  assert.ok(sheet.includes("ARLA"));
  assert.ok(sheet.includes("乳清蛋白"));
  assert.ok((await workbook.text("xl/workbook.xml")).includes("Extracted table"));
  fs.writeFileSync("/tmp/asset-finder-ocr-test.xlsx", Buffer.from(await savedWorkbook.arrayBuffer()));
  console.log("Editable XLSX package passed");
}

async function testPasswordManagerFlow() {
  const source = fs.readFileSync("image-ocr.js", "utf8").replace(
    "window.imageOcrPage = { render };",
    "window.imageOcrPage = { saveToPasswordManager, fillFromPasswordManager, removeLegacyKeys, updateKeyField };",
  );
  const elements = Object.fromEntries(["ocr-provider", "ocr-key", "ocr-settings-state", "ocr-manual-hint", "ocr-status", "ocr-groq-model-wrap"]
    .map((id) => [id, { value: "", textContent: "", classList: { toggle() {} } }]));
  elements["ocr-provider"].value = "deepseek";
  elements["ocr-key"].value = "a-real-looking-but-fake-key";
  const stored = [];
  const removed = [];
  const context = {
    window: { PasswordCredential: class { constructor(details) { Object.assign(this, details); } } },
    document: { querySelector: (selector) => elements[selector.slice(1)] },
    navigator: { credentials: {
      store: async (credential) => { stored.push(credential); },
      get: async () => ({ id: "asset-finder-groq", password: "another-fake-key" }),
    } },
    localStorage: { removeItem: (key) => removed.push(key), setItem: () => { throw new Error("Must not save key in localStorage"); } },
    location: { hostname: "example.test" }, Blob, TextEncoder, TextDecoder, DataView, Uint8Array, console,
  };
  vm.createContext(context);
  vm.runInContext(source, context);
  const api = context.window.imageOcrPage;
  api.removeLegacyKeys();
  assert.equal(removed.length, 3);
  await api.saveToPasswordManager();
  assert.equal(stored[0].id, "asset-finder-deepseek");
  assert.equal(stored[0].password, "a-real-looking-but-fake-key");
  await api.fillFromPasswordManager();
  assert.equal(elements["ocr-provider"].value, "groq");
  assert.equal(elements["ocr-key"].value, "another-fake-key");
  console.log("Chrome password-manager flow passed");
}

async function testProxy() {
  const { handler } = require("../netlify/functions/image-ocr.js");
  const originalFetch = global.fetch;
  const cases = [
    ["gemini", "generativelanguage.googleapis.com", "x-goog-api-key"],
    ["groq", "api.groq.com", "authorization"],
    ["deepseek", "api.deepseek.com", "authorization"],
  ];
  try {
    for (const [provider, host, authHeader] of cases) {
      global.fetch = async (url, options) => {
        assert.ok(url.includes(host));
        assert.ok(options.headers[authHeader]);
        if (provider === "groq") {
          const request = JSON.parse(options.body);
          assert.equal(request.model, "qwen/qwen3.6-27b");
          assert.equal(request.max_completion_tokens, 6000);
        }
        if (provider === "deepseek") {
          const request = JSON.parse(options.body);
          assert.equal(request.model, "deepseek-flash");
          assert.deepEqual(request.response_format, { type: "json_object" });
          assert.equal(request.messages[0].content[1].image_url.detail, "high");
        }
        const content = JSON.stringify({ rows: [["公司", "产品"], ["ARLA", "乳清"]], merges: [] });
        return { ok: true, json: async () => provider === "gemini"
          ? { candidates: [{ content: { parts: [{ text: content }] } }] }
          : { choices: [{ message: { content } }] } };
      };
      const response = await handler({ httpMethod: "POST", body: JSON.stringify({
        provider, apiKey: "test-key-not-real", mimeType: "image/jpeg", imageBase64: "a".repeat(200), draft: { rows: [["ARLA"]], merges: [] },
      }) });
      assert.equal(response.statusCode, 200);
      assert.equal(JSON.parse(response.body).rows[1][0], "ARLA");
      assert.ok(!response.body.includes("test-key-not-real"));
    }
    const invalid = await handler({ httpMethod: "POST", body: JSON.stringify({ provider: "other", apiKey: "test-key-not-real", mimeType: "image/jpeg", imageBase64: "a".repeat(200) }) });
    assert.equal(invalid.statusCode, 400);
    global.fetch = async () => ({ ok: false, status: 404 });
    const unavailable = await handler({ httpMethod: "POST", body: JSON.stringify({ provider: "groq", groqModel: "qwen/qwen3.8-27b", apiKey: "test-key-not-real", mimeType: "image/jpeg", imageBase64: "a".repeat(200), draft: { rows: [["ARLA"]], merges: [] } }) });
    assert.equal(unavailable.statusCode, 404);
    assert.ok(JSON.parse(unavailable.body).error.includes("qwen/qwen3.8-27b"));
      assert.ok(!unavailable.body.includes("test-key-not-real"));

    const deepseekJson = JSON.stringify({ rows: [["公司"]], merges: [] });
    global.fetch = async () => ({ ok: true, json: async () => ({ choices: [{ message: { content: [{ type: "text", text: `\`\`\`json\n${deepseekJson}\n\`\`\`` }] } }] }) });
    const arrayContent = await handler({ httpMethod: "POST", body: JSON.stringify({
      provider: "deepseek", apiKey: "test-key-not-real", mimeType: "image/jpeg", imageBase64: "a".repeat(200),
    }) });
    assert.equal(arrayContent.statusCode, 200);
    assert.equal(JSON.parse(arrayContent.body).rows[0][0], "公司");
    global.fetch = async (_url, options) => {
      const request = JSON.parse(options.body);
      assert.equal(request.messages[0].content.length, 1);
      assert.match(request.messages[0].content[0].text, /Structured PPTX source/);
      return { ok: true, json: async () => ({ choices: [{ message: { content: JSON.stringify({ rows: [["PPTX 公司", "产品"]], merges: [] }) } }] }) };
    };
    const pptxContent = await handler({ httpMethod: "POST", body: JSON.stringify({
      provider: "deepseek", apiKey: "test-key-not-real", pptxSlides: [{ number: 1, rows: [["PPTX 公司", "产品"]], merges: [] }],
    })});
    assert.equal(pptxContent.statusCode, 200);
    assert.equal(JSON.parse(pptxContent.body).rows[0][0], "PPTX 公司");
    console.log("Gemini, Groq, DeepSeek proxy validation passed");
  } finally {
    global.fetch = originalFetch;
  }
}

Promise.resolve().then(testBrowserUtilities).then(testPasswordManagerFlow).then(testProxy).catch((error) => { console.error(error); process.exitCode = 1; });
