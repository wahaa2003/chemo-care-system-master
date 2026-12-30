<script setup lang="ts">
import { doc, getDocs, collection, query, where, updateDoc } from 'firebase/firestore'
import menu from '~/utils/treatments.json'
definePageMeta({ middleware:'auth' })
const { profile } = useAuth()
const { $db } = useNuxtApp()
type Row = {uid:string,name:string,cancer:string,id:string,saving:boolean,message:string}
const rows = ref<Row[]>([])
const status = ref('載入中…')
onMounted(async () => {
  try {
    const uid=profile.value?.uid
    if (!uid) throw Error()
    const snap=await getDocs(query(collection($db,'patients'),where('assignedNurseId','==',uid)))
    rows.value=snap.docs.map(s => {
      const data=s.data()
      return {uid:s.id,name:data.displayName,cancer:menu.find(m=>m.id===data.regimenId)?.cancer||'',id:data.regimenId||'',saving:false,message:''}
    })
    status.value=rows.value.length ? '' : '目前沒有指派病人。'
  } catch {status.value='無法讀取指派病人，請重新整理。'}
})
async function save(row:Row){
  if(!menu.some(m=>m.id===row.id && m.cancer===row.cancer))return
  row.saving=true
  try {await updateDoc(doc($db,'patients',row.uid),{regimenId:row.id});row.message='已儲存'}
  catch {row.message='儲存失敗，請確認指派及權限後再試。'}
  finally {row.saving=false}
}
</script>
<template><main><NuxtLink to="/nurse">返回護理師首頁</NuxtLink><h1>病人管理</h1><p role="status">{{ status }}</p>
<form v-for="row in rows" :key="row.uid" @submit.prevent="save(row)"><fieldset :disabled="row.saving"><legend>{{ row.name }}</legend>
<label>癌症 <select v-model="row.cancer" required @change="row.id='';row.message=''"><option value="">請選擇</option><option v-for="c in new Set(menu.map(m=>m.cancer))" :key="c">{{ c }}</option></select></label>
<label>療程 <select v-model="row.id" required @change="row.message=''"><option value="">請選擇</option><option v-for="m in menu.filter(m=>m.cancer===row.cancer)" :key="m.id" :value="m.id">{{ m.name }} {{ m.context }}</option></select></label>
<button :disabled="!row.id">儲存療程</button> <span role="status">{{ row.message }}</span></fieldset></form></main></template>
<style scoped>main{max-width:900px;margin:2rem auto;padding:1rem;color:#183940}fieldset{background:white;border:1px solid #bcc;border-radius:12px;padding:1.2rem;margin-bottom:1rem}legend{font-weight:700}label,select,button{margin:.4rem;padding:.4rem}</style>
