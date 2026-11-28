import { useEffect, useState, useCallback } from 'react'
import { useAuth } from '@/contexts/AuthContext'

const STORAGE_PREFIX = 'tisoe_student_selected_subjects_'
const EVENT_NAME = 'tisoe:selected-subjects-updated'

export function useStudentSelectedSubjects() {
  const { profile } = useAuth()
  const userId = profile?.id || 'guest'
  const storageKey = `${STORAGE_PREFIX}${userId}`

  const readStored = useCallback((): string[] => {
    try {
      const val = localStorage.getItem(storageKey)
      if (val !== null) {
        const parsed = JSON.parse(val)
        if (Array.isArray(parsed)) return parsed
      }
    } catch (e) {
      console.error('Error reading selected subjects:', e)
    }
    return []
  }, [storageKey])

  const [selectedSubjectIds, setSelectedSubjectIds] = useState<string[]>(readStored)

  useEffect(() => {
    setSelectedSubjectIds(readStored())
  }, [storageKey, readStored])

  useEffect(() => {
    const handleCustomEvent = (e: Event) => {
      const customEvent = e as CustomEvent<string[]>
      if (customEvent.detail && Array.isArray(customEvent.detail)) {
        setSelectedSubjectIds(customEvent.detail)
      } else {
        setSelectedSubjectIds(readStored())
      }
    }

    const handleStorageEvent = (e: StorageEvent) => {
      if (e.key === storageKey) {
        setSelectedSubjectIds(readStored())
      }
    }

    window.addEventListener(EVENT_NAME, handleCustomEvent)
    window.addEventListener('storage', handleStorageEvent)
    return () => {
      window.removeEventListener(EVENT_NAME, handleCustomEvent)
      window.removeEventListener('storage', handleStorageEvent)
    }
  }, [storageKey, readStored])

  const saveSelections = useCallback(
    (newIds: string[]) => {
      setSelectedSubjectIds(newIds)
      try {
        localStorage.setItem(storageKey, JSON.stringify(newIds))
        window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: newIds }))
      } catch (e) {
        console.error('Error saving selected subjects:', e)
      }
    },
    [storageKey]
  )

  const isSelected = useCallback(
    (id: string) => {
      return selectedSubjectIds.includes(id)
    },
    [selectedSubjectIds]
  )

  const toggleSubject = useCallback(
    (id: string) => {
      const next = selectedSubjectIds.includes(id)
        ? selectedSubjectIds.filter((item) => item !== id)
        : [...selectedSubjectIds, id]
      saveSelections(next)
    },
    [selectedSubjectIds, saveSelections]
  )

  const selectSubject = useCallback(
    (id: string) => {
      if (!selectedSubjectIds.includes(id)) {
        saveSelections([...selectedSubjectIds, id])
      }
    },
    [selectedSubjectIds, saveSelections]
  )

  const deselectSubject = useCallback(
    (id: string) => {
      if (selectedSubjectIds.includes(id)) {
        saveSelections(selectedSubjectIds.filter((item) => item !== id))
      }
    },
    [selectedSubjectIds, saveSelections]
  )

  const selectAll = useCallback(
    (validIds: string[]) => {
      saveSelections(validIds)
    },
    [saveSelections]
  )

  const deselectAll = useCallback(() => {
    saveSelections([])
  }, [saveSelections])

  const sanitizeWithValidIds = useCallback(
    (validIds: string[]) => {
      const sanitized = selectedSubjectIds.filter((id) => validIds.includes(id))
      if (sanitized.length !== selectedSubjectIds.length) {
        saveSelections(sanitized)
      }
    },
    [selectedSubjectIds, saveSelections]
  )

  return {
    selectedSubjectIds,
    isSelected,
    toggleSubject,
    selectSubject,
    deselectSubject,
    selectAll,
    deselectAll,
    saveSelections,
    sanitizeWithValidIds,
    selectedCount: selectedSubjectIds.length,
  }
}
