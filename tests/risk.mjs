// Node 24: node tests/risk.mjs [--emulator]
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { calculateRisk, displayRisk, reportFields, hasChestPain } from '../app/utils/reportRisk.ts'
import { treatmentSignals } from '../app/utils/treatmentRisk.ts'

const base = {
  pain: 1, fatigue: 1, nausea: 1, numbness: 1, temperature: 36.5, bleeding: false,
  additionalSymptoms: {
    vomitingCount: 0, diarrheaCount: 0, constipation: false, mouthSores: false,
    swallowingDifficulty: false, chills: false, shortnessOfBreath: false,
    appetite: 'normal', foodIntake: 'normal', fluidIntakeMl: 1500,
    urineReduced: false, bruising: false, notes: '',
  },
}
const cases = []
function check(expected, fields = {}, extra = {}, clinicalObservations = {}) {
  const input = { ...base, ...fields, additionalSymptoms: { ...base.additionalSymptoms, ...extra }, clinicalObservations }
  assert.equal(calculateRisk(input), expected, JSON.stringify(input))
  const { bleeding, ...flags } = reportFields(input)
  const data = { ...base, ...fields, bleeding, additionalSymptoms: { ...input.additionalSymptoms, ...flags } }
  assert.equal(calculateRisk(data), expected)
  if (extra.bruising) assert.equal(bleeding, false)
  cases.push({ ...data, riskLevel: expected })
}
check('green', { temperature: 37.9 }, { foodIntake: 'little', mouthSores: true, constipation: true })
check('red', { temperature: 38 })
check('red', { bleeding: true })
for (const key of ['bloodyStool', 'bloodInUrine', 'chestPain']) check('red', {}, {}, { [key]: true })
for (const key of ['bruising', 'shortnessOfBreath']) check('red', {}, { [key]: true })
for (const key of ['pain', 'fatigue', 'nausea', 'numbness']) {
  check('green', { [key]: 3 })
  check('yellow', { [key]: 4 })
}
for (const key of ['vomitingCount', 'diarrheaCount']) {
  check('green', {}, { [key]: 2 })
  check('yellow', {}, { [key]: 3 })
}
for (const key of ['swallowingDifficulty', 'chills', 'urineReduced']) check('yellow', {}, { [key]: true })
check('yellow', {}, { foodIntake: 'none' })
check('red', { pain: 5 }, { chills: true }, { chestPain: true })
check('red', {}, { vomitingCount: 3, bruising: true })
for (const [signal, { level }] of Object.entries(treatmentSignals)) {
  check(level, {}, { treatmentSignals: [signal] })
  check('red', { temperature: 38 }, { treatmentSignals: [signal] })
}
assert.equal(displayRisk({ ...base, riskLevel: 'green', additionalSymptoms: { notes: '【其他症狀觀察】胸痛：有' } }), 'red')
assert.equal(hasChestPain({ notes: '【病人補充】胸痛：有' }), false)
assert.equal(displayRisk({ ...base, additionalSymptoms: null, riskLevel: 'yellow' }), 'yellow')
console.log(cases.length, 'risk cases and legacy checks passed')

if (process.argv.includes('--emulator')) {
  const { initializeApp, deleteApp } = await import('firebase/app')
  const { getFirestore, connectFirestoreEmulator, setDoc, doc, serverTimestamp, setLogLevel } = await import('firebase/firestore')
  const projectId = 'demo-chemo-care'
  const rules = readFileSync(new URL('../firestore/symptomReports.rules', import.meta.url), 'utf8')
  // 固定身分與病人資料僅載入本機隔離專案。
  const content = `rules_version = '2';
    service cloud.firestore {
      match /databases/{database}/documents {
        function userPath(uid) { return /databases/$(database)/documents/users/$(uid); }
        function patientPath(uid) { return /databases/$(database)/documents/patients/$(uid); }
        function isPatient() { return request.auth.uid == 'p'; }
        function isNurse() { return request.auth.uid == 'n'; }
        match /users/p { allow write: if request.auth.uid == 'p'; }
        ${rules}
      }
    }`
  const result = await fetch('http://127.0.0.1:8787/emulator/v1/projects/' + projectId + ':securityRules', {
    method: 'PUT', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ rules: { files: [{ name: 'test.rules', content }] } }),
  })
  assert.ok(result.ok, await result.text())
  const app = initializeApp({ projectId })
  const db = getFirestore(app)
  connectFirestoreEmulator(db, '127.0.0.1', 8787, { mockUserToken: { sub: 'p' } })
  setLogLevel('silent')
  try {
    await setDoc(doc(db, 'users/p'), { displayName: '病人' })
    let id = 0
    const write = data => setDoc(doc(db, 'symptomReports/' + Date.now() + '-' + (++id)), {
      patientId: 'p', patientName: '病人', status: 'unread', createdAt: serverTimestamp(),
      details: { pain: '', fatigue: '', nausea: '', numbness: '' },
      symptomDetails: { pain: [], fatigue: [], nausea: [], numbness: [] }, ...data,
    })
    for (const data of cases) {
      for (const riskLevel of ['green', 'yellow', 'red']) {
        const request = write({ ...data, riskLevel })
        if (riskLevel === data.riskLevel) await request
        else await assert.rejects(request, { code: 'permission-denied' })
      }
    }
    for (const invalid of [{ patientId: 'other' }, { pain: 6 }, { extraKey: true },
      { additionalSymptoms: { ...base.additionalSymptoms, chestPain: 'false' } }]) {
      await assert.rejects(write({ ...cases[0], ...invalid }), { code: 'permission-denied' })
    }
    console.log(id, 'Firestore emulator writes checked')
  } finally {
    await deleteApp(app)
  }
}
