import { Banknote, CalendarClock, Landmark, Layers, Mail, MapPin, Newspaper, TriangleAlert, User, Waypoints, type LucideIcon } from 'lucide-react'
import type { Kind } from '../../lib/universe'

/** One line icon per entity category; shapes and labels carry the category too, never colour alone. */
export const KIND_ICON: Record<Kind, LucideIcon> = {
  startup: Waypoints, founder: User, sector: Layers, city: MapPin, investor: Landmark,
  funding: Banknote, risk: TriangleAlert, outreach: Mail, meeting: CalendarClock, news: Newspaper,
}
