<script setup lang="ts">
import { doc, getDocs, collection, query, where, updateDoc } from 'firebase/firestore'
import menu from '~/utils/treatments.json'
definePageMeta({ middleware: 'auth' })
const { profile } = useAuth()
const { $db } = useNuxtApp()
type Row = { uid: string, name: string, cancer: string, id: string, saving: boolean, message: string }
const rows = ref<Row[]>([])
const status = ref('載入中…')
onMounted(async () => {
  try {
    const uid = profile.value?.uid
    if (!uid) throw Error()
    const snap = await getDocs(query(collection($db, 'patients'), where('assignedNurseId', '==', uid)))
    rows.value = snap.docs.map(s => {
      const data = s.data()
      return { uid: s.id, name: data.displayName, cancer: menu.find(m => m.id === data.regimenId)?.cancer || '', id: data.regimenId || '', saving: false, message: '' }
    })
    status.value = rows.value.length ? '' : '目前沒有指派病人。'
  } catch { status.value = '無法讀取指派病人，請重新整理。' }
})
async function save(row: Row) {
  if (!menu.some(m => m.id === row.id && m.cancer === row.cancer)) return
  row.saving = true
  try { await updateDoc(doc($db, 'patients', row.uid), { regimenId: row.id }); row.message = '已儲存' }
  catch { row.message = '儲存失敗，請確認指派及權限後再試。' }
  finally { row.saving = false }
}
</script>
<template>
  <main>
    <NuxtLink to="/nurse">返回護理師首頁</NuxtLink>
    <h1>病人管理</h1>
    <p role="status">{{ status }}</p>
    <form v-for="row in rows" :key="row.uid" @submit.prevent="save(row)">
      <fieldset :disabled="row.saving">
        <legend>{{ row.name }}</legend>
        <label>癌症 <select v-model="row.cancer" required @change="row.id = ''; row.message = ''">
            <option value="">請選擇</option>
            <option v-for="c in new Set(menu.map(m => m.cancer))" :key="c">{{ c }}</option>
          </select></label>
        <label>療程 <select v-model="row.id" required @change="row.message = ''">
            <option value="">請選擇</option>
            <option v-for="m in menu.filter(m => m.cancer === row.cancer)" :key="m.id" :value="m.id">{{ m.name }}
              {{ m.context }}</option>
          </select></label>
        <button :disabled="!row.id">儲存療程</button> <span role="status">{{ row.message }}</span>
      </fieldset>
    </form>
  </main>
</template>
<style scoped>
main {
  box-sizing: border-box;
  max-width: 1040px;
  margin: 1.5rem auto;
  padding: clamp(1rem, 4vw, 2.5rem);
  color: #213e46;
  background:
    radial-gradient(ellipse at top right, #d3e9e5, transparent 55%),
    linear-gradient(145deg, #f0f4ef, #e7eef3);
  border-radius: 24px;
}

main>a {
  color: #32675f;
  text-underline-offset: .2em;
}

h1 {
  margin: .7rem 0 1.2rem;
  font-size: clamp(1.5rem, 4vw, 2rem);
}

fieldset {
  min-width: 0;
  display: grid;
  grid-template-columns: minmax(9rem, 1fr) minmax(14rem, 2fr) auto;
  align-items: end;
  gap: .85rem;
  margin: 0 0 1rem;
  padding: .9rem 1.15rem 1.15rem;
  border: 1px solid #c3d6d2;
  border-radius: 16px;
  background: linear-gradient(110deg, #f9fcfa, #edf5f3);
  box-shadow: 0 4px 14px #284b450b;
}

legend {
  padding: 0 .4rem;
  font-size: 1.15rem;
  font-weight: 700;
}

label {
  display: grid;
  gap: .3rem;
  font-weight: 600;
}

select,
button {
  box-sizing: border-box;
  min-width: 0;
  min-height: 44px;
  padding: .55rem .8rem;
  border-radius: 9px;
  font: inherit;
}

select {
  width: 100%;
  border: 1px solid #9db8b1;
  color: inherit;
}

button {
  border: 0;
  background: #26645c;
  color: white;
  cursor: pointer;
}

button:disabled {
  opacity: .55;
  cursor: default;
}

fieldset [role="status"] {
  grid-column: 1 / -1;
}

fieldset [role="status"]:empty {
  display: none;
}

select:focus-visible,
button:focus-visible,
a:focus-visible {
  outline: 3px solid #287d88;
  outline-offset: 3px;
}

@media (max-width: 700px) {
  main {
    margin: .75rem;
  }

  fieldset {
    grid-template-columns: 1fr;
  }
}
</style>