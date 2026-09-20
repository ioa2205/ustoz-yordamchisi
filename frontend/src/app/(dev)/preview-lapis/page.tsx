import '@/styles/lapis.css'
import { Portal } from '@/components/lapis/Portal'
import { PatternResolves } from '@/components/lapis/PatternResolves'

/**
 * Dev harness for the Lapis & Gold direction
 * (project-documentation/design-lapis-and-gold.md).
 *
 * Follows the project's existing `(dev)/preview-*` convention so the direction
 * can be built and reviewed in both themes before it replaces the live
 * marketing route. Copy here is English placeholder; the real page is keyed
 * through next-intl in all three locales.
 */
export default function PreviewLapisPage() {
  return (
    <div className="lapis min-h-screen">
      <Portal
        titleLead="The lesson ends at three."
        titleTail="The work follows you home."
        body="Ustoz Yordamchisi takes on the planning, the quizzes, the slides and the grading — the hours that pile up after the last bell."
        ctaPrimary="Start free"
        ctaSecondary="See a real week"
        meta="Free to start · O'zbekcha · Русский · English"
      />

      <div id="week">
        <PatternResolves
          kicker="Six centuries of pattern"
          heading="The ornament was always an instrument."
          caption="Girih was drawn with a compass and a straightedge to organise space. So is a timetable. This is one real teacher's week — four of these lessons were drafted by the assistant."
          note="Drafted for you"
        />
      </div>
    </div>
  )
}
