# 國小學童外化行為評估與輔導觀察平台

給國小專任輔導教師使用的線上行為觀察、初步篩檢與 SCARED 親子比較工具（繁體中文實務參考版，**非正式中文版、非診斷工具**）。

- 網站：https://power19881210.github.io/externalizing-behavior-assessment/ （noindex、nofollow、noarchive；校內使用，不與其他網站互相連結）
- 各量表網址：`#/check`、`#/srss`、`#/psc17e`、`#/vanderbilt-t`、`#/dbd`、`#/scared-c`、`#/scared-p`、`#/compare`

## 檔案結構

| 檔案 | 內容 |
|---|---|
| `index.html` | 頁面骨架 |
| `css/app.css` | 介面樣式（青綠＝整體觀察、藍＝外化行為、紫＝焦慮情緒） |
| `css/report.css` | A4 報告樣式（PDF 與 HTML 報告共用） |
| `js/data.js` | 量表題目與選項（v0.8 原文，未改題意） |
| `js/meta.js` | 各量表填答說明、計分說明、來源與授權狀態、版本號 |
| `js/score.js` | 計分規則 |
| `js/pdfcore.js` | 文字型 PDF 繪製核心（jsPDF＋內嵌字型，沿用 SNAP-IV 線上版做法） |
| `js/pdf.js` | A4 自動分頁、跨頁重複表頭、各量表報告與親子比較報告 |
| `js/app.js` | 介面、填答流程、親子比較 |
| `fonts/` | Noto Serif TC 子集字型（SIL Open Font License） |

## 隱私

填答資料只在瀏覽器記憶體中處理：不上傳、不用 localStorage、不放進網址、不接 Google Analytics。下載的 PDF、HTML 報告與 SCARED 作答檔（JSON）含個資，由專輔教師自行保管。

## 版本紀錄

見 [CHANGELOG.md](CHANGELOG.md)。
