import { useEffect, useLayoutEffect } from 'react'
import { create } from 'zustand'
import { languageFor, preference, translators, type LanguagePreference } from './locale'

const storageKey = 'har-lens.language'
interface LocaleState {
  preferred: LanguagePreference
  system: string
  select: (value: LanguagePreference) => void
}

function read() {
  try {
    return preference(localStorage.getItem(storageKey))
  } catch {
    return 'system'
  }
}

export const useLocale = create<LocaleState>((set) => ({
  preferred: read(),
  system: typeof navigator === 'undefined' ? 'en' : navigator.language,
  select(preferred) {
    set({ preferred })
    try {
      if (preferred === 'system') localStorage.removeItem(storageKey)
      else localStorage.setItem(storageKey, preferred)
    } catch {
      // Keep the in-memory choice when site storage is restricted.
    }
  },
}))

export function useTranslate() {
  return useLocale((s) => translators[languageFor(s.preferred, s.system)])
}

export function useDocumentLanguage() {
  const tr = useTranslate()
  useLayoutEffect(() => {
    document.documentElement.lang = tr.language
    document.title = 'HAR Lens · ' + tr('Network performance analyzer')
  }, [tr])
  useEffect(() => {
    const onSystem = () => useLocale.setState({ system: navigator.language })
    const onStorage = (e: StorageEvent) => {
      if (!e.key || e.key === storageKey) useLocale.setState({ preferred: read() })
    }
    window.addEventListener('languagechange', onSystem)
    window.addEventListener('storage', onStorage)
    return () => {
      window.removeEventListener('languagechange', onSystem)
      window.removeEventListener('storage', onStorage)
    }
  }, [])
}
