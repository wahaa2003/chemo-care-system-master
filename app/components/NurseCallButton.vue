<script setup lang="ts">
import { doc, onSnapshot } from 'firebase/firestore'

const { profile } = useAuth()
const { $db } = useNuxtApp()
const phone = ref('')

watch(() => profile.value?.uid, (uid, _, cleanup) => {
  phone.value = ''
  if (!uid) return
  cleanup(onSnapshot(doc($db, 'patients', uid), snapshot => {
    const patient = snapshot.data()
    const value = patient?.assignedNurseId ? patient.assignedNursePhone : ''
    phone.value = typeof value === 'string' ? value.trim() : ''
  }, () => { phone.value = '' }))
}, { immediate: true })

const dialNumber = computed(() => phone.value.replace(/[\s()-]/g, ''))
const valid = computed(() => /^\+?\d{8,15}$/.exec(dialNumber.value) !== null)
</script>

<template>
  <a v-if="valid" :href="`tel:${dialNumber}`">撥打護理師電話</a>
  <span v-else class="unavailable" aria-disabled="true">護理師電話尚未設定</span>
</template>

<style scoped>
.unavailable { opacity: .7; }
</style>
