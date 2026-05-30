import {
  BarChart3,
  CheckCircle2,
  FileText,
  Mic,
  Sparkles,
  Wand2,
} from 'lucide-react'

/**
 * Lightweight, theme-aware product mocks rendered as DOM (not raster images).
 * They cost ~0 bytes on the network, stay crisp at any resolution, and adapt
 * to light/dark. Swap any of these for a real <Image> screenshot from /public
 * when design assets exist — the marketing layout doesn't care which.
 */

function WindowChrome({ title }: { title: string }) {
  return (
    <div className="flex items-center gap-2 border-b border-border px-4 py-3">
      <span className="size-2.5 rounded-full bg-destructive/60" />
      <span className="size-2.5 rounded-full bg-warning/70" />
      <span className="size-2.5 rounded-full bg-success/70" />
      <span className="ml-3 text-xs font-medium text-muted-foreground">{title}</span>
    </div>
  )
}

function Bar({ w, c = 'bg-muted' }: { w: string; c?: string }) {
  return <span className={`block h-2.5 rounded-full ${c}`} style={{ width: w }} />
}

const frame =
  'overflow-hidden rounded-xl border border-border bg-card shadow-[var(--shadow-soft)]'

export function HeroPreview() {
  return (
    <div className={frame} aria-hidden>
      <WindowChrome title="Lesson Copilot" />
      <div className="grid grid-cols-[1.1fr_1.4fr]">
        <div className="space-y-3 border-r border-border p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-accent-700 dark:text-accent-300">
            <Sparkles className="size-4" /> New lesson
          </div>
          <Bar w="80%" />
          <Bar w="55%" />
          <div className="mt-4 space-y-2 rounded-lg bg-secondary/60 p-3">
            <Bar w="65%" c="bg-accent-200" />
            <Bar w="90%" />
            <Bar w="75%" />
          </div>
        </div>
        <div className="space-y-3 p-4">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-accent-50 px-2.5 py-1 text-xs font-medium text-accent-700">
            <Wand2 className="size-3.5" /> Generating…
          </div>
          <Bar w="92%" />
          <Bar w="84%" />
          <Bar w="70%" />
          <div className="mt-4 grid grid-cols-2 gap-2">
            <div className="rounded-lg border border-border p-2">
              <FileText className="mb-2 size-4 text-muted-foreground" />
              <Bar w="80%" />
            </div>
            <div className="rounded-lg border border-border p-2">
              <CheckCircle2 className="mb-2 size-4 text-success" />
              <Bar w="60%" />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export function CopilotShot() {
  return (
    <div className={frame} aria-hidden>
      <WindowChrome title="Lesson plan" />
      <div className="space-y-4 p-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <Sparkles className="size-4 text-accent-600" /> Photosynthesis · Grade 7
        </div>
        <div className="space-y-2">
          <Bar w="95%" />
          <Bar w="88%" />
          <Bar w="72%" />
        </div>
        <div className="grid grid-cols-3 gap-2">
          {['Objectives', 'Activity', 'Quiz'].map((label) => (
            <div key={label} className="rounded-lg border border-border p-2.5">
              <span className="text-[11px] font-medium text-muted-foreground">{label}</span>
              <div className="mt-2 space-y-1.5">
                <Bar w="100%" />
                <Bar w="70%" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export function GradebookShot() {
  const rows = [
    { n: '92%', up: true },
    { n: '78%', up: true },
    { n: '64%', up: false },
    { n: '88%', up: true },
  ]
  return (
    <div className={frame} aria-hidden>
      <WindowChrome title="Gradebook" />
      <div className="p-5">
        <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-foreground">
          <BarChart3 className="size-4 text-success" /> Class average
          <span className="ml-auto rounded-md bg-success/10 px-2 py-0.5 text-xs font-semibold text-success">
            +6%
          </span>
        </div>
        <div className="divide-y divide-border rounded-lg border border-border">
          {rows.map((row, i) => (
            <div key={i} className="flex items-center gap-3 px-3 py-2.5">
              <span className="size-7 rounded-full bg-secondary" />
              <Bar w="40%" />
              <span
                className={`ml-auto text-sm font-semibold ${row.up ? 'text-success' : 'text-warning'}`}
              >
                {row.n}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export function ScribeShot() {
  return (
    <div className={frame} aria-hidden>
      <WindowChrome title="ClassScribe" />
      <div className="space-y-4 p-5">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-destructive/10 px-2.5 py-1 text-xs font-semibold text-destructive">
            <Mic className="size-3.5" /> Recording
          </span>
          <div className="flex items-end gap-0.5">
            {[6, 12, 8, 16, 10, 14, 7].map((h, i) => (
              <span key={i} className="w-1 rounded-full bg-accent-400" style={{ height: h }} />
            ))}
          </div>
        </div>
        <div className="space-y-2 rounded-lg bg-secondary/50 p-3">
          <Bar w="90%" />
          <Bar w="80%" />
          <Bar w="60%" />
        </div>
        <div className="space-y-2">
          <span className="text-[11px] font-medium text-muted-foreground">Follow-ups</span>
          {['Ali — re-explain fractions', 'Madina — extension task'].map((task) => (
            <div key={task} className="flex items-center gap-2 rounded-lg border border-border px-3 py-2">
              <CheckCircle2 className="size-4 text-accent-600" />
              <span className="text-xs text-foreground">{task}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
