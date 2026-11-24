'use client'

import { useState, useSyncExternalStore } from 'react'
import { Card, CardHead, Chip, PageHead } from '@/components/desk'
import { AssistantPanel } from '@/components/desk-shell/assistant/AssistantPanel'
import {
  getAssistantFixture,
  type AssistantPreviewState,
} from '@/components/desk-shell/assistant/fixtures'
import { PreviewFrame } from '../PreviewFrame'

const WIDE = '(min-width: 760px)'

function subscribeWide(onChange: () => void) {
  const media = window.matchMedia(WIDE)
  media.addEventListener('change', onChange)
  return () => media.removeEventListener('change', onChange)
}

function useWide(): boolean {
  return useSyncExternalStore(
    subscribeWide,
    () => window.matchMedia(WIDE).matches,
    () => false,
  )
}

export function AssistantPreview({ state }: { state: AssistantPreviewState }) {
  const fixture = getAssistantFixture(state)
  const wide = useWide()
  const [open, setOpen] = useState(true)
  const [withContext, setWithContext] = useState(fixture.withContext)
  const [composer, setComposer] = useState(fixture.composer)

  return (
    <PreviewFrame
      activePath={fixture.activePath}
      assistantOpen={open}
      onAssistantToggle={() => setOpen((v) => !v)}
      assistant={
        <AssistantPanel
          open={open}
          onOpenChange={setOpen}
          side={wide ? 'right' : 'bottom'}
          chip={fixture.chip}
          withContext={withContext}
          onRemoveContext={() => setWithContext(false)}
          messages={fixture.messages}
          pendingQuestion={fixture.pendingQuestion}
          status={fixture.status}
          refineState={fixture.refineState}
          composer={composer}
          onComposerChange={setComposer}
          onSend={() => {}}
          onSendStarter={() => {}}
          onRetry={() => {}}
          onQuickPrompt={() => {}}
          onApplyProposal={() => {}}
          onDiscardProposal={() => {}}
          onRetryRefine={() => {}}
          onMakeSlides={fixture.chip?.kind === 'lesson' ? () => {} : undefined}
        />
      }
    >
      <div className="yd-page-state">
        <PageHead
          title="9-A · Mathematics"
          soft="Quadratic equations"
          sub="45 minutes · 3 activities"
        />
        <div style={{ display: 'grid', gap: 16 }}>
          <Card>
            <CardHead
              title="Learning objectives"
              actions={<Chip tone="sky">Lesson plan</Chip>}
            />
            <p style={{ margin: 0 }}>
              Identify coefficients a, b, and c and solve factorable quadratic equations using area
              models.
            </p>
          </Card>
          <Card>
            <CardHead title="Guided factoring walkthrough" sub="15 min" />
            <p style={{ margin: 0 }}>
              Compare positive and negative middle-term signs on the board with worked pairs.
            </p>
          </Card>
        </div>
      </div>
    </PreviewFrame>
  )
}
