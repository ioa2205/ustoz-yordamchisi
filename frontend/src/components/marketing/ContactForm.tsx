'use client'

import { useState } from 'react'
import { Turnstile } from '@marsidev/react-turnstile'
import { useMutation } from '@tanstack/react-query'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { useTranslations } from 'next-intl'
import { CheckCircle2, Send } from 'lucide-react'
import { contactMessageSchema, type ContactMessageInput } from '@app/zod-schemas/contact'
import { Input, Label, Textarea } from '@app/ui'
import { isApiError } from '@/lib/api/error'
import { env } from '@/lib/env'
import { submitContactMessage } from './contact-api'

export function ContactForm() {
  const t = useTranslations('marketing')
  const siteKey = env.turnstileSiteKey()
  const [token, setToken] = useState<string | null>(null)
  const [captchaError, setCaptchaError] = useState(false)

  const form = useForm<ContactMessageInput>({
    resolver: zodResolver(contactMessageSchema),
    defaultValues: { name: '', email: '', subject: '', message: '' },
  })

  const mutation = useMutation({
    mutationFn: (values: ContactMessageInput) => submitContactMessage(values, token ?? undefined),
    onSuccess: () => {
      form.reset()
      setToken(null)
    },
  })

  function onSubmit(values: ContactMessageInput) {
    if (siteKey && !token) {
      setCaptchaError(true)
      return
    }
    setCaptchaError(false)
    mutation.mutate({ ...values, subject: values.subject?.trim() || undefined })
  }

  if (mutation.isSuccess) {
    return (
      <div className="flex flex-col items-center rounded-2xl border border-success/30 bg-success/5 p-8 text-center">
        <CheckCircle2 className="size-10 text-success" aria-hidden />
        <p className="mt-4 text-lg font-semibold text-foreground">{t('contactPage.form.success')}</p>
        <button
          type="button"
          onClick={() => mutation.reset()}
          className="mt-6 rounded-md border border-border px-4 py-2 text-sm font-semibold text-foreground transition-colors hover:bg-secondary"
        >
          {t('contactPage.form.submit')}
        </button>
      </div>
    )
  }

  const errors = form.formState.errors

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <Field htmlFor="name" label={t('contactPage.form.name')} error={errors.name && t('contactPage.form.name')}>
          <Input
            id="name"
            autoComplete="name"
            placeholder={t('contactPage.form.namePlaceholder')}
            aria-invalid={!!errors.name}
            {...form.register('name')}
          />
        </Field>
        <Field htmlFor="email" label={t('contactPage.form.email')} error={errors.email && t('contactPage.form.email')}>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder={t('contactPage.form.emailPlaceholder')}
            aria-invalid={!!errors.email}
            {...form.register('email')}
          />
        </Field>
      </div>

      <Field htmlFor="subject" label={t('contactPage.form.subject')}>
        <Input
          id="subject"
          placeholder={t('contactPage.form.subjectPlaceholder')}
          {...form.register('subject')}
        />
      </Field>

      <Field htmlFor="message" label={t('contactPage.form.message')} error={errors.message && t('contactPage.form.message')}>
        <Textarea
          id="message"
          rows={6}
          placeholder={t('contactPage.form.messagePlaceholder')}
          aria-invalid={!!errors.message}
          {...form.register('message')}
        />
      </Field>

      {siteKey && (
        <div>
          <Turnstile
            siteKey={siteKey}
            onSuccess={(value) => {
              setToken(value)
              setCaptchaError(false)
            }}
            onExpire={() => setToken(null)}
            onError={() => setToken(null)}
            options={{ theme: 'auto' }}
          />
          {captchaError && (
            <p role="alert" className="mt-2 text-sm text-destructive">
              {t('contactPage.form.captchaRequired')}
            </p>
          )}
        </div>
      )}

      {mutation.isError && (
        <p role="alert" className="text-sm text-destructive">
          {isApiError(mutation.error) ? mutation.error.message : t('contactPage.form.error')}
        </p>
      )}

      <button
        type="submit"
        disabled={mutation.isPending}
        className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-accent px-5 py-3 text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent-600 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:w-auto"
      >
        <Send className="size-4" />
        {mutation.isPending ? t('contactPage.form.submitting') : t('contactPage.form.submit')}
      </button>
    </form>
  )
}

function Field({
  htmlFor,
  label,
  error,
  children,
}: {
  htmlFor: string
  label: string
  error?: string | false | undefined
  children: React.ReactNode
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
