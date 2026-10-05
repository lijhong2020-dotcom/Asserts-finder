(() => {
  "use strict";

  const providers = ["gemini", "groq", "deepseek"];
  const temporaryKeys = Object.create(null);
  let legacyKeysRemoved = false;
  let pasteBound = false;
  const model = { file: null, imageUrl: "", slides: [], slideIndex: 0, rows: [], merges: [], cellMeta: [], busy: false };
  const $ = (selector) => document.querySelector(selector);
  const xmlEscape = (value) => String(value ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
  const htmlEscape = xmlEscape;

  function removeLegacyKeys() {
    if (legacyKeysRemoved) return;
    legacyKeysRemoved = true;
    try { providers.forEach((provider) => localStorage.removeItem(`asset-finder-ocr-key-${provider}`)); } catch { /* Storage can be disabled. */ }
  }

  function updateKeyField(options = {}) {
    const provider = $("#ocr-provider").value;
    if (!options.preserveCurrent) $("#ocr-key").value = temporaryKeys[provider] || "";
    $("#ocr-groq-model-wrap").hidden = provider !== "groq";
    $("#ocr-manual-hint").textContent = `Manual Chrome entry: website ${location.hostname || "this site"}, username asset-finder-${provider}, password your ${providerName(provider)} API key.`;
    updateKeyStatus();
  }

  function providerName(provider) {
    return { gemini: "Gemini", groq: "Groq", deepseek: "DeepSeek" }[provider] || provider;
  }

  function updateKeyStatus() {
    const provider = $("#ocr-provider").value;
    const key = $("#ocr-key").value.trim();
    $("#ocr-settings-state").textContent = key ? `${providerName(provider)} key ready` : "No key needed locally";
  }

  function passwordManagerAvailable() {
    return !!(window.PasswordCredential && navigator.credentials?.store && navigator.credentials?.get);
  }

  async function saveToPasswordManager() {
    const provider = $("#ocr-provider").value;
    const key = $("#ocr-key").value.trim();
    if (!key) return status("Enter your API key first.", true);
    if (!passwordManagerAvailable()) return status("This browser cannot save API keys from this page. Add this site and key manually in its password manager.", true);
    try {
      const credential = new window.PasswordCredential({
        id: `asset-finder-${provider}`,
        name: `Asset Finder · ${providerName(provider)}`,
        password: key,
      });
      await navigator.credentials.store(credential);
      status("Chrome handled the save request. Confirm that the key appears in Google Password Manager.");
    } catch {
      status("Chrome did not save this key. You can add it manually in Google Password Manager.", true);
    }
  }

  async function fillFromPasswordManager() {
    if (!passwordManagerAvailable()) return status("This browser does not offer password-manager filling here. Paste the key manually.", true);
    try {
      const credential = await navigator.credentials.get({ password: true, mediation: "required" });
      if (!credential) return status("No key was selected in Chrome.");
      const provider = String(credential.id || "").replace(/^asset-finder-/, "");
      if (!providers.includes(provider) || !String(credential.id).startsWith("asset-finder-")) {
        return status("That saved password is not an Asset Finder API key.", true);
      }
      $("#ocr-provider").value = provider;
      $("#ocr-key").value = credential.password;
      temporaryKeys[provider] = credential.password;
      updateKeyField({ preserveCurrent: true });
      status(`${providerName(provider)} key filled from Chrome for this tab.`);
    } catch {
      status("Chrome did not provide a saved key. You can paste it manually.", true);
    }
  }

  function status(message, error = false) {
    const target = $("#ocr-status");
    if (!target) return;
    target.textContent = message;
    target.classList.toggle("is-error", error);
  }

  function setBusy(value) {
    model.busy = value;
    $("#ocr-analyze").disabled = value || !model.file;
    $("#ocr-ai-analyze").disabled = value || !(model.imageUrl || model.file?.name.toLowerCase().endsWith(".pptx"));
    $("#ocr-export").disabled = value || !model.rows.length;
    $("#ocr-analyze").textContent = value ? "Working…" : model.file?.name.toLowerCase().endsWith(".pptx") ? "Extract locally" : "Recognize locally";
    $("#ocr-ai-analyze").textContent = value ? "Working…" : "Recognize with AI";
  }

  function renderSource() {
    const source = $("#ocr-source-preview");
    source.replaceChildren();
    if (model.imageUrl) {
      const image = document.createElement("img");
      image.src = model.imageUrl;
      image.alt = "Selected screenshot";
      source.append(image);
    } else {
      const text = document.createElement("p");
      text.textContent = model.file?.name.toLowerCase().endsWith(".pptx")
        ? "PPTX stays on this computer. Select a slide after extraction."
        : "Choose or drop a PPTX, PNG, JPG or WebP file.";
      source.append(text);
    }
  }

  async function setFile(file) {
    if (!file) return;
    const ext = file.name.toLowerCase().split(".").pop();
    if (!["pptx", "png", "jpg", "jpeg", "webp"].includes(ext)) return status("Choose a PPTX, PNG, JPG or WebP file.", true);
    if (file.size > 30_000_000) return status("File exceeds 30 MB. Choose a smaller file or screenshot.", true);
    if (model.imageUrl) URL.revokeObjectURL(model.imageUrl);
    model.file = file;
    model.imageUrl = ext === "pptx" ? "" : URL.createObjectURL(file);
    model.slides = [];
    model.rows = [];
    model.merges = [];
    model.cellMeta = [];
    $("#ocr-file-name").textContent = `${file.name} (${(file.size / 1024 / 1024).toFixed(1)} MB)`;
    $("#ocr-slide-choice").hidden = true;
    renderSource();
    renderTable();
    setBusy(false);
    status(ext === "pptx" ? "Ready to extract text locally. The PPTX is not uploaded." : "Ready to choose local or AI recognition. The screenshot stays here unless you choose AI.");
  }

  function normalizeGrid(data) {
    if (!Array.isArray(data?.rows) || !data.rows.length || data.rows.length > 80) throw new Error("No usable table returned.");
    const width = Math.max(...data.rows.map((row) => Array.isArray(row) ? row.length : 0));
    if (!width || width > 20) throw new Error("The table is too large for this first version.");
    model.rows = data.rows.map((row) => Array.from({ length: width }, (_, col) => String(row?.[col] ?? "")));
    const occupiedByMerge = new Set();
    model.merges = Array.isArray(data.merges) ? data.merges.filter((merge) =>
      [merge.startRow, merge.startCol, merge.endRow, merge.endCol].every(Number.isInteger)
      && merge.startRow >= 0 && merge.startCol >= 0
      && merge.endRow < model.rows.length && merge.endCol < width
      && merge.endRow >= merge.startRow && merge.endCol >= merge.startCol
      && (merge.endRow > merge.startRow || merge.endCol > merge.startCol)
      && (() => {
        for (let row = merge.startRow; row <= merge.endRow; row++) for (let col = merge.startCol; col <= merge.endCol; col++) {
          const key = `${row}:${col}`;
          if (occupiedByMerge.has(key) || ((row !== merge.startRow || col !== merge.startCol) && model.rows[row][col])) return false;
        }
        for (let row = merge.startRow; row <= merge.endRow; row++) for (let col = merge.startCol; col <= merge.endCol; col++) occupiedByMerge.add(`${row}:${col}`);
        return true;
      })()
    ) : [];
    model.cellMeta = Array.isArray(data.cellMeta) ? data.cellMeta : [];
    renderTable();
    setBusy(false);
  }

  function renderTable() {
    const target = $("#ocr-table-preview");
    if (!target) return;
    if (!model.rows.length) {
      target.innerHTML = '<div class="ocr-empty">The editable table will appear here after extraction.</div>';
      return;
    }
    const covered = new Set();
    const origins = new Map();
    model.merges.forEach((merge) => {
      origins.set(`${merge.startRow}:${merge.startCol}`, merge);
      for (let row = merge.startRow; row <= merge.endRow; row++) for (let col = merge.startCol; col <= merge.endCol; col++) {
        if (row !== merge.startRow || col !== merge.startCol) covered.add(`${row}:${col}`);
      }
    });
    target.innerHTML = `<table class="ocr-table"><tbody>${model.rows.map((row, rowIndex) => `<tr>${row.map((value, colIndex) => {
      const key = `${rowIndex}:${colIndex}`;
      if (covered.has(key)) return "";
      const merge = origins.get(key);
      const span = merge ? ` rowspan="${merge.endRow - merge.startRow + 1}" colspan="${merge.endCol - merge.startCol + 1}"` : "";
      const low = model.cellMeta[rowIndex]?.[colIndex]?.confidence < 70;
      return `<td${span} class="${low ? "ocr-cell--uncertain" : ""}"><textarea data-row="${rowIndex}" data-col="${colIndex}" aria-label="Row ${rowIndex + 1}, column ${colIndex + 1}${low ? ", check OCR" : ""}">${htmlEscape(value)}</textarea></td>`;
    }).join("")}</tr>`).join("")}</tbody></table>`;
    $("#ocr-export").disabled = false;
  }

  async function imagePayload(file) {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 2400 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close?.();
    let mimeType = "image/jpeg";
    let dataUrl = canvas.toDataURL(mimeType, 0.88);
    if (dataUrl.length > 3_400_000) dataUrl = canvas.toDataURL(mimeType, 0.65);
    if (dataUrl.length > 3_400_000) throw new Error("Image is too large after resizing. Please crop the screenshot.");
    return { mimeType, imageBase64: dataUrl.split(",")[1] };
  }

  function clusterPositions(values, tolerance) {
    const groups = [];
    [...values].sort((a, b) => a - b).forEach((value) => {
      const last = groups.at(-1);
      if (last && value - last.center <= tolerance) {
        last.center = (last.center * last.count + value) / ++last.count;
      } else groups.push({ center: value, count: 1 });
    });
    return groups.map((group) => group.center);
  }

  function ocrItems(data, width, height) {
    const paragraphs = (data?.blocks || []).flatMap((block) => block.paragraphs?.length ? block.paragraphs : [block]);
    const lines = paragraphs.flatMap((paragraph) => paragraph.lines?.length ? paragraph.lines : [paragraph]);
    const validWord = (word) => word?.bbox && [word.bbox.x0, word.bbox.y0, word.bbox.x1, word.bbox.y1].every(Number.isFinite)
      && word.bbox.x1 > word.bbox.x0 && word.bbox.y1 > word.bbox.y0 && String(word.text || "").trim();
    const grouped = (words, gap) => {
      const groups = [];
      [...words].sort((a, b) => a.bbox.x0 - b.bbox.x0).forEach((word) => {
        const last = groups.at(-1);
        if (last && word.bbox.x0 - last.at(-1).bbox.x1 <= gap) last.push(word);
        else groups.push([word]);
      });
      return groups;
    };
    const candidate = lines.filter((line) => line.bbox?.y0 > height * 0.005 && line.bbox?.y0 < height * 0.42)
      .map((line) => ({ line, groups: grouped((line.words || []).filter(validWord).filter((word) => word.bbox.x1 - word.bbox.x0 < width * 0.3), width * 0.09) }))
      .filter((item) => item.groups.length >= 2 && item.groups.length <= 8)
      .sort((a, b) => b.groups.length - a.groups.length)[0];
    let anchors = candidate?.groups.map((group) => (group[0].bbox.x0 + group.at(-1).bbox.x1) / 2) || [];
    if (anchors.length >= 2) {
      const leftLabels = lines.flatMap((line) => line.words || []).filter(validWord)
        .filter((word) => word.bbox.x0 > width * 0.02 && word.bbox.x1 < width * 0.17 && word.bbox.y0 > height * 0.08);
      if (leftLabels.length && anchors[0] > width * 0.2) {
        const centers = leftLabels.map((word) => (word.bbox.x0 + word.bbox.x1) / 2).sort((a, b) => a - b);
        anchors.unshift(centers[Math.floor(centers.length / 2)]);
      }
      anchors = clusterPositions(anchors, width * 0.055);
    }
    const items = [];
    const add = (node) => {
      const box = node?.bbox;
      const text = String(node?.text || "").trim();
      if (!text || !box || ![box.x0, box.y0, box.x1, box.y1].every(Number.isFinite)) return;
      if (box.x1 <= box.x0 || box.y1 <= box.y0 || box.x0 >= width || box.y0 >= height) return;
      items.push({ text, box, confidence: Number.isFinite(node.confidence) ? node.confidence : 50 });
    };
    lines.forEach((line) => {
      if (line.bbox?.y0 < height * 0.005) return;
      const words = (line.words || []).filter(validWord).filter((word) => !(word.bbox.x0 < width * 0.02 && /^\d{1,2}$/.test(word.text.trim())));
      if (!words.length && line.words?.length) return;
      if (!words.length || anchors.length < 2) return add(line);
      const ordered = [...words].sort((a, b) => a.bbox.x0 - b.bbox.x0);
      const spansPage = ordered.at(-1).bbox.x1 - ordered[0].bbox.x0 > width * 0.65;
      const largestGap = Math.max(0, ...ordered.slice(1).map((word, index) => word.bbox.x0 - ordered[index].bbox.x1));
      if (spansPage && largestGap < width * 0.075 && line.bbox?.y0 < height * 0.2) return add(line);
      const buckets = Array.from({ length: anchors.length }, () => []);
      words.forEach((word) => {
        const center = (word.bbox.x0 + word.bbox.x1) / 2;
        const index = anchors.reduce((best, point, at) => Math.abs(point - center) < Math.abs(anchors[best] - center) ? at : best, 0);
        buckets[index].push(word);
      });
      buckets.forEach((bucket) => {
        if (!bucket.length) return;
        bucket.sort((a, b) => a.bbox.x0 - b.bbox.x0);
        const text = bucket.map((word) => word.text.trim()).join(" ")
          .replace(/([\p{Script=Han}])\s+(?=[\p{Script=Han}])/gu, "$1")
          .replace(/\s+([，。；：、）])/gu, "$1").trim();
        add({ text, confidence: Math.min(...bucket.map((word) => Number.isFinite(word.confidence) ? word.confidence : 50)),
          bbox: { x0: Math.min(...bucket.map((word) => word.bbox.x0)), y0: Math.min(...bucket.map((word) => word.bbox.y0)),
            x1: Math.max(...bucket.map((word) => word.bbox.x1)), y1: Math.max(...bucket.map((word) => word.bbox.y1)) } });
      });
    });
    return { items, anchors, headerY: candidate?.line.bbox.y0 || 0 };
  }

  function gridFromItems(items, anchors, width, height) {
    if (!items.length) throw new Error("No text was found. Try a clearer screenshot or a PPTX file.");
    const narrow = items.filter((item) => item.box.x1 - item.box.x0 < width * 0.55);
    let xTolerance = Math.max(24, width * 0.07);
    let columns = anchors.length >= 2 ? anchors : clusterPositions((narrow.length ? narrow : items).map((item) => (item.box.x0 + item.box.x1) / 2), xTolerance);
    while (columns.length > 20 && xTolerance < width * 0.2) {
      xTolerance *= 1.35;
      columns = clusterPositions((narrow.length ? narrow : items).map((item) => (item.box.x0 + item.box.x1) / 2), xTolerance);
    }
    const rowsAt = clusterPositions(items.map((item) => item.box.y0), Math.max(10, height * 0.018));
    if (columns.length > 20 || rowsAt.length > 80) throw new Error("This layout is too complex for the local draft. Crop the slide into smaller parts.");
    const rows = Array.from({ length: rowsAt.length }, () => Array(columns.length).fill(""));
    const cellMeta = Array.from({ length: rowsAt.length }, () => Array(columns.length).fill(null));
    const merges = [];
    const nearest = (points, value) => points.reduce((best, point, index) => Math.abs(point - value) < Math.abs(points[best] - value) ? index : best, 0);
    items.sort((a, b) => a.box.y0 - b.box.y0 || a.box.x0 - b.box.x0).forEach((item) => {
      const row = nearest(rowsAt, item.box.y0);
      const center = (item.box.x0 + item.box.x1) / 2;
      const wide = item.box.x1 - item.box.x0 > width * 0.55;
      const spans = wide ? columns.map((point, index) => point >= item.box.x0 && point <= item.box.x1 ? index : -1).filter((index) => index >= 0) : [];
      const col = Number.isInteger(item.forcedCol) ? item.forcedCol : spans.length > 1 ? spans[0] : nearest(columns, center);
      rows[row][col] += (rows[row][col] ? "\n" : "") + item.text;
      const previous = cellMeta[row][col];
      cellMeta[row][col] = { confidence: Math.min(previous?.confidence ?? 100, item.confidence), box: item.box };
      if (spans.length > 1 && spans.at(-1) > col && !rows[row].slice(col + 1, spans.at(-1) + 1).some(Boolean)) {
        merges.push({ startRow: row, startCol: col, endRow: row, endCol: spans.at(-1) });
      }
    });
    return { rows, merges, cellMeta };
  }

  function gridFromOcr(data, width, height) {
    const { items, anchors } = ocrItems(data, width, height);
    return gridFromItems(items, anchors, width, height);
  }

  function gridFromColumns(fullData, passes, width, height) {
    const { items: fullItems, anchors, headerY } = ocrItems(fullData, width, height);
    if (anchors.length < 2 || passes.length !== anchors.length) return gridFromItems(fullItems, anchors, width, height);
    const upperLimit = headerY > height * 0.1 ? headerY - height * 0.025 : 0;
    const items = fullItems.filter((item) => item.box.x1 - item.box.x0 > width * 0.55);
    let columnsWithText = 0;
    passes.forEach((pass, col) => {
      let found = false;
      (pass.data?.blocks || []).flatMap((block) => block.paragraphs || []).flatMap((paragraph) => paragraph.lines || [])
        .forEach((line) => {
          const box = line.bbox;
          const text = String(line.text || "").trim();
          if (!box || !text || box.y0 + pass.top < upperLimit) return;
          const globalBox = { x0: box.x0 + pass.left, x1: box.x1 + pass.left, y0: box.y0 + pass.top, y1: box.y1 + pass.top };
          const center = (globalBox.x0 + globalBox.x1) / 2;
          if (center < pass.coreLeft || center > pass.coreRight || /^\d{1,2}$/.test(text) && center < width * 0.03) return;
          if (items.some((item) => globalBox.y0 >= item.box.y0 && globalBox.y0 <= item.box.y1 && item.box.x1 - item.box.x0 > width * 0.55)) return;
          items.push({ text, box: globalBox, confidence: Number.isFinite(line.confidence) ? line.confidence : 50, forcedCol: col });
          found = true;
        });
      if (found) columnsWithText++;
    });
    const refinedChars = items.reduce((sum, item) => sum + item.text.length, 0);
    const fullChars = fullItems.reduce((sum, item) => sum + item.text.length, 0);
    return columnsWithText < 2 || refinedChars < fullChars * 0.45
      ? gridFromItems(fullItems, anchors, width, height)
      : gridFromItems(items, anchors, width, height);
  }

  async function recognizeLocally(file) {
    if (!window.Tesseract?.createWorker) throw new Error("Local OCR files did not load. Refresh the page and try again.");
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(2, 2800 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d", { willReadFrequently: true });
    context.imageSmoothingQuality = "high";
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close?.();
    const local = (path) => new URL(`vendor/ocr/${path}`, document.baseURI).href;
    let worker;
    try {
      worker = await window.Tesseract.createWorker(["eng", "chi_sim"], 1, {
        workerPath: local("worker.min.js"),
        corePath: local("core/"),
        langPath: local("lang"),
        workerBlobURL: false,
        logger: (message) => {
          if (message.status === "recognizing text") status(`Recognizing on this device… ${Math.round((message.progress || 0) * 100)}%`);
          else if (message.status === "loading language traineddata") status("Loading Chinese and English recognition data…");
        },
      });
      const result = await worker.recognize(canvas, {}, { blocks: true });
      const { anchors } = ocrItems(result.data, canvas.width, canvas.height);
      if (anchors.length < 2 || anchors.length > 6) return gridFromOcr(result.data, canvas.width, canvas.height);
      const edges = [0, ...anchors.slice(1).map((point, index) => (anchors[index] + point) / 2), canvas.width];
      const passes = [];
      for (let col = 0; col < anchors.length; col++) {
        status(`Refining column ${col + 1} of ${anchors.length} locally…`);
        const left = Math.max(0, Math.floor(edges[col] - canvas.width * 0.04));
        const right = Math.min(canvas.width, Math.ceil(edges[col + 1] + canvas.width * 0.04));
        const crop = document.createElement("canvas");
        crop.width = right - left;
        crop.height = canvas.height;
        crop.getContext("2d").drawImage(canvas, left, 0, crop.width, crop.height, 0, 0, crop.width, crop.height);
        const columnResult = await worker.recognize(crop, {}, { blocks: true });
        passes.push({ data: columnResult.data, left, top: 0, coreLeft: edges[col], coreRight: edges[col + 1] });
      }
      return gridFromColumns(result.data, passes, canvas.width, canvas.height);
    } finally {
      await worker?.terminate();
    }
  }

  async function analyzeWithAI() {
    const pptx = model.file?.name.toLowerCase().endsWith(".pptx");
    if ((!model.imageUrl && !pptx) || model.busy) return;
    const apiKey = $("#ocr-key").value.trim();
    if (!apiKey) {
      $("#ocr-settings").open = true;
      $("#ocr-key").focus();
      return status("Enter your own API key to recognize this source with AI.", true);
    }
    setBusy(true);
    status(pptx ? "Reading the PPTX layout, then sending its text structure to your selected AI provider…" : "Sending the image to your selected AI provider…");
    try {
      const source = pptx
        ? (() => {
          return extractPptx(model.file).then((slides) => {
            if (!slides.length) throw new Error("No editable slide text was found. Try a screenshot for AI recognition.");
            return { pptxSlides: slides };
          });
        })()
        : imagePayload(model.file);
      const payload = await source;
      const response = await fetch("/.netlify/functions/image-ocr", {
        method: "POST",
        headers: { "content-type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({ provider: $("#ocr-provider").value, groqModel: $("#ocr-groq-model").value, apiKey, ...payload }),
      });
      const suggestion = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(suggestion.error || "AI recognition failed.");
      normalizeGrid(suggestion);
      status("AI recognition ready. Check the cells before downloading.");
    } catch (error) {
      if (String(error?.message || "").startsWith("Groq could not find")) $("#ocr-settings").open = true;
      status(error?.message || "AI recognition failed. You can try local recognition instead.", true);
    } finally { setBusy(false); }
  }

  async function analyze() {
    if (!model.file || model.busy) return;
    const pptx = model.file.name.toLowerCase().endsWith(".pptx");
    setBusy(true);
    status(pptx ? "Reading slide text on this computer…" : "Starting local recognition. The screenshot stays on this device…");
    try {
      if (pptx) {
        const slides = await extractPptx(model.file);
        if (!slides.length) throw new Error("No editable slide text was found. Try a screenshot for image-only slides.");
        model.slides = slides;
        model.slideIndex = 0;
        const choice = $("#ocr-slide-choice");
        choice.innerHTML = slides.map((slide, index) => `<option value="${index}">Slide ${slide.number} (${slide.rows.length} rows)</option>`).join("");
        choice.hidden = slides.length < 2;
        normalizeGrid(slides[0]);
        status(`${slides.length} slide(s) extracted locally. Check the grid; irregular layouts may need manual adjustment.`);
      } else {
        const data = await recognizeLocally(model.file);
        normalizeGrid(data);
        const uncertain = data.cellMeta.flat().filter((item) => item?.confidence < 70).length;
        status(`Local draft ready. ${uncertain ? `${uncertain} cell(s) are marked for checking. ` : ""}Edit it here or try AI recognition independently.`);
      }
    } catch (error) {
      if (String(error?.message || "").startsWith("Groq could not find")) $("#ocr-settings").open = true;
      status(error?.message || "Could not process this file.", true);
    } finally { setBusy(false); }
  }

  function nodeText(node) {
    return [...node.getElementsByTagNameNS("http://schemas.openxmlformats.org/drawingml/2006/main", "t")]
      .map((item) => item.textContent || "").join("");
  }

  function firstChildNS(node, uri, name) {
    return node.getElementsByTagNameNS(uri, name)[0];
  }

  function makeSlideGrid(shapes, slideWidth, slideHeight) {
    if (!shapes.length) return { rows: [], merges: [] };
    const xPoints = [];
    const yPoints = [];
    const assignCluster = (points, value, tolerance) => {
      let at = points.findIndex((point) => Math.abs(point - value) <= tolerance);
      if (at < 0) { points.push(value); at = points.length - 1; }
      return at;
    };
    shapes.forEach((shape) => {
      assignCluster(xPoints, shape.x, slideWidth * 0.065);
      assignCluster(yPoints, shape.y, slideHeight * 0.025);
    });
    xPoints.sort((a, b) => a - b);
    yPoints.sort((a, b) => a - b);
    if (xPoints.length > 20 || yPoints.length > 80) throw new Error("This slide has too many separate text blocks. Try a screenshot instead.");
    const rows = Array.from({ length: yPoints.length }, () => Array(xPoints.length).fill(""));
    shapes.forEach((shape) => {
      const col = xPoints.reduce((best, point, index) => Math.abs(point - shape.x) < Math.abs(xPoints[best] - shape.x) ? index : best, 0);
      const row = yPoints.reduce((best, point, index) => Math.abs(point - shape.y) < Math.abs(yPoints[best] - shape.y) ? index : best, 0);
      rows[row][col] += (rows[row][col] ? "\n" : "") + shape.text;
    });
    return { rows, merges: [] };
  }

  async function extractPptx(file) {
    const zip = await readZip(file);
    const presentation = await zip.text("ppt/presentation.xml");
    let slideWidth = 12_192_000;
    let slideHeight = 6_858_000;
    if (presentation) {
      const size = new DOMParser().parseFromString(presentation, "application/xml").getElementsByTagNameNS("http://schemas.openxmlformats.org/presentationml/2006/main", "sldSz")[0];
      slideWidth = Number(size?.getAttribute("cx")) || slideWidth;
      slideHeight = Number(size?.getAttribute("cy")) || slideHeight;
    }
    const names = zip.names().filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name))
      .sort((a, b) => Number(a.match(/\d+(?=\.xml$)/)[0]) - Number(b.match(/\d+(?=\.xml$)/)[0]));
    const slides = [];
    for (const name of names) {
      const xml = await zip.text(name);
      const doc = new DOMParser().parseFromString(xml, "application/xml");
      const p = "http://schemas.openxmlformats.org/presentationml/2006/main";
      const a = "http://schemas.openxmlformats.org/drawingml/2006/main";
      const shapes = [];
      [...doc.getElementsByTagNameNS(p, "sp")].forEach((shape) => {
        const text = [...shape.getElementsByTagNameNS(a, "p")].map(nodeText).filter(Boolean).join("\n").trim();
        if (!text) return;
        const transform = firstChildNS(shape, a, "xfrm");
        const offset = transform && firstChildNS(transform, a, "off");
        shapes.push({ text, x: Number(offset?.getAttribute("x")) || 0, y: Number(offset?.getAttribute("y")) || 0 });
      });
      [...doc.getElementsByTagNameNS(p, "graphicFrame")].forEach((frame) => {
        const transform = firstChildNS(frame, p, "xfrm");
        const offset = transform && firstChildNS(transform, a, "off");
        const x = Number(offset?.getAttribute("x")) || 0;
        const y = Number(offset?.getAttribute("y")) || 0;
        const table = firstChildNS(frame, a, "tbl");
        if (!table) return;
        const columns = [...table.getElementsByTagNameNS(a, "gridCol")].map((item) => Number(item.getAttribute("w")) || 0);
        let rowY = y;
        [...table.getElementsByTagNameNS(a, "tr")].forEach((row) => {
          let colX = x;
          [...row.getElementsByTagNameNS(a, "tc")].forEach((cell, col) => {
            const text = [...cell.getElementsByTagNameNS(a, "p")].map(nodeText).filter(Boolean).join("\n").trim();
            if (text) shapes.push({ text, x: colX, y: rowY });
            colX += columns[col] || slideWidth / Math.max(columns.length, 1);
          });
          rowY += Number(row.getAttribute("h")) || slideHeight * 0.05;
        });
      });
      if (shapes.length) slides.push({ number: Number(name.match(/\d+(?=\.xml$)/)[0]), ...makeSlideGrid(shapes, slideWidth, slideHeight) });
    }
    return slides;
  }

  async function readZip(file) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const view = new DataView(bytes.buffer);
    const u16 = (at) => view.getUint16(at, true);
    const u32 = (at) => view.getUint32(at, true);
    let end = -1;
    for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
      if (u32(i) === 0x06054b50) { end = i; break; }
    }
    if (end < 0) throw new Error("This is not a valid PPTX file.");
    const count = u16(end + 10);
    if (count > 10000) throw new Error("PPTX contains too many files.");
    let cursor = u32(end + 16);
    const entries = new Map();
    const decoder = new TextDecoder();
    for (let i = 0; i < count; i++) {
      if (u32(cursor) !== 0x02014b50) throw new Error("PPTX directory is damaged.");
      const method = u16(cursor + 10);
      const compressed = u32(cursor + 20);
      const size = u32(cursor + 24);
      const nameLength = u16(cursor + 28);
      const extraLength = u16(cursor + 30);
      const commentLength = u16(cursor + 32);
      const offset = u32(cursor + 42);
      const name = decoder.decode(bytes.subarray(cursor + 46, cursor + 46 + nameLength));
      entries.set(name, { method, compressed, size, offset });
      cursor += 46 + nameLength + extraLength + commentLength;
    }
    return {
      names: () => [...entries.keys()],
      text: async (name) => {
        const entry = entries.get(name);
        if (!entry) return "";
        if (entry.size > 25_000_000) throw new Error("PPTX slide is too large to read safely.");
        const at = entry.offset;
        if (u32(at) !== 0x04034b50) throw new Error("PPTX file is damaged.");
        const start = at + 30 + u16(at + 26) + u16(at + 28);
        const content = bytes.slice(start, start + entry.compressed);
        if (entry.method === 0) return decoder.decode(content);
        if (entry.method !== 8 || !window.DecompressionStream) throw new Error("This browser cannot unpack PPTX files. Use a screenshot instead.");
        const stream = new Blob([content]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
        const output = new Uint8Array(await new Response(stream).arrayBuffer());
        if (output.length > 25_000_000) throw new Error("PPTX slide is too large to read safely.");
        return decoder.decode(output);
      },
    };
  }

  function crc32(bytes) {
    let crc = -1;
    for (const byte of bytes) {
      crc ^= byte;
      for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
    return (crc ^ -1) >>> 0;
  }

  function zipStore(files) {
    const encoder = new TextEncoder();
    const local = [];
    const central = [];
    let position = 0;
    const u16 = (view, at, value) => view.setUint16(at, value, true);
    const u32 = (view, at, value) => view.setUint32(at, value, true);
    Object.entries(files).forEach(([name, content]) => {
      const nameBytes = encoder.encode(name);
      const bytes = encoder.encode(content);
      const checksum = crc32(bytes);
      const header = new Uint8Array(30 + nameBytes.length);
      const h = new DataView(header.buffer);
      u32(h, 0, 0x04034b50); u16(h, 4, 20); u16(h, 6, 0x0800); u32(h, 14, checksum);
      u32(h, 18, bytes.length); u32(h, 22, bytes.length); u16(h, 26, nameBytes.length);
      header.set(nameBytes, 30);
      local.push(header, bytes);
      const record = new Uint8Array(46 + nameBytes.length);
      const c = new DataView(record.buffer);
      u32(c, 0, 0x02014b50); u16(c, 4, 20); u16(c, 6, 20); u16(c, 8, 0x0800);
      u32(c, 16, checksum); u32(c, 20, bytes.length); u32(c, 24, bytes.length);
      u16(c, 28, nameBytes.length); u32(c, 42, position);
      record.set(nameBytes, 46);
      central.push(record);
      position += header.length + bytes.length;
    });
    const centralSize = central.reduce((sum, part) => sum + part.length, 0);
    const end = new Uint8Array(22);
    const e = new DataView(end.buffer);
    u32(e, 0, 0x06054b50); u16(e, 8, central.length); u16(e, 10, central.length);
    u32(e, 12, centralSize); u32(e, 16, position);
    return new Blob([...local, ...central, end], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  }

  function excelColumn(index) {
    let result = "";
    for (let n = index + 1; n; n = Math.floor((n - 1) / 26)) result = String.fromCharCode(65 + (n - 1) % 26) + result;
    return result;
  }

  function exportXlsx() {
    if (!model.rows.length) return;
    const cells = model.rows.map((row, rowIndex) => `<row r="${rowIndex + 1}" ht="52" customHeight="1">${row.map((value, colIndex) => {
      if (!value) return "";
      return `<c r="${excelColumn(colIndex)}${rowIndex + 1}" s="1" t="inlineStr"><is><t xml:space="preserve">${xmlEscape(value)}</t></is></c>`;
    }).join("")}</row>`).join("");
    const merges = model.merges.length ? `<mergeCells count="${model.merges.length}">${model.merges.map((merge) => `<mergeCell ref="${excelColumn(merge.startCol)}${merge.startRow + 1}:${excelColumn(merge.endCol)}${merge.endRow + 1}"/>`).join("")}</mergeCells>` : "";
    const width = model.rows[0].length;
    const columns = `<cols>${Array.from({ length: width }, (_, i) => `<col min="${i + 1}" max="${i + 1}" width="${i === 0 ? 22 : 34}" customWidth="1"/>`).join("")}</cols>`;
    const sheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"/></sheetViews><sheetFormatPr defaultRowHeight="18"/>${columns}<sheetData>${cells}</sheetData>${merges}</worksheet>`;
    const files = {
      "[Content_Types].xml": '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>',
      "_rels/.rels": '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
      "xl/workbook.xml": '<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Extracted table" sheetId="1" r:id="rId1"/></sheets></workbook>',
      "xl/_rels/workbook.xml.rels": '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>',
      "xl/styles.xml": '<?xml version="1.0" encoding="UTF-8"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="1"><font><sz val="11"/><name val="Aptos"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>',
      "xl/worksheets/sheet1.xml": sheet,
    };
    const blob = zipStore(files);
    const name = (model.file?.name || "table").replace(/\.[^.]+$/, "").replace(/[^\w\u4e00-\u9fff-]+/g, "-").slice(0, 70);
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `${name || "table"}-editable.xlsx`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    status("Excel downloaded. All recognized text is editable; please review it before using in PPT.");
  }

  function render(headerHtml) {
    document.title = "Image to Excel · Asset Finder";
    document.querySelector("#app").innerHTML = `<div class="app-shell">${headerHtml}
      <main class="ocr-page">
        <div class="ocr-heading"><div><h1 class="page-heading">Image to Excel</h1><p class="page-kicker">Turn a slide or screenshot into an editable spreadsheet.</p></div><span class="ocr-beta">Preview</span></div>
        <div class="ocr-layout">
          <section class="ocr-panel" aria-label="Source and recognition settings">
            <h2>1. Choose a source</h2>
            <label id="ocr-drop" class="ocr-drop" for="ocr-file"><span class="ocr-drop-icon">＋</span><strong>Choose, drop, or paste an image</strong><small>PPTX, PNG, JPG or WebP · Ctrl+V / ⌘V works for images</small></label>
            <input id="ocr-file" type="file" accept=".pptx,.png,.jpg,.jpeg,.webp,application/vnd.openxmlformats-officedocument.presentationml.presentation,image/png,image/jpeg,image/webp" hidden />
            <div id="ocr-file-name" class="ocr-file-name">No file selected</div>
            <div id="ocr-source-preview" class="ocr-source-preview"><p>Choose or drop a PPTX, PNG, JPG or WebP file.</p></div>
            <h2>2. Choose a recognition method</h2>
            <p class="ocr-help">Choose either method yourself. Local recognition runs on this device; AI recognition works independently and sends the image or PPTX text structure only after you click its button.</p>
            <div class="ocr-methods">
              <button id="ocr-analyze" class="button button--primary ocr-main-button" type="button" disabled>Recognize locally</button>
              <button id="ocr-ai-analyze" class="button button--ghost ocr-main-button" type="button" disabled>Recognize with AI</button>
            </div>
            <details id="ocr-settings" class="ocr-settings">
              <summary><span>AI settings</span><small id="ocr-settings-state">No key needed locally</small></summary>
              <div class="ocr-settings-body">
                <label class="ocr-label" for="ocr-provider">AI provider</label>
                <select id="ocr-provider" class="ocr-field"><option value="gemini">Gemini</option><option value="groq">Groq</option><option value="deepseek">DeepSeek</option></select>
                <div id="ocr-groq-model-wrap" hidden><label class="ocr-label" for="ocr-groq-model">Groq vision model</label><select id="ocr-groq-model" class="ocr-field"><option value="qwen/qwen3.6-27b">Qwen 3.6 27B</option><option value="qwen/qwen3.8-27b">Qwen 3.8 27B</option></select></div>
                <label class="ocr-label" for="ocr-key">Your API key</label>
                <div class="ocr-key-row"><input id="ocr-key" name="api-key" class="ocr-field" type="password" autocomplete="off" spellcheck="false" placeholder="Paste your own key" /><button id="ocr-reveal" class="button button--ghost" type="button">Show</button></div>
                <div class="ocr-key-actions"><button id="ocr-fill-key" type="button">Fill from Chrome</button><button id="ocr-save-key" type="button">Save to Chrome</button><button id="ocr-clear-key" type="button">Clear field</button></div>
                <p id="ocr-manual-hint" class="ocr-manual-hint"></p>
                <p class="ocr-privacy">Local recognition needs no API key. This website does not save your key. Chrome may ask permission before saving or filling it; otherwise, add it manually in Chrome’s Password Manager. The key stays in this tab while open and is sent with the image only when you click Recognize with AI. A filled key is still readable by scripts on this page.</p>
              </div>
            </details>
          </section>
          <section class="ocr-panel ocr-result" aria-label="Editable spreadsheet preview">
            <div class="ocr-result-head"><div><h2>3. Review the table</h2><p class="ocr-help">Click any cell to correct it before downloading.</p></div><button id="ocr-export" class="button button--primary" type="button" disabled>Download Excel</button></div>
            <select id="ocr-slide-choice" class="ocr-field ocr-slide-choice" aria-label="Choose a slide" hidden></select>
            <div id="ocr-table-preview" class="ocr-table-wrap"><div class="ocr-empty">The editable table will appear here after extraction.</div></div>
            <p id="ocr-status" class="ocr-status" role="status">Choose a file to begin.</p>
          </section>
        </div>
      </main></div>`;
    $("#ocr-file").addEventListener("change", (event) => setFile(event.target.files[0]));
    if (!pasteBound) {
      pasteBound = true;
      document.addEventListener("paste", (event) => {
        const item = [...(event.clipboardData?.items || [])].find((entry) => entry.kind === "file" && entry.type.startsWith("image/"));
        if (!item) return;
        const blob = item.getAsFile();
        if (!blob) return;
        event.preventDefault();
        const extension = ({ "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif" })[blob.type] || "png";
        setFile(new File([blob], `pasted-image-${Date.now()}.${extension}`, { type: blob.type }));
      });
    }
    const drop = $("#ocr-drop");
    ["dragenter", "dragover"].forEach((name) => drop.addEventListener(name, (event) => { event.preventDefault(); drop.classList.add("is-dragging"); }));
    ["dragleave", "drop"].forEach((name) => drop.addEventListener(name, (event) => { event.preventDefault(); drop.classList.remove("is-dragging"); }));
    drop.addEventListener("drop", (event) => setFile(event.dataTransfer.files[0]));
    $("#ocr-provider").addEventListener("change", updateKeyField);
    $("#ocr-key").addEventListener("input", () => {
      temporaryKeys[$("#ocr-provider").value] = $("#ocr-key").value;
      updateKeyStatus();
    });
    $("#ocr-reveal").addEventListener("click", () => {
      const field = $("#ocr-key");
      field.type = field.type === "password" ? "text" : "password";
      $("#ocr-reveal").textContent = field.type === "password" ? "Show" : "Hide";
    });
    $("#ocr-fill-key").addEventListener("click", fillFromPasswordManager);
    $("#ocr-save-key").addEventListener("click", saveToPasswordManager);
    $("#ocr-clear-key").addEventListener("click", () => {
      temporaryKeys[$("#ocr-provider").value] = "";
      $("#ocr-key").value = "";
      updateKeyStatus();
      status("Key cleared from this tab. A copy saved in Chrome, if any, must be removed in Password Manager.");
    });
    $("#ocr-analyze").addEventListener("click", analyze);
    $("#ocr-ai-analyze").addEventListener("click", analyzeWithAI);
    $("#ocr-export").addEventListener("click", exportXlsx);
    $("#ocr-slide-choice").addEventListener("change", (event) => {
      model.slideIndex = Number(event.target.value);
      normalizeGrid(model.slides[model.slideIndex]);
      status(`Showing slide ${model.slides[model.slideIndex].number}. Check its layout before export.`);
    });
    $("#ocr-table-preview").addEventListener("input", (event) => {
      const row = Number(event.target.dataset.row);
      const col = Number(event.target.dataset.col);
      if (Number.isInteger(row) && Number.isInteger(col) && model.rows[row]) {
        model.rows[row][col] = event.target.value;
        if (model.cellMeta[row]?.[col]) {
          model.cellMeta[row][col].confidence = 100;
          event.target.closest("td")?.classList.remove("ocr-cell--uncertain");
        }
      }
    });
    removeLegacyKeys();
    updateKeyField();
    renderSource();
    renderTable();
    setBusy(false);
  }

  window.imageOcrPage = { render };
})();
