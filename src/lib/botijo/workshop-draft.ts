import { createDraft, decodeDraft, readDraft, type Draft } from './model'

// A share is a working preview, not the recipient's saved workshop.
export type WorkshopDraft = { draft: Draft; source: 'local' | 'shared'; warning?: string }
export const LOCAL_DRAFT_KEY = 'avatar-studio:botijo:v1'

export function restoreWorkshopDraft(hash: string, storage: Pick<Storage,'getItem'>): WorkshopDraft {
  let warning: string | undefined
  try {
    const shared = decodeDraft(hash)
    if (shared) return { draft: shared, source: 'shared' }
  } catch (e) { warning = e instanceof Error ? e.message : 'Lien illisible.' }
  try {
    const json = storage.getItem(LOCAL_DRAFT_KEY)
    return { draft: json ? readDraft(JSON.parse(json)) : createDraft(), source: 'local', warning }
  } catch (e) {
    return { draft: createDraft(), source: 'local', warning: e instanceof Error ? e.message : 'Configuration illisible.' }
  }
}

export function saveWorkshopDraft(state: WorkshopDraft, storage: Pick<Storage,'setItem'>): boolean {
  if (state.source === 'shared') return false
  try {
    storage.setItem(LOCAL_DRAFT_KEY, JSON.stringify(state.draft))
    return true
  } catch { return false }
}
