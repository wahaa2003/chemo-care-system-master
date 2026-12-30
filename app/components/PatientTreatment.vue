<script setup lang="ts">
import { doc, onSnapshot } from 'firebase/firestore'
import menu from '~/utils/treatments.json'
import { treatmentSignals, treatmentGroups, type TreatmentSignal } from '~/utils/treatmentRisk'
defineProps<{ questions?: boolean }>()
const emit = defineEmits<{ summary: [value: string]; signals: [value: TreatmentSignal[]] }>()
const { profile } = useAuth()
const { $db } = useNuxtApp()
const id = ref('')
const error = ref('')
const plan = computed(() => menu.find(item => item.id === id.value))
watch(() => profile.value?.uid, (uid, _, cleanup) => {
  id.value = ''
  error.value = ''
  if (uid) cleanup(onSnapshot(doc($db, 'patients', uid), snap => {
    id.value = snap.data()?.regimenId || ''
  }, () => { error.value = '療程讀取失敗，請重新整理。' }))
}, { immediate: true })

const choices = Object.fromEntries(Object.entries(treatmentGroups).map(
  ([key, ids]) => [key, ids.map(id => treatmentSignals[id].label as string)]
))
const groups: Record<string, string[]> = {
  capox: ['cold', 'handFoot'],
  folfox: ['cold'],
  tc: ['swelling', 'nails'],
  ac: ['swelling', 'infusion'],
  carboplatin_pemetrexed: ['hearing'],
  carboplatin_etoposide: ['hearing']
}
const titles: Record<string, string> = {
  cold: '冷刺激', handFoot: '手足皮膚', swelling: '水腫與體重',
  nails: '指甲', infusion: '輸注部位', hearing: '聽力'
}
const contactAdvice: Record<string, string> = {
  handFoot: '手足紅痛、起泡或脫皮若加重或影響活動，請儘速聯絡治療團隊。',
  swelling: '新出現或快速增加的水腫、體重變化請儘速聯絡治療團隊。合併呼吸困難或胸痛請立即撥 119。',
  nails: '甲周紅腫疼痛若有化膿、發燒或擴散，請立即聯絡治療團隊。',
  hearing: '新出現耳鳴或聽力下降請儘速聯絡治療團隊。',
  cold: '若出現呼吸或吞嚥困難，請立即尋求緊急醫療協助。',
  infusion: '輸注部位疼痛、紅腫或起泡請立即聯絡治療團隊。'
}
const selected = ref<string[]>([])
const none = ref<string[]>([])
const questionIds = computed(() => groups[id.value] ?? [])
function toggle(key: string, value: string) {
  none.value = none.value.filter(item => item !== key)
  selected.value = selected.value.includes(value)
    ? selected.value.filter(item => item !== value)
    : [...selected.value, value]
}
function selectNone(key: string) {
  selected.value = selected.value.filter(item => !choices[key]?.includes(item))
  none.value = none.value.includes(key) ? none.value.filter(item => item !== key) : [...none.value, key]
}
watch(id, () => { selected.value = []; none.value = [] })
watchEffect(() => {
  emit('signals', (Object.keys(treatmentSignals) as TreatmentSignal[])
    .filter(id => selected.value.includes(treatmentSignals[id].label)))
  emit('summary', plan.value
    ? '【療程 ' + plan.value.name + '】' + selected.value.join('、')
    : '')
})
</script>
<template>
  <section v-if="plan || error" class="plan">
    <h2>相關症狀</h2>
    <p v-if="error" role="alert">{{ error }}</p>
    <template v-else-if="plan">
      <template v-if="questions">
        <div v-for="key in questionIds" :key="key" class="question">
          <p class="question-title">{{ titles[key] }}，請直接選擇符合的情況</p>
          <div class="choices">
            <button type="button" :class="{ selected: none.includes(key) }"
              :aria-pressed="none.includes(key)" @click="selectNone(key)">沒有異常</button>
            <button v-for="option in choices[key]" :key="option" type="button"
              :class="{ selected: selected.includes(option) }"
              :aria-pressed="selected.includes(option)" @click="toggle(key, option)">
              {{ option }}
            </button>
          </div>
          <p v-if="choices[key]?.some(item => selected.includes(item))" class="contact-advice" role="status">
            {{ contactAdvice[key] }}
          </p>
        </div>
        <p v-if="!questionIds.length">排尿與尿量請在共用症狀區填寫。</p>
      </template>
    </template>
  </section>
</template>
<style scoped>
.plan {
  box-sizing: border-box;
  margin: 0 0 18px;
  padding: 22px;
  color: #493d35;
  background: #fffdf9;
  border: 1px solid #eee1d4;
  border-radius: 15px;
  box-shadow: 0 4px 14px rgba(119, 82, 56, 0.035);
  font-size: 17px;
}

.plan h2 {
  margin: 0 0 12px;
  color: #594439;
  font-size: 18px;
  font-weight: 700;
}

.plan strong {
  display: block;
  color: #a66e55;
  font-size: 19px;
  font-weight: 700;
}

.plan p {
  margin: 8px 0 0;
  color: #88776b;
  font-size: 16px;
  line-height: 1.7;
  overflow-wrap: anywhere;
}

.plan [role="alert"] {
  margin-top: 10px;
  padding: 14px 16px;
  border: 1px solid #e8ad9c;
  border-radius: 10px;
  background: #fff0e9;
  color: #a34836;
  font-size: 15px;
  line-height: 1.7;
}

.plan label {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 11rem;
  align-items: center;
  gap: 12px;
  margin-top: 14px;
  padding: 14px 16px;
  border: 1px solid #f0dfd2;
  border-radius: 12px;
  background: #fff8f1;
  color: #59483e;
  font-size: 16px;
  font-weight: 700;
  line-height: 1.65;
}

.plan select {
  box-sizing: border-box;
  width: 100%;
  min-height: 44px;
  padding: 11px 13px;
  color: #493d35;
  font: inherit;
  font-size: 16px;
  font-weight: 400;
  border: 1px solid #e7d5c6;
  border-radius: 10px;
  background: #fffdf9;
  cursor: pointer;
  transition: border-color 0.2s, box-shadow 0.2s;
}

.plan select:focus-visible {
  outline: none;
  border-color: #bd8068;
  box-shadow: 0 0 0 3px rgba(185, 120, 97, 0.16);
}

@media (max-width: 600px) {
  .plan {
    padding: 17px;
  }

  .plan label {
    grid-template-columns: 1fr;
    padding: 13px;
  }
}

.question {
  margin-top: 1rem;
  padding: 1rem;
  border: 1px solid #e7d8ca;
  border-radius: 14px;
  background: linear-gradient(125deg, #fff8f1, #f3ece1);
}

.question-title {
  font-weight: 700;
  color: #594439;
}

.choices {
  display: flex;
  flex-wrap: wrap;
  gap: .5rem;
  margin-top: .75rem;
}

.choices button {
  min-height: 44px;
  padding: .5rem 1.2rem;
  border: 1px solid #bb9e8c;
  border-radius: 12px;
  background: #fffaf5;
  color: #594439;
  cursor: pointer;
}

.choices .selected {
  background: #775746;
  color: white;
}

.details {
  margin-top: .8rem;
  padding: .8rem;
  border-left: 3px solid #bd9178;
}

.details label {
  display: flex;
  align-items: center;
  gap: .6rem;
  padding: .4rem 0;
  background: transparent;
  border: 0;
}

.details input {
  width: 20px;
  height: 20px;
  accent-color: #775746;
}

.warning {
  color: #a32820;
  font-weight: 700;
}
.contact-advice { color: #963b28 !important; font-weight: 600; }
</style>



