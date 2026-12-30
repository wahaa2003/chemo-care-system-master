import { readFileSync, writeFileSync } from 'node:fs'
const file = name => new URL(name, import.meta.url)
const { cancers, medications, sideEffects, regimens } = JSON.parse(readFileSync(file('catalog.json')))
const html = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const links = doc => doc.references.map((url,i) =>
  '<a target="_blank" rel="noopener noreferrer" href="'+html(url)+'">'+html(new URL(url).hostname.replace(/^www\./,''))+' '+(i+1)+'</a>').join(' · ')
const drugs = Object.values(medications).sort((a,b)=>a.genericName.localeCompare(b.genericName))
const cards = drugs.map(drug=>{
  const ids = [...new Set([...drug.promptContactIds,...drug.sideEffectIds])]
  const rows = ids.map(id=>{
    const effect = sideEffects[id]
    return '<tr><th>'+html(effect.name)+(drug.promptContactIds.includes(id)?'<br><small>優先核對</small>':'')+'</th><td>'+html(effect.careAdvice)+'</td><td>'+html(effect.seekHelp)+'</td><td>'+links(effect)+'</td></tr>'
  }).join('')
  const scope = drug.cancerIds.map(id=>cancers[id].name+'（'+drug.contexts[id].join('、')+'）').join(' · ')
  const combos = Object.values(regimens).filter(r=>r.medicationIds.includes(drug.id)).map(r=>r.name).join('、')
  return '<details data-cancer="'+drug.cancerIds.join(' ')+'"><summary><strong>'+html(drug.genericName)+'</strong> '+html(drug.aliases.join(' / '))+'<span>'+html(drug.category)+' · '+ids.length+' 項</span><div>'+html(scope)+'</div></summary>'+
    (combos?'<p>方案範例　'+html(combos)+'</p>':'')+
    (drug.careNote?'<blockquote>'+html(drug.careNote)+'</blockquote>':'')+
    '<p>藥物來源　'+links(drug)+'</p><div class="scroll"><table><thead><tr><th>副作用或警訊</th><th>照護草稿</th><th>求助時機草稿</th><th>主題參考</th></tr></thead><tbody>'+rows+'</tbody></table></div></details>'
}).join('\n')
writeFileSync(file('review.html'), `<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>癌症用藥與返家照護｜審核用資料</title>
<style>
body{background:#f4f7f7;color:#18303a;font:16px/1.65 system-ui;margin:auto;max-width:1080px;padding:24px}h1{line-height:1.2}
header,details{background:white;border:1px solid #dce4e5;border-radius:12px;margin:10px 0;padding:16px}
header{border-left:5px solid #9a5500}small,blockquote{color:#914a00}blockquote{margin:12px 0;background:#fffaec;padding:12px}
summary{cursor:pointer}summary div,span{color:#466370;font-size:14px}strong{color:#005d60;font-size:18px}span{float:right}
a{color:#006563}nav{position:sticky;top:0;padding:12px 0;background:#f4f7f7;display:flex;gap:8px;flex-wrap:wrap;align-items:center}
input,select{padding:10px;border:1px solid #8ea7ac;border-radius:6px;background:white;min-width:0;font-size:inherit}input{flex:1;min-width:180px}
.scroll{overflow:auto}table{border-collapse:collapse;min-width:680px}td,th{padding:10px;text-align:left;vertical-align:top;border-bottom:1px solid #dce4e5}th{min-width:110px}thead{background:#e7f0ef}
@media(max-width:620px){body{padding:10px}span{float:none;display:block}h1{font-size:24px}}
</style>
<h1>癌症用藥與返家照護</h1>
<header><strong>待臨床審核 · 僅供專案核對</strong>　版本 1　2026-12-30<br>
收錄三癌別及相關特殊情境。各藥列出選定症狀，未涵蓋所有不良反應、交互作用、檢驗或禁忌。請核對台灣仿單、個案處方及院內流程。<br>
「優先核對」供審查藥物相關通報時機，並非燈號或發生率。未標記的症狀仍可能緊急。照護建議為整合草稿，須併查各藥來源。</header>
<nav><select aria-label="癌別"><option value="">全部癌別</option>${Object.values(cancers).map(c=>'<option value="'+c.id+'">'+html(c.name)+'</option>').join('')}</select>
<input type="search" placeholder="搜尋學名、商品名、方案或症狀" aria-label="搜尋"><output></output></nav>
${cards}
<script>
const filter = () => {
 const q = document.querySelector('input').value.trim().toLowerCase()
 const c = document.querySelector('select').value
 let n = 0
 for (const row of document.querySelectorAll('details')) {
   row.hidden = !(row.dataset.cancer.includes(c) && row.textContent.toLowerCase().includes(q))
   if (!row.hidden) n++
 }
 document.querySelector('output').textContent = n+' 筆'
}
document.querySelector('input').oninput=filter
document.querySelector('select').onchange=filter
filter()
</script></html>`)
