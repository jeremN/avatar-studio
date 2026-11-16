import { readCharacter, type AvatarCharacter } from '@bible-strong/avatar-core'

// The team: characters kept side by side, saved in this browser. A team travels as one link,
// every member packed the same way as a single character.

export type Member = { id: string; character: AvatarCharacter; seed: number | null }

const KEY = 'avatar-studio:team'

const load = (): Member[] => {
  if (typeof localStorage === 'undefined') return []
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) ?? '[]') as Member[]
    return parsed.filter(member => readCharacter(member.character).ok)
  } catch {
    return []
  }
}

const newId = () => crypto.randomUUID()

class Team {
  members = $state<Member[]>([])

  init() {
    this.members = load()
    $effect.root(() => {
      $effect(() => {
        try {
          localStorage.setItem(KEY, JSON.stringify(this.members))
        } catch {
          // Private mode or storage full: the team stays for this visit.
        }
      })
    })
  }

  add(character: AvatarCharacter, seed: number | null = null) {
    const member = { id: newId(), character: structuredClone(character), seed }
    this.members.push(member)
    return member.id
  }

  update(id: string, character: AvatarCharacter, seed: number | null) {
    const member = this.members.find(m => m.id === id)
    if (member) {
      member.character = structuredClone(character)
      member.seed = seed
    }
  }

  remove(id: string) {
    this.members = this.members.filter(member => member.id !== id)
  }

  replace(characters: AvatarCharacter[]) {
    this.members = characters.map(character => ({ id: newId(), character, seed: null }))
  }
}

export const team = new Team()
