import type { AdditionalSymptoms, RiskLevel, SymptomReport } from '../composables/useSymptoms'
import { hasYellowTreatmentSignal } from './treatmentRisk.ts'

type RiskInput = Pick<SymptomReport, 'pain' | 'fatigue' | 'nausea' | 'numbness' | 'temperature' | 'bleeding'> & {
  additionalSymptoms: Partial<AdditionalSymptoms> | null
  clinicalObservations?: Pick<NonNullable<SymptomReport['clinicalObservations']>, 'bloodyStool' | 'bloodInUrine' | 'chestPain'>
}

// 舊資料只在系統產生的觀察摘要記載胸痛。病人自由文字不參與分級。
export function hasChestPain(extra: RiskInput['additionalSymptoms']) {
  if (typeof extra?.chestPain === 'boolean') return extra.chestPain
  const notes = typeof extra?.notes === 'string' ? extra.notes : ''
  return notes.split('【病人補充】')[0]?.split('\n').some(line =>
    line.startsWith('【其他症狀觀察】') && line.slice('【其他症狀觀察】'.length).split('；').includes('胸痛：有')
  ) ?? false
}

export function reportFields(input: RiskInput) {
  const obs = input.clinicalObservations
  return {
    bleeding: input.bleeding || !!obs?.bloodyStool || !!obs?.bloodInUrine,
    // 陰性時沿用既有 13 欄格式，讓未更新規則的環境仍可接收一般回報。
    ...(obs?.chestPain || input.additionalSymptoms?.chestPain ? { chestPain: true } : {}),
  }
}

export function redReasons(input: RiskInput) {
  const extra = input.additionalSymptoms
  const obs = input.clinicalObservations
  const reasons: string[] = []
  if (input.temperature >= 38) reasons.push('體溫達 38°C 或以上')
  if (input.bleeding) reasons.push('出血')
  if (obs?.bloodyStool) reasons.push('血便')
  if (obs?.bloodInUrine) reasons.push('血尿')
  if (extra?.bruising) reasons.push('不明原因瘀青或紫斑')
  if (extra?.shortnessOfBreath) reasons.push('呼吸困難')
  if (obs?.chestPain || hasChestPain(extra)) reasons.push('胸痛')
  return reasons
}

export function calculateRisk(input: RiskInput): RiskLevel {
  if (redReasons(input).length) return 'red'
  const extra = input.additionalSymptoms
  if (
    [input.pain, input.fatigue, input.nausea, input.numbness].some(score => score >= 4) ||
    (extra?.vomitingCount ?? 0) >= 3 || (extra?.diarrheaCount ?? 0) >= 3 ||
    extra?.swallowingDifficulty || extra?.chills || extra?.urineReduced || extra?.foodIntake === 'none' ||
    hasYellowTreatmentSignal(extra?.treatmentSignals)
  ) return 'yellow'
  return 'green'
}

// 保留歷史燈號，遇到目前標準下的紅燈則提高警示，不回寫原始紀錄。
export function displayRisk(input: RiskInput & { riskLevel: RiskLevel }): RiskLevel {
  return redReasons(input).length ? 'red' : input.riskLevel
}
