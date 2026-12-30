import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'

const data = JSON.parse(readFileSync(new URL('./catalog.json', import.meta.url)))
const { cancers, medications, sideEffects, regimens } = data
const emulator = process.argv.includes('--emulator')
const project = emulator ? 'demo-chemo-care' : 'chemo-care-diary-2026'
const database = 'projects/' + project + '/databases/(default)'
const docs = database + '/documents/'
const writes = []

function validateList(ids, lookup) {
  assert(Array.isArray(ids) && ids.length > 0)
  assert.equal(ids.length, new Set(ids).size)
  for (const id of ids) assert(Object.hasOwn(lookup, id), 'Unknown reference ' + id)
}

function encode(value) {
  if (Array.isArray(value)) return { arrayValue: { values: value.map(encode) } }
  if (typeof value === 'string') return { stringValue: value }
  if (typeof value === 'boolean') return { booleanValue: value }
  if (Number.isSafeInteger(value)) return { integerValue: String(value) }
  assert(value && typeof value === 'object')
  return { mapValue: { fields: Object.fromEntries(Object.entries(value).map(([k,v]) => [k,encode(v)])) } }
}

assert.deepEqual(Object.keys(data).sort(), ['cancers','medications','regimens','sideEffects'])
for (const [collection, entries] of Object.entries(data)) {
  for (const [id, doc] of Object.entries(entries)) {
    assert.match(id, /^[a-z][a-z0-9_]*$/)
    assert.equal(doc.id, id)
    assert.equal(doc.active, false)
    assert.equal(doc.reviewStatus, 'pending')
    assert(doc.references.length && doc.references.every(url => new URL(url).protocol === 'https:'))
    writes.push({ update: { name: docs + collection + '/' + id, fields: encode(doc).mapValue.fields },
      currentDocument: { exists: false } })
  }
  console.log(collection, Object.keys(entries).length)
}
for (const drug of Object.values(medications)) {
  assert(drug.genericName && drug.category && drug.references.length >= 2)
  validateList(drug.cancerIds, cancers)
  for (const id of drug.cancerIds) assert(drug.contexts[id]?.length)
  validateList(drug.sideEffectIds, sideEffects)
  validateList(drug.promptContactIds, sideEffects)
  for (const key of drug.promptContactIds) assert(drug.sideEffectIds.includes(key))
}
for (const effect of Object.values(sideEffects)) {
  assert(effect.name && effect.careAdvice && effect.seekHelp)
  assert(Object.values(medications).some(m => m.sideEffectIds.includes(effect.id)))
}
for (const regimen of Object.values(regimens)) {
  validateList(regimen.cancerIds, cancers)
  validateList(regimen.medicationIds, medications)
  assert.deepEqual(regimen.medicationIds, [...new Set(regimen.phases.flatMap(p => p.medicationIds))])
  for (const drug of regimen.medicationIds)
    for (const c of regimen.cancerIds) assert(medications[drug].cancerIds.includes(c))
}
console.log('Drug-effect links',Object.values(medications).reduce((n,m)=>n+m.sideEffectIds.length,0))
const body = JSON.stringify({writes})
console.log(database, writes.length, Buffer.byteLength(body))
if (emulator) {
  const url = 'http://127.0.0.1:8787/v1/' + docs.slice(0,-1)
  const commit = () => fetch(url + ':commit', {method:'POST', headers:{'Content-Type':'application/json'},body})
  const result = await (await commit()).json()
  assert.equal(result.writeResults?.length, writes.length, JSON.stringify(result.error))
  const retry = await commit()
  assert(!retry.ok)
  console.log('Duplicate blocked', (await retry.json()).error.status)
  for (const write of writes) {
    const response = await fetch('http://127.0.0.1:8787/v1/' + write.update.name)
    assert(response.ok)
    const saved = await response.json()
    // Firestore omits the repeated values field on empty arrays.
    const normalize = obj => JSON.parse(JSON.stringify(obj, (k,v) =>
      k==='arrayValue' && !v.values ? {values:[]} : v))
    assert.deepEqual(normalize(saved.fields),write.update.fields)
  }
  console.log('All documents verified')
} else if (process.argv.includes('--export')) {
  mkdirSync('.data',{recursive:true})
  writeFileSync('.data/catalog-commit.json',body)
}
