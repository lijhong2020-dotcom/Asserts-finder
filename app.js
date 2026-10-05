const app = document.querySelector("#app");
const toast = document.querySelector("#toast");

const sharedTags = {
  ready: false,
  loadPromise: null,
  refreshTimer: null,
  warningShown: false,
  migratedLocalOverrides: false,
  lastError: "",
};

const iconPaths = {
  brand: '<path d="M4 15.5 10.5 4l3.1 5.4L17 3.5 22 12H11.5L9 16.5z"/><path d="M4 19h16"/>',
  logo: '<path d="M5 18.5h14"/><path d="m7.5 16.5 3.3-6 2.2 3.8 2.1-4 2.4 4.2"/><path d="M7 5.5h10"/>',
  image: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><circle cx="9" cy="9.5" r="1.5"/><path d="m4 17 4.7-4.5 3.2 2.7 2.6-2.7L20 17"/>',
  layers: '<path d="m12 3.5 8 4.3-8 4.3-8-4.3z"/><path d="m4 12.5 8 4.2 8-4.2"/><path d="m4 17 8 4.2 8-4.2"/>',
  search: '<circle cx="10.5" cy="10.5" r="5.8"/><path d="m15 15 4.5 4.5"/>',
  copy: '<rect x="8" y="8" width="10" height="11" rx="1.8"/><path d="M6 15H5.5A1.5 1.5 0 0 1 4 13.5v-8A1.5 1.5 0 0 1 5.5 4h8A1.5 1.5 0 0 1 15 5.5V6"/>',
  download: '<path d="M12 3.5v11"/><path d="m7.5 10 4.5 4.5 4.5-4.5"/><path d="M5 19.5h14"/>',
  check: '<path d="m5 12 4.2 4.2L19 6.7"/>',
  open: '<path d="M13 5h6v6"/><path d="m19 5-8 8"/><path d="M17 13v5.5A1.5 1.5 0 0 1 15.5 20h-10A1.5 1.5 0 0 1 4 18.5v-10A1.5 1.5 0 0 1 5.5 7H11"/>',
  arrowLeft: '<path d="m14.5 5-7 7 7 7"/><path d="M8 12h11"/>',
  chevronDown: '<path d="m7 9 5 5 5-5"/>',
  chevronRight: '<path d="m9 7 5 5-5 5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="m6 6 12 12M18 6 6 18"/>',
  starOutline: '<path d="m12 3.7 2.36 4.78 5.27.77-3.81 3.71.9 5.24L12 15.73 7.28 18.2l.9-5.24-3.81-3.71 5.27-.77z"/>',
  star: '<path fill="currentColor" stroke="none" d="m12 3.7 2.36 4.78 5.27.77-3.81 3.71.9 5.24L12 15.73 7.28 18.2l.9-5.24-3.81-3.71 5.27-.77z"/>',
  folder: '<path d="M3.5 7A1.5 1.5 0 0 1 5 5.5h4l1.6 2H19a1.5 1.5 0 0 1 1.5 1.5v8.5A1.5 1.5 0 0 1 19 19H5a1.5 1.5 0 0 1-1.5-1.5z"/>',
  tag: '<path d="M4 12V5h7l8 8-7 7z"/><circle cx="8.5" cy="8.5" r="1"/>',
  keyboard: '<rect x="3.5" y="6" width="17" height="12" rx="2"/><path d="M7 10h.01M10 10h.01M13 10h.01M16 10h.01M7 14h7M17 14h.01"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 10.5v5M12 7.5h.01"/>',
  refresh: '<path d="M19 8V4l-2.1 2.1A7.3 7.3 0 0 0 5.7 8.5"/><path d="M5 16v4l2.1-2.1a7.3 7.3 0 0 0 11.2-2.4"/>',
};

function icon(name, className = "") {
  return `<span class="icon ${className}" aria-hidden="true"><svg viewBox="0 0 24 24">${iconPaths[name] || iconPaths.layers}</svg></span>`;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function normalise(value) {
  return String(value ?? "").trim().replace(/\s+/g, " ").toLocaleLowerCase();
}

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function fieldValues(asset, keys) {
  return keys.flatMap((key) => {
    const value = asset[key];
    if (Array.isArray(value)) return value;
    return value ? [value] : [];
  });
}

function displayAssetName(asset) {
  return asset.visual_name_en || asset.name;
}

const semanticQueryMap = {
  time: ["time", "clock", "calendar", "schedule", "deadline", "timer", "stopwatch", "hourglass", "duration", "timeline", "gantt", "waiting", "efficiency", "process"],
  "时间": ["时间", "时钟", "日历", "排期", "计划", "截止", "计时", "秒表", "沙漏", "周期", "时间线", "甘特图", "等待", "效率", "流程"],
  schedule: ["schedule", "calendar", "plan", "planning", "deadline", "timeline", "gantt", "time"],
  "排期": ["排期", "日程", "计划", "截止", "时间线", "甘特图", "时间"],
  process: ["process", "workflow", "steps", "automation", "optimization", "efficiency", "timeline"],
  "流程": ["流程", "步骤", "工作流", "自动化", "优化", "效率", "时间线"],
  efficiency: ["efficiency", "productivity", "speed", "optimization", "time", "process"],
  "效率": ["效率", "生产力", "速度", "优化", "时间", "流程"],
  food: ["food", "foods", "beverage", "drink", "restaurant", "meal", "snack", "fruit", "vegetable", "coffee"],
  beverage: ["beverage", "drink", "food", "coffee", "beer", "wine", "cocktail"],
  "食物": ["食物", "食品", "食品饮料", "餐饮", "饮料", "水果", "蔬菜", "咖啡", "啤酒", "葡萄酒"],
  "食品": ["食品", "食物", "食品饮料", "餐饮", "饮料", "水果", "蔬菜", "咖啡", "啤酒", "葡萄酒"],
  "餐饮": ["餐饮", "食品", "食物", "食品饮料", "饮料", "餐厅", "咖啡", "啤酒", "葡萄酒"],
  finance: ["finance", "financial", "money", "cash", "bank", "banking", "investment", "budget", "cost", "payment"],
  money: ["money", "finance", "cash", "bank", "payment", "cost", "budget"],
  "金融": ["金融", "财务", "钱", "金钱", "现金", "银行", "投资", "预算", "成本", "支付"],
  "财务": ["财务", "金融", "钱", "金钱", "现金", "银行", "投资", "预算", "成本", "支付"],
  "钱": ["钱", "金钱", "现金", "金融", "财务", "银行", "支付", "成本"],
  healthcare: ["healthcare", "health", "medical", "medicine", "hospital", "doctor", "care", "wellness"],
  medical: ["medical", "healthcare", "health", "medicine", "hospital", "doctor", "care"],
  "医疗": ["医疗", "医疗健康", "健康", "医院", "医生", "护理", "药", "医学"],
  "健康": ["健康", "医疗", "医疗健康", "医院", "医生", "护理", "药", "医学"],
  transportation: ["transportation", "transport", "traffic", "vehicle", "car", "truck", "train", "ship", "airplane", "mobility", "logistics", "delivery"],
  transport: ["transport", "transportation", "traffic", "vehicle", "car", "truck", "train", "ship", "airplane", "logistics"],
  "交通": ["交通", "交通运输", "运输", "车辆", "汽车", "卡车", "火车", "飞机", "船", "物流", "交付"],
  "运输": ["运输", "交通", "交通运输", "车辆", "汽车", "卡车", "火车", "飞机", "船", "物流", "交付"],
  "车": ["车", "车辆", "汽车", "卡车", "交通", "运输", "物流"],
  technology: ["technology", "tech", "digital", "data", "software", "device", "cloud", "ai", "automation"],
  digital: ["digital", "technology", "tech", "data", "software", "cloud", "automation"],
  "科技": ["科技", "技术", "数字化", "数据", "软件", "设备", "云", "人工智能", "自动化"],
  "技术": ["技术", "科技", "数字化", "数据", "软件", "设备", "云", "人工智能", "自动化"],
  people: ["people", "person", "human", "team", "user", "employee", "worker", "role"],
  person: ["person", "people", "human", "user", "employee", "worker", "role"],
  "人": ["人", "人物", "人员", "团队", "用户", "员工", "工人", "角色"],
  "人物": ["人物", "人", "人员", "团队", "用户", "员工", "工人", "角色"],
  building: ["building", "buildings", "infrastructure", "house", "office", "factory", "facility", "city"],
  infrastructure: ["infrastructure", "building", "facility", "city", "construction"],
  "建筑": ["建筑", "楼", "房屋", "办公楼", "工厂", "设施", "城市", "基建"],
  "基建": ["基建", "基础设施", "建筑", "设施", "城市", "建设"],
  chart: ["chart", "graph", "analytics", "data", "dashboard", "metric", "kpi"],
  data: ["data", "analytics", "chart", "dashboard", "metric", "digital"],
  "图表": ["图表", "数据", "分析", "仪表盘", "指标", "曲线", "柱状图"],
  "数据": ["数据", "分析", "图表", "仪表盘", "指标", "数字化"],
  retail: ["retail", "store", "shopping", "commerce", "consumer", "customer"],
  shopping: ["shopping", "retail", "store", "commerce", "consumer"],
  "零售": ["零售", "门店", "购物", "商业", "消费", "客户"],
  "购物": ["购物", "零售", "门店", "商业", "消费"],
  energy: ["energy", "power", "electricity", "sustainability", "efficiency", "battery"],
  "能源": ["能源", "电力", "电", "可持续", "效率", "电池"],
  nature: ["nature", "environment", "sustainability", "tree", "water", "weather", "plant"],
  environment: ["environment", "nature", "sustainability", "tree", "water", "weather"],
  "自然": ["自然", "环境", "可持续", "树", "水", "天气", "植物"],
  "环境": ["环境", "自然", "可持续", "树", "水", "天气"],
};

function queryTerms(query) {
  const normalizedQuery = normalise(query);
  if (!normalizedQuery) return [];
  const expanded = [normalizedQuery];
  Object.entries(semanticQueryMap).forEach(([key, values]) => {
    if (normalizedQuery.includes(normalise(key))) {
      expanded.push(...values.map(normalise).filter((term) => term.length > 1 || term === normalizedQuery));
    }
  });
  return unique(expanded);
}

function assetSearchCorpus(asset) {
  return [
    asset.name,
    ...(asset.aliases || []),
    asset.visual_name_en,
    asset.visual_name_zh,
    getAssetGroup(asset),
    asset.category,
    ...getAssetTags(asset),
    ...fieldValues(asset, ["visual_tags_en", "semantic_tags_en", "semantic_tags_zh", "concepts_en", "concepts_zh"]),
  ]
    .join(" ")
    .toLocaleLowerCase();
}

function assetSearchScore(asset, query) {
  const normalizedQuery = normalise(query);
  if (!normalizedQuery) return 0;
  const directFields = [asset.name, displayAssetName(asset), ...(asset.aliases || [])].join(" ").toLocaleLowerCase();
  const tagFields = getAssetTags(asset).join(" ").toLocaleLowerCase();
  const conceptFields = fieldValues(asset, ["visual_tags_en", "semantic_tags_en", "semantic_tags_zh", "concepts_en", "concepts_zh"]).join(" ").toLocaleLowerCase();
  const terms = queryTerms(query);
  if (directFields.includes(normalizedQuery)) return 100;
  if (tagFields.includes(normalizedQuery)) return 80;
  if (conceptFields.includes(normalizedQuery)) return 70;
  if (terms.some((term) => directFields.includes(term))) return 55;
  if (terms.some((term) => tagFields.includes(term))) return 45;
  if (terms.some((term) => conceptFields.includes(term))) return 35;
  return 0;
}

function readJson(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

function readString(key, fallback) {
  try {
    return localStorage.getItem(key) || fallback;
  } catch {
    return fallback;
  }
}

function persistLibraryState() {
  localStorage.setItem("asset-finder-groups", JSON.stringify(state.icon.customGroups));
  localStorage.setItem("asset-finder-group-overrides", JSON.stringify(state.icon.groupOverrides));
  localStorage.setItem("asset-finder-tags", JSON.stringify(state.icon.tagOverrides));
  localStorage.setItem("asset-finder-default-group", state.icon.defaultGroup);
  localStorage.setItem("asset-finder-favorites", JSON.stringify([...state.icon.favoriteAssets]));
}

function createUtilityState() {
  return { raw: "", results: [], selected: new Set(), engine: "google" };
}

const state = {
  assets: null,
  assetLoading: false,
  assetError: "",
  utility: {
    logos: createUtilityState(),
    images: createUtilityState(),
  },
  icon: {
    query: "",
    activeView: "library",
    activeGroup: readString("asset-finder-default-group", "All assets"),
    activeCategory: "",
    expandedGroups: new Set(),
    visibleLimit: 48,
    customGroups: readJson("asset-finder-groups", []),
    groupOverrides: readJson("asset-finder-group-overrides", {}),
    tagOverrides: readJson("asset-finder-tags", {}),
    defaultGroup: readString("asset-finder-default-group", "All assets"),
    favoriteAssets: new Set(readJson("asset-finder-favorites", [])),
    selectedAssets: new Set(),
  },
};

function currentRoute() {
  const route = window.location.hash.replace(/^#/, "") || "/";
  return route.startsWith("/") ? route : `/${route}`;
}

function isActiveRoute(route) {
  const current = currentRoute();
  if (route === "/icons") return current === "/icons" || current.startsWith("/icons/");
  return current === route;
}

function header() {
  const navItems = [
    ["/logos", "logo", "Logo Search"],
    ["/images", "image", "Image to Excel"],
    ["/icons", "layers", "Icon Library"],
  ];
  return `
    <header class="topbar">
      <div class="topbar__inner">
        <a class="brand" href="#/" aria-label="Asset Finder home">
          <img class="brand-logo" src="./assets/telescope.svg" alt="" />
          <span>Asset Finder</span>
        </a>
        <nav class="tool-nav" aria-label="Asset Finder tools">
          ${navItems
            .map(
              ([route, iconName, label]) => `
                <a class="tool-nav__item ${isActiveRoute(route) ? "is-active" : ""}" href="#${route}">
                  ${icon(iconName)}
                  <span>${label}</span>
                </a>`,
            )
            .join("")}
        </nav>
      </div>
    </header>`;
}

function renderHome() {
  document.title = "Asset Finder";
  app.innerHTML = `
    <main class="launcher">
      <section class="launcher__content" aria-label="Asset Finder tools">
        <h1 class="launcher__title"><img class="brand-logo brand-logo--hero" src="./assets/telescope.svg" alt="" />Asset Finder</h1>
        <div class="launcher-grid">
          <a class="launcher-card" href="#/logos"> <span class="launcher-card__icon">${icon("logo")}</span><span>Logo Search</span></a>
          <a class="launcher-card" href="#/images"><span class="launcher-card__icon">${icon("image")}</span><span>Image to Excel</span></a>
          <a class="launcher-card" href="#/icons"><span class="launcher-card__icon">${icon("layers")}</span><span>Icon Library</span></a>
        </div>
      </section>
    </main>`;
}

function utilityDefinition(kind) {
  return kind === "logos"
    ? {
        title: "Logo Search",
        description: "Parse company names, select the right entries, and open logo searches in batch.",
        label: "Company names",
        placeholder: "Paste company names — one per line or comma-separated\nApple\nNike, Airbnb\nStripe",
        emptyTitle: "Add company names to begin",
        emptyBody: "Each name becomes an editable search row. Select the entries you want, then open them together.",
        resultWord: "companies",
      }
    : {
        title: "Image Search",
        description: "Batch-search reference images from multiple product or visual descriptions.",
        label: "Image search terms",
        placeholder: "Paste image search terms — one per line or comma-separated\nwireless earbuds product photo\nelectric SUV front view\nmodern skincare packaging",
        emptyTitle: "Add image search terms to begin",
        emptyBody: "Keep multi-word phrases together. Each line or comma-separated phrase becomes an editable search row.",
        resultWord: "queries",
      };
}

function parseEntries(raw) {
  const chunks = String(raw || "")
    .split(/(?:\r\n|[\r\n,，、;；\t|/／\\•●]+|[ \u00a0]{2,}|\u3000+)/g)
    .map((item) => item.trim().replace(/\s+/g, " "))
    .filter(Boolean);
  const seen = new Set();
  return chunks.filter((item) => {
    const key = normalise(item);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function syncUtilityResults(kind) {
  const utility = state.utility[kind];
  const selectedNames = new Set(
    utility.results.filter((item) => utility.selected.has(item.id)).map((item) => normalise(item.name)),
  );
  utility.results = parseEntries(utility.raw).map((name, index) => ({
    id: `${index}-${encodeURIComponent(normalise(name))}`,
    name,
  }));
  utility.selected = new Set(
    utility.results.filter((item) => selectedNames.has(normalise(item.name))).map((item) => item.id),
  );
}

function utilityResultsHtml(kind) {
  const utility = state.utility[kind];
  const definition = utilityDefinition(kind);
  const detected = utility.results.length;
  const selected = utility.selected.size;
  const rows = utility.results
    .map(
      (item) => `
        <div class="result-row">
          <input class="check" type="checkbox" aria-label="Select ${escapeHtml(item.name)}" data-action="toggle-result" data-kind="${kind}" data-id="${escapeHtml(item.id)}" ${utility.selected.has(item.id) ? "checked" : ""}/>
          <input class="edit-name" value="${escapeHtml(item.name)}" aria-label="Edit ${escapeHtml(item.name)}" data-action="edit-result" data-kind="${kind}" data-id="${escapeHtml(item.id)}" />
          <button class="button button--small" type="button" data-action="open-one" data-kind="${kind}" data-id="${escapeHtml(item.id)}">Open ${icon("open")}</button>
        </div>`,
    )
    .join("");
  const list = detected
    ? rows
    : `
      <div class="empty-state">
        <div class="empty-state__inner">
          <div class="empty-state__icon">${icon("search")}</div>
          <p class="empty-state__title">${definition.emptyTitle}</p>
          <p class="empty-state__body">${definition.emptyBody}</p>
        </div>
      </div>`;

  return `
    <div class="status-bar">
      <div class="status-left">
        <label class="select-all-control"><input class="check" type="checkbox" data-action="select-all" data-kind="${kind}" aria-label="Select all entries" ${detected ? "" : "disabled"} ${detected && selected === detected ? "checked" : ""}/>All</label>
        <div class="status-pair"><span class="status-label">Detected</span><span class="status-value">${detected}</span></div>
      </div>
      <div class="status-pair"><span class="status-label">Selected</span><span class="status-value" data-selected-count>${selected}</span></div>
    </div>
    <div class="result-list">${list}</div>
    <div class="utility-actions">
      <div class="action-left">
        <button class="button button--ghost" type="button" data-action="clear-selection" data-kind="${kind}" title="Uncheck selected rows" aria-label="Uncheck selected rows" ${selected ? "" : "disabled"}>Clear</button>
      </div>
      <button class="button button--primary" type="button" data-action="open-selected" data-kind="${kind}" title="Open selected searches" ${selected ? "" : "disabled"}>Open ${icon("open")}</button>
    </div>`;
}

function updateUtilitySelection(kind) {
  const container = document.querySelector("#utility-results");
  if (!container || currentRoute() !== `/${kind}`) return;
  const utility = state.utility[kind];
  const selected = utility.selected.size;
  const detected = utility.results.length;
  container.querySelector("[data-selected-count]").textContent = selected;
  const allCheckbox = container.querySelector('[data-action="select-all"]');
  allCheckbox.disabled = !detected;
  allCheckbox.checked = !!detected && selected === detected;
  allCheckbox.indeterminate = selected > 0 && selected < detected;
  container.querySelector('[data-action="clear-selection"]').disabled = !selected;
  container.querySelector('[data-action="open-selected"]').disabled = !selected;
}

function renderUtility(kind) {
  const utility = state.utility[kind];
  const definition = utilityDefinition(kind);
  syncUtilityResults(kind);
  document.title = `${definition.title} · Asset Finder`;
  app.innerHTML = `
    <div class="app-shell">
      ${header()}
      <main class="utility-page">
        <h1 class="page-heading">${definition.title}</h1>
        <p class="page-kicker">${definition.description}</p>
        <section class="utility-card" aria-label="${definition.title} utility">
          <div class="utility-input">
            <label class="input-label" for="${kind}-input">${icon("search")}${definition.label}</label>
            <textarea id="${kind}-input" class="query-box" data-utility-input="${kind}" spellcheck="false" placeholder="${escapeHtml(definition.placeholder)}">${escapeHtml(utility.raw)}</textarea>
            <div class="utility-controls">
              <div class="segmented-control" aria-label="Search engine">
                <button class="segment ${utility.engine === "google" ? "is-active" : ""}" type="button" data-action="engine" data-kind="${kind}" data-engine="google">Google</button>
                <button class="segment ${utility.engine === "baidu" ? "is-active" : ""}" type="button" data-action="engine" data-kind="${kind}" data-engine="baidu">Baidu</button>
              </div>
              <span class="input-helper">Separate with commas, 、, new lines, or extra spaces.</span>
            </div>
          </div>
          <div id="utility-results">${utilityResultsHtml(kind)}</div>
        </section>
      </main>
    </div>`;
  updateUtilitySelection(kind);
}

async function ensureAssets() {
  if (state.assets || state.assetLoading) return;
  if (Array.isArray(window.ASSET_INDEX)) {
    state.assets = window.ASSET_INDEX.filter((record) => record && record.id && record.path && record.format);
    void initialiseSharedTags();
    return;
  }
  state.assetLoading = true;
  state.assetError = "";
  try {
    const response = await fetch("./asset-index.json", { cache: "no-store" });
    if (!response.ok) throw new Error(`Asset index returned ${response.status}`);
    const records = await response.json();
    state.assets = records.filter((record) => record && record.id && record.path && record.format);
    void initialiseSharedTags();
  } catch (error) {
    state.assetError = "The asset index could not be loaded. Run Asset Finder through a local web server, then refresh.";
    console.error(error);
  } finally {
    state.assetLoading = false;
    if (currentRoute().startsWith("/icons")) renderApp();
  }
}

const contentBundleLoads = {};

function loadContentBundle(bundle) {
  if (!bundle) return Promise.reject(new Error("No bundled content is available for this asset."));
  if (contentBundleLoads[bundle]) return contentBundleLoads[bundle];
  contentBundleLoads[bundle] = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = `./${bundle}`;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`Could not load ${bundle}`));
    document.head.append(script);
  });
  return contentBundleLoads[bundle];
}

async function getSvgContent(asset) {
  const available = window.ASSET_SVG_CONTENTS?.[asset.id];
  if (available) return available;
  await loadContentBundle(asset.content_bundle);
  return window.ASSET_SVG_CONTENTS?.[asset.id] || "";
}

async function getPngContent(asset) {
  const available = window.ASSET_PNG_CONTENTS?.[asset.id];
  if (available) return available;
  await loadContentBundle(asset.content_bundle);
  return window.ASSET_PNG_CONTENTS?.[asset.id] || "";
}

function getAssetGroup(asset) {
  return state.icon.groupOverrides[asset.id] || asset.group;
}

function baseAssetTags(asset) {
  return unique([
    ...(asset.zh_tags || []),
    ...fieldValues(asset, ["visual_tags_en"]),
    ...fieldValues(asset, ["semantic_tags_zh"]),
  ]);
}

function getAssetTags(asset) {
  const changes = state.icon.tagOverrides[asset.id] || { added: [], removed: [] };
  const base = baseAssetTags(asset);
  const removed = new Set((changes.removed || []).map(normalise));
  return unique([...base.filter((tag) => !removed.has(normalise(tag))), ...(changes.added || [])]);
}

function tagOverrideMapFromRows(rows) {
  const overrides = {};
  (rows || []).forEach((row) => {
    const assetId = String(row.asset_id || "").trim();
    const tag = String(row.tag || "").trim().replace(/\s+/g, " ");
    const status = row.status === "removed" ? "removed" : row.status === "added" ? "added" : "";
    if (!assetId || !tag || !status) return;
    const changes = overrides[assetId] || { added: [], removed: [] };
    if (status === "added") {
      changes.added = unique([...(changes.added || []).filter((item) => normalise(item) !== normalise(tag)), tag]);
      changes.removed = (changes.removed || []).filter((item) => normalise(item) !== normalise(tag));
    } else {
      changes.removed = unique([...(changes.removed || []).filter((item) => normalise(item) !== normalise(tag)), tag]);
      changes.added = (changes.added || []).filter((item) => normalise(item) !== normalise(tag));
    }
    overrides[assetId] = changes;
  });
  return overrides;
}

function rowsFromTagOverrides(overrides) {
  return Object.entries(overrides || {}).flatMap(([assetId, changes]) => {
    const added = (changes.added || []).map((tag) => ({ assetId, tag, status: "added" }));
    const removed = (changes.removed || []).map((tag) => ({ assetId, tag, status: "removed" }));
    return [...added, ...removed]
      .map((row) => ({
        ...row,
        tag: String(row.tag || "").trim().replace(/\s+/g, " "),
      }))
      .filter((row) => row.assetId && row.tag && normalise(row.tag));
  });
}

async function migrateLocalTagOverrides(localOverrides) {
  if (!sharedTags.ready || sharedTags.migratedLocalOverrides) return;
  const rows = rowsFromTagOverrides(localOverrides);
  sharedTags.migratedLocalOverrides = true;
  if (!rows.length) return;
  const payload = rows.map((row) => ({
    assetId: String(row.assetId),
    tag: row.tag.slice(0, 80),
    status: row.status,
  }));
  await Promise.all(payload.map((row) => saveSharedTagRow(row.assetId, row.tag, row.status)));
}

async function loadSharedTagOverrides() {
  if (!sharedTagConfig()) return false;
  const localOverrides = state.icon.tagOverrides;
  const data = await fetchSharedTags();
  if (!sharedTags.migratedLocalOverrides && !(data || []).length && rowsFromTagOverrides(localOverrides).length) {
    await migrateLocalTagOverrides(localOverrides);
    return loadSharedTagOverrides();
  }
  sharedTags.migratedLocalOverrides = true;
  state.icon.tagOverrides = tagOverrideMapFromRows(data);
  persistLibraryState();
  refreshCurrentIconView();
  return true;
}

function refreshCurrentIconView() {
  if (currentRoute() === "/icons") updateIconResults();
  else if (currentRoute().startsWith("/icons/")) {
    const assetId = decodeURIComponent(currentRoute().slice("/icons/".length));
    renderAssetDetail(assetId);
  }
}

function sharedTagConfig() {
  const config = window.ASSET_FINDER_SUPABASE || {};
  const url = String(config.url || "").trim();
  const publishableKey = String(config.publishableKey || "").trim();
  const anonKey = String(config.anonKey || "").trim();
  const apiKey = anonKey || publishableKey;
  if (!url || !apiKey) return null;
  return { url, apiKey, anonKey };
}

async function supabaseRest(path, options = {}) {
  const config = sharedTagConfig();
  if (!config) return null;
  const authHeaders = config.anonKey ? { Authorization: `Bearer ${config.anonKey}` } : {};
  const response = await fetch(`${config.url.replace(/\/$/, "")}/rest/v1/${path}`, {
    method: options.method || "GET",
    headers: {
      apikey: config.apiKey,
      ...authHeaders,
      "Content-Type": "application/json",
      ...(options.prefer ? { Prefer: options.prefer } : {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  if (!response.ok) {
    const message = await response.text().catch(() => "");
    throw new Error(`Supabase request failed (${response.status}). ${message}`);
  }
  if (response.status === 204) return null;
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}

function sharedTagProxyUrl() {
  if (window.location.protocol === "https:" && !["localhost", "127.0.0.1"].includes(window.location.hostname)) {
    return "/.netlify/functions/tags";
  }
  return "";
}

async function fetchSharedTags() {
  const proxyUrl = sharedTagProxyUrl();
  if (!proxyUrl) return supabaseRest("rpc/asset_finder_list_tags", { method: "POST", body: {} });
  const response = await fetch(proxyUrl, { method: "GET" });
  if (!response.ok) {
    const message = await response.text().catch(() => "");
    throw new Error(`Tag proxy failed (${response.status}). ${message}`);
  }
  return response.json();
}

async function initialiseSharedTags() {
  if (sharedTags.ready) return true;
  if (sharedTags.loadPromise) return sharedTags.loadPromise;
  const config = sharedTagConfig();
  if (!config) return false;
  sharedTags.loadPromise = (async () => {
    sharedTags.ready = true;
    await loadSharedTagOverrides();
    if (!sharedTags.refreshTimer) {
      sharedTags.refreshTimer = window.setInterval(() => {
        loadSharedTagOverrides().catch((error) => console.warn("Could not poll shared tags", error));
      }, 45000);
    }
    return true;
  })().catch((error) => {
    console.warn("Shared tag sync is not ready yet", error);
    sharedTags.lastError = String(error?.message || error || "Unknown sync error");
    sharedTags.ready = false;
    sharedTags.loadPromise = null;
    return false;
  });
  return sharedTags.loadPromise;
}

async function saveSharedTagRow(assetId, tag, status) {
  const cleanedTag = String(tag || "").trim().replace(/\s+/g, " ");
  if (!assetId || !cleanedTag || !normalise(cleanedTag)) return false;
  const proxyUrl = sharedTagProxyUrl();
  if (proxyUrl) {
    const response = await fetch(proxyUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ assetId: String(assetId), tag: cleanedTag.slice(0, 80), status }),
    });
    if (!response.ok) {
      const message = await response.text().catch(() => "");
      throw new Error(`Tag proxy failed (${response.status}). ${message}`);
    }
    return true;
  }
  await supabaseRest("rpc/asset_finder_set_tag", {
    method: "POST",
    body: {
      p_asset_id: String(assetId),
      p_tag: cleanedTag.slice(0, 80),
      p_status: status,
    },
    prefer: "return=minimal",
  });
  return true;
}

async function saveSharedTagOverride(assetId, tag, status) {
  const ready = await initialiseSharedTags();
  if (!ready) return false;
  return saveSharedTagRow(assetId, tag, status);
}

function queueSharedTagOverride(assetId, tag, status) {
  void saveSharedTagOverride(assetId, tag, status)
    .then((synced) => {
      if (synced) {
        sharedTags.lastError = "";
        showToast("Tag synced.");
        return;
      }
      if (sharedTags.lastError) {
        showToast(`Tag saved locally. Sync failed: ${sharedTags.lastError.slice(0, 110)}`);
        return;
      }
      if (!synced && !sharedTags.warningShown) {
        sharedTags.warningShown = true;
        showToast("Tag saved locally. Run the Supabase setup SQL to share it.");
      }
    })
    .catch((error) => {
      console.error(error);
      sharedTags.lastError = String(error?.message || error || "Unknown sync error");
      showToast(`Tag saved locally. Sync failed: ${sharedTags.lastError.slice(0, 110)}`);
    });
}

function libraryGroups() {
  const base = unique((state.assets || []).map(getAssetGroup));
  return ["All assets", ...unique([...base, ...state.icon.customGroups]).filter((group) => group !== "All assets")];
}

function groupCategories(group) {
  if (group === "All assets") return [];
  return unique(
    (state.assets || [])
      .filter((asset) => getAssetGroup(asset) === group)
      .map((asset) => asset.category)
      .filter(Boolean),
  ).sort((left, right) => left.localeCompare(right));
}

function canExpandGroup(group) {
  const categories = groupCategories(group);
  return categories.length > 1 || (categories.length === 1 && normalise(categories[0]) !== normalise(group));
}

function categoryRowsHtml(group) {
  const categories = groupCategories(group);
  if (!canExpandGroup(group) || !state.icon.expandedGroups.has(group)) return "";
  return `<div class="category-list" aria-label="${escapeHtml(group)} categories">${categories
    .map((category) => {
      const count = (state.assets || []).filter(
        (asset) => getAssetGroup(asset) === group && asset.category === category,
      ).length;
      const active = state.icon.activeGroup === group && state.icon.activeCategory === category;
      return `<button class="category-item ${active ? "is-active" : ""}" type="button" data-action="filter-category" data-group="${escapeHtml(group)}" data-category="${escapeHtml(category)}"><span>${escapeHtml(category)}</span><span>${count}</span></button>`;
    })
    .join("")}</div>`;
}

function filteredAssets() {
  const query = normalise(state.icon.query);
  return (state.assets || [])
    .filter((asset) => state.icon.activeView !== "favorites" || state.icon.favoriteAssets.has(asset.id))
    .filter((asset) => state.icon.activeGroup === "All assets" || getAssetGroup(asset) === state.icon.activeGroup)
    .filter((asset) => !state.icon.activeCategory || asset.category === state.icon.activeCategory)
    .filter((asset) => {
      if (!query) return true;
      const terms = queryTerms(query);
      const searchText = assetSearchCorpus(asset);
      return searchText.includes(query) || terms.some((term) => searchText.includes(term));
    })
    .sort((a, b) => {
      if (query) return assetSearchScore(b, query) - assetSearchScore(a, query) || displayAssetName(a).localeCompare(displayAssetName(b));
      if (state.icon.activeView === "favorites") {
        const order = [...state.icon.favoriteAssets];
        return order.indexOf(a.id) - order.indexOf(b.id);
      }
      return displayAssetName(a).localeCompare(displayAssetName(b));
    });
}

function assetNavigationHtml() {
  const allActive = state.icon.activeView === "library" && state.icon.activeGroup === "All assets";
  const favoritesActive = state.icon.activeView === "favorites";
  return `
    <div class="asset-nav-list">
      <button class="asset-nav-item ${allActive ? "is-active" : ""}" type="button" data-action="filter-all-assets">
        ${icon("layers")}
        <span>All Assets</span>
        <span class="asset-nav-item__count">${state.assets.length}</span>
      </button>
      <button class="asset-nav-item ${favoritesActive ? "is-active" : ""}" type="button" data-action="filter-favorites">
        ${icon(favoritesActive ? "star" : "starOutline")}
        <span>Favorites</span>
        <span class="asset-nav-item__count" data-favorites-count>${state.icon.favoriteAssets.size}</span>
      </button>
    </div>`;
}

function groupRowsHtml() {
  const groups = libraryGroups().filter((group) => group !== "All assets");
  return groups
    .map((group) => {
      const count = group === "All assets" ? state.assets.length : state.assets.filter((asset) => getAssetGroup(asset) === group).length;
      const custom = state.icon.customGroups.includes(group);
      const expandable = canExpandGroup(group);
      const expanded = state.icon.expandedGroups.has(group);
      return `
        <div class="group-row ${state.icon.activeView === "library" && state.icon.activeGroup === group ? "is-active" : ""} ${state.icon.defaultGroup === group ? "is-default" : ""}">
          <button class="group-item" type="button" data-action="filter-group" data-group="${escapeHtml(group)}">
            ${icon("folder")}
            <span>${escapeHtml(group)}</span>
            <span class="group-item__count">${count}</span>
          </button>
          ${expandable ? `<button class="group-expand-button ${expanded ? "is-expanded" : ""}" type="button" title="${expanded ? "Collapse" : "Expand"} ${escapeHtml(group)} categories" aria-label="${expanded ? "Collapse" : "Expand"} ${escapeHtml(group)} categories" aria-expanded="${expanded}" data-action="toggle-group-categories" data-group="${escapeHtml(group)}">${icon(expanded ? "chevronDown" : "chevronRight")}</button>` : "<span></span>"}
          ${group !== "All assets" ? `<button class="star-button" type="button" title="Set as default group" aria-label="Set ${escapeHtml(group)} as default group" data-action="set-default-group" data-group="${escapeHtml(group)}">${icon("star")}</button>` : "<span></span>"}
          ${custom ? `<button class="remove-group" type="button" title="Delete group" aria-label="Delete ${escapeHtml(group)}" data-action="delete-group" data-group="${escapeHtml(group)}">${icon("x")}</button>` : "<span></span>"}
        </div>${categoryRowsHtml(group)}`;
    })
    .join("");
}

function assetReviewHtml(asset, details = false) {
  return "";
}

function assetCardHtml(asset) {
  const tags = getAssetTags(asset).slice(0, 2);
  const actionLabel = asset.format === "svg" ? "Copy SVG to PPT" : "Copy PNG";
  const previewClass = asset.format === "png" ? "asset-preview asset-preview--png" : "asset-preview";
  const selected = state.icon.selectedAssets.has(asset.id);
  const favorite = state.icon.favoriteAssets.has(asset.id);
  const assetName = displayAssetName(asset);
  return `
    <article class="asset-card ${selected ? "is-selected" : ""}" tabindex="0" role="link" aria-label="Open ${escapeHtml(assetName)} details" data-action="open-asset" data-id="${escapeHtml(asset.id)}">
      <div class="${previewClass}">
        <button class="favorite-button ${favorite ? "is-favorite" : ""}" type="button" title="${favorite ? "Remove from favorites" : "Add to favorites"}" aria-label="${favorite ? "Remove" : "Add"} ${escapeHtml(assetName)} ${favorite ? "from" : "to"} favorites" aria-pressed="${favorite}" data-action="toggle-favorite" data-id="${escapeHtml(asset.id)}">${icon(favorite ? "star" : "starOutline")}</button>
        <img src="${escapeHtml(asset.path)}" alt="${escapeHtml(assetName)}" loading="lazy" />
      </div>
      <div class="asset-card__body">
        <div class="asset-card__title-row">
          <div>
            <h2 class="asset-card__title">${escapeHtml(assetName)}</h2>
            <span class="asset-card__group">${escapeHtml(getAssetGroup(asset))}</span>
          </div>
          <div class="asset-card__actions">
            <button class="copy-icon-button" type="button" title="${actionLabel}" aria-label="${actionLabel} ${escapeHtml(assetName)}" data-action="copy-asset" data-id="${escapeHtml(asset.id)}">${icon("copy")}</button>
            <button class="copy-icon-button" type="button" title="Download ${asset.format.toUpperCase()}" aria-label="Download ${escapeHtml(assetName)}" data-action="download-asset" data-id="${escapeHtml(asset.id)}">${icon("download")}</button>
          </div>
        </div>
        ${assetReviewHtml(asset)}
        <div class="tag-row">${tags.map((tag, index) => `<span class="tag ${index ? "tag--neutral" : ""}">${escapeHtml(tag)}</span>`).join("")}</div>
      </div>
    </article>`;
}

function selectedAssets() {
  return [...state.icon.selectedAssets]
    .map((assetId) => (state.assets || []).find((asset) => asset.id === assetId))
    .filter(Boolean);
}

function selectionDockHtml() {
  const assets = selectedAssets();
  if (!assets.length) return "";
  return `
    <aside class="selection-dock" aria-label="Selected assets">
      <div class="selection-dock__summary"><strong>${assets.length}</strong><span>selected</span></div>
      <div class="selection-dock__assets">${assets.map((asset) => `<button class="selection-dock__preview" type="button" title="Remove ${escapeHtml(displayAssetName(asset))} from selection" aria-label="Remove ${escapeHtml(displayAssetName(asset))} from selection" data-action="remove-selected" data-id="${escapeHtml(asset.id)}"><img src="${escapeHtml(asset.path)}" alt="" /></button>`).join("")}</div>
      <span class="selection-dock__divider"></span>
      <button class="button button--primary button--small" type="button" data-action="copy-selected">${icon("copy")}Copy</button>
      <button class="button button--ghost button--small" type="button" data-action="download-selected">${icon("download")}Download</button>
      <button class="button button--ghost button--small" type="button" data-action="clear-selected">Clear</button>
    </aside>`;
}

function iconResultsHtml() {
  const assets = filteredAssets();
  const shown = assets.slice(0, state.icon.visibleLimit);
  const currentGroup = state.icon.activeView === "favorites"
    ? "Favorites"
    : state.icon.activeGroup === "All assets"
      ? "All Assets"
      : state.icon.activeGroup;
  const currentCategory = state.icon.activeCategory;
  const heading = currentCategory ? `${currentGroup} / ${currentCategory}` : currentGroup;
  let body;
  if (!assets.length) {
    const isEmptyFavorites = state.icon.activeView === "favorites" && !state.icon.query;
    body = `
      <div class="empty-state library-empty">
        <div class="empty-state__inner">
          <div class="empty-state__icon">${icon(isEmptyFavorites ? "starOutline" : "search")}</div>
          <p class="empty-state__title">${isEmptyFavorites ? "No favorites yet" : "No matching assets"}</p>
          <p class="empty-state__body">${isEmptyFavorites ? "Use the star on any asset card to keep it here for quick access." : "Try a different name, tag, group, or category."}</p>
        </div>
      </div>`;
  } else {
    body = shown.map(assetCardHtml).join("");
  }
  return `
    <div class="library-heading">
      <h1>${escapeHtml(heading)}</h1>
      <p>${assets.length ? `Showing ${shown.length} of ${assets.length} assets` : "0 assets"}</p>
    </div>
    <div class="icon-grid">${body}</div>
    ${assets.length > shown.length ? `<div class="load-more-wrap"><button class="button" type="button" data-action="load-more">Load 48 more</button></div>` : ""}
    ${selectionDockHtml()}`;
}

function resetIconSearchScope() {
  if (state.icon.activeView === "library" && state.icon.activeGroup === "All assets" && !state.icon.activeCategory) return false;
  state.icon.activeView = "library";
  state.icon.activeGroup = "All assets";
  state.icon.activeCategory = "";
  state.icon.visibleLimit = 48;
  return true;
}

function autoLoadIconResults() {
  if (currentRoute() !== "/icons" || !state.assets) return;
  const results = document.querySelector("#icon-results");
  if (!results) return;
  const remaining = filteredAssets().length - state.icon.visibleLimit;
  if (remaining <= 0) return;
  const nearBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 520;
  if (!nearBottom) return;
  state.icon.visibleLimit += 48;
  updateIconResults();
}

function renderIconLibrary() {
  document.title = "Icon Library · Asset Finder";
  if (!state.assets && !state.assetError) ensureAssets();
  const content = state.assets
    ? `
      <div class="icon-library">
        <aside class="library-sidebar" aria-label="Icon groups">
          <div class="sidebar-title-row"><p class="sidebar-label">Assets</p></div>
          ${assetNavigationHtml()}
          <div class="sidebar-section-divider"></div>
          <div class="sidebar-title-row"><p class="sidebar-label">Icon Groups</p><button class="button button--ghost button--small" type="button" data-action="add-group">${icon("plus")} Add</button></div>
          <div class="group-list">${groupRowsHtml()}</div>
          ${state.icon.activeView === "library" && state.icon.customGroups.includes(state.icon.activeGroup) ? `<button class="button button--ghost button--small" type="button" data-action="rename-group" data-group="${escapeHtml(state.icon.activeGroup)}">Rename selected group</button>` : ""}
          <div class="sidebar-divider"></div>
          <p class="sidebar-caption">Tags can sync through Supabase. Favorites and groups stay local in this browser.</p>
        </aside>
        <main class="library-content">
          <div class="library-toolbar">
            <div class="search-field">${icon("search")}<input id="icon-search" class="icon-search" value="${escapeHtml(state.icon.query)}" placeholder="Search icons, flags, groups, and tags…" autocomplete="off" /></div>
          </div>
          <section id="icon-results">${iconResultsHtml()}</section>
        </main>
      </div>`
    : `
      <main class="page library-content">
        <div class="loading">${escapeHtml(state.assetError || "Loading local asset index…")}</div>
      </main>`;
  app.innerHTML = `<div class="app-shell">${header()}${content}</div>`;
}

function tagHtml(asset, tag) {
  return `<span class="tag tag--removable">${escapeHtml(tag)}<button class="remove-tag" type="button" aria-label="Remove ${escapeHtml(tag)}" data-action="remove-tag" data-id="${escapeHtml(asset.id)}" data-tag="${escapeHtml(tag)}">${icon("x")}</button></span>`;
}

function matchingTagSuggestions(query, asset) {
  const normalizedQuery = normalise(query);
  if (!normalizedQuery) return [];
  const currentTags = new Set(getAssetTags(asset).map(normalise));
  const allTags = (state.assets || []).flatMap((item) => getAssetTags(item));
  return unique(allTags)
    .filter((tag) => !currentTags.has(normalise(tag)))
    .filter((tag) => normalise(tag).includes(normalizedQuery))
    .sort((left, right) => left.localeCompare(right))
    .slice(0, 6);
}

function updateTagSuggestions(input) {
  const form = input.closest("#tag-form");
  const menu = form?.querySelector(".tag-suggestions");
  const asset = (state.assets || []).find((item) => item.id === form?.dataset.id);
  if (!form || !menu || !asset) return;
  const suggestions = matchingTagSuggestions(input.value, asset);
  if (!suggestions.length) {
    menu.hidden = true;
    menu.innerHTML = "";
    return;
  }
  menu.hidden = false;
  menu.innerHTML = suggestions
    .map(
      (tag) =>
        `<button class="tag-suggestion" type="button" data-action="select-tag-suggestion" data-tag="${escapeHtml(tag)}">${escapeHtml(tag)}</button>`,
    )
    .join("");
}

function renderAssetDetail(assetId) {
  const asset = (state.assets || []).find((item) => item.id === assetId);
  if (!asset) {
    app.innerHTML = `<div class="app-shell">${header()}<main class="detail-page"><a class="back-link" href="#/icons">${icon("arrowLeft")}Back to Icon Library</a><div class="empty-state"><div class="empty-state__inner"><p class="empty-state__title">Asset not found</p><p class="empty-state__body">Return to the library and choose another asset.</p></div></div></main></div>`;
    return;
  }
  const assetName = displayAssetName(asset);
  document.title = `${assetName} · Asset Finder`;
  const groups = libraryGroups();
  const tags = getAssetTags(asset);
  const favorite = state.icon.favoriteAssets.has(asset.id);
  const copyLabel = asset.format === "svg" ? "Copy SVG to PPT" : "Copy PNG";
  const sourceNameGap = asset.name_status === "source_name_missing_in_pptx";
  app.innerHTML = `
    <div class="app-shell">
      ${header()}
      <main class="detail-page">
        <a class="back-link" href="#/icons">${icon("arrowLeft")}Back to Icon Library</a>
        <section class="detail-card">
          <div class="detail-preview"><img src="${escapeHtml(asset.path)}" alt="${escapeHtml(assetName)}" /></div>
          <div class="detail-info">
            <p class="detail-info__eyebrow">${escapeHtml(asset.format)} asset</p>
            <h1>${escapeHtml(assetName)}</h1>
            ${assetReviewHtml(asset, true)}
            <dl class="metadata-list">
              <div class="metadata-item"><dt>Group</dt><dd><select class="group-select" data-action="change-asset-group" data-id="${escapeHtml(asset.id)}">${groups.map((group) => `<option value="${escapeHtml(group)}" ${getAssetGroup(asset) === group ? "selected" : ""}>${escapeHtml(group)}</option>`).join("")}</select></dd></div>
              <div class="metadata-item"><dt>Category</dt><dd>${escapeHtml(asset.category)}</dd></div>
              ${assetName !== asset.name ? `<div class="metadata-item"><dt>Original name</dt><dd>${escapeHtml(asset.name)}</dd></div>` : ""}
              <div class="metadata-item"><dt>Tags</dt><dd><div class="detail-tags">${tags.map((tag) => tagHtml(asset, tag)).join("")}</div><form class="tag-add" id="tag-form" data-id="${escapeHtml(asset.id)}" autocomplete="off"><div class="tag-add__field"><input class="tag-add__input" name="asset-tag" data-tag-input="true" placeholder="Add tag" maxlength="48" autocomplete="off" autocapitalize="off" spellcheck="false" /><div class="tag-suggestions" hidden></div></div><button class="button button--small" type="submit">Add</button></form></dd></div>
            </dl>
            <div class="detail-actions">
              <button class="button button--primary" type="button" data-action="copy-asset" data-id="${escapeHtml(asset.id)}">${icon("copy")}${copyLabel}</button>
              <button class="copy-icon-button detail-download-button" type="button" title="Download ${asset.format.toUpperCase()}" aria-label="Download ${escapeHtml(assetName)}" data-action="download-asset" data-id="${escapeHtml(asset.id)}">${icon("download")}</button>
              <button class="copy-icon-button detail-favorite-button ${favorite ? "is-favorite" : ""}" type="button" title="${favorite ? "Remove from favorites" : "Add to favorites"}" aria-label="${favorite ? "Remove" : "Add"} ${escapeHtml(assetName)} ${favorite ? "from" : "to"} favorites" aria-pressed="${favorite}" data-action="toggle-favorite" data-id="${escapeHtml(asset.id)}">${icon(favorite ? "star" : "starOutline")}</button>
            </div>
            ${sourceNameGap ? `<p class="notice">${icon("info")}This X-style source has no per-icon semantic name stored in its PPTX. Add tags here to make it easier to find later.</p>` : ""}
          </div>
        </section>
      </main>
    </div>`;
}

function renderApp() {
  const route = currentRoute();
  if (route === "/") return renderHome();
  if (route === "/logos") return renderUtility("logos");
  if (route === "/images") return window.imageOcrPage.render(header());
  if (route === "/icons") return renderIconLibrary();
  if (route.startsWith("/icons/")) {
    if (!state.assets && !state.assetError) ensureAssets();
    if (!state.assets) return renderIconLibrary();
    return renderAssetDetail(decodeURIComponent(route.slice("/icons/".length)));
  }
  window.location.hash = "#/";
}

function updateUtilityResults(kind) {
  const target = document.querySelector("#utility-results");
  if (target && currentRoute() === `/${kind}`) {
    const previousScroll = target.querySelector(".result-list")?.scrollTop || 0;
    target.innerHTML = utilityResultsHtml(kind);
    target.querySelector(".result-list").scrollTop = previousScroll;
    updateUtilitySelection(kind);
  }
}

function updateIconResults() {
  const target = document.querySelector("#icon-results");
  if (target && currentRoute() === "/icons") target.innerHTML = iconResultsHtml();
}

function makeSearchUrl(kind, engine, value) {
  const query = kind === "logos" ? `${value} logo transparent png` : value;
  if (engine === "baidu") return `https://image.baidu.com/search/index?tn=baiduimage&word=${encodeURIComponent(query)}`;
  return `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(query)}`;
}

function openSearches(kind, entries) {
  if (!entries.length) return;
  const { engine } = state.utility[kind];
  let opened = 0;
  entries.forEach((entry) => {
    const popup = window.open(makeSearchUrl(kind, engine, entry), "_blank");
    if (popup) popup.opener = null;
    opened += 1;
  });
  showToast(`Opened ${opened} ${opened === 1 ? "search" : "searches"}.`);
}

async function writePngToClipboard(blob) {
  if (window.assetFinderDesktop?.writePngToClipboard) {
    await window.assetFinderDesktop.writePngToClipboard(await blob.arrayBuffer());
    return;
  }
  if (!navigator.clipboard?.write || !window.ClipboardItem) {
    throw new Error("This browser does not support image clipboard writes.");
  }
  await navigator.clipboard.write([new window.ClipboardItem({ "image/png": blob })]);
}

function svgClipboardSupported() {
  if (window.assetFinderDesktop?.writeSvgToClipboard) return true;
  if (!navigator.clipboard?.write || !window.ClipboardItem) return false;
  return typeof window.ClipboardItem.supports !== "function" || window.ClipboardItem.supports("image/svg+xml");
}

async function writeSvgToClipboard(svg) {
  if (window.assetFinderDesktop?.writeSvgToClipboard) {
    await window.assetFinderDesktop.writeSvgToClipboard(svg);
    return;
  }
  if (!svgClipboardSupported()) {
    throw new Error("This browser does not support vector SVG clipboard writes.");
  }
  const blob = new Blob([svg], { type: "image/svg+xml" });
  await navigator.clipboard.write([new window.ClipboardItem({ "image/svg+xml": blob })]);
}

function downloadFile(blob, filename) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function downloadName(value, fallback, extension) {
  const name = String(value || "")
    .trim()
    .replace(/[^a-z0-9]+/gi, "-")
    .replace(/^-|-$/g, "");
  return `${name || fallback}.${extension}`;
}

async function copyAsset(assetId) {
  const asset = (state.assets || []).find((item) => item.id === assetId);
  if (!asset) return;
  try {
    if (asset.format === "svg") {
      const svg = await getSvgContent(asset);
      if (!svg) throw new Error("Bundled SVG content unavailable");
      await writeSvgToClipboard(svg);
      showToast("SVG copied as a vector. Paste it into PowerPoint.");
    } else if (isFlagAsset(asset)) {
      const artboard = await composeSelectedArtboard([asset]);
      await writeSvgToClipboard(artboard);
      showToast("Flag copied with its English label.");
    } else {
      const source = await getPngContent(asset);
      if (!source) throw new Error("Bundled PNG content unavailable");
      const response = await fetch(source);
      if (!response.ok) throw new Error("Asset file unavailable");
      const blob = await response.blob();
      await writePngToClipboard(blob);
      showToast("PNG copied. It can be pasted into PowerPoint or another canvas.");
    }
  } catch (error) {
    console.error(error);
    showToast(String(error?.message || "").includes("vector SVG") ? "Vector copy needs Chrome or Edge 124+." : "Could not copy this asset. Please try again.");
  }
}

async function downloadAsset(assetId) {
  const asset = (state.assets || []).find((item) => item.id === assetId);
  if (!asset) return;
  try {
    if (asset.format === "svg") {
      const svg = await getSvgContent(asset);
      if (!svg) throw new Error("Bundled SVG content unavailable");
      downloadFile(new Blob([svg], { type: "image/svg+xml" }), downloadName(asset.name, "icon", "svg"));
    } else {
      const source = await getPngContent(asset);
      if (!source) throw new Error("Bundled PNG content unavailable");
      const response = await fetch(source);
      if (!response.ok) throw new Error("Asset file unavailable");
      downloadFile(await response.blob(), downloadName(asset.name, "flag", "png"));
    }
    showToast(`${asset.format.toUpperCase()} downloaded.`);
  } catch (error) {
    console.error(error);
    showToast("Could not download this asset. Please try again.");
  }
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function prefixSvgIds(markup, prefix) {
  const ids = [...markup.matchAll(/\bid=(['"])([^'"]+)\1/g)].map((match) => match[2]);
  let output = markup;
  ids.forEach((id) => {
    const escaped = escapeRegExp(id);
    const replacement = `${prefix}-${id}`;
    output = output.replace(new RegExp(`\\bid=(['"])${escaped}\\1`, "g"), (_, quote) => `id=${quote}${replacement}${quote}`);
    output = output.replace(new RegExp(`url\\(#${escaped}\\)`, "g"), `url(#${replacement})`);
    output = output.replace(
      new RegExp(`(href|xlink:href)=(['"])#${escaped}\\2`, "g"),
      (_, attribute, quote) => `${attribute}=${quote}#${replacement}${quote}`,
    );
  });
  return output;
}

function svgTileMarkup(svg, index, x, y, size) {
  const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
  const source = doc.documentElement;
  if (!source || source.nodeName === "parsererror") throw new Error("Invalid SVG source");
  const fallbackWidth = Number.parseFloat(source.getAttribute("width")) || 128;
  const fallbackHeight = Number.parseFloat(source.getAttribute("height")) || 128;
  const values = (source.getAttribute("viewBox") || `0 0 ${fallbackWidth} ${fallbackHeight}`).trim().split(/[\s,]+/).map(Number);
  const [viewX, viewY, viewWidth, viewHeight] = values.length === 4 && values.every(Number.isFinite) && values[2] > 0 && values[3] > 0
    ? values
    : [0, 0, fallbackWidth, fallbackHeight];
  const scale = Math.min(size / viewWidth, size / viewHeight);
  const offsetX = x + (size - viewWidth * scale) / 2;
  const offsetY = y + (size - viewHeight * scale) / 2;
  const inheritedAttributes = ["fill", "stroke", "color", "opacity", "fill-opacity", "stroke-opacity", "fill-rule", "clip-rule", "style"]
    .filter((name) => source.hasAttribute(name))
    .map((name) => `${name}="${escapeHtml(source.getAttribute(name))}"`)
    .join(" ");
  const inner = prefixSvgIds(source.innerHTML, `batch-${index}`);
  return `<g id="asset-${index}" data-asset-id="${index}" transform="translate(${offsetX} ${offsetY}) scale(${scale}) translate(${-viewX} ${-viewY})" ${inheritedAttributes}>${inner}</g>`;
}

function imageDimensions(source) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve({ width: image.naturalWidth || image.width, height: image.naturalHeight || image.height });
    image.onerror = reject;
    image.src = source;
  });
}

function isFlagAsset(asset) {
  return getAssetGroup(asset) === "Flags" || asset.group === "Flags" || String(asset.path || "").startsWith("Flags/");
}

function compactFlagLabel(value, limit = 28) {
  const text = String(value || "").replace(/\s+/g, " ").trim();
  return text.length > limit ? `${text.slice(0, limit - 1)}…` : text;
}

function flagLabelMarkup(asset, x, y, size) {
  const en = asset.name || "Flag";
  const centerX = x + size / 2;
  const enText = compactFlagLabel(en, 32);
  return `<text x="${centerX}" y="${y}" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="13" font-weight="550" fill="#42526c" stroke="none" style="background-color: transparent;">${escapeHtml(enText)}</text>`;
}

async function pngTileMarkup(png, asset, x, y, size, options = {}) {
  const label = Boolean(options.label);
  const imageSize = label ? Math.min(size, 112) : size;
  let dimensions = { width: size, height: size };
  try {
    dimensions = await imageDimensions(png);
  } catch (error) {
    console.warn(`Could not read PNG dimensions for ${asset.name}`, error);
  }
  const sourceWidth = Math.max(1, dimensions.width);
  const sourceHeight = Math.max(1, dimensions.height);
  const scale = Math.min(imageSize / sourceWidth, imageSize / sourceHeight);
  const width = sourceWidth * scale;
  const height = sourceHeight * scale;
  const offsetX = x + (size - width) / 2;
  const offsetY = y + (imageSize - height) / 2;
  const image = `<image href="${png}" x="${offsetX}" y="${offsetY}" width="${width}" height="${height}" />`;
  return label ? `${image}${flagLabelMarkup(asset, x, y + imageSize + 16, size)}` : image;
}

async function composeSelectedArtboard(assets) {
  const columns = Math.min(5, Math.max(1, Math.ceil(Math.sqrt(assets.length))));
  const cell = 144;
  const rowHeight = assets.some(isFlagAsset) ? 174 : cell;
  const gutter = 18;
  const inset = 16;
  const rows = Math.ceil(assets.length / columns);
  const width = columns * cell + (columns - 1) * gutter + inset * 2;
  const height = rows * rowHeight + (rows - 1) * gutter + inset * 2;
  const tiles = await Promise.all(
    assets.map(async (asset, index) => {
      const column = index % columns;
      const row = Math.floor(index / columns);
      const x = inset + column * (cell + gutter);
      const y = inset + row * (rowHeight + gutter);
      if (asset.format === "png") {
        const png = await getPngContent(asset);
        if (!png) throw new Error(`PNG content unavailable for ${asset.name}`);
        return pngTileMarkup(png, asset, x, y, cell, { label: isFlagAsset(asset) });
      }
      const svg = await getSvgContent(asset);
      if (!svg) throw new Error(`SVG content unavailable for ${asset.name}`);
      return svgTileMarkup(svg, index, x, y, cell);
    }),
  );
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${tiles.join("")}</svg>`;
}

async function copySelectedAssets() {
  const assets = selectedAssets();
  if (!assets.length) return;
  try {
    const artboard = await composeSelectedArtboard(assets);
    await writeSvgToClipboard(artboard);
    showToast(`${assets.length} assets copied as one vector board. In Keynote, choose Break Apart to separate them.`);
  } catch (error) {
    console.error(error);
    showToast(String(error?.message || "").includes("vector SVG") ? "Vector copy needs Chrome or Edge 124+." : "Could not assemble the selected assets. Please try again.");
  }
}

async function downloadSelectedAssets() {
  const assets = selectedAssets();
  if (!assets.length) return;
  try {
    const artboard = await composeSelectedArtboard(assets);
    downloadFile(new Blob([artboard], { type: "image/svg+xml" }), "asset-finder-selection.svg");
    showToast(`${assets.length} assets downloaded as one SVG board.`);
  } catch (error) {
    console.error(error);
    showToast("Could not prepare the selected assets for download. Please try again.");
  }
}

function toggleAssetSelection(assetId) {
  if (state.icon.selectedAssets.has(assetId)) state.icon.selectedAssets.delete(assetId);
  else state.icon.selectedAssets.add(assetId);
  updateIconResults();
}

function toggleFavorite(assetId) {
  const asset = (state.assets || []).find((item) => item.id === assetId);
  if (!asset) return;
  const wasFavorite = state.icon.favoriteAssets.has(assetId);
  if (wasFavorite) {
    state.icon.favoriteAssets.delete(assetId);
  } else {
    state.icon.favoriteAssets = new Set([assetId, ...state.icon.favoriteAssets]);
  }
  persistLibraryState();
  if (currentRoute() === "/icons") {
    document.querySelectorAll("[data-favorites-count]").forEach((count) => {
      count.textContent = state.icon.favoriteAssets.size;
    });
    updateIconResults();
  } else {
    renderAssetDetail(assetId);
  }
  showToast(wasFavorite ? `${displayAssetName(asset)} removed from favorites.` : `${displayAssetName(asset)} added to favorites.`);
}

let toastTimer;
function showToast(message) {
  toast.textContent = message;
  toast.classList.add("is-visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("is-visible"), 3200);
}

function addGroup() {
  const name = window.prompt("New group name");
  const cleaned = String(name || "").trim().replace(/\s+/g, " ");
  if (!cleaned) return;
  if (libraryGroups().some((group) => normalise(group) === normalise(cleaned))) {
    showToast("That group already exists.");
    return;
  }
  state.icon.customGroups.push(cleaned);
  state.icon.activeView = "library";
  state.icon.activeGroup = cleaned;
  state.icon.activeCategory = "";
  persistLibraryState();
  renderApp();
}

function renameGroup(group) {
  const name = window.prompt("Rename group", group);
  const cleaned = String(name || "").trim().replace(/\s+/g, " ");
  if (!cleaned || cleaned === group) return;
  if (libraryGroups().some((item) => item !== group && normalise(item) === normalise(cleaned))) {
    showToast("That group already exists.");
    return;
  }
  state.icon.customGroups = state.icon.customGroups.map((item) => (item === group ? cleaned : item));
  Object.entries(state.icon.groupOverrides).forEach(([assetId, selectedGroup]) => {
    if (selectedGroup === group) state.icon.groupOverrides[assetId] = cleaned;
  });
  if (state.icon.defaultGroup === group) state.icon.defaultGroup = cleaned;
  state.icon.activeGroup = cleaned;
  state.icon.activeView = "library";
  state.icon.activeCategory = "";
  persistLibraryState();
  renderApp();
}

function deleteGroup(group) {
  if (!window.confirm(`Delete the group “${group}”? Assets assigned to it will return to their original group.`)) return;
  state.icon.customGroups = state.icon.customGroups.filter((item) => item !== group);
  Object.entries(state.icon.groupOverrides).forEach(([assetId, selectedGroup]) => {
    if (selectedGroup === group) delete state.icon.groupOverrides[assetId];
  });
  if (state.icon.defaultGroup === group) state.icon.defaultGroup = "All assets";
  state.icon.activeGroup = "All assets";
  state.icon.activeView = "library";
  state.icon.activeCategory = "";
  persistLibraryState();
  renderApp();
}

function removeTag(asset, tag) {
  const changes = state.icon.tagOverrides[asset.id] || { added: [], removed: [] };
  const baseTags = baseAssetTags(asset);
  if ((changes.added || []).some((item) => normalise(item) === normalise(tag))) {
    changes.added = changes.added.filter((item) => normalise(item) !== normalise(tag));
  } else if (baseTags.some((item) => normalise(item) === normalise(tag))) {
    changes.removed = unique([...(changes.removed || []), tag]);
  }
  state.icon.tagOverrides[asset.id] = changes;
  persistLibraryState();
  renderAssetDetail(asset.id);
  queueSharedTagOverride(asset.id, tag, "removed");
}

function addTag(asset, tag) {
  const cleaned = String(tag || "").trim().replace(/\s+/g, " ");
  if (!cleaned) return;
  const currentTags = getAssetTags(asset);
  if (currentTags.some((item) => normalise(item) === normalise(cleaned))) {
    showToast("This tag is already present.");
    return;
  }
  const changes = state.icon.tagOverrides[asset.id] || { added: [], removed: [] };
  changes.added = unique([...(changes.added || []), cleaned]);
  changes.removed = (changes.removed || []).filter((item) => normalise(item) !== normalise(cleaned));
  state.icon.tagOverrides[asset.id] = changes;
  persistLibraryState();
  renderAssetDetail(asset.id);
  queueSharedTagOverride(asset.id, cleaned, "added");
}

document.addEventListener("click", (event) => {
  const trigger = event.target.closest("[data-action]");
  if (!trigger) return;
  const { action, kind, id, engine, group } = trigger.dataset;

  if (action === "toggle-result") {
    const utility = state.utility[kind];
    if (trigger.checked) utility.selected.add(id);
    else utility.selected.delete(id);
    updateUtilitySelection(kind);
    return;
  }
  if (action === "select-all") {
    const utility = state.utility[kind];
    utility.selected = trigger.checked ? new Set(utility.results.map((item) => item.id)) : new Set();
    document.querySelectorAll(`#utility-results [data-action="toggle-result"]`).forEach((checkbox) => {
      checkbox.checked = trigger.checked;
    });
    updateUtilitySelection(kind);
    return;
  }
  if (action === "clear-selection") {
    state.utility[kind].selected.clear();
    document.querySelectorAll(`#utility-results [data-action="toggle-result"]`).forEach((checkbox) => {
      checkbox.checked = false;
    });
    updateUtilitySelection(kind);
    return;
  }
  if (action === "engine") {
    state.utility[kind].engine = engine;
    renderApp();
    return;
  }
  if (action === "open-one") {
    const item = state.utility[kind].results.find((entry) => entry.id === id);
    if (item) openSearches(kind, [item.name]);
    return;
  }
  if (action === "open-selected") {
    const utility = state.utility[kind];
    openSearches(
      kind,
      utility.results.filter((item) => utility.selected.has(item.id)).map((item) => item.name),
    );
    return;
  }
  if (action === "filter-group") {
    state.icon.activeView = "library";
    state.icon.activeGroup = group;
    state.icon.activeCategory = "";
    if (canExpandGroup(group)) state.icon.expandedGroups.add(group);
    state.icon.visibleLimit = 48;
    renderApp();
    return;
  }
  if (action === "filter-all-assets") {
    state.icon.activeView = "library";
    state.icon.activeGroup = "All assets";
    state.icon.activeCategory = "";
    state.icon.visibleLimit = 48;
    renderApp();
    return;
  }
  if (action === "filter-favorites") {
    state.icon.activeView = "favorites";
    state.icon.activeGroup = "All assets";
    state.icon.activeCategory = "";
    state.icon.visibleLimit = 48;
    renderApp();
    return;
  }
  if (action === "toggle-group-categories") {
    if (state.icon.expandedGroups.has(group)) state.icon.expandedGroups.delete(group);
    else state.icon.expandedGroups.add(group);
    renderApp();
    return;
  }
  if (action === "filter-category") {
    state.icon.activeView = "library";
    state.icon.activeGroup = group;
    state.icon.activeCategory = trigger.dataset.category || "";
    state.icon.expandedGroups.add(group);
    state.icon.visibleLimit = 48;
    renderApp();
    return;
  }
  if (action === "set-default-group") {
    state.icon.defaultGroup = group;
    persistLibraryState();
    renderApp();
    showToast(`${group} is now the default icon group.`);
    return;
  }
  if (action === "delete-group") return deleteGroup(group);
  if (action === "rename-group") return renameGroup(group);
  if (action === "add-group") return addGroup();
  if (action === "load-more") {
    state.icon.visibleLimit += 48;
    updateIconResults();
    return;
  }
  if (action === "open-asset") {
    if (event.ctrlKey || event.metaKey) {
      toggleAssetSelection(id);
      return;
    }
    window.location.hash = `#/icons/${encodeURIComponent(id)}`;
    return;
  }
  if (action === "copy-selected") {
    copySelectedAssets();
    return;
  }
  if (action === "download-selected") {
    downloadSelectedAssets();
    return;
  }
  if (action === "remove-selected") {
    state.icon.selectedAssets.delete(id);
    updateIconResults();
    return;
  }
  if (action === "clear-selected") {
    state.icon.selectedAssets.clear();
    updateIconResults();
    return;
  }
  if (action === "copy-asset") {
    event.stopPropagation();
    copyAsset(id);
    return;
  }
  if (action === "download-asset") {
    event.stopPropagation();
    downloadAsset(id);
    return;
  }
  if (action === "toggle-favorite") {
    event.stopPropagation();
    toggleFavorite(id);
    return;
  }
  if (action === "remove-tag") {
    const asset = (state.assets || []).find((item) => item.id === id);
    if (asset) removeTag(asset, trigger.dataset.tag);
    return;
  }
  if (action === "select-tag-suggestion") {
    const form = trigger.closest("#tag-form");
    const asset = (state.assets || []).find((item) => item.id === form?.dataset.id);
    if (asset) addTag(asset, trigger.dataset.tag || "");
  }
});

document.addEventListener("input", (event) => {
  const target = event.target;
  if (target.matches("[data-utility-input]")) {
    const kind = target.dataset.utilityInput;
    state.utility[kind].raw = target.value;
    syncUtilityResults(kind);
    updateUtilityResults(kind);
    return;
  }
  if (target.matches('[data-action="edit-result"]')) {
    const utility = state.utility[target.dataset.kind];
    const item = utility.results.find((entry) => entry.id === target.dataset.id);
    if (item) item.name = target.value;
    return;
  }
  if (target.matches("#icon-search")) {
    const scopeChanged = resetIconSearchScope();
    state.icon.query = target.value;
    state.icon.visibleLimit = 48;
    if (scopeChanged) {
      renderIconLibrary();
      window.setTimeout(() => document.querySelector("#icon-search")?.focus(), 0);
    } else {
      updateIconResults();
    }
    return;
  }
  if (target.matches("[data-tag-input]")) {
    updateTagSuggestions(target);
  }
});

document.addEventListener("focusin", (event) => {
  const target = event.target;
  if (target.matches("#icon-search")) {
    if (resetIconSearchScope()) {
      renderIconLibrary();
      window.setTimeout(() => document.querySelector("#icon-search")?.focus(), 0);
    }
    return;
  }
  if (target.matches("[data-tag-input]")) updateTagSuggestions(target);
});

document.addEventListener("focusout", (event) => {
  const target = event.target;
  if (!target.matches("[data-tag-input]")) return;
  window.setTimeout(() => {
    target.closest("#tag-form")?.querySelector(".tag-suggestions")?.setAttribute("hidden", "");
  }, 120);
});

document.addEventListener("change", (event) => {
  const target = event.target;
  if (target.matches('[data-action="edit-result"]')) {
    const utility = state.utility[target.dataset.kind];
    utility.raw = utility.results.map((item) => item.name).join("\n");
    document.querySelector(`[data-utility-input="${target.dataset.kind}"]`).value = utility.raw;
    return;
  }
  if (target.matches('[data-action="change-asset-group"]')) {
    const asset = (state.assets || []).find((item) => item.id === target.dataset.id);
    if (!asset) return;
    if (target.value === asset.group) delete state.icon.groupOverrides[asset.id];
    else state.icon.groupOverrides[asset.id] = target.value;
    persistLibraryState();
    renderAssetDetail(asset.id);
  }
});

document.addEventListener("submit", (event) => {
  const form = event.target;
  if (!form.matches("#tag-form")) return;
  event.preventDefault();
  const asset = (state.assets || []).find((item) => item.id === form.dataset.id);
  const input = form.querySelector("[data-tag-input]");
  if (asset) addTag(asset, input.value);
  if (input) input.value = "";
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && event.target.matches("[data-utility-input]")) {
    const kind = event.target.dataset.utilityInput;
    state.utility[kind] = createUtilityState();
    renderApp();
  }
  if (event.key === "Enter" && event.target.matches(".asset-card")) {
    event.target.click();
  }
});

window.addEventListener("scroll", autoLoadIconResults, { passive: true });
window.addEventListener("hashchange", renderApp);
renderApp();
