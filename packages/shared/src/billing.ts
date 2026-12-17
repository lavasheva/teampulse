export type BillingPlanId = 'free' | 'teacher' | 'organization' | 'university'
export type SelectableBillingPlanId = Exclude<BillingPlanId, 'university'>

export type BillingSelectionInput =
  | { planId: 'free' | 'teacher' }
  | { planId: 'organization'; participants: number }

export interface MonthlyEstimate {
  min: number
  max: number
  currency: 'RUB'
}

export interface BillingState {
  mode: 'demo'
  prices: {
    teacherPerMonth: number
    organizationPerParticipant: MonthlyEstimate
    maxParticipants: number
  }
  selectedPlanId: SelectableBillingPlanId
  participants: number | null
  monthlyEstimate: MonthlyEstimate | null
  universityRequestedAt: string | null
}
