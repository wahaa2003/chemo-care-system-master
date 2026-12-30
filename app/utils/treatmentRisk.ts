// 療程相關選項。紅燈仍由共用警訊決定。
export const treatmentSignals = {
  coldTingling: { label: '碰冷物時手腳麻刺', level: 'green' },
  coldThroat: { label: '冷飲引起喉部不適', level: 'yellow' },
  handFootPain: { label: '手掌或腳底紅痛', level: 'yellow' },
  handFootBlister: { label: '手足脫皮或起泡', level: 'yellow' },
  swelling: { label: '腳踝或小腿腫脹', level: 'yellow' },
  weightGain: { label: '體重短期明顯增加', level: 'yellow' },
  nailPain: { label: '指甲疼痛', level: 'yellow' },
  nailRedness: { label: '甲周紅腫', level: 'yellow' },
  infusionPain: { label: '輸注部位持續疼痛', level: 'yellow' },
  infusionRedness: { label: '輸注部位紅腫或起泡', level: 'yellow' },
  tinnitus: { label: '新出現耳鳴', level: 'yellow' },
  hearingLoss: { label: '聽別人說話比平常困難', level: 'yellow' },
} as const

export type TreatmentSignal = keyof typeof treatmentSignals
export const treatmentGroups: Record<string, TreatmentSignal[]> = {
  cold: ['coldTingling', 'coldThroat'],
  handFoot: ['handFootPain', 'handFootBlister'],
  swelling: ['swelling', 'weightGain'],
  nails: ['nailPain', 'nailRedness'],
  infusion: ['infusionPain', 'infusionRedness'],
  hearing: ['tinnitus', 'hearingLoss'],
}

export function hasYellowTreatmentSignal(signals: unknown) {
  return Array.isArray(signals) && signals.some(id =>
    typeof id === 'string' && Object.prototype.hasOwnProperty.call(treatmentSignals, id)
      && treatmentSignals[id as TreatmentSignal].level === 'yellow')
}
