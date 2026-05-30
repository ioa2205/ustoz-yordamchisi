'use client'

import { useTranslations } from 'next-intl'
import { RiskBadge, type RiskBadgeLevel } from '@app/ui'
import type { RiskScore } from '@app/types'

/**
 * Localized wrapper around the `RiskBadge` primitive that maps a backend
 * `RiskScore` (composite + sub-scores) onto the badge's tooltip.
 */
export function RiskScoreBadge({
  score,
  size = 'md',
}: {
  score?: RiskScore | null | undefined
  size?: 'sm' | 'md' | undefined
}) {
  const t = useTranslations('classroom.risk')
  if (!score) return <span className="text-xs text-muted-foreground">—</span>
  const level = (score.level ?? score.riskLevel) as RiskBadgeLevel
  return (
    <RiskBadge
      level={level}
      score={score.composite ?? score.score}
      label={t(`level.${level}`)}
      size={size}
      tooltipTitle={t('title')}
      subScores={[
        { label: t('sub.gradeTrend'), value: score.gradeTrendScore },
        { label: t('sub.missingWork'), value: score.missingWorkScore },
        { label: t('sub.attendance'), value: score.attendanceScore },
        { label: t('sub.recentPerformance'), value: score.recentPerformanceScore },
        { label: t('sub.aiPrediction'), value: score.aiPredictionScore },
      ]}
    />
  )
}
