import { SchoolDashboard } from '@/components/school-ops/dashboard'

export const dynamic = 'force-dynamic'

export default function Page() {
  const mapsApiKey =
    process.env.VITE_GOOGLE_MAPS_API_KEY ||
    process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ||
    ''

  return <SchoolDashboard mapsApiKey={mapsApiKey} />
}
