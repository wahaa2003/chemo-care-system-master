<script setup lang="ts">
import { onMounted, ref } from 'vue'

defineProps<{ reasons: string[], sent: boolean, pending: boolean, error: string }>()
defineEmits<{ close: [] }>()
const dialog = ref<HTMLDialogElement>()
onMounted(() => dialog.value?.showModal())
</script>

<template>
  <dialog ref="dialog" role="alertdialog" aria-labelledby="critical-title" aria-describedby="critical-reasons"
    @close="$emit('close')">
    <h2 id="critical-title">紅燈｜立即注意與緊急處置</h2>
    <strong id="critical-reasons">{{ reasons.join('、') }}</strong>
    <p>請立即聯絡治療團隊或就醫，不要等待線上回覆。危急時請撥打 119。</p>
    <a href="tel:119">撥打 119 緊急救援</a>
    <CareContactLink class="contact" />
    <p role="status">{{ sent ? '回報已送出。' : pending ? '正在送出，尚未確認送達。' : error || '回報尚未送出，請先處理緊急狀況。' }}</p>
    <button type="button" autofocus @click="dialog?.close()">
      {{ sent ? '查看回報與照護建議' : '我已了解，返回表單' }}
    </button>
  </dialog>
</template>

<style scoped>
dialog { width: min(440px, 88vw); box-sizing: border-box; padding: 24px; border: 0; border-top: 7px solid #ac2032; border-radius: 18px; color: #502024; line-height: 1.7; }
dialog::backdrop { background: rgb(42 14 16 / 72%); }
h2 { margin: 0 0 12px; font-size: 1.35rem; color: #97152a; }
a, button { display: block; width: 100%; padding: 13px; box-sizing: border-box; text-align: center; border-radius: 10px; font: inherit; font-weight: bold; cursor: pointer; }
a { background: #a6172a; color: white; text-decoration: none; }
.contact { margin-top: .5rem; background: #f4e8e8; color: #711a25; }
button { color: #711a25; border: 1px solid #a84b55; background: white; }
</style>

