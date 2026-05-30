export interface AdminUserNote {
  id: string
  userId: string
  authorId: string
  body: string
  isPinned: boolean
  createdAt: string
  updatedAt: string
}

export interface AdminSavedViewInfo {
  id: string
  ownerId: string
  kind: string
  name: string
  filterJson: unknown
  isShared: boolean
  createdAt: string
  updatedAt: string
}
