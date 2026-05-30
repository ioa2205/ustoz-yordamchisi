import { describe, it, expect, vi } from 'vitest'
import { ContactService } from '../../src/modules/contact/contact.service.js'
import { BusinessException } from '../../src/common/exceptions/business.exception.js'

function makeService() {
  const prisma = {
    contactMessage: {
      create: vi.fn().mockResolvedValue({
        id: 1,
        name: 'Aziza',
        email: 'aziza@school.uz',
        subject: 'Question',
        body: 'Hello there, I have a question.',
      }),
      findMany: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
    },
  }
  const env = {
    get: vi.fn((key: string) => (key === 'SALES_INBOX_EMAIL' ? 'sales@x.uz' : undefined)),
  }
  const email = { enqueue: vi.fn().mockResolvedValue('job-1') }
  const turnstile = { verify: vi.fn().mockResolvedValue(true) }
  const service = new ContactService(
    prisma as never,
    env as never,
    email as never,
    turnstile as never,
  )
  return { service, prisma, env, email, turnstile }
}

describe('ContactService.submit', () => {
  it('persists the message (message → body) and notifies the sales inbox', async () => {
    const { service, prisma, email } = makeService()

    const result = await service.submit(
      { name: 'Aziza', email: 'aziza@school.uz', subject: 'Question', message: 'Hello there, I have a question.' },
      'turnstile-token',
      '1.2.3.4',
    )

    expect(prisma.contactMessage.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ body: 'Hello there, I have a question.', subject: 'Question' }),
      }),
    )
    expect(email.enqueue).toHaveBeenCalledWith(
      expect.objectContaining({ template: 'contact-message', to: 'sales@x.uz', userId: 'system' }),
    )
    expect(result).toEqual({ id: 1 })
  })

  it('rejects with TURNSTILE_FAILED and never persists when verification fails', async () => {
    const { service, prisma, email, turnstile } = makeService()
    turnstile.verify.mockResolvedValue(false)

    await expect(
      service.submit({ name: 'Bot', email: 'bot@x.uz', message: 'spam spam spam' }, undefined, '9.9.9.9'),
    ).rejects.toMatchObject({ code: 'TURNSTILE_FAILED', constructor: BusinessException })

    expect(prisma.contactMessage.create).not.toHaveBeenCalled()
    expect(email.enqueue).not.toHaveBeenCalled()
  })
})

describe('ContactService.list', () => {
  it('maps columns (body → message, isRead → read) and emits a cursor when more remain', async () => {
    const { service, prisma } = makeService()
    const at = new Date('2026-05-30T10:00:00.000Z')
    prisma.contactMessage.findMany.mockResolvedValue([
      { id: 5, name: 'A', email: 'a@b.uz', subject: 'Hi', body: 'msg5', isRead: false, createdAt: at },
      { id: 4, name: 'B', email: 'b@b.uz', subject: null, body: 'msg4', isRead: true, createdAt: at },
    ])

    const res = await service.list({ limit: 1 })

    expect(res.data).toHaveLength(1)
    expect(res.data[0]).toMatchObject({ id: 5, message: 'msg5', read: false, subject: 'Hi' })
    expect(typeof res.pageInfo.nextCursor).toBe('string')
  })
})

describe('ContactService.markRead', () => {
  it('marks a message read by numeric id', async () => {
    const { service, prisma } = makeService()
    prisma.contactMessage.findUnique.mockResolvedValue({ id: 7 })
    prisma.contactMessage.update.mockResolvedValue({
      id: 7,
      name: 'A',
      email: 'a@b.uz',
      subject: null,
      body: 'x',
      isRead: true,
      createdAt: new Date('2026-05-30T10:00:00.000Z'),
    })

    const res = await service.markRead('7')

    expect(prisma.contactMessage.update).toHaveBeenCalledWith({ where: { id: 7 }, data: { isRead: true } })
    expect(res.read).toBe(true)
  })

  it('404s on a non-numeric id', async () => {
    const { service } = makeService()
    await expect(service.markRead('not-a-number')).rejects.toBeInstanceOf(BusinessException)
  })
})
