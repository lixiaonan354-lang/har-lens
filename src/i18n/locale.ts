import { demos } from '../features/demo/presets'
import { chinese } from './zh-CN'

export type Language = 'en' | 'zh-CN'
export type LanguagePreference = Language | 'system'
export type Message = keyof typeof chinese

export function preference(value: string | null): LanguagePreference {
  return value === 'en' || value === 'zh-CN' ? value : 'system'
}

export function languageFor(value: LanguagePreference, system: string): Language {
  return value === 'system' ? (/^zh(?:-|$)/i.test(system) ? 'zh-CN' : 'en') : value
}

function translator(language: Language) {
  // Only call label for known product labels, never with request or header values.
  function label(source: string): string {
    return language === 'zh-CN' && Object.hasOwn(chinese, source)
      ? chinese[source as Message]
      : source
  }
  function text(source: Message, ...values: (string | number)[]) {
    const result = label(source)
    if (!values.length) return result
    return result.replace(/\{(\d+)\}/g, (match: string, index: string) =>
      String(values[Number(index)] ?? match),
    )
  }
  const recording = (name: string) => (demos.some((d) => d.name === name) ? label(name) : name)
  return Object.assign(text, { label, language, recording })
}

export type Translate = ReturnType<typeof translator>
export const translators = { en: translator('en'), 'zh-CN': translator('zh-CN') }
