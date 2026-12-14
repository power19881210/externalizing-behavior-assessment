// ===== A4 報告排版與文字型 PDF 下載 =====
// 先用 HTML 排出 794×1123 px 的 A4 頁面（自動分頁、表格跨頁重複表頭），再用 drawDom 逐頁畫成 PDF。

const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const PAGE_H = 1123, CONTENT_BOTTOM = 1123 - 62; // 頁尾保留空間

// blocks：{html, keep}｜{table:{caption, head, rows:[...] , cls}}
function paginate(blocks, opt) {
  const holder = document.getElementById("render");
  holder.innerHTML = "";
  const pages = [];
  let pc;
  const newPage = () => {
    const pg = document.createElement("div");
    pg.className = "pg";
    pg.innerHTML = (pages.length ? `<div class="ph"><span>${esc(opt.title)}</span><span>${esc(opt.who)}</span></div>` : "") + `<div class="pc"></div><div class="pf"><span>${esc(opt.foot)}</span><span class="pn"></span></div>`;
    holder.appendChild(pg); pages.push(pg); pc = pg.querySelector(".pc");
  };
  const over = () => { const last = pc.lastElementChild; return last && last.getBoundingClientRect().bottom - pc.parentElement.getBoundingClientRect().top > CONTENT_BOTTOM; };
  const room = () => CONTENT_BOTTOM - (pc.lastElementChild ? pc.lastElementChild.getBoundingClientRect().bottom - pc.parentElement.getBoundingClientRect().top : 0);
  newPage();
  const asHtml = b => b.html !== undefined ? b.html : `<div class="tblock">${b.table.caption ? `<div class="cap">${b.table.caption}</div>` : ""}<table class="${b.table.cls || ""}"><thead>${b.table.head}</thead><tbody>${b.table.rows.join("")}</tbody></table></div>`;
  for (const b of blocks) {
    if (!b.group) { place(b); continue; }
    const g = document.createElement("div"); g.className = "anal"; g.innerHTML = b.group.map(asHtml).join("");
    pc.appendChild(g);
    if (!over()) continue;
    g.remove();
    if (pc.children.length) { newPage(); pc.appendChild(g); if (!over()) continue; g.remove(); }
    b.group.forEach(place); // 一頁放不下，改為一般分頁
  }
  function place(b) {
    if (b.html !== undefined) {
      if (b.keep && room() < b.keep && pc.children.length) newPage();
      const d = document.createElement("div"); d.innerHTML = b.html; const el = d.firstElementChild || d;
      pc.appendChild(el);
      if (over() && pc.children.length > 1) { el.remove(); newPage(); pc.appendChild(el); }
      return;
    }
    const T = b.table; let first = true, tb;
    const start = cont => {
      const w = document.createElement("div"); w.className = "tblock";
      w.innerHTML = (T.caption ? `<div class="cap">${T.caption}${cont ? "（續）" : ""}</div>` : "") + `<table class="${T.cls || ""}"><thead>${T.head}</thead><tbody></tbody></table>`;
      pc.appendChild(w); tb = w.querySelector("tbody"); return w;
    };
    if (T.whole) { // 整張表放在同一頁：放不下就整張移到下一頁
      const w0 = start(false); T.rows.forEach(r => tb.insertAdjacentHTML("beforeend", r));
      if (!over()) return;
      w0.remove();
      if (pc.children.length) { newPage(); const w1 = start(false); T.rows.forEach(r => tb.insertAdjacentHTML("beforeend", r)); if (!over()) return; w1.remove(); }
    }
    let w = start(false), n = 0;
    for (const r of T.rows) {
      tb.insertAdjacentHTML("beforeend", r);
      if (over()) {
        tb.lastElementChild.remove();
        if (n === 0) { w.remove(); if (pc.children.length) newPage(); w = start(!first); }
        else { newPage(); w = start(true); }
        n = 0; tb.insertAdjacentHTML("beforeend", r);
      }
      n++; first = false;
    }
  }
  pages.forEach((p, i) => (p.querySelector(".pn").textContent = `第 ${i + 1} 頁／共 ${pages.length} 頁`));
  return pages;
}

async function savePdf(buildBlocks, opt, filename, status) {
  status("載入中文字型中…（第一次約需數秒）");
  const font = await loadFont();
  status("排版與產生 PDF 中…");
  const holder = document.getElementById("render");
  holder.classList.add("pdftext");
  try {
    let pages;
    if (opt.fit) { // 題目排滿兩頁、分析一頁：由寬到緊試排，直到分析部分落在第 3 頁以內
      const steps = [[9, 14.5], [8, 14], [7, 14], [6, 14], [5, 13.5], [4, 13.5], [3, 13], [2, 13], [1, 12.5]];
      for (const [pad, fs] of steps) {
        holder.style.setProperty("--pad", pad + "px"); holder.style.setProperty("--ifs", fs + "px");
        pages = paginate(buildBlocks(), opt);
        const ai = pages.findIndex(p => p.querySelector(".anal"));
        if (ai >= 0 && ai <= 2) break;
      }
      const ai = pages.findIndex(p => p.querySelector(".anal"));
      if (ai > 0) pages.slice(0, ai).forEach(pg => { // 剩餘空間平均分給該頁題目列，讓題目頁排滿
        const rows = [...pg.querySelectorAll("table.items tbody tr")], pc = pg.querySelector(".pc");
        if (!rows.length) return;
        const top = pg.getBoundingClientRect().top, bottom = pc.lastElementChild.getBoundingClientRect().bottom - top;
        const add = Math.min(36, (CONTENT_BOTTOM - 4 - bottom) / rows.length); // 題目少的量表不過度拉高
        if (add > 0) rows.forEach(r => (r.style.height = r.getBoundingClientRect().height + add + "px"));
      });
    } else pages = paginate(buildBlocks(), opt);
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait", compress: true });
    pdf.addFileToVFS("TC-Regular.ttf", font.r); pdf.addFont("TC-Regular.ttf", "tcpdf", "normal");
    pdf.addFileToVFS("TC-Bold.ttf", font.b); pdf.addFont("TC-Bold.ttf", "tcpdf", "bold");
    pdf.setProperties({ title: opt.title, subject: "國小學童外化行為評估與輔導觀察平台 " + VERSION, creator: "國小學童外化行為評估與輔導觀察平台" });
    pages.forEach((p, i) => { if (i) pdf.addPage(); drawDom(pdf, p); });
    pdf.save(filename);
    status(`已下載 PDF（共 ${pages.length} 頁）`);
  } finally { holder.innerHTML = ""; holder.classList.remove("pdftext"); holder.style.removeProperty("--pad"); holder.style.removeProperty("--ifs"); }
}

// ---------- 單一量表報告 ----------
const mark = (on, txt) => `<span class="mk${on ? " on" : ""}">${esc(txt)}</span>`;
const dot = on => `<span class="dt${on ? " on" : ""}"></span>`;
const STATUS_TXT = { hit: "●", mid: "◐", miss: "", na: "？", info: "" };

function scaleBlocks(st) {
  const f = st.form, m = st.meta, s = m.src, R = st.result, B = [];
  B.push({ html: `<div class="rh"><div class="eb">國小學童外化行為評估與輔導觀察平台｜評估報告</div><h1>${esc(f.name)}</h1><div class="st">${esc(s.en)}<br>${esc(s.authors)}｜${esc(s.year)}｜繁體中文實務參考版 ${VERSION}｜非正式中文版、非診斷工具</div></div>` });
  const info = [["學生姓名／代碼", st.caseid], ["年級／班級", st.grade], ["填答者", st.who], ["填答者身分", st.role], ["評估日期", st.date], ["適用對象", s.age]].concat(st.extra);
  let rows = ""; for (let i = 0; i < info.length; i += 2) rows += `<tr>${[info[i], info[i + 1]].map(x => x ? `<th>${esc(x[0])}</th><td>${esc(x[1]) || "—"}</td>` : "<th></th><td></td>").join("")}</tr>`;
  B.push({ html: `<div><div class="h2">一、基本資料</div><table class="info">${rows}</table></div>` });
  B.push({ html: `<div><div class="h2">二、填答說明</div><div class="ins">${esc(m.instruction)}<br><span class="sm">評估期間：${esc(m.period)}；填答者：${esc(m.who)}</span></div></div>`, keep: 160 });

  const a = st.answers;
  const itemTable = (caption, from, to, cols, valueOf, extraCol) => ({
    table: {
      caption, cls: "items",
      head: `<tr><th class="no">題號</th><th>題目</th>${extraCol ? `<th class="cd">${extraCol.h}</th>` : ""}${cols.map(c => `<th class="op">${c.h}</th>`).join("")}</tr>`,
      rows: f.qs.slice(from, to).map((q, k) => { const i = from + k, v = valueOf(i); return `<tr><td class="no">${i + 1}</td><td>${esc(q)}</td>${extraCol ? `<td class="cd">${esc(extraCol.v(i))}</td>` : ""}${cols.map(c => `<td class="op">${c.cell(v)}</td>`).join("")}</tr>`; }),
    },
  });
  const num = (vals, labels) => vals.map((x, j) => ({ h: `${x}<br><small>${esc(labels[j])}</small>`, cell: v => mark(v === x, x) }));
  B.push({ html: `<div class="h2">三、題目與作答</div>`, keep: 140 });
  if (f.kind === "check") CHECK_DOMAINS.forEach((d, k) => B.push(itemTable(`（${k + 1}）${d}`, k * 5, k * 5 + 5, f.opts.map((o, j) => ({ h: esc(o), cell: v => dot(v === j) })), i => a[i])));
  else if (f.kind === "van") {
    B.push(itemTable("（一）症狀　0 從未　1 偶爾　2 經常　3 總是", 0, 35, num([0, 1, 2, 3], f.opts), i => a[i]));
    B.push(itemTable("（二）學業與課堂表現　1 優秀　2 中上　3 中等　4 有些問題　5 明顯有問題", 35, 43, num([1, 2, 3, 4, 5], ["優秀", "中上", "中等", "有些問題", "明顯有問題"]), i => a[i]));
  } else if (f.kind === "dbd") {
    B.push(itemTable("", 0, 45, num([0, 1, 2, 3], f.opts).concat([{ h: "不知道", cell: v => dot(v === 4) }]), i => a[i]));
  } else if (f.kind === "scared") {
    B.push(itemTable("", 0, 41, num([0, 1, 2], f.opts), i => a[i], { h: "向度", v: i => SCARED_CODE[i + 1] }));
  } else B.push(itemTable("", 0, f.qs.length, num(f.opts.map((_, j) => j), f.opts), i => a[i]));

  const G = [];
  G.push({
    table: {
      caption: "四、計分與判讀", cls: "score", whole: true,
      head: `<tr><th>項目</th><th>結果</th><th>分數範圍</th><th>參考標準</th><th>判讀</th></tr>`,
      rows: R.rows.map(r => `<tr class="s-${r.status}"><td><b>${esc(r.label)}</b>${r.sub ? ` <small>${esc(r.sub)}</small>` : ""}</td><td class="v">${esc(r.value)}</td><td>${esc(r.range)}</td><td>${esc(r.ref)}</td><td>${STATUS_TXT[r.status] ? `<span class="bd">${STATUS_TXT[r.status]}</span>` : ""}${esc(r.verdict)}</td></tr>`),
    },
  });
  if (f.kind === "scared") G.push({ html: `<div class="sm" style="margin-top:4px">向度簡碼：PA/SO 恐慌／身體症狀、GA 廣泛性焦慮、SEP 分離焦慮、SOC 社交焦慮、SCH 懼學。</div>` });
  R.alerts.forEach(t => G.push({ html: `<div class="alert">⚠ ${esc(t)}</div>` }));
  G.push({ html: `<div><div class="h2">判讀提醒</div><ul class="nt">${R.notes.map(t => `<li>${esc(t)}</li>`).join("")}</ul></div>`, });
  G.push({ html: `<div><div class="h2">五、專業備註／個案概念化</div><div class="memo">${esc(st.notes) || "（未填寫）"}</div></div>`, });
  const pair = [["作者", s.authors], ["年份", s.year], ["適用年齡", s.age], ["填答者", s.informant]];
  const full = [["原始名稱", s.en], ["評估向度", s.domains], ["計分方式", m.scoring], ["使用授權", s.license], ["中文版本", s.chinese], ["臺灣研究與常模", s.taiwan]];
  const srcRows = `<tr><th>${full[0][0]}</th><td colspan="3">${esc(full[0][1])}</td></tr>` + [0, 2].map(k => `<tr><th>${pair[k][0]}</th><td>${esc(pair[k][1])}</td><th>${pair[k + 1][0]}</th><td>${esc(pair[k + 1][1])}</td></tr>`).join("") + full.slice(1).map(([k, v]) => `<tr><th>${k}</th><td colspan="3">${esc(v)}</td></tr>`).join("");
  G.push({ html: `<div class="srcsm"><div class="h2">六、量表來源與使用限制</div><table class="src">${srcRows}</table>${s.refs.length ? `<div class="refs"><b>參考文獻</b>${s.refs.map(r => `<div>${esc(r.t)}${r.u ? " " + esc(r.u) : ""}</div>`).join("")}</div>` : ""}<div class="sm" style="margin-top:4px">本報告含學生個人資料，請依個資規定妥善保管，勿於公開場合流傳。</div></div>` });
  B.push({ group: G });
  return B;
}

// ---------- SCARED 親子比較報告 ----------
function compareBlocks(c) {
  const B = [];
  B.push({ html: `<div class="rh purple"><div class="eb">國小學童外化行為評估與輔導觀察平台｜比較報告</div><h1>SCARED 親子填答結果比較表</h1><div class="st">Screen for Child Anxiety Related Emotional Disorders（Birmaher 等，1999）｜兒童版 × 家長版｜繁體中文實務參考版 ${VERSION}</div></div>` });
  const info = [["學生姓名／代碼", c.student], ["年級／班級", c.grade], ["兒童填答者", c.child.who], ["兒童填答日期", c.child.date], ["家長填答者", c.parent.who], ["家長填答日期", c.parent.date]];
  let rows = ""; for (let i = 0; i < info.length; i += 2) rows += `<tr>${[info[i], info[i + 1]].map(x => `<th>${esc(x[0])}</th><td>${esc(x[1]) || "—"}</td>`).join("")}</tr>`;
  B.push({ html: `<div><div class="h2">一、基本資料</div><table class="info">${rows}</table></div>` });
  B.push({ html: `<div><div class="h2">二、分數比較圖</div>${chartHtml(c.scores)}</div>`, keep: 420 });
  B.push({
    table: {
      caption: "三、總分與五個焦慮向度", cls: "score", whole: true,
      head: `<tr><th>向度</th><th>兒童</th><th>家長</th><th>差值<br><small>兒童－家長</small></th><th>國外參考值</th><th>摘要</th></tr>`,
      rows: c.scores.map(s => `<tr><td><b>${esc(s.name)}</b><br><small>0–${s.max}</small></td><td class="v">${s.c}${s.c >= s.t ? " ●" : ""}</td><td class="v">${s.p}${s.p >= s.t ? " ●" : ""}</td><td class="v">${s.c - s.p > 0 ? "+" : ""}${s.c - s.p}</td><td>≥ ${s.t}</td><td>${esc(diffText(s))}</td></tr>`),
    },
  });
  B.push({ html: `<div class="sm">● 達國外篩檢參考值。正差值代表兒童自評較高，負差值代表家長評分較高。差值只是描述，沒有經驗證的差異切分點；兩版不可合併計分。</div>` });
  if (c.items) {
    const d = c.items.filter(x => x.c !== x.p).sort((x, y) => Math.abs(y.c - y.p) - Math.abs(x.c - x.p) || x.i - y.i);
    B.push({ html: `<div class="h2">四、逐題差異（依差距大小排序，共 ${d.length} 題不同）</div>`, keep: 120 });
    if (d.length) B.push({
      table: {
        caption: "", cls: "items",
        head: `<tr><th class="no">題號</th><th>題目（兒童版）</th><th class="cd">向度</th><th class="op">兒童</th><th class="op">家長</th><th class="op">差值</th></tr>`,
        rows: d.map(x => `<tr><td class="no">${x.i}</td><td>${esc(x.q)}</td><td class="cd">${SCARED_CODE[x.i]}</td><td class="op">${x.c}</td><td class="op">${x.p}</td><td class="op"><b>${x.c - x.p > 0 ? "+" : ""}${x.c - x.p}</b></td></tr>`),
      },
    });
    else B.push({ html: `<div class="ins">兩份作答完全相同。</div>` });
    B.push({ html: `<div class="sm" style="margin-top:4px">觀察重點：差距 2 分的題目代表一方選「常常」、另一方選「幾乎沒有」，適合在晤談中請孩子與家長各自舉例說明；不宜據此判斷誰對誰錯。</div>` });
  } else B.push({ html: `<div class="ins">本次未帶入兩份完整逐題資料，只比較分量表分數。</div>` });
  B.push({ html: `<div><div class="h2">${c.items ? "五" : "四"}、專輔教師觀察與備註</div><div class="memo">${esc(c.notes) || "（未填寫）"}</div></div>`, keep: 140 });
  B.push({ html: `<div class="sm" style="margin-top:8px">差值不能直接解釋為家長忽略孩子、兒童誇大症狀或具有臨床顯著差異。請考慮填答情境、填答日期與主觀感受差異。本平台為繁體中文實務參考版，未經臺灣信效度驗證，國外參考值不等於臺灣常模。本報告含個人資料，請妥善保管。</div>` });
  return B;
}

function diffText(s) {
  const d = s.c - s.p, a = s.c >= s.t, b = s.p >= s.t;
  let t = d === 0 ? "親子分數相同" : d > 0 ? `兒童自評高 ${d} 分` : `家長評分高 ${-d} 分`;
  if (a !== b) t += a ? "；僅兒童達參考值" : "；僅家長達參考值";
  else if (a) t += "；雙方皆達參考值";
  return t;
}

function chartHtml(scores) {
  return `<div class="chart">${scores.map(s => {
    const w = v => Math.max(0, Math.min(100, (v / s.max) * 100)).toFixed(1);
    return `<div class="crow"><div class="cl">${esc(s.name.replace(/（.*）/, ""))}<small>0–${s.max}</small></div><div class="cbars">${[["c", s.c], ["p", s.p]].map(([k, v]) => `<div class="bw"><div class="bar ${k}" style="width:${w(v)}%"></div><div class="ref" style="left:${w(s.t)}%"></div></div><span class="bv">${v}</span>`).join("")}</div></div>`;
  }).join("")}<div class="legend"><span><i class="c"></i>兒童自評</span><span><i class="p"></i>家長評分</span><span><i class="r"></i>國外參考值</span></div></div>`;
}
