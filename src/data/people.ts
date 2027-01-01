import type { CharacterConfig } from '../lib/characterTypes'
import { ROSTER } from './roster'

// Fictional profiles preserve the featured slots used by both the village and the API.
export const PEOPLE: CharacterConfig[] = Array.from({ length: 33 }, (_, i) => i + 1)
  .filter((id) => id !== 32)
  .map((id) => {
    const number = String(id).padStart(2, '0')
    const profile = ROSTER[id] ?? { name: `Winter Guest ${number}`, handle: '' }
    return {
      id: `p${number}`,
      avatar: `/assets/people/p${number}.jpg`,
      ...profile,
      accent: ['#7aa7ff', '#ffd166', '#8fe3c8', '#ff8ad1'][id % 4],
      body: 'mannequin',
      skin: '#eef7ff',
      outfit: { kind: 'none', main: '#7aa7ff', pants: '#23262f', shoes: '#141418' },
    }
  })

export const PEOPLE_BY_ID: Record<string, CharacterConfig> = Object.fromEntries(PEOPLE.map((person) => [person.id, person]))
