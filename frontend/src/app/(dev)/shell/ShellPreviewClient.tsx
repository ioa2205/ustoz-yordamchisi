'use client'

import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Eyebrow,
} from '@app/ui'
import { Sparkles } from 'lucide-react'
import { AppShell } from '@/components/app-shell/AppShell'

/**
 * DEV-ONLY harness for screenshotting the Daylight app shell (Phase 1) without
 * a backend or auth. Mounts the real {@link AppShell} (glass top bar + rail /
 * mobile tab bar, command palette, notifications, etc.) around representative
 * page content. Not linked anywhere; gated to dev in the server `page.tsx`.
 */
export function ShellPreviewClient() {
  const user = {
    fullName: 'Dilnoza Karimova',
    email: 'dilnoza@maktab.uz',
    image: null,
  }

  return (
    <AppShell user={user}>
      <div className="mx-auto w-full max-w-5xl px-page-x py-8">
        <Eyebrow>Ish maydoni</Eyebrow>
        <h1 className="mt-2 text-display-md">Xayrli kun, Dilnoza</h1>
        <p className="mt-2 max-w-prose text-body-md text-muted-foreground">
          Bugungi darslar, so‘nggi materiallar va e’tibor talab qiladigan o‘quvchilar — hammasi
          bitta joyda.
        </p>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[
            { title: 'Bugungi darslar', body: '3 ta sinf · 5-A, 7-B, 9-V', badge: 'Bugun' },
            { title: 'So‘nggi materiallar', body: 'Algebra ish varaqasi, Tarix taqdimoti', badge: 'Kutubxona' },
            { title: 'E’tibor talab qiladi', body: '2 o‘quvchi ortda qolmoqda', badge: 'Xavf' },
          ].map((card) => (
            <Card key={card.title}>
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-title-md">{card.title}</CardTitle>
                  <Badge variant="secondary">{card.badge}</Badge>
                </div>
                <CardDescription>{card.body}</CardDescription>
              </CardHeader>
              <CardContent>
                <Button variant="ai" size="sm">
                  <Sparkles className="size-4" />
                  Yaratish
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </AppShell>
  )
}
