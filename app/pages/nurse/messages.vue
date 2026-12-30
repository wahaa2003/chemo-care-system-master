<script setup lang="ts">
import {
    ref,
    computed,
    onMounted,
    onBeforeUnmount,
    watch,
    nextTick,
} from 'vue'
import { useNurseDashboard } from '~/composables/useNurseDashboard'
import { doc, getDoc } from 'firebase/firestore'

definePageMeta({
    middleware: 'auth',
})

const { profile, logout } = useAuth()
const { $auth, $db } = useNuxtApp()
const route = useRoute()
const router = useRouter()

const {
    patients,
    loadDashboard,
    isLoading: patientsLoading,
} = useNurseDashboard()

const {
    messages,
    loading,
    error,
    listenToMessages,
    sendMessage,
    markMessageAsRead,
} = useMessages()

const selectedPatientId = ref('')
const linkedReportId = ref('')
const linkedPatientId = ref('')
const messageText = ref('')
const sending = ref(false)
const pageError = ref('')
// 聊天訊息區域
const messagesContainer = ref<HTMLElement | null>(null)

// 自動捲動到最新訊息
async function scrollMessagesToBottom() {
    await nextTick()

    const container = messagesContainer.value

    if (container) {
        container.scrollTop = container.scrollHeight
    }
}

// 訊息更新後，自動滑到最底部
watch(
    messages,
    () => {
        scrollMessagesToBottom()
    },
    {
        deep: true,
        flush: 'post',
    }
)
const selectedPatient = computed(() =>
    patients.value.find(
        patient => patient.uid === selectedPatientId.value
    ) || null
)

function formatTime(value: any) {
    if (!value) return '時間處理中'

    const date = typeof value.toDate === 'function'
        ? value.toDate()
        : new Date(value)

    if (Number.isNaN(date.getTime())) return '時間處理中'

    return date.toLocaleString('zh-TW', {
        timeZone: 'Asia/Taipei',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
    })
}

let stopListening: (() => void) | null = null
const processingReadIds = new Set<string>()

function startConversationListener(patientId: string) {
    stopListening?.()
    stopListening = null
    messages.value = []
    pageError.value = ''
    error.value = ''
    loading.value = false
    const nurseId = $auth.currentUser?.uid
    if (patientId && nurseId) stopListening = listenToMessages(patientId, nurseId)
}

watch(messages, async items => {
    const nurseId = $auth.currentUser?.uid
    for (const item of items) {
        if (item.patientId !== selectedPatientId.value || item.nurseId !== nurseId ||
            item.senderRole !== 'patient' || item.isRead || processingReadIds.has(item.id)) continue
        processingReadIds.add(item.id)
        try {
            await markMessageAsRead(item.id)
        } catch {
            pageError.value = '無法更新訊息已讀狀態。'
        } finally {
            processingReadIds.delete(item.id)
        }
    }
})

watch(selectedPatientId, async (newId) => {
    startConversationListener(newId)
    if (newId !== linkedPatientId.value) {
        linkedReportId.value = ''
        linkedPatientId.value = ''
        if (route.query.reportId || route.query.patientId) {
            await router.replace({ path: '/nurse/messages', query: {} })
        }
    }
})

onBeforeUnmount(() => {
    stopListening?.()
    stopListening = null
})

async function openLinkedConversation() {
    const patientId = typeof route.query.patientId === 'string' ? route.query.patientId : ''
    const reportId = typeof route.query.reportId === 'string' ? route.query.reportId : ''
    if (!patientId || patientId.includes('/')) return
    if (!patients.value.some(patient => patient.uid === patientId)) {
        pageError.value = '此病人目前未指派給您。'
        return
    }
    linkedPatientId.value = patientId
    selectedPatientId.value = patientId
    if (!reportId || reportId.includes('/')) return
    try {
        const report = await getDoc(doc($db, 'symptomReports', reportId))
        if (!report.exists() || report.data().patientId !== patientId) {
            throw new Error('找不到此病人的回報。')
        }
        if (selectedPatientId.value === patientId) linkedReportId.value = reportId
    } catch {
        pageError.value = '無法連結此回報，您仍可傳送一般訊息。'
    }
}

async function handleSend() {
    const content = messageText.value.trim()
    const nurseId = $auth.currentUser?.uid
    const patient = selectedPatient.value

    if (!content || !nurseId || !patient) return

    sending.value = true
    pageError.value = ''

    try {
        await sendMessage({
            patientId: patient.uid,
            nurseId,
            senderId: nurseId,
            senderRole: 'nurse',
            content,
            ...(linkedReportId.value && linkedPatientId.value === patient.uid
                ? { reportId: linkedReportId.value } : {}),
        })

        messageText.value = ''
    } catch (err) {
        pageError.value = err instanceof Error
            ? err.message
            : '訊息傳送失敗'
    } finally {
        sending.value = false
    }
}

async function handleLogout() {
    await logout()
    await navigateTo('/login')
}

onMounted(async () => {
    try {
        // 只載入病人清單，不自動開啟任何一位病人的對話。
        // 避免剛進入訊息頁面，就把第一位病人的未讀訊息自動標記為已讀。
        await loadDashboard()
        await openLinkedConversation()
    } catch (err) {
        pageError.value = err instanceof Error
            ? err.message
            : '病人資料載入失敗'
    }
})
</script>

<template>
    <main class="page">
        <header class="topbar">
            <div>
                <p class="eyebrow">CHEMO CARE</p>
                <h1>病人訊息管理</h1>
            </div>

            <div class="top-actions">
                <NuxtLink to="/nurse" class="back-link">
                    返回照護管理
                </NuxtLink>
                <button class="logout-button" @click="handleLogout">
                    登出
                </button>
            </div>
        </header>

        <section class="content">
            <div class="intro">
                <h2>雙向照護訊息</h2>
                <p>選擇負責病人，即可查看對話並傳送照護訊息。</p>
            </div>

            <section class="select-card">
                <label for="patientSelect">選擇負責病人</label>

                <select id="patientSelect" v-model="selectedPatientId"
                    :disabled="patientsLoading || patients.length === 0">
                    <option value="" disabled>請選擇病人</option>
                    <option v-for="patient in patients" :key="patient.uid" :value="patient.uid">
                        {{ patient.displayName }}
                    </option>
                </select>

                <p v-if="patientsLoading" class="hint">
                    正在載入病人資料...
                </p>
                <p v-else-if="patients.length === 0" class="hint">
                    目前沒有指派給你的病人。
                </p>
            </section>

            <section v-if="selectedPatient" class="chat-card">
                <header class="chat-header">
                    <div>
                        <span class="eyebrow">CURRENT CONVERSATION</span>
                        <h2>{{ selectedPatient.displayName }}</h2>
                    </div>

                    <div class="chat-actions">
                        <span class="live-indicator" role="status">{{ loading ? '連線中' : '即時對話' }}</span>
                        <a class="call-button" href="tel:0905151705">撥打病人電話</a>
                    </div>
                </header>

                <p v-if="linkedReportId" class="hint">目前回覆指定症狀回報。送出後將更新回報處理狀態。</p>

                <div ref="messagesContainer" class="messages">
                    <div v-if="loading" class="empty">
                        正在載入訊息...
                    </div>

                    <div v-else-if="messages.length === 0" class="empty">
                        尚無對話紀錄，傳送第一則關懷訊息吧。
                    </div>

                    <article v-for="item in messages" :key="item.id" class="message-row"
                        :class="item.senderRole === 'nurse' ? 'mine' : 'theirs'">
                        <div class="bubble">
                            <span class="sender">
                                {{ item.senderRole === 'nurse' ? '我（護理師）' : '病人' }}
                            </span>
                            <p>{{ item.content }}</p>
                            <span class="message-time">
                                {{ formatTime(item.createdAt) }}
                                <template v-if="item.senderRole === 'nurse'">
                                    · {{ item.isRead ? '已讀' : '未讀' }}
                                </template>
                            </span>
                        </div>
                    </article>
                </div>

                <form class="send-area" @submit.prevent="handleSend">
                    <textarea v-model="messageText" rows="3" maxlength="2000" placeholder="輸入照護建議或關懷訊息..." />

                    <div class="send-footer">
                        <span>{{ messageText.length }}/2000</span>
                        <button type="submit" :disabled="sending || !messageText.trim()">
                            {{ sending ? '傳送中...' : '傳送訊息' }}
                        </button>
                    </div>
                </form>
            </section>

            <p v-if="pageError || error" class="error">
                {{ pageError || error }}
            </p>

            <p class="notice">
                本訊息功能不適用於緊急醫療聯絡。若病人出現發燒、出血或其他緊急症狀，
                應依醫療團隊提供的緊急聯絡指示立即求助，不應等待訊息回覆。
            </p>
        </section>
    </main>
</template>

<style scoped>
* {
    box-sizing: border-box;
}

.page {
    min-height: 100vh;
    background: #f5f5f1;
    color: #343b30;
}

.topbar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 16px;
    padding: 20px 5%;
    background: white;
    border-bottom: 1px solid #e1e3e2;
}

.eyebrow {
    margin: 0 0 7px;
    color: #7489a0;
    font-size: 11px;
    letter-spacing: 1.5px;
}

.topbar h1 {
    margin: 0;
    font-size: 21px;
}

.top-actions {
    display: flex;
    align-items: center;
    gap: 12px;
}

.back-link,
.logout-button {
    padding: 9px 14px;
    border: 1px solid #dfe2e3;
    border-radius: 7px;
    background: white;
    color: #526b88;
    text-decoration: none;
    cursor: pointer;
    font-size: 13px;
}

.live-indicator {
    color: #42694e;
    background: #e8f0e7;
    border-radius: 999px;
    padding: 5px 12px;
    font-size: 13px;
}

.chat-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.call-button { display: inline-block; padding: 9px 14px; border-radius: 9px; background: #42694e; color: white; text-decoration: none; font-weight: 600; }
.call-button:hover { background: #31543c; }

.content {
    width: min(900px, 100%);
    margin: 0 auto;
    padding: 32px 20px 55px;
}

.intro {
    margin-bottom: 22px;
}

.intro h2 {
    margin: 0 0 8px;
    font-size: 24px;
}

.intro p,
.hint {
    color: #858981;
    font-size: 14px;
    line-height: 1.7;
}

.select-card,
.chat-card {
    padding: 22px;
    border: 1px solid #e1e3e2;
    border-radius: 10px;
    background: white;
}

.select-card {
    margin-bottom: 18px;
}

.select-card label {
    display: block;
    margin-bottom: 10px;
    font-weight: 600;
}

.select-card select {
    width: 100%;
    padding: 12px;
    border: 1px solid #dfe2e3;
    border-radius: 7px;
    background: white;
    color: #343b30;
}

.hint {
    margin: 10px 0 0;
}

.chat-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 15px;
    padding-bottom: 18px;
    border-bottom: 1px solid #eceeeb;
}

.chat-header h2 {
    margin: 0;
    font-size: 19px;
}

.messages {
    display: flex;
    flex-direction: column;
    gap: 15px;
    min-height: 280px;
    max-height: 480px;
    overflow-y: auto;
    padding: 20px 3px;
}

.empty {
    margin: auto;
    color: #929990;
    font-size: 14px;
    text-align: center;
}

.message-row {
    display: flex;
}

.message-row.mine {
    justify-content: flex-end;
}

.message-row.theirs {
    justify-content: flex-start;
}

.bubble {
    max-width: min(78%, 520px);
    padding: 12px 15px;
    border-radius: 12px;
    background: #f0f2ee;
    overflow-wrap: anywhere;
}

.mine .bubble {
    background: #eaf0f4;
}

.sender,
.message-time {
    display: block;
    color: #858981;
    font-size: 11px;
}

.bubble p {
    margin: 8px 0;
    line-height: 1.7;
    white-space: pre-wrap;
}

.send-area {
    padding-top: 18px;
    border-top: 1px solid #eceeeb;
}

.send-area textarea {
    width: 100%;
    resize: vertical;
    padding: 12px;
    border: 1px solid #dfe2e3;
    border-radius: 8px;
    font: inherit;
    line-height: 1.6;
}

.send-footer {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-top: 10px;
    color: #929990;
    font-size: 12px;
}

.send-footer button {
    padding: 10px 20px;
    border: 0;
    border-radius: 7px;
    background: #7489a0;
    color: white;
    cursor: pointer;
}

.send-footer button:disabled {
    opacity: 0.5;
    cursor: not-allowed;
}

.error {
    margin-top: 15px;
    color: #bd514b;
}

.notice {
    margin-top: 20px;
    padding: 14px;
    border-left: 3px solid #c18a52;
    background: #f7f0e7;
    color: #806344;
    font-size: 13px;
    line-height: 1.8;
}

@media (max-width: 600px) {
    .topbar {
        align-items: flex-start;
        flex-direction: column;
    }

    .top-actions {
        width: 100%;
        flex-wrap: wrap;
    }

    .content {
        padding: 24px 14px 40px;
    }

    .select-card,
    .chat-card {
        padding: 16px;
    }

    .bubble {
        max-width: 90%;
    }
}
</style>
