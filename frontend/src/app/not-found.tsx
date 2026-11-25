import '@/styles/desk-tokens.css'
import '@/styles/desk-kit.css'
import '@/styles/desk-states.css'
import { NotFoundContent } from '@/components/errors/NotFoundContent'

export default function NotFound() {
  return (
    <div className="yd yd-solo">
      <main>
        <NotFoundContent />
      </main>
    </div>
  )
}
