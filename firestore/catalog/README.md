# 癌症用藥與返家照護資料

這是供團隊審查的第 1 版資料。直接用瀏覽器開啟 review.html 可以離線依癌別篩選、以商品名、學名、症狀或治療方案搜尋。外部來源連結需要網路。

## 使用界線

- 本版依美國 NCI 的[大腸直腸癌](https://www.cancer.gov/about-cancer/treatment/drugs/colorectal)、[乳癌](https://www.cancer.gov/about-cancer/treatment/drugs/breast)、[肺癌](https://www.cancer.gov/about-cancer/treatment/drugs/lung)索引建立，另參考 ACS 化療介紹、個別藥物的 MedlinePlus 或 FDA 文件、Macmillan 與 eviQ 療程資料。每筆 references 可追溯至對應來源。
- 本版是選定範圍的資料快照。未逐項比對台灣許可證、健保給付、馬偕院內藥品及實際醫囑。未涵蓋所有適應症、藥品、禁忌、檢驗、用藥交互作用及所有不良反應。藥物與症狀的關聯由衛教資料與人工彙整產生，包含可能發生的警訊，沒有頻率或因果判定。
- 所有項目均為 active=false 及 reviewStatus=pending。這兩個欄位僅描述狀態。此資料包沒有發布用戶端規則、變更現有分級、建立病人療程或開放網站顯示。
- 啟用前需由醫療團隊確認個別藥品仿單、適應症、給藥途徑、合併療程、通報時機及本院聯絡流程，另行設計權限及審核發布流程。不可用待審資料自動調藥、選藥或判定紅黃綠燈。

## 查閱方式

| 集合 | 說明 |
| --- | --- |
| cancers | 三個癌別，subtypes 列舉常用區分方式 |
| medications | 以學名或特定製劑為一筆，aliases 為別名。cancerIds 只供索引，須併看 contexts 及 careNote |
| regimens | 方案範例。phases 按先後排列，不能把不同階段的藥當成同時使用。medicationIds 為整個方案涉及的藥物 |
| sideEffects | 返家可觀察的症狀與部分檢驗相關警訊。careAdvice 為照護草稿，seekHelp 為求助時機草稿 |

以 CAPOX 為例，從 regimens/capox 取出當期藥物 capecitabine 和 oxaliplatin，再以各藥 sideEffectIds 讀取 sideEffects，按 ID 合併重複問題並保留來源藥物。promptContactIds 提醒審核人員優先核對藥物別通報需求，不能推論其餘症狀可延後就醫。共同症狀的處置應併查個別藥物警語與院內流程。

癌別筆數可重疊。大腸直腸癌索引有兩筆限胃腸胰神經內分泌腫瘤情境。乳癌索引包括風險降低與支持用藥。肺癌包含不同組織型。已區分一般與白蛋白結合型 paclitaxel、注射複方及共同包裝。療程登錄需按醫囑處理重複成分。

## 維護與驗證

catalog.json 是資料來源，review.html 是由 review.mjs 產生的審閱副本。使用 Node.js 24，於專案根目錄執行。

```sh
node firestore/catalog/validate.mjs
node firestore/catalog/review.mjs
```

若本機的 127.0.0.1:8787 已開啟乾淨的 Firestore 模擬器，可執行下列回歸測試。測試限 demo-chemo-care，會新增目錄，驗證重複寫入被拒，再逐筆比對欄位。

```sh
node firestore/catalog/validate.mjs --emulator
```

使用 --export 僅產生 .data/catalog-commit.json，腳本不連線正式環境。匯出目標為 chemo-care-diary-2026 的預設資料庫，使用 [Firestore commit](https://firebase.google.com/docs/firestore/reference/rest/v1/projects.databases.documents/commit) 整批新增。每筆附帶 currentDocument.exists=false，遇到任何已存在的同名文件整批失敗。此工具不做更新或刪除。
