'use client'

import { ArrowRight, Check } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { LinkButton } from '@/components/desk/Button'
import { Card, CardHead } from '@/components/desk/Card'
import { Chip } from '@/components/desk/Chip'
import { routes } from '@/lib/routes'

export interface FirstRunProps {
  hasClasses: boolean
  hasSchedule: boolean
  hasDrafts: boolean
}

export function FirstRun({ hasClasses, hasSchedule, hasDrafts }: FirstRunProps) {
  const t = useTranslations('app')

  const steps = [
    {
      key: 'addClass',
      done: hasClasses,
      title: t('today.firstRun.addClassTitle'),
      body: t('today.firstRun.addClassBody'),
      action: t('today.firstRun.addClassAction'),
      href: `${routes.classes()}#add`,
      assist: false,
    },
    {
      key: 'timetable',
      done: hasSchedule,
      title: t('today.firstRun.timetableTitle'),
      body: t('today.firstRun.timetableBody'),
      action: t('today.firstRun.timetableAction'),
      href: routes.week(),
      assist: false,
    },
    {
      key: 'lesson',
      done: hasDrafts,
      title: t('today.firstRun.lessonTitle'),
      body: t('today.firstRun.lessonBody'),
      action: t('today.firstRun.lessonAction'),
      href: routes.create({ kind: 'lesson' }),
      assist: true,
    },
  ] as const

  const firstPendingKey = steps.find((step) => !step.done)?.key

  return (
    <Card as="section" className="yd-today-firstrun">
      <CardHead title={t('today.firstRun.title')} sub={t('today.firstRun.sub')} />
      <ol className="yd-today-steps">
        {steps.map((step, index) => {
          const isCurrent = step.key === firstPendingKey
          return (
            <li key={step.key} className="yd-today-step" data-done={step.done ? '' : undefined}>
              <span className="yd-today-step-num yd-num" aria-hidden="true">
                {step.done ? <Check size={16} strokeWidth={2.25} /> : index + 1}
              </span>
              <div className="yd-today-step-body">
                <p className="yd-today-step-title">{step.title}</p>
                <p className="yd-today-step-desc">{step.body}</p>
              </div>
              <div className="yd-today-step-action">
                {step.done ? (
                  <Chip tone="green" icon={<Check size={13} strokeWidth={2} aria-hidden="true" />}>
                    {t('today.firstRun.stepDone')}
                  </Chip>
                ) : (
                  <LinkButton
                    href={step.href}
                    tone={step.assist ? 'assist' : isCurrent ? 'primary' : 'quiet'}
                    size="sm"
                    trailingIcon={
                      !step.assist ? <ArrowRight size={15} strokeWidth={1.75} aria-hidden="true" /> : undefined
                    }
                  >
                    {step.action}
                  </LinkButton>
                )}
              </div>
            </li>
          )
        })}
      </ol>
    </Card>
  )
}
