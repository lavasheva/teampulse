import 'reflect-metadata'
import type { INestApplication } from '@nestjs/common'
import { Test } from '@nestjs/testing'
import { randomUUID } from 'node:crypto'
import request from 'supertest'
import { AppModule } from '../src/app.module'
import { PrismaService } from '../src/prisma.service'
import { configureApp } from '../src/setup'
import { csrfToken, hash, token } from '../src/auth/security'

describe('demo billing API', () => {
  const origin = 'http://localhost:5173'
  const originalOrigin = process.env.WEB_ORIGIN
  const accounts: { id: string; value: string }[] = []
  let app: INestApplication, prisma: PrismaService
  const api = () => request(app.getHttpServer())
  const headers = (index = 0) => {
    const { value } = accounts[index]
    return { Cookie: `tp_session=${value}`, Origin: origin, 'X-CSRF-Token': csrfToken(value) }
  }
  beforeAll(async () => {
    if (!new URL(process.env.DATABASE_URL!).pathname.endsWith('_test')) throw new Error('Test database required')
    process.env.WEB_ORIGIN = origin
    const module = await Test.createTestingModule({ imports: [AppModule] }).compile()
    app = module.createNestApplication(); configureApp(app); await app.init()
    prisma = app.get(PrismaService)
    for (const name of ['billing-teacher', 'billing-other']) {
      const user = await prisma.user.create({ data: { githubId: randomUUID(), githubLogin: name } })
      const value = token()
      accounts.push({ id: user.id, value })
      await prisma.session.create({ data: { userId: user.id, tokenHash: hash(value), expiresAt: new Date(Date.now() + 3600000) } })
    }
  })
  afterAll(async () => {
    if (prisma && accounts.length) await prisma.user.deleteMany({ where: { id: { in: accounts.map(account => account.id) } } })
    if (app) await app.close()
    if (originalOrigin === undefined) delete process.env.WEB_ORIGIN
    else process.env.WEB_ORIGIN = originalOrigin
  })

  it('requires a session and protects mutations with CSRF', async () => {
    await api().get('/api/billing').expect(401)
    await api().put('/api/billing/selection').send({ planId: 'teacher' }).expect(401)
    await api().put('/api/billing/university-request').set({ ...headers(), 'X-CSRF-Token': '' }).expect(403)
  })

  it('validates input and saves only the current account’s selection and server estimate', async () => {
    const select = (input: unknown) => api().put('/api/billing/selection').set(headers()).send(input as object)
    const read = (index = 0) => api().get('/api/billing').set(headers(index)).expect(200)
    expect((await read()).body).toMatchObject({ mode: 'demo', selectedPlanId: 'free', participants: null, monthlyEstimate: null })
    await select({ planId: 'teacher' }).expect(200)
    expect((await read()).body.selectedPlanId).toBe('teacher')
    for (const bad of [0, -1, 1.5, '20', 1_000_001, null]) await select({ planId: 'organization', participants: bad }).expect(400)
    await select({ planId: 'organization' }).expect(400)
    await select({ planId: 'university' }).expect(400)
    await select({ planId: 'teacher', userId: accounts[1].id }).expect(400)
    await select({ planId: 'organization', participants: 25 }).expect(200)
    expect((await read()).body).toMatchObject({ selectedPlanId: 'organization', participants: 25,
      monthlyEstimate: { min: 2500, max: 7500, currency: 'RUB' } })
    expect((await read(1)).body).toMatchObject({ selectedPlanId: 'free', participants: null, universityRequestedAt: null })
    await select({ planId: 'free' }).expect(200)
    expect((await read()).body).toMatchObject({ selectedPlanId: 'free', participants: null, monthlyEstimate: null })
  })

  it('records a university demo request once without changing selection', async () => {
    await api().put('/api/billing/selection').set(headers()).send({ planId: 'teacher' }).expect(200)
    const put = () => api().put('/api/billing/university-request').set(headers()).expect(200)
    const first = (await put()).body, second = (await put()).body
    expect(first).toMatchObject({ mode: 'demo', selectedPlanId: 'teacher', universityRequestedAt: expect.any(String) })
    expect(second.universityRequestedAt).toBe(first.universityRequestedAt)
    expect((await api().get('/api/billing').set(headers(1)).expect(200)).body.universityRequestedAt).toBeNull()
  })
})
