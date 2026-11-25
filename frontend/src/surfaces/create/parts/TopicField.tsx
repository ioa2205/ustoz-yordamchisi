'use client'

import { useTranslations } from 'next-intl'
import { Field, Input } from '@/components/desk'
import type { CreateErrors } from '../create-request'

export function TopicField({
  value,
  topics,
  error,
  onChange,
}: {
  value: string
  topics: string[]
  error?: CreateErrors['topic'] | undefined
  onChange: (value: string) => void
}) {
  const t = useTranslations('app.create.fields')
  const te = useTranslations('app.create.errors')
  const visibleTopics = topics.slice(0, 6)

  return (
    <div className="yd-create-suggestions">
      <Field
        id="topic"
        label={t('topic')}
        error={error ? te(error) : undefined}
      >
        <Input
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={t('topicPlaceholder')}
          list={topics.length > 0 ? 'create-topics' : undefined}
          maxLength={200}
        />
      </Field>

      {visibleTopics.length > 0 ? (
        <div className="yd-create-suggestions">
          <span className="yd-create-suggestions-label">{t('topicSuggestions')}</span>
          <div className="yd-create-chips">
            {visibleTopics.map((topic) => (
              <button
                key={topic}
                type="button"
                className="yd-create-chip-btn"
                data-active={value.trim() === topic ? 'true' : undefined}
                onClick={() => onChange(topic)}
              >
                {topic}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {topics.length > 0 ? (
        <datalist id="create-topics">
          {topics.map((topic) => (
            <option key={topic} value={topic} />
          ))}
        </datalist>
      ) : null}
    </div>
  )
}
