// ===== 計分（v0.9 依官方計分說明重新核對）=====
// 回傳結構：{ rows:[{label, sub, value, range, ref, status, verdict}], notes:[], alerts:[] }
// status：hit 達參考標準｜mid 中度（SRSS）｜miss 未達｜na 無法判定｜info 僅描述

const CHECK_DOMAINS = ["行為表現", "情緒及自我調節", "人際與關係", "環境與生活適應"];
const SCARED_CODE = {}; // 題號 → 向度簡碼
[["PA/SO", [1, 6, 9, 12, 15, 18, 19, 22, 24, 27, 30, 34, 38]], ["GA", [5, 7, 14, 21, 23, 28, 33, 35, 37]], ["SEP", [4, 8, 13, 16, 20, 25, 29, 31]], ["SOC", [3, 10, 26, 32, 39, 40, 41]], ["SCH", [2, 11, 17, 36]]]
  .forEach(([c, ids]) => ids.forEach(i => (SCARED_CODE[i] = c)));
const DBD_UNSCORED = [5, 10, 14, 21];
const DBD_SERIOUS = [2, 11, 31, 38, 40, 41, 43, 45];

function scoreForm(f, a) {
  const sum = ids => ids.reduce((s, i) => s + a[i - 1], 0);
  const sym = ids => ids.filter(i => a[i - 1] === 2 || a[i - 1] === 3).length; // 2、3 分計為症狀
  const rng = (x, y) => Array.from({ length: y - x + 1 }, (_, i) => x + i);
  const R = { rows: [], notes: [], alerts: [] };
  const cut = (label, v, max, t, sub) => R.rows.push({ label, sub, value: v, range: "0–" + max, ref: "≥ " + t, status: v >= t ? "hit" : "miss", verdict: v >= t ? "達國外參考值" : "未達國外參考值" });

  switch (f.kind) {
    case "check":
      CHECK_DOMAINS.forEach((d, k) => {
        const xs = a.slice(k * 5, k * 5 + 5), o = xs.filter(v => v === 1).length, u = xs.filter(v => v === 2).length;
        R.rows.push({ label: d, sub: `第 ${k * 5 + 1}–${k * 5 + 5} 題`, value: `已觀察到 ${o} 項`, range: "5 題", ref: "—", status: "info", verdict: u ? `尚不清楚 ${u} 項` : "—" });
      });
      R.notes.push("非標準化工具，勾選數不代表嚴重度；請將「已觀察到」與「尚不清楚」的題目作為晤談與後續評估的線索。");
      break;

    case "srss": {
      const t = sum(rng(1, 7)), lv = t >= 9 ? "高風險" : t >= 4 ? "中度風險" : "低風險";
      R.rows.push({ label: "SRSS 總分", sub: "第 1–7 題", value: t, range: "0–21", ref: "低 0–3／中 4–8／高 9–21", status: t >= 9 ? "hit" : t >= 4 ? "mid" : "miss", verdict: lv });
      R.notes.push("風險分級依 Drummond（1994）原版 7 題；新版 SRSS-IE 外化分量表（SRSS-E5、E7）的切分點不適用於原版。");
      break;
    }

    case "psc":
      cut("PSC-17 外化分數", sum(rng(1, 7)), 14, 7, "第 1–7 題");
      R.notes.push("只收錄 PSC-17 的外化分量表；未評估注意力與內化分量表，不能代表完整 PSC-17 結果。");
      break;

    case "van": {
      const p = a.slice(35, 43), n4 = p.filter(v => v === 4).length, n5 = p.filter(v => v === 5).length;
      const imp = n4 >= 2 || n5 >= 1, avg = p.reduce((s, v) => s + v, 0) / p.length;
      const ia = sym(rng(1, 9)), hi = sym(rng(10, 18)), oc = sym(rng(19, 28)), ad = sym(rng(29, 35));
      const row = (label, sub, v, max, t) => R.rows.push({ label, sub, value: v + " 題", range: "0–" + max, ref: "≥ " + t + " 題", status: v >= t ? (imp ? "hit" : "mid") : "miss", verdict: v >= t ? (imp ? "症狀數達標準，且有功能損害" : "症狀數達標準，但未見功能損害") : "未達症狀數標準" });
      row("不專注症狀數", "第 1–9 題，2–3 分", ia, 9, 6);
      row("過動衝動症狀數", "第 10–18 題，2–3 分", hi, 9, 6);
      row("對立反抗／行為規範症狀數", "第 19–28 題，2–3 分", oc, 10, 3);
      row("焦慮／憂鬱症狀數", "第 29–35 題，2–3 分", ad, 7, 3);
      R.rows.push({ label: "第 1–18 題總分", sub: "ADHD 症狀嚴重度", value: sum(rng(1, 18)), range: "0–54", ref: "—", status: "info", verdict: "僅供追蹤比較" });
      R.rows.push({ label: "功能表現", sub: "第 36–43 題", value: `4 分 ${n4} 題、5 分 ${n5} 題`, range: "1–5", ref: "4 分 ≥2 題或 5 分 ≥1 題", status: imp ? "hit" : "miss", verdict: imp ? "有功能損害" : "未達功能損害條件" });
      R.rows.push({ label: "表現題平均", sub: "8 題平均", value: avg.toFixed(2), range: "1–5", ref: "—", status: "info", verdict: "數值越高表現越差" });
      const both = ia >= 6 && hi >= 6 && imp, ld = (a[35] === 4 && a[37] === 4) || a[35] === 5 || a[37] === 5;
      R.rows.push({ label: "ADHD 篩檢類型", sub: "症狀數＋功能損害", value: both ? "合併型" : ia >= 6 && imp ? "不專注型" : hi >= 6 && imp ? "過動衝動型" : "—", range: "", ref: "", status: (ia >= 6 || hi >= 6) && imp ? "hit" : "miss", verdict: (ia >= 6 || hi >= 6) && imp ? "符合篩檢條件，建議進一步評估" : "未符合篩檢條件" });
      R.rows.push({ label: "學習問題篩檢", sub: "第 36（閱讀）、38（寫作）題", value: `閱讀 ${a[35]}、寫作 ${a[37]}`, range: "1–5", ref: "兩題皆 4 分或任一 5 分", status: ld ? "hit" : "miss", verdict: ld ? "建議了解學習問題" : "未達" });
      R.notes.push("計分依 AAP《Vanderbilt Assessment Scales Scoring Instructions》：症狀 2 或 3 分視為經常出現；篩檢需同時有症狀數與功能損害。量表不能單獨用來診斷。");
      break;
    }

    case "dbd": {
      const judge = (known, unk, t) => known >= t ? ["hit", "達參考標準"] : known + unk < t ? ["miss", "未達參考標準"] : ["na", "無法判定（有「不知道」題）"];
      const g = f.groups;
      [[g[0], 6], [g[1], 6], [g[2], 4]].forEach(([[name, ids], t]) => {
        const k = sym(ids), u = ids.filter(i => a[i - 1] === 4).length, [st, vd] = judge(k, u, t);
        R.rows.push({ label: name, sub: `${ids.length} 題${u ? `，不知道 ${u} 題` : ""}`, value: k + " 題", range: "0–" + ids.length, ref: "≥ " + t + " 題", status: st, verdict: vd });
      });
      const cd = g.slice(3).flatMap(x => x[1]), ck = sym(cd), cu = cd.filter(i => a[i - 1] === 4).length, [cs, cv] = judge(ck, cu, 3);
      R.rows.push({ label: "行為規範（四類合計）", sub: `${cd.length} 題${cu ? `，不知道 ${cu} 題` : ""}`, value: ck + " 題", range: "0–" + cd.length, ref: "≥ 3 題", status: cs, verdict: cv });
      g.slice(3).forEach(([name, ids]) => {
        const k = sym(ids), u = ids.filter(i => a[i - 1] === 4).length;
        R.rows.push({ label: "　" + name.replace("行為規範：", ""), sub: `第 ${ids.join("、")} 題`, value: k + " 題", range: "0–" + ids.length, ref: "—", status: "info", verdict: u ? `不知道 ${u} 題` : "—" });
      });
      R.notes.push("2 或 3 分計為症狀。第 10、14、21 題為 DSM-III-R 題目，第 5 題未列入計分表任何症狀組，四題皆不計分。「不知道」不當作 0 分，結果可能低估。");
      if (DBD_SERIOUS.some(i => a[i - 1] >= 1 && a[i - 1] <= 3))
        R.alerts.push("嚴重行為題（第 " + DBD_SERIOUS.filter(i => a[i - 1] >= 1 && a[i - 1] <= 3).join("、") + " 題）有反應：請立即與輔導室及行政討論，必要時依規定通報。");
      break;
    }

    case "scared":
      cut("焦慮總分", sum(rng(1, 41)), 82, 25, "第 1–41 題（>30 特異性更高）");
      f.groups.forEach(([n, ids, t]) => cut(n, sum(ids), ids.length * 2, t, ids.length + " 題"));
      R.notes.push("兒童版與家長版分開計分，不可合併成單一分數。分量表參考值依 Birmaher 等（1999）。");
      break;
  }
  R.notes.push("本平台為繁體中文實務參考版，未經臺灣信效度驗證；國外參考值不等於臺灣常模或百分等級，未達參考值也不能排除困難。請結合親師晤談、ABC 行為紀錄及實際觀察，必要時轉介專業評估。");
  return R;
}
