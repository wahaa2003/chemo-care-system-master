import { collection, getDocs, query, where } from 'firebase/firestore'
import type { DailyJournal } from '~/composables/useDailyJournal'

export function usePatientJournalHistory() {
  const { $db } = useNuxtApp()

  async function loadJournalDays(patientId: string, dates: string[]): Promise<DailyJournal[]> {
    const days = await Promise.all(dates.map(async journalDate => {
      const snapshot = await getDocs(query(
        collection($db, 'dailyJournals'),
        where('patientId', '==', patientId),
        where('journalDate', '==', journalDate),
      ))
      return snapshot.docs.map(item => ({ id: item.id, ...item.data() }) as DailyJournal)
    }))
    return days.flat()
  }

  return { loadJournalDays }
}
