import type { ReactNode } from 'react'

export function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string
  subtitle: string
  children: ReactNode
}) {
  return (
    <main className="grid min-h-screen bg-background lg:grid-cols-[1fr_480px]">
      <section className="hidden flex-col justify-between bg-primary p-10 text-primary-foreground lg:flex">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-md bg-accent text-sm font-semibold text-accent-foreground">
            UY
          </span>
          <span className="font-semibold">Ustoz Yordamchisi</span>
        </div>
        <div className="max-w-xl space-y-5">
          <h1 className="text-4xl font-semibold tracking-normal">
            A calmer operating system for ambitious teachers.
          </h1>
          <p className="text-base text-primary-foreground/75">
            Plan, organize, and reflect in one workspace built for real classroom rhythm.
          </p>
        </div>
      </section>
      <section className="flex items-center justify-center px-6 py-10">
        <div className="w-full max-w-sm space-y-6">
          <div className="space-y-2">
            <div className="flex items-center gap-3 lg:hidden">
              <span className="flex size-10 items-center justify-center rounded-md bg-accent text-sm font-semibold text-accent-foreground">
                UY
              </span>
              <span className="font-semibold">Ustoz Yordamchisi</span>
            </div>
            <h1 className="text-2xl font-semibold tracking-normal">{title}</h1>
            <p className="text-sm text-muted-foreground">{subtitle}</p>
          </div>
          {children}
        </div>
      </section>
    </main>
  )
}
