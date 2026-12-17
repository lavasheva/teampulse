import { useEffect, useRef, useState, type FormEvent } from 'react'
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
    action: 'Купить за 990 ₽',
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

export function Plans({ account }: { account: string }) {
  const storageKey = `teampulse.activePlan:${account}`
  const dialog = useRef<HTMLDialogElement>(null)
  const [activePlan, setActivePlan] = useState(() => readActivePlan(storageKey))
  const [plan, setPlan] = useState<Plan | null>(null)
  const [participants, setParticipants] = useState('20')
  const [notice, setNotice] = useState<Notice | null>(null)

  useEffect(() => {
    if (plan && dialog.current && !dialog.current.open) dialog.current.showModal()
  }, [plan])

  useEffect(() => {
    if (!notice) return
    const timeout = window.setTimeout(() => setNotice(null), 5000)
    return () => window.clearTimeout(timeout)
  }, [notice])

  useEffect(() => {
    function syncActivePlan(event: StorageEvent) {
      if (event.key === storageKey || event.key === null) setActivePlan(readActivePlan(storageKey))
    }
    window.addEventListener('storage', syncActivePlan)
    return () => window.removeEventListener('storage', syncActivePlan)
  }, [storageKey])

  const seats = Number(participants)
  const validSeats = Number.isSafeInteger(seats) && seats > 0 && Number.isSafeInteger(seats * 300)
  const estimate = validSeats ? `${roubles.format(seats * 100)}–${roubles.format(seats * 300)} ₽` : ''

  function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!plan || (plan.id === 'organization' && !validSeats)) return

    if (plan.id === 'university') {
      setNotice({ tone: 'info', message: 'Демо-запрос условий для вуза подготовлен.' })
    } else {
      setActivePlan(plan.id)
      try {
        window.localStorage.setItem(storageKey, plan.id)
        setNotice({ tone: 'success', message: `Тариф «${plan.name}» активирован` })
      } catch {
        setNotice({ tone: 'warning', message: `Тариф «${plan.name}» выбран для текущего просмотра. Браузер не сохранил настройку.` })
      }
    }
    dialog.current?.close()
  }

  return <>
    <PageHeader title="Тарифы" description="Выберите тариф для учебных проектов TeamPulse." />
    <div className="grid grid-cols-1 items-stretch gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {plans.map(item => <Card key={item.id} aria-labelledby={`plan-${item.id}`}
        className={`flex min-w-0 flex-col gap-4 p-5 ${item.id === activePlan ? 'border-brand' : ''}`}>
        <div>
          <h2 id={`plan-${item.id}`}>{item.name}</h2>
          <p className="mt-2 text-sm text-muted xl:min-h-15">{item.description}</p>
        </div>
        <div>
          <p className={`min-h-9 font-bold ${item.id === 'university' ? 'text-xl leading-9' : 'text-[28px] leading-tight'}`}>{item.price}</p>
          <p className="mt-1 text-xs text-muted">{item.unit}</p>
        </div>
        <ul className="mb-1 list-disc space-y-2 border-t border-line pt-4 pl-5 text-sm marker:text-brand">
          {item.features.map(feature => <li key={feature}>{feature}</li>)}
        </ul>
        <Button variant={item.id === 'teacher' && item.id !== activePlan ? 'primary' : 'outline'}
          className="mt-auto w-full text-center disabled:cursor-default" disabled={item.id === activePlan}
          onClick={() => { setNotice(null); setPlan(item) }}>{item.id === activePlan ? 'Активен' : item.action}</Button>
      </Card>)}
    </div>
    <div className={notice ? `fixed right-4 bottom-4 z-50 flex w-[calc(100%-2rem)] max-w-sm items-center gap-3 rounded-xl border px-4 py-3 shadow-lg ${noticeColors[notice.tone]}` : undefined}>
      <div role="status" className="min-w-0 flex-1 text-sm font-medium">{notice?.message}</div>
      {notice && <button type="button" aria-label="Закрыть уведомление" onClick={() => setNotice(null)}
        className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-xl leading-none hover:bg-black/5">×</button>}
    </div>

    <dialog ref={dialog} className="project-dialog" aria-labelledby="plan-dialog-title" onClose={() => setPlan(null)}>
      {plan && <form onSubmit={confirm} className="space-y-4">
        <div>
          <h2 id="plan-dialog-title">{plan.name}</h2>
          <p className="mt-1 text-sm text-muted">Демонстрационное оформление</p>
        </div>
        {plan.id === 'organization' ? <div className="space-y-2">
          <label htmlFor="plan-participants" className="block font-medium">Активных участников в месяц</label>
          <input id="plan-participants" type="number" min="1" step="1" required value={participants}
            onChange={event => setParticipants(event.target.value)} className="w-full" />
          {estimate && <p className="text-sm" aria-live="polite">Ориентир на месяц: <strong>{estimate}</strong></p>}
        </div> : <p className="text-sm">{plan.price} · {plan.unit}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" onClick={() => dialog.current?.close()}>Отмена</Button>
          <Button type="submit" disabled={plan.id === 'organization' && !validSeats}>
            {plan.id === 'university' ? 'Подтвердить демо-запрос' : 'Подтвердить выбор'}
          </Button>
        </div>
      </form>}
    </dialog>
  </>
}
