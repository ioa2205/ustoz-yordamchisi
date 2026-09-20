'use client'

import { useState } from 'react'
import Link from 'next/link'
import {
  ArrowRight,
  CalendarDays,
  Check,
  Download,
  FileText,
  Info,
  MoreHorizontal,
  Pencil,
  Plus,
  Presentation,
  ClipboardCheck,
  Star,
  Trash2,
  Users,
} from 'lucide-react'
import {
  ActionDock,
  Button,
  Empty,
  Field,
  Initials,
  Input,
  LinkButton,
  LoadingRows,
  Menu,
  MenuGap,
  MenuItem,
  Note,
  PageHead,
  Pill,
  Plate,
  Problem,
  Progress,
  SaveState,
  SearchBox,
  Segmented,
  Select,
  StatStrip,
  TableWrap,
  Textarea,
  UaDialog,
  UaPopover,
  UaSwitch,
  useConfirm,
} from '@/components/ua'

const ROWS = [
  { id: '1', kind: 'lesson' as const, title: 'Kasrlarni taqqoslash', type: 'Dars rejasi', grade: '7-sinf', when: 'Bugun', status: 'Qoralama' },
  { id: '2', kind: 'resource' as const, title: 'Kvadrat tenglamalar — mashqlar', type: 'Ish varaqasi', grade: '9-A', when: '2 soat oldin', status: 'Tayyor' },
  { id: '3', kind: 'presentation' as const, title: 'Diskriminant nimani ko‘rsatadi?', type: 'Taqdimot', grade: '9-A', when: 'Kecha', status: 'Tayyor' },
  { id: '4', kind: 'quiz' as const, title: '1-chorak nazorat ishi', type: 'Test', grade: '9-A', when: '8-sentabr', status: 'Nashr qilingan' },
]
const ICON = { lesson: FileText, resource: FileText, presentation: Presentation, quiz: ClipboardCheck }

export function KitGallery() {
  const [filter, setFilter] = useState<'all' | 'lessons' | 'resources'>('all')
  const [query, setQuery] = useState('')
  const [dialog, setDialog] = useState(false)
  const [on, setOn] = useState(true)
  const confirm = useConfirm()

  return (
    <div className="ua-page">
      <PageHead
        eyebrow="Sizning ishlaringiz"
        title="Kutubxona"
        sub="Barcha dars rejalari, materiallar, slaydlar va testlar."
        actions={
          <>
            <Button icon={<Download size={18} aria-hidden="true" />}>Eksport</Button>
            <Button tone="primary" icon={<Plus size={18} aria-hidden="true" />}>
              Yangi yaratish
            </Button>
          </>
        }
      />

      <StatStrip
        items={[
          { key: 'avg', label: 'Sinf o‘rtachasi', value: '78%' },
          { key: 'tasks', label: 'Topshiriqlar', value: 8 },
          { key: 'attn', label: 'E’tibor kerak', value: 3, tone: 'danger' },
          { key: 'done', label: 'Topshirilgan', value: 7, unit: '/ 8' },
        ]}
      />

      <div className="ua-toolbar">
        <SearchBox value={query} onChange={setQuery} placeholder="Sarlavha yoki mavzu bo‘yicha qidiring" clearLabel="Tozalash" />
        <Segmented
          label="Turi"
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: 'Hammasi', count: 24 },
            { value: 'lessons', label: 'Darslar', count: 8 },
            { value: 'resources', label: 'Materiallar', count: 7 },
          ]}
        />
        <Select aria-label="Sinf" defaultValue="">
          <option value="">Barcha sinflar</option>
          <option>7-sinf</option>
        </Select>
      </div>

      <div className="ua-split">
        <div className="ua-stack">
          <section className="ua-card ua-in" aria-labelledby="k-list">
            <div className="ua-card-head">
              <div>
                <h2 id="k-list" className="ua-card-title">
                  Ro‘yxat
                </h2>
                <p className="ua-card-sub">Qatorlar chiziqsiz, bo‘shliq bilan ajraladi</p>
              </div>
              <Link href="#" className="ua-card-link">
                Barchasi <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
            <div className="ua-list">
              {ROWS.map((row) => {
                const Icon = ICON[row.kind]
                return (
                  <div key={row.id} className="ua-row" style={{ gridTemplateColumns: 'minmax(0,1fr) auto auto' }}>
                    <div className="ua-row-main">
                      <Plate kind={row.kind}>
                        <Icon size={20} />
                      </Plate>
                      <div className="ua-row-text">
                        <a href="#" className="ua-row-link ua-row-title">
                          {row.title}
                        </a>
                        <span className="ua-row-sub">
                          {row.type} · {row.grade} · {row.when}
                        </span>
                      </div>
                    </div>
                    <Pill tone={row.status === 'Qoralama' ? undefined : 'ok'}>{row.status}</Pill>
                    <Menu
                      trigger={
                        <button type="button" className="ua-icon" aria-label="Boshqa amallar">
                          <MoreHorizontal size={18} aria-hidden="true" />
                        </button>
                      }
                    >
                      <MenuItem icon={<Pencil size={16} aria-hidden="true" />}>Tahrirlash</MenuItem>
                      <MenuItem icon={<Star size={16} aria-hidden="true" />}>Sevimlilarga</MenuItem>
                      <MenuGap />
                      <MenuItem
                        tone="danger"
                        icon={<Trash2 size={16} aria-hidden="true" />}
                        onSelect={() => {
                          void confirm({
                            title: 'Dars rejasini o‘chirasizmi?',
                            body: '“Kasrlarni taqqoslash” butunlay o‘chiriladi.',
                            confirmLabel: 'O‘chirish',
                            cancelLabel: 'Bekor qilish',
                          })
                        }}
                      >
                        O‘chirish
                      </MenuItem>
                    </Menu>
                  </div>
                )
              })}
            </div>
          </section>

          <section className="ua-card ua-in" aria-labelledby="k-form">
            <div className="ua-card-head">
              <h2 id="k-form" className="ua-card-title">
                Maydonlar
              </h2>
              <SaveState status="saved" labels={{ saving: 'Saqlanmoqda…', saved: 'Saqlandi', failed: 'Saqlanmadi' }} />
            </div>
            <div className="ua-form">
              <div className="ua-form-grid" data-cols="2">
                <Field label="Fan">
                  <Select defaultValue="Matematika">
                    <option>Matematika</option>
                    <option>Fizika</option>
                  </Select>
                </Field>
                <Field label="Mavzu" hint="Masalan: Kasrlarni taqqoslash">
                  <Input placeholder="Mavzuni yozing" />
                </Field>
                <Field label="Davomiylik" error="Kamida 10 daqiqa bo‘lsin">
                  <Input defaultValue="5" inputMode="numeric" />
                </Field>
                <Field label="Sinf" optional="ixtiyoriy">
                  <Select defaultValue="">
                    <option value="">Tanlanmagan</option>
                  </Select>
                </Field>
                <Field label="Qo‘shimcha ma’lumot" className="ua-span-all">
                  <Textarea placeholder="Jihozlar, ehtiyojlar…" />
                </Field>
              </div>
              <div className="ua-form-actions">
                <Button tone="ghost">Bekor qilish</Button>
                <Button tone="primary">Saqlash</Button>
              </div>
            </div>
          </section>

          <section className="ua-card ua-in" aria-labelledby="k-table">
            <div className="ua-card-head">
              <h2 id="k-table" className="ua-card-title">
                So‘nggi natijalar
              </h2>
            </div>
            <TableWrap label="So‘nggi natijalar">
              <table className="ua-table">
                <thead>
                  <tr>
                    <th>Topshiriq</th>
                    <th>Sana</th>
                    <th className="ua-num">Natija</th>
                    <th className="ua-num">Sinf o‘rtachasi</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    ['Kasrlar', '27-avgust', '72%', '68%'],
                    ['Tenglamalar', '20-avgust', '48%', '62%'],
                    ['Grafiklar', '13-avgust', '61%', '63%'],
                  ].map(([a, b, c, d]) => (
                    <tr key={a}>
                      <td>{a}</td>
                      <td>{b}</td>
                      <td className="ua-num">{c}</td>
                      <td className="ua-num">{d}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableWrap>
          </section>
        </div>

        <div className="ua-stack">
          <section className="ua-dark ua-in">
            <p className="uy-eyebrow">Keyingi dars</p>
            <h2 style={{ fontSize: '2rem', marginTop: 10 }}>09:00 – 09:45</h2>
            <p style={{ marginTop: 6 }}>9-A • Algebra · Kvadrat tenglamalar</p>
            <div style={{ display: 'grid', gap: 10, marginTop: 22 }}>
              <Link href="#" className="ua-next-btn">
                <Users size={18} aria-hidden="true" /> Sinfni ochish
              </Link>
              <Link href="#" className="ua-next-btn" data-tone="quiet">
                <FileText size={18} aria-hidden="true" /> Darsni tayyorlash
              </Link>
            </div>
          </section>

          <section className="ua-card ua-in" aria-labelledby="k-bits">
            <div className="ua-card-head">
              <h2 id="k-bits" className="ua-card-title">
                Kichik bo‘laklar
              </h2>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <Pill>Qoralama</Pill>
              <Pill tone="ok" icon={<Check size={14} aria-hidden="true" />}>
                Tayyor
              </Pill>
              <Pill tone="warn">E’tibor</Pill>
              <Pill tone="danger">Kelmagan</Pill>
              <Pill tone="accent">Keyingi dars</Pill>
              <Pill tone="plum">Test</Pill>
            </div>
            <div style={{ display: 'flex', gap: 10, marginTop: 16, alignItems: 'center' }}>
              <Initials name="Sardor Abrorov" />
              <Initials name="Dilnoza Nurmatova" tone="danger" />
              <Initials name="Kamron Yusupov" size="sm" />
              <Plate kind="class">9A</Plate>
              <Plate kind="quiz" size="sm">
                <ClipboardCheck size={18} />
              </Plate>
            </div>
            <div style={{ marginTop: 18 }}>
              <Progress value={50} label="6 / 12 mavzu" />
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 18, fontSize: 15 }}>
              <UaSwitch checked={on} onCheckedChange={setOn} aria-label="Haftalik xulosa" />
              Haftalik xulosa
            </label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 18 }}>
              <UaPopover
                label="Sana"
                trigger={
                  <Button icon={<CalendarDays size={18} aria-hidden="true" />} size="sm">
                    10-sentabr
                  </Button>
                }
              >
                <p style={{ fontSize: 14.5 }}>Popover ichidagi panel.</p>
              </UaPopover>
              <Button size="sm" onClick={() => setDialog(true)}>
                Dialog
              </Button>
              <LinkButton href="#" tone="text">
                Havola tugma
              </LinkButton>
            </div>
          </section>

          <Note tone="accent" icon={<Info size={18} aria-hidden="true" />}>
            <b>Maslahat.</b> Amaliy misollarga ko‘proq vaqt ajrating.
          </Note>

          <section className="ua-card ua-in">
            <Empty title="Hali hech narsa yo‘q" body="Birinchi dars rejangizni yarating — u shu yerda paydo bo‘ladi." />
          </section>
          <section className="ua-card ua-in">
            <Problem title="Ro‘yxatni yuklab bo‘lmadi" retryLabel="Qayta urinish" onRetry={() => undefined} />
          </section>
          <section className="ua-card ua-in">
            <LoadingRows rows={3} label="Yuklanmoqda" />
          </section>
        </div>
      </div>

      <UaDialog
        open={dialog}
        onOpenChange={setDialog}
        title="Yangi sinf"
        description="Sinf nomi va fanini kiriting."
        closeLabel="Yopish"
        footer={
          <>
            <Button onClick={() => setDialog(false)}>Bekor qilish</Button>
            <Button tone="primary">Yaratish</Button>
          </>
        }
      >
        <div className="ua-form">
          <div className="ua-form-grid">
            <Field label="Sinf nomi">
              <Input placeholder="9-A" />
            </Field>
            <Field label="Fan">
              <Input placeholder="Algebra" />
            </Field>
          </div>
        </div>
      </UaDialog>

      <ActionDock label="Sahifa amallari">
        <Button>Orqaga</Button>
        <Button tone="primary">Saqlash</Button>
      </ActionDock>
    </div>
  )
}
