<script setup lang="ts">
import { doc, onSnapshot } from 'firebase/firestore'
import menu from '~/utils/treatments.json'
defineProps<{ questions?: boolean }>()
const emit = defineEmits<{ summary: [value: string] }>()
const { profile } = useAuth()
const { $db } = useNuxtApp()
const id = ref('')
const error = ref('')
const answers = ref<Record<string,string>>({})
const plan = computed(() => menu.find(item => item.id === id.value))
watch(() => profile.value?.uid, (uid, _, cleanup) => {
  id.value = ''
  error.value = ''
  if (uid) cleanup(onSnapshot(doc($db,'patients',uid), snap => {
    id.value = snap.data()?.regimenId || ''
  }, () => { error.value = '療程讀取失敗，請重新整理。' }))
}, { immediate: true })
watch(id, () => { answers.value = {} })
watchEffect(() => {
  const symptoms = Object.entries(answers.value).filter(([,v]) => v).map(([k,v]) => k+'：'+v)
  emit('summary', plan.value ? '【回報時療程】'+plan.value.name+' '+symptoms.join('；') : '')
})
</script>
<template>
<section class="plan"><h2>我的療程</h2><p v-if="error" role="alert">{{ error }}</p>
<template v-else-if="plan"><strong>{{ plan.cancer }} · {{ plan.name }}</strong><p>{{ plan.drugs.join('、') }}</p>
<template v-if="questions"><label v-for="symptom in plan.effects" :key="symptom">今天是否出現{{ symptom }}？
<select v-model="answers[symptom]"><option value="">請選擇（選填）</option><option>有</option><option>無</option></select></label></template>
</template><p v-else>目前沒有已登錄的療程。</p></section>
</template>
<style scoped>.plan{background:white;color:#234;padding:1rem 1.5rem;margin:1rem 0;border-radius:12px}.plan label{display:block;margin:.7rem 0}.plan select{padding:.4rem;margin-left:.5rem}</style>
