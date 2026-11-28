export type TabType = 'text' | 'code' | 'rich'

export interface Tab {
  id: string
  title: string
  type: TabType
  content: string
}

export interface RoomMember {
  uid: string
  name: string
  photoURL: string | null
  email: string | null
  joinedAt: number
}

export interface RoomFile {
  id: string
  name: string
  url: string
  mime: string
  size: number
  uploadedBy: string
  uploadedAt: number
}

export interface RoomMeta {
  createdAt: number
  createdBy: string
  isSaved?: boolean
  securityPin?: string
  [key: string]: unknown
}

export interface RoomData {
  pin: string
  meta: RoomMeta | null
  tabs: Tab[]
  members: RoomMember[]
  files: RoomFile[]
}

export interface SavedProjectRef {
  id: string
  title: string
  savedAt: number
  originalOwner?: string
  originalOwnerEmail?: string
}

export interface NoteColumn {
  id: string
  title: string
  cards: { id: string; text: string }[]
}

export interface Note {
  id: string
  ownerUid: string
  title: string
  content: string
  type: 'text' | 'rich'
  privacy: 'normal' | 'private'
  locked: boolean
  passwordHash?: string
  cipher?: string
  iv?: string
  salt?: string
  shared: boolean
  sharedAt?: number
  collaborators: Record<string, { email: string; uid?: string; since: number }>
  columns: NoteColumn[]
  drawing?: string
  pinned?: boolean
  archived?: boolean
  trashed?: boolean
  deletedAt?: number
  color?: string
  labels?: string[]
  reminder?: number
  image?: string
  createdAt: number
  updatedAt: number
}

export interface AppUser {
  uid: string
  displayName: string
  email: string | null
  photoURL: string | null
}
