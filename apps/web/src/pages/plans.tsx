import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { BillingSelectionInput, BillingState, MonthlyEstimate } from '@teampulse/shared'
import { Button, Card, PageHeader } from '../components/ui'

const plans = [
  {
    id: 'free', name: 'Бесплатный', price: '0 ₽', unit: 'без оплаты',
    description: 'Для знакомства с TeamPulse на одном учебном проекте.',
    features: ['1 проект', 'До 3 команд', 'Еженедельные сводки'],
    action: 'Перейти на бесплатный',
  },
  {
    id: 'teacher', name: 'Преподаватель', price: '990 ₽', unit: 'в месяц',
    description: 'Для преподавателя или наставника, который ведёт несколько проектов.',
    features: ['До 5 проектов', 'Любое число команд', 'Доступ для одного руководителя'],
    action: 'Выбрать тариф',
  },
  {
    id: 'organization', name: 'Организация', price: '100–300 ₽', unit: 'за активного участника в месяц',
    description: 'Для кафедр, онлайн-школ и программ стажировок.',
    features: ['Любое число проектов и команд', 'Несколько руководителей', 'Общая статистика организации'],
    action: 'Рассчитать стоимость',
  },
  {
    id: 'university', name: 'Вуз', price: 'По договорённости', unit: 'годовая лицензия',
    description: 'Для внедрения TeamPulse на уровне университета.',
    features: ['Годовой доступ', 'Вход через вузовский аккаунт', 'Помощь с внедрением'],
    action: 'Запросить условия',
  },
] as const

type Plan = typeof plans[number]
type ActivePlanId = Exclude<Plan['id'], 'university'>
type Notice = { message: string; tone: 'success' | 'warning' | 'info' }
const roubles = new Intl.NumberFormat('ru-RU')
const noticeColors: Record<Notice['tone'], string> = {
  success: 'border-emerald-300 bg-emerald-50 text-emerald-900',
  warning: 'border-amber-300 bg-amber-50 text-amber-950',
  info: 'border-line bg-white text-ink',
}

function readActivePlan(key: string): ActivePlanId {
  try {
    const stored = window.localStorage.getItem(key)
    if (stored === 'teacher' || stored === 'organization') return stored
  } catch {
    // The free tier is also the fallback when browser storage is unavailable.
  }
  return 'free'
}

type LiveBilling = { state: BillingState; save: (input: BillingSelectionInput | { planId: 'university' }) => Promise<void> }
const range = ({ min, max }: MonthlyEstimate) => `${roubles.format(min)}–${roubles.format(max)} ₽`

export function Plans({ account, live }: { account: string; live?: LiveBilling }) {
  const storageKey = live ? null : `teampulse.activePlan:${account}`
  const dialog = useRef<HTMLDialogElement>(null)
  const [demoPlan, setDemoPlan] = useState(() => storageKey ? readActivePlan(storageKey) : 'free')
  const activePlan = live?.state.selectedPlanId ?? demoPlan
  const [plan, setPlan] = useState<Plan | null>(null)
  const [participants, setParticipants] = useState('20')
  const [notice, setNotice] = useState<Notice | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (plan && dialog.current && !dialog.current.open) dialog.current.showModal()
  }, [plan])

  useEffect(() => {
    if (!notice) return
    const timeout = window.setTimeout(() => setNotice(null), 5000)
    return () => window.clearTimeout(timeout)
  }, [notice])

  useEffect(() => {
    if (!storageKey) return
    const key = storageKey
    function syncActivePlan(event: StorageEvent) {
      if (event.key === key || event.key === null) setDemoPlan(readActivePlan(key))
    }
    window.addEventListener('storage', syncActivePlan)
    return () => window.removeEventListener('storage', syncActivePlan)
  }, [storageKey])

  const prices = live?.state.prices ?? {
    teacherPerMonth: 990, organizationPerParticipant: { min: 100, max: 300, currency: 'RUB' as const }, maxParticipants: 1_000_000,
  }
  const seats = Number(participants)
  const validSeats = Number.isSafeInteger(seats) && seats > 0 && seats <= prices.maxParticipants
  const perParticipant = prices.organizationPerParticipant
  const estimate = validSeats ? range({ ...perParticipant, min: seats * perParticipant.min, max: seats * perParticipant.max }) : ''
  const price = (item: Plan) => item.id === 'teacher' ? `${roubles.format(prices.teacherPerMonth)} ₽`
    : item.id === 'organization' ? range(perParticipant) : item.price

  async function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving || !plan || (plan.id === 'organization' && !validSeats)) return
    setError(null)

    if (live) {
      setSaving(true)
      try {
        await live.save(plan.id === 'organization' ? { planId: plan.id, participants: seats } : { planId: plan.id })
        setNotice(plan.id === 'university'
          ? { tone: 'info', message: 'Демо-запрос сохранён. Уведомления не отправлялись.' }
          : { tone: 'success', message: `Выбор тарифа «${plan.name}» сохранён.` })
        dialog.current?.close()
      } catch (problem) {
        setError(problem instanceof Error ? problem.message : 'Не удалось сохранить выбор. Попробуйте ещё раз.')
      } finally { setSaving(false) }
      return
    }

    if (plan.id === 'university') {
      setNotice({ tone: 'info', message: 'Демо-запрос условий для вуза подготовлен.' })
    } else {
      setDemoPlan(plan.id)
      try {
        if (storageKey) window.localStorage.setItem(storageKey, plan.id)
        setNotice({ tone: 'success', message: `Выбран демо-тариф «${plan.name}».` })
      } catch {
        setNotice({ tone: 'warning', message: `Тариф «${plan.name}» выбран для текущего просмотра. Браузер не сохранил настройку.` })
      }
    }
    dialog.current?.close()
  }

  return <>
    <PageHeader title="Тарифы" description="Выбор тарифа работает в демонстрационном режиме. Оплата не списывается, доступ к проектам не меняется." />
    {live?.state.monthlyEstimate && <p className="mb-4 text-sm">
      Сохранённый расчёт: {roubles.format(live.state.participants ?? 0)} участников, {range(live.state.monthlyEstimate)} в месяц.
    </p>}
    <div className="grid grid-cols-1 items-stretch gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {plans.map(item => <Card key={item.id} aria-labelledby={`plan-${item.id}`}
        className={`flex min-w-0 flex-col gap-4 p-5 ${item.id === activePlan ? 'border-brand' : ''}`}>
        <div>
          <h2 id={`plan-${item.id}`}>{item.name}</h2>
          <p className="mt-2 text-sm text-muted xl:min-h-15">{item.description}</p>
        </div>
        <div>
          <p className={`min-h-9 font-bold ${item.id === 'university' ? 'text-xl leading-9' : 'text-[28px] leading-tight'}`}>{price(item)}</p>
          <p className="mt-1 text-xs text-muted">{item.unit}</p>
        </div>
        <ul className="mb-1 list-disc space-y-2 border-t border-line pt-4 pl-5 text-sm marker:text-brand">
          {item.features.map(feature => <li key={feature}>{feature}</li>)}
        </ul>
        <Button variant={item.id === 'teacher' && item.id !== activePlan ? 'primary' : 'outline'}
          className="mt-auto w-full text-center disabled:cursor-default"
          disabled={(item.id === activePlan && !(live && item.id === 'organization')) || (item.id === 'university' && Boolean(live?.state.universityRequestedAt))}
          onClick={() => { setNotice(null); setError(null); setParticipants(String(live?.state.participants ?? 20)); setPlan(item) }}>
          {item.id === activePlan ? live && item.id === 'organization' ? 'Изменить расчёт' : 'Выбран'
            : item.id === 'university' && live?.state.universityRequestedAt ? 'Демо-запрос сохранён' : item.action}</Button>
      </Card>)}
    </div>
    <div className={notice ? `fixed right-4 bottom-4 z-50 flex w-[calc(100%-2rem)] max-w-sm items-center gap-3 rounded-xl border px-4 py-3 shadow-lg ${noticeColors[notice.tone]}` : undefined}>
      <div role="status" className="min-w-0 flex-1 text-sm font-medium">{notice?.message}</div>
      {notice && <button type="button" aria-label="Закрыть уведомление" onClick={() => setNotice(null)}
        className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-xl leading-none hover:bg-black/5">×</button>}
    </div>

    <dialog ref={dialog} className="project-dialog" aria-labelledby="plan-dialog-title" onClose={() => setPlan(null)}
      onCancel={event => { if (saving) event.preventDefault() }}>
      {plan && <form onSubmit={confirm} className="space-y-4">
        <div>
          <h2 id="plan-dialog-title">{plan.name}</h2>
          <p className="mt-1 text-sm text-muted">Демонстрационное оформление</p>
        </div>
        {plan.id === 'organization' ? <div className="space-y-2">
          <label htmlFor="plan-participants" className="block font-medium">Активных участников в месяц</label>
          <input id="plan-participants" type="number" min="1" max={prices.maxParticipants} step="1" required disabled={saving} value={participants}
            onChange={event => setParticipants(event.target.value)} className="w-full" />
          {estimate && <p className="text-sm" aria-live="polite">Ориентир на месяц: <strong>{estimate}</strong></p>}
        </div> : <p className="text-sm">{price(plan)} · {plan.unit}</p>}
        {error && <p role="alert" className="text-sm">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" disabled={saving} onClick={() => dialog.current?.close()}>Отмена</Button>
          <Button type="submit" disabled={saving || (plan.id === 'organization' && !validSeats)}>
            {saving ? 'Сохраняем…' : plan.id === 'university' ? 'Подтвердить демо-запрос' : 'Подтвердить выбор'}
          </Button>
        </div>
      </form>}
    </dialog>
  </>
}
