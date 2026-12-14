// ===== 介面與流程 v0.9 =====
// 資料只存在本頁記憶體：不上傳、不用 localStorage、不放進網址。
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const app = $("#app");
document.querySelectorAll(".ver").forEach(e => (e.textContent = VERSION));
const groupOf = i => CATEGORIES.findIndex(c => c.ids.includes(i)) + 1;
const ROLES = ["導師", "任課教師", "專輔教師", "特教教師", "父親", "母親", "其他照顧者", "學生本人", "其他"];
const today = () => new Date().toLocaleDateString("sv-SE");

function toast(t) { const e = $("#toast"); e.textContent = t; e.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove("on"), 2600); }

let S = null; // 目前量表狀態
let dirty = false;

// ---------- 路由 ----------
function route() {
  const h = location.hash.replace(/^#\/?/, "");
  $$(".top nav a").forEach(a => a.classList.toggle("on", a.dataset.nav === (h === "compare" ? "compare" : h ? "" : "home")));
  if (h === "compare") return renderCompare();
  const i = IDS.indexOf(h);
  if (i >= 0) return renderScale(i);
  renderHome();
}
window.addEventListener("hashchange", () => {
  const h = location.hash.replace(/^#\/?/, "");
  if (S && dirty && IDS[S.i] !== h && !confirm("離開這份量表會清除尚未下載的填答，確定離開嗎？")) { history.replaceState(null, "", "#/" + IDS[S.i]); return; }
  if (IDS[S?.i] !== h) { S = null; dirty = false; }
  route(); window.scrollTo(0, 0);
});
window.addEventListener("beforeunload", e => { if (dirty) { e.preventDefault(); e.returnValue = ""; } });

// ---------- 首頁 ----------
function renderHome() {
  document.body.className = ""; app.oninput = null;
  app.innerHTML = `
  <section class="hero">
    <h1>國小學童外化行為評估與輔導觀察平台</h1>
    <p>給國小專任輔導教師使用的線上觀察、初步篩檢與親子比較工具。依評估目的選擇量表；建議先做整體觀察，再依需要選用特定工具。</p>
    <div class="pills"><span>7 套工具・204 題</span><span>自動計分</span><span>文字型 PDF 報告</span><span>資料不上傳</span></div>
  </section>
  <div class="notice">📌 本平台為<b>繁體中文實務參考版</b>，譯文未經臺灣信效度驗證，國外參考值不等於臺灣常模；僅供校園觀察與專業討論，<b>不作診斷</b>。填答資料只在這個頁面處理，不上傳、不保存；建議填寫個案代碼，下載的報告含個資請妥善保管。</div>
  ${CATEGORIES.map((c, k) => `
  <section class="sec g${k + 1}">
    <div class="sec-h"><h2>${c.name}</h2><p>${c.desc}</p></div>
    <div class="cards">${c.ids.map(i => card(i)).join("")}
    ${k === 2 ? `<a class="card" href="#/compare"><div class="chips"><span class="chip">兒童版 × 家長版</span></div><h3>SCARED 親子填答結果比較</h3><p>並列兒童自評與家長評分，呈現長條圖、各向度差值與逐題差異；可匯入兩台裝置的作答檔。</p><span class="go">開啟比較表 →</span></a>` : ""}</div>
  </section>`).join("")}
  <p class="foot">${VERSION}｜量表著作權屬原編製者；本平台為非營利、校內輔導實務使用。<br>網頁設定 noindex，不代表存取限制，請勿公開張貼網址。</p>`;
}
function card(i) {
  const f = FORMS[i], m = META[i];
  return `<a class="card" href="#/${IDS[i]}"><div class="chips"><span class="chip">${esc(f.role)}</span><span class="chip">${f.qs.length} 題</span></div><h3>${esc(f.name)}</h3><p>${esc(m.card)}</p><span class="go">開始填寫 →</span></a>`;
}

// ---------- 量表頁 ----------
function optionSet(f, i) {
  if (f.kind === "van" && i >= 35) return { vals: [1, 2, 3, 4, 5], labels: ["優秀", "中上", "中等", "有些問題", "明顯有問題"] };
  if (f.kind === "check") return { vals: [0, 1, 2], labels: f.opts, noNum: true };
  if (f.kind === "dbd") return { vals: [0, 1, 2, 3, 4], labels: f.opts, numOf: v => (v === 4 ? "?" : v) };
  return { vals: f.opts.map((_, j) => j), labels: f.opts };
}

function renderScale(i) {
  const f = FORMS[i], m = META[i], s = m.src;
  if (!S || S.i !== i) { S = { i, a: Array(f.qs.length).fill(null), result: null }; dirty = false; }
  document.body.className = "g" + groupOf(i); app.oninput = null;
  const extra = f.kind === "van" ? `<label>任教科目／課堂時間<input data-x="任教科目／課堂時間"></label><label>相處時間（月／週）<input data-x="相處時間"></label><label>評估期間服用 ADHD 藥物<select data-x="評估期間服用 ADHD 藥物"><option>不清楚</option><option>是</option><option>否</option></select></label>` : "";
  const guideOpts = optionSet(f, 0);
  let lastGrp = -1;
  const qs = f.qs.map((q, k) => {
    let head = "";
    if (f.kind === "check" && k % 5 === 0) head = `<div class="grp">（${k / 5 + 1}）${CHECK_DOMAINS[k / 5]}</div>`;
    if (f.kind === "van" && (k === 0 || k === 35)) head = `<div class="grp">${k ? "（二）學業與課堂表現（1–5 分）" : "（一）症狀（0–3 分）"}</div>`;
    const o = optionSet(f, k), long = o.labels.some(t => t.length > 4);
    return head + `<div class="q" id="q${k}"><div class="qt"><span class="no">${k + 1}</span><span>${esc(q)}</span>${f.kind === "scared" ? `<span class="cd">${SCARED_CODE[k + 1]}</span>` : ""}</div>
      <div class="opts${long ? " long" : ""}" style="--n:${o.vals.length}">${o.vals.map((v, j) => `<label><input type="radio" name="q${k}" value="${v}"${S.a[k] === v ? " checked" : ""}>${o.noNum ? "" : `<span class="v">${o.numOf ? o.numOf(v) : v}</span>`}<span class="t">${esc(o.labels[j])}</span></label>`).join("")}</div></div>`;
  }).join("");
  app.innerHTML = `
  <a class="back" href="#/">← 回量表總覽</a>
  <section class="shead">
    <div class="kicker">${esc(CATEGORIES[groupOf(i) - 1].name)}</div>
    <h1>${esc(f.name)}</h1>
    <div class="en">${esc(s.en)}<br>${esc(s.authors)}｜${esc(s.year)}</div>
    <div class="facts"><div><b>填答者</b><span>${esc(m.who)}</span></div><div><b>評估期間</b><span>${esc(m.period)}</span></div><div><b>題數</b><span>${f.qs.length} 題</span></div><div><b>適用年齡</b><span>${esc(s.age)}</span></div></div>
    <details class="about"><summary>量表介紹、計分方式與來源</summary>
      <h4>設計目的</h4><p>${esc(m.design)}</p>
      <h4>計分方式</h4><p>${esc(m.scoring)}</p>
      <h4>量表來源與使用限制</h4>
      <div class="srcgrid"><b>原始名稱</b><span>${esc(s.en)}</span><b>作者</b><span>${esc(s.authors)}</span><b>年份</b><span>${esc(s.year)}</span><b>評估向度</b><span>${esc(s.domains)}</span><b>使用授權</b><span>${esc(s.license)}</span><b>中文版本</b><span>${esc(s.chinese)}</span><b>臺灣研究</b><span>${esc(s.taiwan)}</span></div>
      ${s.refs.length ? `<h4>參考文獻</h4><ul>${s.refs.map(r => `<li>${esc(r.t)}${r.u ? ` <a href="${esc(r.u)}" target="_blank" rel="noopener noreferrer">連結</a>` : ""}</li>`).join("")}</ul>` : ""}
    </details>
  </section>
  <section class="panel"><h2><span class="n">1</span>基本資料</h2>
    <div class="meta" id="meta">
      <label>學生姓名／個案代碼 <span class="req">*</span><input id="caseid" autocomplete="off" placeholder="建議填代碼"></label>
      <label>年級／班級<input id="grade" autocomplete="off"></label>
      <label>填答者姓名 <span class="req">*</span><input id="who" autocomplete="off"></label>
      <label>填答者身分 <span class="req">*</span><select id="role"><option value="">請選擇</option>${ROLES.map(r => `<option>${r}</option>`).join("")}</select></label>
      <label>評估日期 <span class="req">*</span><input id="date" type="date" value="${today()}"></label>
      ${extra}
    </div>
  </section>
  <section class="panel"><h2><span class="n">2</span>填答說明</h2>
    <div class="howto">${esc(m.instruction)}
      ${f.kind === "check" ? "" : `<div class="scaleguide" style="--n:${guideOpts.vals.length}">${guideOpts.vals.map((v, j) => `<span><i>${guideOpts.numOf ? guideOpts.numOf(v) : v}</i>${esc(guideOpts.labels[j].replace(/（.*）/, ""))}${/（(.*)）/.test(guideOpts.labels[j]) ? `<small>${esc(guideOpts.labels[j].match(/（(.*)）/)[1])}</small>` : ""}</span>`).join("")}</div>`}
    </div>
  </section>
  <section class="panel"><h2><span class="n">3</span>題目</h2><div id="qs">${qs}</div></section>
  <section class="panel result hide" id="result"></section>
  <div class="dock"><div class="in"><div class="bar"><div class="txt"><span>填答進度</span><b id="pt">0 / ${f.qs.length}</b></div><div class="track"><div class="fill" id="pf"></div></div></div><button class="btn" id="done">完成並計分</button></div></div>`;
  if (S.meta) restoreMeta();
  $("#qs").addEventListener("change", e => {
    const k = +e.target.name.slice(1); S.a[k] = +e.target.value; dirty = true;
    const q = $("#q" + k); q.classList.add("done"); q.classList.remove("miss");
    progress(); if (S.result) { S.result = null; $("#result").classList.add("hide"); }
  });
  $("#meta").addEventListener("input", e => { dirty = true; e.target.closest("label").classList.remove("bad"); });
  $("#done").onclick = finish;
  S.a.forEach((v, k) => v !== null && $("#q" + k).classList.add("done"));
  progress();
}
function progress() {
  const n = S.a.filter(v => v !== null).length, t = S.a.length;
  $("#pt").textContent = `${n} / ${t}`; $("#pf").style.width = (n / t * 100) + "%";
}
function readMeta() {
  return { caseid: $("#caseid").value.trim(), grade: $("#grade").value.trim(), who: $("#who").value.trim(), role: $("#role").value, date: $("#date").value, extra: $$("[data-x]").map(e => [e.dataset.x, e.value]) };
}
function restoreMeta() { const M = S.meta; ["caseid", "grade", "who", "role", "date"].forEach(k => ($("#" + k).value = M[k])); $$("[data-x]").forEach((e, j) => (e.value = M.extra[j][1])); }

function finish() {
  const miss = S.a.map((v, k) => (v === null ? k : -1)).filter(k => k >= 0);
  const M = readMeta(), need = [["caseid", M.caseid], ["who", M.who], ["role", M.role], ["date", M.date]].filter(x => !x[1]);
  need.forEach(([k]) => $("#" + k).closest("label").classList.add("bad"));
  miss.forEach(k => $("#q" + k).classList.add("miss"));
  if (need.length) { $("#meta").scrollIntoView({ behavior: "smooth", block: "center" }); toast("請先填寫基本資料的必填欄位（＊）"); return; }
  if (miss.length) { $("#q" + miss[0]).scrollIntoView({ behavior: "smooth", block: "center" }); toast(`還有 ${miss.length} 題沒有填：第 ${miss.slice(0, 8).map(k => k + 1).join("、")}${miss.length > 8 ? "…" : ""} 題`); return; }
  S.meta = M; S.result = scoreForm(FORMS[S.i], S.a);
  showResult();
}

function showResult() {
  const f = FORMS[S.i], R = S.result, box = $("#result");
  box.classList.remove("hide");
  box.innerHTML = `<h2><span class="n">✓</span>計分結果</h2>
    <div class="sumcards">${R.rows.map(r => `<div class="sc ${r.status}"><div class="l">${esc(r.label.trim())}${r.sub ? `<small>${esc(r.sub)}</small>` : ""}</div><div class="v">${esc(r.value)}${r.range ? ` <small>（${esc(r.range)}${r.ref && r.ref !== "—" ? "；參考 " + esc(r.ref) : ""}）</small>` : ""}</div><div class="d">${esc(r.verdict)}</div></div>`).join("")}</div>
    ${R.alerts.map(t => `<div class="alertbox">⚠ ${esc(t)}</div>`).join("")}
    <ul class="notes">${R.notes.map(t => `<li>${esc(t)}</li>`).join("")}</ul>
    <h2 style="margin-top:20px"><span class="n">4</span>專業備註／個案概念化</h2>
    <textarea id="notes" placeholder="例如：觀察情境、晤談重點、後續評估與轉介計畫（會印在報告中）">${esc(S.notes || "")}</textarea>
    <div class="actions">
      <button class="btn" id="pdf">⬇ 下載文字型 PDF 報告</button>
      <button class="btn sub" id="html">下載 HTML 報告</button>
      ${f.kind === "scared" ? `<button class="btn sub" id="tocmp">帶入親子比較</button><button class="btn sub" id="exp">匯出作答檔（給比較用）</button>` : ""}
      <button class="btn ghost" id="reset">清除重填</button>
    </div>
    <p class="privacy">PDF 與作答檔含學生個資，請存放在安全的位置，避免使用共用電腦或公開雲端。</p>`;
  $("#notes").oninput = e => (S.notes = e.target.value);
  $("#pdf").onclick = async e => {
    const b = e.currentTarget; b.disabled = true;
    try { await savePdf(() => scaleBlocks(reportState()), { fit: true, title: f.name, who: "學生：" + S.meta.caseid, foot: `國小學童外化行為評估與輔導觀察平台 ${VERSION}｜實務參考版，非診斷工具｜含個資，請妥善保管` }, fileName("pdf"), toast); dirty = false; }
    catch (err) { toast("PDF 產生失敗：" + err.message); console.error(err); }
    finally { b.disabled = false; }
  };
  $("#html").onclick = () => { downloadBlob(new Blob([htmlReport(scaleBlocks(reportState()), f.name)], { type: "text/html;charset=utf-8" }), fileName("html")); dirty = false; };
  $("#reset").onclick = () => { if (confirm("清除這份量表的全部填答？")) { S = null; dirty = false; renderScale(IDS.indexOf(location.hash.replace(/^#\/?/, ""))); window.scrollTo(0, 0); } };
  if (f.kind === "scared") {
    $("#tocmp").onclick = () => { if (takeIntoCompare(sideFile())) { dirty = false; location.hash = "#/compare"; } };
    $("#exp").onclick = () => { downloadBlob(new Blob([JSON.stringify(sideFile(), null, 1)], { type: "application/json" }), `SCARED-${S.meta.caseid}-${FORMS[S.i].variant === "parent" ? "家長" : "兒童"}-${S.meta.date}.json`); toast("已匯出作答檔（含個資，請妥善保管）"); };
  }
  box.scrollIntoView({ behavior: "smooth", block: "start" });
}
const reportState = () => ({ form: FORMS[S.i], meta: META[S.i], answers: S.a, result: S.result, notes: S.notes || "", ...S.meta });
const fileName = ext => `${FORMS[S.i].name.replace(/[\\/:*?"<>|（）()]/g, "").replace(/\s+/g, "")}_${S.meta.caseid.replace(/[\\/:*?"<>|]/g, "")}_${S.meta.date}.${ext}`;
function downloadBlob(blob, name) { const u = URL.createObjectURL(blob), a = document.createElement("a"); a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 30000); }
function htmlReport(blocks, title) {
  const body = blocks.map(b => b.html !== undefined ? b.html : `<div class="tblock">${b.table.caption ? `<div class="cap">${b.table.caption}</div>` : ""}<table class="${b.table.cls || ""}"><thead>${b.table.head}</thead><tbody>${b.table.rows.join("")}</tbody></table></div>`).join("");
  const css = [...document.styleSheets].filter(s => (s.href || "").includes("report.css")).flatMap(s => { try { return [...s.cssRules].map(r => r.cssText); } catch (e) { return []; } }).join("\n");
  return `<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="robots" content="noindex,nofollow,noarchive"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} 評估報告</title><style>@page{size:A4;margin:12mm}${css}</style></head><body><div class="rep"><p class="noprint" style="background:#eef4f6;padding:10px;font-size:14px">此為網頁版報告，可用瀏覽器「列印」另存 PDF。正式紙本建議使用平台的「下載文字型 PDF 報告」。</p>${body}</div></body></html>`;
}

// ---------- SCARED 親子比較 ----------
const SC_GROUPS = FORMS[5].groups;
let C = blankCompare();
function blankCompare() { return { student: "", grade: "", notes: "", child: { who: "", date: "", s: Array(5).fill(""), a: null }, parent: { who: "", date: "", s: Array(5).fill(""), a: null } }; }
function sideFile() {
  const f = FORMS[S.i];
  return { type: "scared-side", app: "externalizing-behavior-assessment", version: VERSION, side: f.variant === "parent" ? "parent" : "child", student: S.meta.caseid, grade: S.meta.grade, who: S.meta.who + (f.variant === "parent" ? `（${S.meta.role}）` : ""), date: S.meta.date, answers: S.a.slice() };
}
function takeIntoCompare(d) {
  if (!d || d.type !== "scared-side" || !Array.isArray(d.answers) || d.answers.length !== 41 || d.answers.some(v => ![0, 1, 2].includes(v))) { alert("檔案格式不正確，不是本平台匯出的 SCARED 作答檔。"); return false; }
  if (C.student && C.student !== d.student) {
    if (!confirm(`比較表目前是「${C.student}」，這份作答是「${d.student}」。\n是否清除舊的比較資料，改建立「${d.student}」的比較？`)) return false;
    C = blankCompare();
  }
  C.student = d.student; if (d.grade) C.grade = d.grade;
  const side = C[d.side];
  side.who = d.who; side.date = d.date; side.a = d.answers.slice();
  side.s = SC_GROUPS.map(([, ids]) => ids.reduce((x, i) => x + d.answers[i - 1], 0));
  toast(`已帶入${d.side === "parent" ? "家長" : "兒童"}版作答`);
  return true;
}
function cmpScores() {
  const num = v => (v === "" || v === null ? null : +v);
  const c = C.child.s.map(num), p = C.parent.s.map(num);
  if (c.some(v => v === null) || p.some(v => v === null)) return null;
  const tot = a => a.reduce((x, y) => x + y, 0);
  return [{ name: "焦慮總分", max: 82, t: 25, c: tot(c), p: tot(p) }].concat(SC_GROUPS.map(([n, ids, t], k) => ({ name: n, max: ids.length * 2, t, c: c[k], p: p[k] })));
}
function renderCompare() {
  document.body.className = "g3";
  S = null; dirty = false;
  const sideHtml = (k, title) => { const d = C[k]; return `<div class="side ${k === "child" ? "c" : "p"}"><h3>${title}</h3>
      <div class="stat">${d.a ? `✔ 已帶入完整 41 題作答` : "可帶入作答，或直接輸入紙本的五個分量表分數"}</div>
      <div class="meta"><label>${k === "child" ? "兒童填答者" : "家長姓名／身分"}<input data-c="${k}.who" value="${esc(d.who)}"></label><label>填答日期<input type="date" data-c="${k}.date" value="${esc(d.date)}"></label></div>
      <table class="sctable" style="margin-top:10px"><tbody>${SC_GROUPS.map(([n, ids, t], j) => `<tr><td>${esc(n.replace(/（.*）/, ""))}<br><small style="color:var(--mute)">0–${ids.length * 2}｜參考 ≥${t}</small></td><td><input type="number" inputmode="numeric" min="0" max="${ids.length * 2}" data-s="${k}.${j}" value="${d.s[j]}" aria-label="${k === "child" ? "兒童" : "家長"} ${esc(n)}"></td></tr>`).join("")}</tbody></table></div>`; };
  app.innerHTML = `
  <a class="back" href="#/">← 回量表總覽</a>
  <section class="shead"><div class="kicker">三、焦慮與內在情緒</div><h1>SCARED 親子填答結果比較表</h1>
    <div class="en">兒童版與家長版分開填答、分開計分，並列比較兩方看法的異同。比較僅供晤談參考，不代表診斷或親子意見對錯。</div>
    <div class="facts"><div><b>方法一</b><span>同一台裝置填完兩版，在結果按「帶入親子比較」</span></div><div><b>方法二</b><span>不同裝置各自按「匯出作答檔」，在這裡匯入</span></div><div><b>方法三</b><span>直接輸入紙本量表的五個分量表分數</span></div></div>
  </section>
  <section class="panel"><h2><span class="n">1</span>學生資料與作答來源</h2>
    <div class="meta"><label>學生姓名／個案代碼 <span class="req">*</span><input data-c="student" value="${esc(C.student)}"></label><label>年級／班級<input data-c="grade" value="${esc(C.grade)}"></label></div>
    <div class="actions"><label class="btn sub" style="cursor:pointer">匯入作答檔（可複選）<input type="file" id="imp" accept=".json,application/json" multiple hidden></label><a class="btn sub" href="#/scared-c">填寫兒童版</a><a class="btn sub" href="#/scared-p">填寫家長版</a><button class="btn ghost" id="cclear">清除全部比較資料</button></div>
    <div class="cmpgrid" style="margin-top:14px">${sideHtml("child", "兒童版（自評）")}${sideHtml("parent", "家長版")}</div>
  </section>
  <section class="panel" id="cout"></section>
  <section class="panel"><h2><span class="n">3</span>專輔教師觀察與備註</h2><textarea data-c="notes" placeholder="例如：親子看法不同的題目、晤談時孩子與家長的說明、後續安排">${esc(C.notes)}</textarea>
    <div class="actions"><button class="btn" id="cpdf">⬇ 下載比較報告（文字型 PDF）</button><button class="btn sub" id="cexp">匯出整份比較資料</button></div>
    <p class="privacy">比較報告與匯出檔含學生個資，請妥善保管；換下一位學生前請按「清除全部比較資料」。</p></section>`;
  app.oninput = e => {
    const t = e.target;
    if (t.dataset.c) { const [a, b] = t.dataset.c.split("."); if (b) C[a][b] = t.value; else { if (a === "student" && C.student && t.value !== C.student && (C.child.a || C.parent.a)) { C.child.a = C.parent.a = null; toast("已更換學生代碼，逐題資料已清除，避免混到前一位學生"); } C[a] = t.value; } }
    if (t.dataset.s) { const [k, j] = t.dataset.s.split("."); C[k].s[+j] = t.value; C[k].a = null; }
    drawCompareOut();
  };
  $("#imp").onchange = async e => {
    for (const file of e.target.files) {
      try { const d = JSON.parse(await file.text()); if (d.type === "scared-compare") { if (!C.student || confirm("匯入整份比較資料會取代目前的內容，確定嗎？")) C = { ...blankCompare(), ...d.data }; } else takeIntoCompare(d); }
      catch (err) { alert(file.name + "：無法讀取（" + err.message + "）"); }
    }
    renderCompare();
  };
  $("#cclear").onclick = () => { if (confirm("清除全部比較資料（兩方分數、逐題作答、備註）？")) { C = blankCompare(); renderCompare(); } };
  $("#cexp").onclick = () => { if (!C.student) return toast("請先填學生代碼"); downloadBlob(new Blob([JSON.stringify({ type: "scared-compare", version: VERSION, data: C }, null, 1)], { type: "application/json" }), `SCARED親子比較-${C.student}.json`); };
  $("#cpdf").onclick = async e => {
    const sc = cmpScores(); if (!C.student || !sc) return toast("請先填學生代碼，並備齊兩方五個分量表分數");
    const bad = sc.slice(1).find(s => s.c < 0 || s.p < 0 || s.c > s.max || s.p > s.max); if (bad) return toast(`「${bad.name}」分數超出範圍 0–${bad.max}`);
    const b = e.currentTarget; b.disabled = true;
    try { await savePdf(() => compareBlocks({ ...C, scores: sc, items: itemsOf() }), { title: "SCARED 親子填答結果比較表", who: "學生：" + C.student, foot: `國小學童外化行為評估與輔導觀察平台 ${VERSION}｜實務參考版，非診斷工具｜含個資，請妥善保管` }, `SCARED親子比較_${C.student}_${today()}.pdf`, toast); }
    catch (err) { toast("PDF 產生失敗：" + err.message); console.error(err); } finally { b.disabled = false; }
  };
  drawCompareOut();
}
const itemsOf = () => (C.child.a && C.parent.a ? FORMS[5].qs.map((q, k) => ({ i: k + 1, q, c: C.child.a[k], p: C.parent.a[k] })) : null);
function drawCompareOut() {
  const box = $("#cout"), sc = cmpScores();
  if (!sc) { box.innerHTML = `<h2><span class="n">2</span>比較結果</h2><p style="color:var(--mute)">兩方的五個分量表分數都有了之後，這裡會出現長條圖與差異摘要。</p>`; return; }
  const items = itemsOf(), diffs = items ? items.filter(x => x.c !== x.p).sort((x, y) => Math.abs(y.c - y.p) - Math.abs(x.c - x.p) || x.i - y.i) : null;
  box.innerHTML = `<h2><span class="n">2</span>比較結果</h2>
    <div class="ichart">${chartHtml(sc)}</div>
    <div class="scroll" style="margin-top:14px"><table class="difftbl"><thead><tr><th>向度</th><th>兒童</th><th>家長</th><th>差值</th><th>摘要</th></tr></thead><tbody>${sc.map(s => `<tr><td><b>${esc(s.name.replace(/（.*）/, ""))}</b><br><small style="color:var(--mute)">0–${s.max}｜參考 ≥${s.t}</small></td><td class="n">${s.c}${s.c >= s.t ? " ●" : ""}</td><td class="n">${s.p}${s.p >= s.t ? " ●" : ""}</td><td class="n ${s.c > s.p ? "pos" : s.c < s.p ? "neg" : ""}">${s.c - s.p > 0 ? "+" : ""}${s.c - s.p}</td><td>${esc(diffText(s))}</td></tr>`).join("")}</tbody></table></div>
    <p class="notes" style="padding:0;list-style:none">● 達國外參考值。正差值＝兒童自評較高；負差值＝家長評分較高。差值只是描述，沒有經驗證的差異切分點，兩版不可合併計分。</p>
    ${diffs ? `<h3 style="margin:18px 0 6px">逐題差異（依差距排序，共 ${diffs.length} 題不同）</h3>${diffs.length ? `<div class="scroll"><table class="difftbl"><thead><tr><th>題號</th><th>題目（兒童版）</th><th>向度</th><th>兒童</th><th>家長</th><th>差值</th></tr></thead><tbody>${diffs.map(x => `<tr><td class="n">${x.i}</td><td>${esc(x.q)}</td><td class="n">${SCARED_CODE[x.i]}</td><td class="n">${x.c}</td><td class="n">${x.p}</td><td class="n ${x.c > x.p ? "pos" : "neg"}">${x.c - x.p > 0 ? "+" : ""}${x.c - x.p}</td></tr>`).join("")}</tbody></table></div><p class="notes" style="padding:0;list-style:none">差距 2 分的題目，代表一方選「常常」、另一方選「幾乎沒有」，適合晤談時請孩子與家長各自舉例說明。</p>` : "<p>兩份作答完全相同。</p>"}` : `<p class="notes" style="padding:0;list-style:none">兩方都帶入或匯入完整作答後，會顯示逐題差異。</p>`}`;
}

route();

// ---------- LINE 內建瀏覽器提醒（LINE 內無法下載 PDF）----------
const IN_LINE = /\bLine\//i.test(navigator.userAgent);
function lineModal(atDownload) {
  if ($(".lm-bg")) return;
  const u = new URL(location.href); u.searchParams.set("openExternalBrowser", "1");
  const bg = document.createElement("div"); bg.className = "lm-bg";
  bg.innerHTML = `<div class="lm" role="dialog" aria-modal="true"><h2>⚠️ ${atDownload ? "LINE 裡無法下載 PDF" : "請改用外部瀏覽器開啟"}</h2>
    <p>${atDownload ? "LINE 內建瀏覽器會擋下檔案下載，報告無法存到手機。" : "在 LINE 內建瀏覽器裡填寫，最後<b>無法下載 PDF 報告</b>。"}<br>請改用 Chrome 或 Safari 開啟本頁${atDownload ? "；注意：換瀏覽器後，目前填的答案不會帶過去" : "後再開始填寫"}。</p>
    <div class="row"><a class="ext" href="${esc(u.toString())}">用外部瀏覽器開啟</a><button class="ok">${atDownload ? "知道了" : "我知道了"}</button></div>
    <p class="hint">若按鈕沒反應：點右上角「⋮」→「用預設瀏覽器開啟」。</p></div>`;
  document.body.append(bg);
  bg.querySelector(".ok").onclick = () => bg.remove();
}
if (IN_LINE) {
  lineModal(false);
  document.addEventListener("click", e => { if (e.target.closest("#pdf, #cpdf, #html, #exp, #cexp")) { e.stopImmediatePropagation(); e.preventDefault(); lineModal(true); } }, true);
}
