import '@/styles/desk-states.css'
import { NotFoundContent } from '@/components/errors/NotFoundContent'

export default function AppNotFound() {
  return (
    <div className="yd-page-state">
      <NotFoundContent insideApp />
    </div>
  )
}
