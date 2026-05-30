'use client'

import { Fragment, type ReactNode } from 'react'
import { cn } from '@app/ui'

/**
 * Deliberately tiny markdown renderer — enough for the consent policy and
 * generated summaries (headings, bullet/numbered lists, bold, paragraphs)
 * without pulling a markdown dependency into the bundle.
 */
export function Markdown({ source, className }: { source: string; className?: string }) {
  const blocks = parseBlocks(source)
  return (
    <div className={cn('space-y-3 text-sm leading-relaxed', className)}>
      {blocks.map((block, i) => (
        <Fragment key={i}>{renderBlock(block)}</Fragment>
      ))}
    </div>
  )
}

type Block =
  | { kind: 'heading'; level: number; text: string }
  | { kind: 'ul'; items: string[] }
  | { kind: 'ol'; items: string[] }
  | { kind: 'p'; text: string }

function parseBlocks(source: string): Block[] {
  const lines = source.replace(/\r\n/g, '\n').split('\n')
  const blocks: Block[] = []
  let para: string[] = []
  let listKind: 'ul' | 'ol' | null = null
  let listItems: string[] = []

  function flushPara() {
    if (para.length) {
      blocks.push({ kind: 'p', text: para.join(' ') })
      para = []
    }
  }
  function flushList() {
    if (listKind) {
      blocks.push({ kind: listKind, items: listItems } as Block)
      listKind = null
      listItems = []
    }
  }

  for (const raw of lines) {
    const line = raw.trimEnd()
    const heading = /^(#{1,4})\s+(.*)$/.exec(line)
    const bullet = /^[-*]\s+(.*)$/.exec(line)
    const numbered = /^\d+\.\s+(.*)$/.exec(line)
    if (heading) {
      flushPara()
      flushList()
      blocks.push({ kind: 'heading', level: heading[1]!.length, text: heading[2]! })
    } else if (bullet) {
      flushPara()
      if (listKind && listKind !== 'ul') flushList()
      listKind = 'ul'
      listItems.push(bullet[1]!)
    } else if (numbered) {
      flushPara()
      if (listKind && listKind !== 'ol') flushList()
      listKind = 'ol'
      listItems.push(numbered[1]!)
    } else if (line.trim() === '') {
      flushPara()
      flushList()
    } else {
      flushList()
      para.push(line)
    }
  }
  flushPara()
  flushList()
  return blocks
}

function renderBlock(block: Block): ReactNode {
  switch (block.kind) {
    case 'heading': {
      const sizes: Record<number, string> = {
        1: 'text-lg font-semibold',
        2: 'text-base font-semibold',
        3: 'text-sm font-semibold',
        4: 'text-sm font-medium',
      }
      return <p className={sizes[block.level] ?? 'font-semibold'}>{renderInline(block.text)}</p>
    }
    case 'ul':
      return (
        <ul className="ml-5 list-disc space-y-1">
          {block.items.map((item, i) => (
            <li key={i}>{renderInline(item)}</li>
          ))}
        </ul>
      )
    case 'ol':
      return (
        <ol className="ml-5 list-decimal space-y-1">
          {block.items.map((item, i) => (
            <li key={i}>{renderInline(item)}</li>
          ))}
        </ol>
      )
    default:
      return <p className="text-muted-foreground">{renderInline(block.text)}</p>
  }
}

/** Inline bold (`**text**`) only — everything else renders verbatim. */
function renderInline(text: string): ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*)/g)
  return parts.map((part, i) => {
    const bold = /^\*\*([^*]+)\*\*$/.exec(part)
    return bold ? <strong key={i}>{bold[1]}</strong> : <Fragment key={i}>{part}</Fragment>
  })
}
