'use client'

import * as React from 'react'
import {
  Sparkles,
  Search,
  Bell,
  Check,
  Loader2,
  Star,
  ChevronDown,
  RefreshCw,
} from 'lucide-react'
import {
  Avatar,
  AvatarFallback,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Checkbox,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  EmptyState,
  ErrorState,
  Eyebrow,
  Input,
  Label,
  LoadingState,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Progress,
  RadioGroup,
  RadioGroupItem,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Separator,
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
  Skeleton,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
  toast,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@app/ui'
import { Reveal, Stagger, StaggerItem } from '@/lib/motion'

function Section({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  children: React.ReactNode
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-display text-xl">{title}</CardTitle>
        {description ? <CardDescription>{description}</CardDescription> : null}
      </CardHeader>
      <CardContent className="flex flex-wrap items-start gap-4">{children}</CardContent>
    </Card>
  )
}

function Swatch({ name, className }: { name: string; className: string }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <div className={`size-12 rounded-md border border-border ${className}`} />
      <span className="text-[0.65rem] text-muted-foreground">{name}</span>
    </div>
  )
}

function MotionDemo() {
  const [key, setKey] = React.useState(0)
  return (
    <div className="w-full space-y-3">
      <Button variant="secondary" size="sm" onClick={() => setKey((k) => k + 1)}>
        <RefreshCw /> Replay reveal
      </Button>
      <Stagger key={key} className="grid grid-cols-2 gap-3 sm:grid-cols-4" stagger={0.06}>
        {['Eyebrow', 'Title', 'Body', 'Action'].map((label) => (
          <StaggerItem key={label}>
            <div className="rounded-lg border border-border bg-secondary px-4 py-6 text-center text-sm font-medium">
              {label}
            </div>
          </StaggerItem>
        ))}
      </Stagger>
    </div>
  )
}

function Showcase() {
  const [progress, setProgress] = React.useState(40)

  return (
    <TooltipProvider>
      <div className="space-y-6">
        {/* Typography + trilingual / Cyrillic verification */}
        <Section
          title="Typography (Latin + Cyrillic)"
          description="Display = Fraunces → Source Serif 4 (Cyrillic). UI = Onest. Mono = JetBrains Mono."
        >
          <div className="w-full space-y-2">
            <p className="font-display text-display-lg">Daylight — Ustoz Yordamchisi</p>
            <p className="font-display text-display-sm">Дарс режаси · Привет · Соғлиқ</p>
            <p className="text-body-md text-foreground">
              Onest body — Uzbek: Salom, ustoz! · Russian: Здравствуйте, учитель!
            </p>
            <p className="text-body-sm text-muted-foreground">
              Muted secondary — O‘zbekcha matn va кириллча матн бирга.
            </p>
            <p className="font-mono text-mono-sm text-muted-foreground">
              mono · req-id 7f3a-Ёр-2026 · uuid
            </p>
            <Eyebrow>Section eyebrow</Eyebrow>
          </div>
        </Section>

        {/* Color tokens */}
        <Section title="Color tokens" description="Cobalt = structure · Coral = AI only · Teal = tertiary.">
          <Swatch name="primary" className="bg-primary" />
          <Swatch name="ai (coral)" className="bg-ai" />
          <Swatch name="tertiary" className="bg-tertiary" />
          <Swatch name="success" className="bg-success" />
          <Swatch name="warning" className="bg-warning" />
          <Swatch name="danger" className="bg-destructive" />
          <Swatch name="canvas" className="bg-background" />
          <Swatch name="surface" className="bg-card" />
          <Swatch name="sunken" className="bg-secondary" />
          <Swatch name="ai-soft" className="bg-ai-soft" />
        </Section>

        {/* Buttons */}
        <Section title="Buttons" description="Note the coral `ai` variant for generative actions only.">
          <Button>Default</Button>
          <Button variant="ai">
            <Sparkles /> Generate
          </Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="outline">Outline</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="destructive">Delete</Button>
          <Button variant="link">Link</Button>
          <Button size="sm">Small</Button>
          <Button size="lg">Large</Button>
          <Button size="icon" aria-label="star">
            <Star />
          </Button>
          <Button disabled>Disabled</Button>
          <Button disabled>
            <Loader2 className="animate-spin" /> Loading
          </Button>
        </Section>

        {/* Badges */}
        <Section title="Badges">
          <Badge>Default</Badge>
          <Badge variant="ai">
            <Sparkles className="mr-1 size-3" /> AI
          </Badge>
          <Badge variant="secondary">Secondary</Badge>
          <Badge variant="success">On track</Badge>
          <Badge variant="warning">At risk</Badge>
          <Badge variant="info">Info</Badge>
          <Badge variant="destructive">Overdue</Badge>
          <Badge variant="outline">Outline</Badge>
        </Section>

        {/* Form controls */}
        <Section title="Inputs & controls">
          <div className="grid w-full gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="p-name">Full name</Label>
              <Input id="p-name" placeholder="Madina Karimova" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="p-subject">Subject</Label>
              <Select>
                <SelectTrigger id="p-subject">
                  <SelectValue placeholder="Choose a subject" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="math">Mathematics</SelectItem>
                  <SelectItem value="phys">Physics</SelectItem>
                  <SelectItem value="lang">Language Arts</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="p-notes">Notes</Label>
              <Textarea id="p-notes" placeholder="A few words about the lesson…" />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-6 pt-2">
            <label className="flex items-center gap-2 text-sm">
              <Switch defaultChecked /> Notifications
            </label>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox defaultChecked /> Remember me
            </label>
            <RadioGroup defaultValue="a" className="flex gap-4">
              <label className="flex items-center gap-2 text-sm">
                <RadioGroupItem value="a" /> Weekly
              </label>
              <label className="flex items-center gap-2 text-sm">
                <RadioGroupItem value="b" /> Monthly
              </label>
            </RadioGroup>
          </div>
        </Section>

        {/* Tabs */}
        <Section title="Tabs (accent underline)">
          <Tabs defaultValue="overview" className="w-full">
            <TabsList>
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="roster">Roster</TabsTrigger>
              <TabsTrigger value="grades">Gradebook</TabsTrigger>
            </TabsList>
            <TabsContent value="overview" className="text-sm text-muted-foreground">
              Calm, content-first overview.
            </TabsContent>
            <TabsContent value="roster" className="text-sm text-muted-foreground">
              Roster content.
            </TabsContent>
            <TabsContent value="grades" className="text-sm text-muted-foreground">
              Gradebook content.
            </TabsContent>
          </Tabs>
        </Section>

        {/* Progress (incl. AI) */}
        <Section title="Progress">
          <div className="w-full space-y-4">
            <div className="space-y-1">
              <span className="text-xs text-muted-foreground">Structural — {progress}%</span>
              <Progress value={progress} />
            </div>
            <div className="space-y-1">
              <span className="text-xs text-muted-foreground">AI generation (coral)</span>
              <Progress value={progress} indicatorClassName="bg-ai" />
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => setProgress((p) => Math.max(0, p - 10))}>
                −10
              </Button>
              <Button size="sm" variant="outline" onClick={() => setProgress((p) => Math.min(100, p + 10))}>
                +10
              </Button>
            </div>
          </div>
        </Section>

        {/* Overlays */}
        <Section title="Overlays" description="Dialog, Sheet (bottom on mobile), Popover, Dropdown, Tooltip.">
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="outline">Open dialog</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle className="font-display text-xl">Delete lesson?</DialogTitle>
                <DialogDescription>This action cannot be undone.</DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="ghost">Cancel</Button>
                </DialogClose>
                <DialogClose asChild>
                  <Button variant="destructive">Delete</Button>
                </DialogClose>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <Sheet>
            <SheetTrigger asChild>
              <Button variant="outline">Open sheet</Button>
            </SheetTrigger>
            <SheetContent side="bottom">
              <SheetHeader>
                <SheetTitle className="font-display text-xl">Quick actions</SheetTitle>
                <SheetDescription>Bottom sheet with a drag grabber and safe-area pad.</SheetDescription>
              </SheetHeader>
              <div className="mt-4 flex gap-2">
                <SheetClose asChild>
                  <Button variant="ai">
                    <Sparkles /> Generate
                  </Button>
                </SheetClose>
                <SheetClose asChild>
                  <Button variant="ghost">Close</Button>
                </SheetClose>
              </div>
            </SheetContent>
          </Sheet>

          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline">
                Popover <ChevronDown />
              </Button>
            </PopoverTrigger>
            <PopoverContent>
              <p className="text-sm">A small floating panel on a solid surface.</p>
            </PopoverContent>
          </Popover>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline">Menu</Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuLabel>Actions</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem>
                <Check /> Mark complete
              </DropdownMenuItem>
              <DropdownMenuItem>Duplicate</DropdownMenuItem>
              <DropdownMenuItem className="text-destructive">Delete</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="notifications">
                <Bell />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Notifications</TooltipContent>
          </Tooltip>

          <Button variant="outline" onClick={() => toast.success('Lesson saved', { description: 'Daylight toast' })}>
            Toast
          </Button>
        </Section>

        {/* Data + avatars */}
        <Section title="Table & avatars">
          <div className="w-full overflow-hidden rounded-lg border border-border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Student</TableHead>
                  <TableHead>Grade</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {[
                  { n: 'Aziza R.', g: '92', s: 'success' as const, l: 'On track' },
                  { n: 'Bobur T.', g: '74', s: 'warning' as const, l: 'At risk' },
                  { n: 'Dilnoza K.', g: '58', s: 'destructive' as const, l: 'Behind' },
                ].map((r) => (
                  <TableRow key={r.n}>
                    <TableCell className="flex items-center gap-2 font-medium">
                      <Avatar className="size-7">
                        <AvatarFallback className="text-xs">{r.n[0]}</AvatarFallback>
                      </Avatar>
                      {r.n}
                    </TableCell>
                    <TableCell>{r.g}</TableCell>
                    <TableCell>
                      <Badge variant={r.s}>{r.l}</Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </Section>

        {/* Loading / shimmer / states */}
        <Section title="Loading, shimmer & states">
          <div className="grid w-full gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Skeleton className="h-5 w-2/3" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-24 w-full" />
            </div>
            <div className="ai-shimmer flex h-[7.5rem] items-center justify-center rounded-lg border border-border text-sm font-medium text-ai-strong">
              AI streaming…
            </div>
            <LoadingState title="Loading classes" />
          </div>
          <div className="grid w-full gap-4 sm:grid-cols-2">
            <EmptyState
              title="No lessons yet"
              description="Generate your first lesson to see it here."
              action={
                <Button variant="ai">
                  <Sparkles /> Generate a lesson
                </Button>
              }
            />
            <ErrorState
              title="Couldn’t load gradebook"
              description="Something went wrong on our end."
              reference="7f3a91"
              onRetry={() => toast('Retrying…')}
            />
          </div>
        </Section>

        {/* Liquid Glass */}
        <Section title="Liquid Glass (chrome only)" description="Always paired with a scrim for AA text.">
          <div className="relative h-44 w-full overflow-hidden rounded-xl border border-border">
            <div className="absolute inset-0 bg-gradient-to-br from-primary-300 via-ai-300 to-tertiary-300" />
            <div className="glass absolute inset-x-3 top-3 flex h-12 items-center justify-between rounded-lg px-4">
              <span className="text-sm font-semibold text-foreground">Glass top bar</span>
              <Search className="size-4 text-foreground" />
            </div>
            <div className="glass-strong absolute inset-x-3 bottom-3 rounded-lg px-4 py-3">
              <p className="text-sm font-medium text-foreground">
                Text sits on a near-solid glass scrim, so it stays AA-legible.
              </p>
            </div>
          </div>
        </Section>

        {/* Motion */}
        <Section title="Motion (springs + staggered reveal)" description="Disabled under prefers-reduced-motion.">
          <MotionDemo />
        </Section>
      </div>
    </TooltipProvider>
  )
}

export function PreviewClient() {
  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-5xl space-y-10 px-4 py-10 sm:px-6">
        <Reveal>
          <header className="space-y-1">
            <Eyebrow>Daylight · Phase 0 · dev-only</Eyebrow>
            <h1 className="font-display text-display-md">Design system preview</h1>
            <p className="text-body-md text-muted-foreground">
              Every primitive in light & dark. The dark panel below is scoped with{' '}
              <code className="font-mono text-mono-sm">.dark</code>.
            </p>
          </header>
        </Reveal>

        <section aria-label="Light theme" className="space-y-4">
          <Badge variant="outline">Light · “Daylight”</Badge>
          <Showcase />
        </section>

        {/* Dark panel: `.dark` re-scopes the Dusk tokens for this subtree only. */}
        <section aria-label="Dark theme" className="dark rounded-2xl bg-background p-4 sm:p-6">
          <div className="space-y-4">
            <Badge variant="outline">Dark · “Dusk”</Badge>
            <Showcase />
          </div>
        </section>
      </div>
    </div>
  )
}
