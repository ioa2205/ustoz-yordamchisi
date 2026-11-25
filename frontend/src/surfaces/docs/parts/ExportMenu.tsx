'use client'

import { useTranslations } from 'next-intl'
import { Download } from 'lucide-react'
import { Button, Menu, MenuItem } from '@/components/desk'
import type { ExportFormat } from '@/features/_shared/useExportDownload'

const FORMAT_KEY: Record<ExportFormat, 'exportPdf' | 'exportDocx' | 'exportPptx'> = {
  pdf: 'exportPdf',
  docx: 'exportDocx',
  pptx: 'exportPptx',
}

export function ExportMenu<F extends ExportFormat>({
  formats,
  onExport,
  running,
}: {
  formats: F[]
  onExport: (format: F) => void
  running: boolean
}) {
  const t = useTranslations('app.docs')

  return (
    <Menu
      trigger={
        <Button
          tone="quiet"
          size="sm"
          loading={running}
          disabled={running}
          icon={<Download size={15} strokeWidth={1.75} aria-hidden="true" />}
        >
          {running ? t('exporting') : t('export')}
        </Button>
      }
    >
      {formats.map((format) => (
        <MenuItem
          key={format}
          icon={<Download size={16} strokeWidth={1.75} aria-hidden="true" />}
          onSelect={() => onExport(format)}
        >
          {t(FORMAT_KEY[format as ExportFormat])}
        </MenuItem>
      ))}
    </Menu>
  )
}
