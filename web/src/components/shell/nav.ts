import { Boxes, Coins, Filter, Inbox, LayoutList, MessageCircle, Network, Scale, Sunrise } from 'lucide-react'

export const NAV = [
  {
    label: 'Intelligence',
    items: [
      { to: 'brief', label: 'Morning brief', icon: Sunrise },
      { to: 'verdicts', label: 'Verdicts', icon: Scale },
      { to: 'top10', label: 'Top 10', icon: LayoutList },
      { to: 'jarvis', label: 'Jarvis', icon: MessageCircle },
    ],
  },
  {
    label: 'Workspace',
    items: [
      { to: 'outreach', label: 'Outreach', icon: Inbox },
      { to: 'pipeline', label: 'Pipeline', icon: Filter },
    ],
  },
  {
    label: 'System',
    items: [
      { to: 'gateway', label: 'Model gateway', icon: Network },
      { to: 'architecture', label: 'Architecture', icon: Boxes },
      { to: 'costs', label: 'Costs', icon: Coins },
    ],
  },
] as const

export const TITLE: Record<string, string> = Object.fromEntries(NAV.flatMap((g) => g.items.map((i) => [i.to, i.label])))
