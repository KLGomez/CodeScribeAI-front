export interface Documentation {
  _id: string
  repoUrl: string
  content: string
  sections: string[]
  tokensUsed: number
  modelUsed?: string
  createdAt: string
}
