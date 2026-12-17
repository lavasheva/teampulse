import { BadRequestException, Body, Controller, Get, Put, Req } from '@nestjs/common'
import { z } from 'zod'
import type { BillingSelectionInput, BillingState } from '@teampulse/shared'
import type { AuthRequest } from '../auth/security'
import { PrismaService } from '../prisma.service'

const prices: BillingState['prices'] = {
  teacherPerMonth: 990,
  organizationPerParticipant: { min: 100, max: 300, currency: 'RUB' },
  maxParticipants: 1_000_000,
}
const selectionSchema = z.discriminatedUnion('planId', [
  z.strictObject({ planId: z.literal('free') }),
  z.strictObject({ planId: z.literal('teacher') }),
  z.strictObject({ planId: z.literal('organization'), participants: z.number().int().min(1).max(prices.maxParticipants) }),
])

function state(row: { planId: BillingState['selectedPlanId']; participants: number | null; universityRequestedAt: Date | null } | null): BillingState {
  const participants = row?.participants ?? null
  const { min, max, currency } = prices.organizationPerParticipant
  return {
    mode: 'demo',
    prices,
    selectedPlanId: row?.planId ?? 'free',
    participants,
    monthlyEstimate: participants === null ? null : { min: min * participants, max: max * participants, currency },
    universityRequestedAt: row?.universityRequestedAt?.toISOString() ?? null,
  }
}

@Controller('billing')
export class BillingController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async get(@Req() req: AuthRequest) {
    return state(await this.prisma.billingPreference.findUnique({ where: { userId: req.user.id } }))
  }

  @Put('selection')
  async selectPlan(@Req() req: AuthRequest, @Body() input: unknown) {
    const parsed = selectionSchema.safeParse(input)
    if (!parsed.success) throw new BadRequestException('Выберите тариф и укажите допустимое число участников.')
    const selection: BillingSelectionInput = parsed.data
    const userId = req.user.id
    const data = { planId: selection.planId, participants: selection.planId === 'organization' ? selection.participants : null }
    return state(await this.prisma.billingPreference.upsert({ where: { userId }, create: { userId, ...data }, update: data }))
  }

  @Put('university-request')
  async requestUniversity(@Req() req: AuthRequest) {
    const userId = req.user.id
    // Keep at most one demo request per account; this does not contact a third party.
    await this.prisma.billingPreference.createMany({ data: [{ userId }], skipDuplicates: true })
    await this.prisma.billingPreference.updateMany({ where: { userId, universityRequestedAt: null },
      data: { universityRequestedAt: new Date() } })
    return this.get(req)
  }
}
