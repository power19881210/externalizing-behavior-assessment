// ===== 文字型 PDF 繪製核心（沿用 SNAP-IV 線上版做法：jsPDF + 內嵌思源宋體子集，文字可選取、複製、搜尋）=====
const FONT_BASE = "fonts/";
// ---- 文字版 PDF：載入內建中文字型（Noto Serif TC 子集，SIL OFL）----
let FONT = null;
function toB64(buf) { const u = new Uint8Array(buf); let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); }
async function loadFont() {
  if (FONT) return FONT;
  const get = async n => { const r = await fetch(FONT_BASE + n); if (!r.ok) throw new Error("font " + r.status); return r.arrayBuffer(); };
  const [r, b, cl] = await Promise.all([get("TC-Regular.ttf"), get("TC-Bold.ttf"), get("chars.txt")]);
  const f1 = new FontFace("tcpdf", r.slice(0), { weight: "400" }), f2 = new FontFace("tcpdf", b.slice(0), { weight: "700" });
  await Promise.all([f1.load(), f2.load()]); document.fonts.add(f1); document.fonts.add(f2);
  FONT = { r: toB64(r), b: toB64(b), set: new Set(new TextDecoder().decode(cl)) };
  return FONT;
}
// 把排好版的 DOM 頁面逐一畫進 PDF（文字為真正的文字，線條為向量）
function drawDom(pdf, root) {
  const S = 210 / root.getBoundingClientRect().width, o = root.getBoundingClientRect();
  const X = v => (v - o.left) * S, Y = v => (v - o.top) * S;
  const col = c => { const m = c.match(/[\d.]+/g); return m ? { r: +m[0], g: +m[1], b: +m[2], a: m[3] === undefined ? 1 : +m[3] } : null; };
  const els = [root, ...root.querySelectorAll("*")];
  // 1) 背景與框線
  for (const e of els) {
    const cs = getComputedStyle(e); if (cs.display === "none" || cs.visibility === "hidden") continue;
    const r = e.getBoundingClientRect(); if (!r.width || !r.height) continue;
    const rad0 = parseFloat(cs.borderTopLeftRadius) || 0, round = rad0 > 0 && rad0 >= Math.min(r.width, r.height) / 2 - 1;
    const bg = col(cs.backgroundColor);
    if (bg && bg.a > 0 && !(bg.r > 250 && bg.g > 250 && bg.b > 250)) {
      pdf.setFillColor(bg.r, bg.g, bg.b);
      if (round) pdf.ellipse(X(r.left + r.width / 2), Y(r.top + r.height / 2), r.width * S / 2, r.height * S / 2, "F");
      else pdf.rect(X(r.left), Y(r.top), r.width * S, r.height * S, "F");
    }
    const sides = [["Top", r.left, r.top, r.right, r.top], ["Right", r.right, r.top, r.right, r.bottom], ["Bottom", r.left, r.bottom, r.right, r.bottom], ["Left", r.left, r.top, r.left, r.bottom]];
    if (round) {
      const w = parseFloat(cs.borderTopWidth), c = col(cs.borderTopColor);
      if (w > 0 && cs.borderTopStyle !== "none" && c && c.a > 0) {
        pdf.setDrawColor(c.r, c.g, c.b); pdf.setLineWidth(w * S);
        if (r.width / r.height < 1.3) pdf.ellipse(X(r.left + r.width / 2), Y(r.top + r.height / 2), (r.width - w) * S / 2, (r.height - w) * S / 2, "S");
        else { const rad = (r.height - w) * S / 2; pdf.roundedRect(X(r.left + w / 2), Y(r.top + w / 2), (r.width - w) * S, (r.height - w) * S, rad, rad, "S"); } // 長條形外框：畫圓角膠囊，不壓到字
      }
    } else for (const [sd, x1, y1, x2, y2] of sides) {
      const w = parseFloat(cs["border" + sd + "Width"]), st = cs["border" + sd + "Style"], c = col(cs["border" + sd + "Color"]);
      if (!(w > 0) || st === "none" || st === "hidden" || !c || c.a === 0) continue;
      pdf.setDrawColor(c.r, c.g, c.b); pdf.setLineWidth(w * S);
      if (st === "dashed") pdf.setLineDashPattern([w * 3 * S, w * 2 * S], 0);
      const dx = sd === "Left" ? w / 2 : sd === "Right" ? -w / 2 : 0, dy = sd === "Top" ? w / 2 : sd === "Bottom" ? -w / 2 : 0;
      pdf.line(X(x1 + dx), Y(y1 + dy), X(x2 + dx), Y(y2 + dy));
      if (st === "dashed") pdf.setLineDashPattern([], 0);
    }
    if (e.matches("td.c.on .box")) { pdf.setFillColor(17, 17, 17); pdf.rect(X(r.left + 4), Y(r.top + 4), (r.width - 8) * S, (r.height - 8) * S, "F"); }
    if (cs.textDecorationLine && cs.textDecorationLine.includes("underline")) {
      const c = col(cs.color); pdf.setDrawColor(c.r, c.g, c.b); pdf.setLineWidth(0.6 * S);
      for (const rr of e.getClientRects()) pdf.line(X(rr.left), Y(rr.bottom - 1.5), X(rr.right), Y(rr.bottom - 1.5));
    }
  }
  // 2) 文字：逐字取位置，同一行連續的字合併成一段輸出
  const ASC = 1151 / (1151 + 286);
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  let n;
  while ((n = walker.nextNode())) {
    const t = n.nodeValue; if (!t.trim()) continue;
    const cs = getComputedStyle(n.parentElement); if (cs.display === "none" || cs.visibility === "hidden") continue;
    const fs = parseFloat(cs.fontSize), bold = parseInt(cs.fontWeight) >= 600, c = col(cs.color);
    pdf.setFont("tcpdf", bold ? "bold" : "normal"); pdf.setFontSize(fs * S / 0.3528); pdf.setTextColor(c.r, c.g, c.b);
    let run = "", rx = 0, rtop = null, rh = 0, lastRight = null;
    const flush = () => { if (run.trim()) pdf.text(run, X(rx), Y(rtop + rh * ASC), { baseline: "alphabetic" }); run = ""; rtop = null; };
    for (let i = 0; i < t.length; i++) {
      range.setStart(n, i); range.setEnd(n, i + 1);
      const rs = range.getClientRects(); if (!rs.length) continue;
      const rr = rs[0]; if (!rr.width && t[i] !== " ") continue;
      if (t.charCodeAt(i) >= 0x80 && FONT && FONT.set && !FONT.set.has(t[i])) { // 字型裡沒有的罕見字：改用圖片補上
        flush(); lastRight = null;
        const k = 4, cv = document.createElement("canvas"); cv.width = Math.ceil(rr.width * k); cv.height = Math.ceil(rr.height * k);
        const cx = cv.getContext("2d"); cx.scale(k, k); cx.fillStyle = cs.color;
        cx.font = `${bold ? 700 : 400} ${fs}px "Noto Serif TC", "Noto Serif CJK TC", "PMingLiU", "Songti TC", serif`;
        cx.textBaseline = "alphabetic"; cx.fillText(t[i], 0, rr.height * ASC);
        pdf.addImage(cv.toDataURL("image/png"), "PNG", X(rr.left), Y(rr.top), rr.width * S, rr.height * S);
        continue;
      }
      if (rtop === null || Math.abs(rr.top - rtop) > 1 || Math.abs(rr.left - lastRight) > 1.5) { flush(); rx = rr.left; rtop = rr.top; rh = rr.height; }
      run += t[i]; lastRight = rr.right;
    }
    flush();
  }
}
