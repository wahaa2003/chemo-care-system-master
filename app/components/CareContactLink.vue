<script setup lang="ts">
const config = useRuntimeConfig()
const phone = computed(() => String(config.public.carePhone || '').trim())
const dialNumber = computed(() => phone.value.replace(/[\s()-]/g, ''))
const valid = computed(() => /^\+?\d{8,15}$/.exec(dialNumber.value) !== null)
</script>

<template>
  <a v-if="valid" :href="`tel:${dialNumber}`">聯絡照護專線 {{ phone }}</a>
</template>
