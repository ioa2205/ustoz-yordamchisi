'use client'

import { memo, useEffect } from 'react'
import { useScribeController, type ScribeController } from './useScribeController'

export const ScribeRuntime = memo(function ScribeRuntime({
  onChange,
}: {
  onChange: (controller: ScribeController | null) => void
}) {
  const controller = useScribeController()

  useEffect(() => {
    onChange(controller)
  }, [controller, onChange])

  useEffect(() => {
    return () => onChange(null)
  }, [onChange])

  return null
})
