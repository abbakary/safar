'use client'

import { useMemo } from 'react'
import {
  AlertTriangle, ArrowRight, ArrowUpRight, Bus, CheckCircle2, ChevronRight,
  ClipboardCheck, DollarSign, FileCheck2, Fuel, Gauge, Package, Radio,
  Route as RouteIcon, ShieldAlert, ShieldCheck, TrendingUp, Users, Wrench,
} from 'lucide-react'
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell,
  ResponsiveContainer, Tooltip as ChartTooltip, XAxis, YAxis,
} from 'recharts'
import { toast } from 'sonner'
import { FleetGpsMap } from '@/components/school-ops/fleet-gps-map'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { TODAY_ISO } from '@/lib/school-ops/seed-data'
import { daysUntil, formatTzs, useSchoolOps } from '@/lib/school-ops/store'
import type { TransportEventType } from '@/lib/school-ops/types'
import { cn } from '@/lib/utils'

interface AttentionAlert {
  id: string
  title: string
  detail: string
  badge: string
  color: 'coral' | 'gold' | 'teal'
  onClick: () => void
}

interface OverviewAnalyticsProps {
  activeBranch: string
  routeFilter: string
  busStatusFilter: string
  period: string
  onPeriodChange: (v: string) => void
  onClearFilters: () => void
  onNavigate: (page: string) => void
  onOpenBus: (vehicleId: string) => void
  onOpenStudent: (studentId: string) => void
  attentionAlerts: AttentionAlert[]
}

const STAGES: { key: TransportEventType; short: string }[] = [
  { key: 'Morning boarding', short: 'AM Boarding' },
  { key: 'Arrival at school', short: 'School Arrival' },
  { key: 'Afternoon boarding', short: 'PM Boarding' },
  { key: 'Arrival at home stop', short: 'Home Drop-off' },
]

function formatCompactTzs(value: number) {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`
  if (value >= 1_000) return `${Math.round(value / 1_000)}k`
  return String(value)
}

export function OverviewAnalytics({
  activeBranch,
  routeFilter,
  busStatusFilter,
  period,
  onPeriodChange,
  onClearFilters,
  onNavigate,
  onOpenBus,
  onOpenStudent,
  attentionAlerts,
}: OverviewAnalyticsProps) {
  const {
    vehicles,
    drivers,
    routes,
    students,
    gpsDevices,
    legalDocuments,
    expenses,
    attendanceEvents,
    inspections,
    repairs,
    inventory,
    speedEvents,
    getBusCompliance,
    getBusFinancials,
    getDriverEligibility,
  } = useSchoolOps()

  const hasActiveFilter =
    activeBranch !== 'All campuses' || routeFilter !== 'All routes' || busStatusFilter !== 'All statuses'

  const filteredBuses = useMemo(() => {
    return vehicles.filter((v) => {
      if (activeBranch !== 'All campuses' && v.branch !== activeBranch) return false
      if (routeFilter !== 'All routes' && v.assignedRouteCode !== routeFilter) return false
      if (busStatusFilter !== 'All statuses' && v.status !== busStatusFilter) return false
      return true
    })
  }, [vehicles, activeBranch, routeFilter, busStatusFilter])

  const filteredVehicleIds = useMemo(() => new Set(filteredBuses.map((v) => v.id)), [filteredBuses])

  const filteredStudents = useMemo(() => {
    return students.filter((s) => {
      if (activeBranch !== 'All campuses' && s.branch !== activeBranch) return false
      if (routeFilter !== 'All routes' && s.routeCode !== routeFilter) return false
      if (busStatusFilter !== 'All statuses' && !filteredVehicleIds.has(s.assignedVehicleId)) return false
      return true
    })
  }, [students, activeBranch, routeFilter, busStatusFilter, filteredVehicleIds])

  const filteredStudentIds = useMemo(() => new Set(filteredStudents.map((s) => s.id)), [filteredStudents])

  const filteredRoutes = useMemo(() => {
    return routes.filter((r) => {
      if (activeBranch !== 'All campuses' && r.branch !== activeBranch) return false
      if (routeFilter !== 'All routes' && r.code !== routeFilter) return false
      return true
    })
  }, [routes, activeBranch, routeFilter])

  const filteredExpenses = useMemo(() => {
    return expenses.filter((e) => filteredVehicleIds.has(e.vehicleId))
  }, [expenses, filteredVehicleIds])

  const filteredGps = useMemo(() => {
    return gpsDevices.filter((g) => filteredVehicleIds.has(g.vehicleId))
  }, [gpsDevices, filteredVehicleIds])

  const filteredLegalDocs = useMemo(() => {
    return legalDocuments.filter((d) => filteredVehicleIds.has(d.vehicleId))
  }, [legalDocuments, filteredVehicleIds])

  const filteredRepairs = useMemo(() => {
    return repairs.filter((r) => filteredVehicleIds.has(r.vehicleId))
  }, [repairs, filteredVehicleIds])

  const filteredInspections = useMemo(() => {
    return inspections.filter((i) => filteredVehicleIds.has(i.vehicleId))
  }, [inspections, filteredVehicleIds])

  // KPI computations
  const activeOnTripsCount = filteredBuses.filter(
    (v) => v.status === 'On Trip' || v.status === 'Assigned to Route' || v.status === 'Available',
  ).length
  const restrictedCount = filteredBuses.filter((v) => v.status.startsWith('Restricted')).length
  const maintenanceCount = filteredBuses.filter(
    (v) => v.status === 'Under Maintenance' || v.status === 'Out of Service' || v.criticalDefectOpen,
  ).length
  const fleetUtilizationPct = filteredBuses.length
    ? Math.round((activeOnTripsCount / filteredBuses.length) * 100)
    : 0

  const gpsConnectedCount = filteredGps.filter((g) => g.connectivity === 'Connected').length
  const gpsUnavailableCount = Math.max(0, filteredBuses.length - gpsConnectedCount)

  const todayEvents = useMemo(
    () => attendanceEvents.filter((e) => e.eventDate === TODAY_ISO && filteredStudentIds.has(e.studentId)),
    [attendanceEvents, filteredStudentIds],
  )
  const verifiedTodayCount = todayEvents.filter((e) => e.evidenceState === 'Verified').length
  const manualTodayCount = todayEvents.filter((e) => e.evidenceState === 'Manual entry').length
  const missingTodayCount = todayEvents.filter((e) => e.evidenceState === 'Missing evidence').length
  const morningArrivalVerifiedCount = todayEvents.filter(
    (e) =>
      (e.eventType === 'Morning boarding' || e.eventType === 'Arrival at school') &&
      e.evidenceState === 'Verified',
  ).length
  const expectedMorningEvents = Math.max(1, filteredStudents.length * 2)
  const studentEvidenceRate = filteredStudents.length
    ? Math.min(100, Math.round((morningArrivalVerifiedCount / expectedMorningEvents) * 100))
    : 0

  const totalSpendTzs = filteredExpenses.reduce((sum, e) => sum + e.amountTzs, 0)
  const pendingApprovalExpenses = filteredExpenses.filter((e) => e.approvalStatus === 'Pending')
  const pendingApprovalTzs = pendingApprovalExpenses.reduce((sum, e) => sum + e.amountTzs, 0)

  const busFinancialRows = useMemo(() => {
    return filteredBuses
      .map((v) => ({
        vehicle: v,
        fin: getBusFinancials(v.id),
        comp: getBusCompliance(v.id),
      }))
      .sort((a, b) => b.fin.yearTzs - a.fin.yearTzs)
  }, [filteredBuses, getBusFinancials, getBusCompliance])

  const avgKmPerLitre = useMemo(() => {
    const valid = busFinancialRows.filter((b) => b.fin.kmPerLitre > 0)
    if (valid.length === 0) return 0
    return Number((valid.reduce((s, b) => s + b.fin.kmPerLitre, 0) / valid.length).toFixed(1))
  }, [busFinancialRows])

  const legalDocsDueCount = useMemo(() => {
    return filteredLegalDocs.filter((d) => {
      const left = daysUntil(d.expiryDate)
      return (
        d.verificationStatus === 'Expired' ||
        d.verificationStatus === 'Pending Verification' ||
        (left !== null && left <= 30)
      )
    }).length
  }, [filteredLegalDocs])

  const verifiedLegalCount = filteredLegalDocs.filter(
    (d) => d.verificationStatus === 'Verified' && (daysUntil(d.expiryDate) ?? 1) >= 0,
  ).length
  const legalHealthPct = filteredLegalDocs.length
    ? Math.round((verifiedLegalCount / filteredLegalDocs.length) * 100)
    : 100

  const eligibleDrivers = useMemo(() => {
    const scopedDrivers =
      activeBranch === 'All campuses' ? drivers : drivers.filter((d) => d.branch === activeBranch)
    const ok = scopedDrivers.filter((d) => getDriverEligibility(d.id).eligible).length
    return {
      total: scopedDrivers.length,
      eligible: ok,
      pct: scopedDrivers.length ? Math.round((ok / scopedDrivers.length) * 100) : 100,
    }
  }, [drivers, activeBranch, getDriverEligibility])

  const inspectionPassPct = useMemo(() => {
    if (filteredInspections.length === 0) return 100
    const good = filteredInspections.filter((i) => i.result === 'Good').length
    return Math.round((good / filteredInspections.length) * 100)
  }, [filteredInspections])

  const openRepairs = filteredRepairs.filter((r) => r.status !== 'Cleared')
  const lowStockParts = inventory.filter((p) => p.stock <= p.minimum)
  const unackSpeedAlerts = speedEvents.filter(
    (s) => !s.acknowledged && filteredVehicleIds.has(s.vehicleId),
  )

  const overallCompliancePct = Math.round((legalHealthPct + eligibleDrivers.pct + inspectionPassPct) / 3)

  // Expense category breakdown
  const expenseByCategory = useMemo(() => {
    const map = new Map<string, number>()
    filteredExpenses.forEach((e) => {
      map.set(e.category, (map.get(e.category) ?? 0) + e.amountTzs)
    })
    return Array.from(map.entries())
      .map(([category, amount]) => ({
        category,
        amount,
        sharePct: totalSpendTzs ? Math.round((amount / totalSpendTzs) * 100) : 0,
      }))
      .sort((a, b) => b.amount - a.amount)
  }, [filteredExpenses, totalSpendTzs])

  // Route utilization & performance breakdown
  const routeAnalytics = useMemo(() => {
    return filteredRoutes.map((route) => {
      const assignedBuses = filteredBuses.filter((v) => v.assignedRouteCode === route.code)
      const capacity = assignedBuses.reduce((s, v) => s + v.seatingCapacity, 0) || route.capacity || 30
      const routeStudents = filteredStudents.filter((s) => s.routeCode === route.code)
      const utilizationPct = capacity ? Math.round((routeStudents.length / capacity) * 100) : 0
      const routeStudentSet = new Set(routeStudents.map((s) => s.id))
      const routeTodayEvents = todayEvents.filter((e) => routeStudentSet.has(e.studentId))
      const verified = routeTodayEvents.filter((e) => e.evidenceState === 'Verified').length
      const evidencePct = routeTodayEvents.length
        ? Math.round((verified / routeTodayEvents.length) * 100)
        : 100
      return {
        code: route.code,
        name: route.name,
        distanceKm: route.distanceKm,
        students: routeStudents.length,
        capacity,
        utilizationPct,
        evidencePct,
        busPlate: assignedBuses[0]?.registrationNumber ?? 'Unassigned',
        busId: assignedBuses[0]?.id,
        status: route.status ?? 'Active',
      }
    })
  }, [filteredRoutes, filteredBuses, filteredStudents, todayEvents])

  // 4-Stage Custody Funnel
  const stageFunnel = useMemo(() => {
    const total = filteredStudents.length
    return STAGES.map((st) => {
      const events = todayEvents.filter((e) => e.eventType === st.key)
      const verified = events.filter((e) => e.evidenceState === 'Verified').length
      const manual = events.filter((e) => e.evidenceState === 'Manual entry').length
      const missing = events.filter((e) => e.evidenceState === 'Missing evidence').length
      const pending = Math.max(0, total - verified - manual - missing)
      const verifiedPct = total ? Math.round((verified / total) * 100) : 0
      return {
        ...st,
        total,
        verified,
        manual,
        missing,
        pending,
        verifiedPct,
      }
    })
  }, [filteredStudents.length, todayEvents])

  const fleetReadinessData = useMemo(() => {
    return [
      { name: 'Ready / Trip', value: activeOnTripsCount, fill: '#176f5f' },
      { name: 'Restricted', value: restrictedCount, fill: '#bd5c4d' },
      { name: 'Workshop', value: maintenanceCount, fill: '#bb7250' },
    ]
  }, [activeOnTripsCount, restrictedCount, maintenanceCount])

  // Dynamic attendance & evidence trend adjusted by real store verified rate & period
  const trendData = useMemo(() => {
    const baseRate = todayEvents.length
      ? Math.round((verifiedTodayCount / todayEvents.length) * 100)
      : 92
    if (period === 'Last week') {
      return [
        { label: 'Mon', verified: Math.max(70, baseRate - 4), manualOrMissing: Math.min(30, 100 - (baseRate - 4)) },
        { label: 'Tue', verified: Math.max(72, baseRate - 2), manualOrMissing: Math.min(28, 100 - (baseRate - 2)) },
        { label: 'Wed', verified: Math.max(68, baseRate - 6), manualOrMissing: Math.min(32, 100 - (baseRate - 6)) },
        { label: 'Thu', verified: Math.min(99, baseRate + 1), manualOrMissing: Math.max(1, 100 - (baseRate + 1)) },
        { label: 'Fri', verified: Math.max(74, baseRate - 1), manualOrMissing: Math.min(26, 100 - (baseRate - 1)) },
      ]
    }
    if (period === 'This month') {
      return [
        { label: 'Wk 1', verified: Math.max(75, baseRate - 3), manualOrMissing: Math.min(25, 100 - (baseRate - 3)) },
        { label: 'Wk 2', verified: Math.max(78, baseRate - 1), manualOrMissing: Math.min(22, 100 - (baseRate - 1)) },
        { label: 'Wk 3', verified: Math.min(98, baseRate + 2), manualOrMissing: Math.max(2, 100 - (baseRate + 2)) },
        { label: 'Wk 4', verified: baseRate, manualOrMissing: Math.max(0, 100 - baseRate) },
      ]
    }
    return [
      { label: 'Mon', verified: Math.max(74, baseRate - 2), manualOrMissing: Math.min(26, 100 - (baseRate - 2)) },
      { label: 'Tue', verified: Math.min(98, baseRate + 2), manualOrMissing: Math.max(2, 100 - (baseRate + 2)) },
      { label: 'Wed', verified: Math.max(70, baseRate - 5), manualOrMissing: Math.min(30, 100 - (baseRate - 5)) },
      { label: 'Thu', verified: Math.min(99, baseRate + 3), manualOrMissing: Math.max(1, 100 - (baseRate + 3)) },
      { label: 'Fri (Live)', verified: baseRate, manualOrMissing: Math.max(0, 100 - baseRate) },
    ]
  }, [period, todayEvents.length, verifiedTodayCount])

  const avgTrendVerified = useMemo(() => {
    if (trendData.length === 0) return 0
    return (trendData.reduce((s, d) => s + d.verified, 0) / trendData.length).toFixed(1)
  }, [trendData])

  const topCostBus = busFinancialRows[0]
  const missingStudentSample = useMemo(() => {
    const miss = todayEvents.find((e) => e.evidenceState === 'Missing evidence')
    return miss ? students.find((s) => s.id === miss.studentId) : undefined
  }, [todayEvents, students])

  const statCards = [
    {
      title: 'Operational buses',
      value: `${activeOnTripsCount} / ${filteredBuses.length}`,
      note: `${restrictedCount} restricted · ${gpsConnectedCount} GPS live (${gpsUnavailableCount} offline)`,
      trend: `${fleetUtilizationPct}% active`,
      icon: Bus,
      fill: fleetUtilizationPct,
      tone: 'green',
      onClick: () => onNavigate('Fleet'),
    },
    {
      title: 'Morning custody evidence',
      value: `${studentEvidenceRate}%`,
      note: `${verifiedTodayCount} verified · ${manualTodayCount} manual · ${missingTodayCount} missing`,
      trend: `${filteredStudents.length} riders`,
      icon: ShieldCheck,
      fill: studentEvidenceRate,
      tone: 'blue',
      onClick: () => onNavigate('Student evidence'),
    },
    {
      title: 'Recorded fleet spend',
      value: formatTzs(totalSpendTzs),
      note: `${avgKmPerLitre || '—'} km/L avg · ${pendingApprovalExpenses.length} pending approval`,
      trend: 'Cost ledger',
      icon: DollarSign,
      fill: Math.min(100, Math.max(20, Math.round((filteredExpenses.length / Math.max(1, filteredBuses.length * 3)) * 100))),
      tone: 'orange',
      onClick: () => onNavigate('Fuel & costs'),
    },
    {
      title: 'Compliance & readiness',
      value: `${overallCompliancePct}%`,
      note: `${legalDocsDueCount} doc(s) due · ${openRepairs.length} open repair job(s)`,
      trend: 'Governance',
      icon: FileCheck2,
      fill: overallCompliancePct,
      tone: 'violet',
      onClick: () => onNavigate('Documents'),
    },
  ]

  return (
    <div className="space-y-4">
      {hasActiveFilter && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#cde0d6] bg-[#eef6f2] px-3.5 py-2 text-[10px] text-[#124c42]">
          <span>
            Showing filtered analytics for <strong>{activeBranch}</strong> · <strong>{routeFilter}</strong> · <strong>{busStatusFilter}</strong> ({filteredBuses.length} buses, {filteredStudents.length} students)
          </span>
          <Button size="sm" variant="outline" className="h-6 bg-white px-2 text-[9px]" onClick={onClearFilters}>
            Reset filters
          </Button>
        </div>
      )}

      {/* Executive KPI Cards */}
      <div className="stats-grid">
        {statCards.map((item) => (
          <div key={item.title}>
            <Card className="stat-card cursor-pointer" onClick={item.onClick}>
              <CardContent className="stat-content">
                <div className="stat-top">
                  <span className={`stat-icon ${item.tone}`}><item.icon /></span>
                  <span className="stat-more" aria-hidden="true"><ArrowRight /></span>
                </div>
                <div className="stat-value">{item.value}</div>
                <div className="stat-title">{item.title}</div>
                <div className="stat-bottom">
                  <span>{item.note}</span>
                  <span className={`stat-trend ${item.tone}`}>{item.trend}</span>
                </div>
                <Progress value={item.fill} className={`stat-progress ${item.tone}`} />
              </CardContent>
            </Card>
          </div>
        ))}
      </div>

      {/* Actionable Operational Highlights Strip */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <Card className="records-card border-l-4 border-l-[#176f5f]">
          <CardContent className="flex items-start justify-between gap-3 p-3.5">
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-wider text-[#176f5f]">
                <Fuel className="h-3.5 w-3.5" /> Cost &amp; Fuel Watch
              </div>
              <strong className="block truncate text-[12px] text-[#19332e]">
                {topCostBus
                  ? `${topCostBus.vehicle.registrationNumber} leads spend at ${formatTzs(topCostBus.fin.yearTzs)}`
                  : 'No vehicle spend logged'}
              </strong>
              <p className="text-[10px] text-[#52645e]">
                {topCostBus
                  ? `${topCostBus.fin.kmPerLitre || '—'} km/L efficiency · ${formatTzs(pendingApprovalTzs)} pending finance review`
                  : 'Add fuel or maintenance entries to track efficiency.'}
              </p>
            </div>
            <Button
              size="sm"
              variant="outline"
              className="h-7 shrink-0 text-[9px]"
              onClick={() => (topCostBus ? onOpenBus(topCostBus.vehicle.id) : onNavigate('Fuel & costs'))}
            >
              Inspect
            </Button>
          </CardContent>
        </Card>

        <Card className="records-card border-l-4 border-l-[#bd5c4d]">
          <CardContent className="flex items-start justify-between gap-3 p-3.5">
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-wider text-[#bd5c4d]">
                <Wrench className="h-3.5 w-3.5" /> Dispatch &amp; Parts Blockers
              </div>
              <strong className="block truncate text-[12px] text-[#19332e]">
                {restrictedCount + maintenanceCount} bus(es) restricted · {lowStockParts.length} low-stock SKU(s)
              </strong>
              <p className="text-[10px] text-[#52645e]">
                {eligibleDrivers.total - eligibleDrivers.eligible} driver(s) blocked by licence/training · {openRepairs.length} workshop job(s) open
              </p>
            </div>
            <Button
              size="sm"
              variant="outline"
              className="h-7 shrink-0 text-[9px]"
              onClick={() => onNavigate(lowStockParts.length > 0 && restrictedCount === 0 ? 'Inventory' : 'Fleet')}
            >
              Resolve
            </Button>
          </CardContent>
        </Card>

        <Card className="records-card border-l-4 border-l-[#bb7250]">
          <CardContent className="flex items-start justify-between gap-3 p-3.5">
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-wider text-[#a85e3d]">
                <ShieldAlert className="h-3.5 w-3.5" /> Custody &amp; Road Safety
              </div>
              <strong className="block truncate text-[12px] text-[#19332e]">
                {missingTodayCount} missing arrival(s) · {unackSpeedAlerts.length} speed alert(s)
              </strong>
              <p className="text-[10px] text-[#52645e]">
                {missingStudentSample
                  ? `${missingStudentSample.fullName} requires custody verification today`
                  : `${manualTodayCount} manual fallback entry/entries pending supervisor check`}
              </p>
            </div>
            <Button
              size="sm"
              variant="outline"
              className="h-7 shrink-0 text-[9px]"
              onClick={() => {
                if (missingStudentSample) {
                  onOpenStudent(missingStudentSample.id)
                } else {
                  onNavigate(unackSpeedAlerts.length > 0 ? 'GPS & Speed' : 'Student evidence')
                }
              }}
            >
              Review
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Live Fleet Map + 4-Stage Transport Custody Funnel + Fleet Readiness */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <FleetGpsMap
            compact
            onOpenLiveTracking={() => onNavigate('Live tracking')}
            onSelectVehicle={(id) => onOpenBus(id)}
          />
        </div>

        <div className="flex flex-col gap-3 lg:col-span-5">
          <Card className="chart-card">
            <CardHeader className="chart-header">
              <div>
                <CardTitle>Daily 4-stage custody evidence funnel</CardTitle>
                <p>Live QR vs manual vs missing scan status ({TODAY_ISO})</p>
              </div>
              <Button variant="ghost" size="icon-sm" aria-label="Open Bus attendance" onClick={() => onNavigate('Bus attendance')}>
                <ArrowRight />
              </Button>
            </CardHeader>
            <CardContent className="space-y-3 pt-3">
              {stageFunnel.map((st) => (
                <div key={st.key} className="space-y-1">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="font-medium text-[#19332e]">{st.key}</span>
                    <div className="flex items-center gap-2 text-[9px]">
                      <span className="font-semibold text-[#176f5f]">{st.verified} verified</span>
                      {st.manual > 0 && <span className="text-[#a85e3d]">{st.manual} manual</span>}
                      {st.missing > 0 && <span className="font-semibold text-[#bd5c4d]">{st.missing} missing</span>}
                      <span className="text-[#89958f]">/ {st.total}</span>
                    </div>
                  </div>
                  <Progress value={st.verifiedPct} className="h-2" />
                </div>
              ))}
              <Separator />
              <div className="flex flex-wrap items-center justify-between gap-2 text-[10px]">
                <span className="text-[#76857f]">QR scan compliance across logged events</span>
                <Button variant="outline" size="sm" className="h-7 text-[9px]" onClick={() => onNavigate('Bus attendance')}>
                  Open QR &amp; trip capture <ArrowRight className="ml-1 h-3 w-3" />
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card className="chart-card fleet-card">
            <CardHeader className="chart-header">
              <div>
                <CardTitle>Fleet readiness &amp; telematics</CardTitle>
                <p>Compliance clearance across {filteredBuses.length} scoped vehicle(s)</p>
              </div>
              <Badge variant="outline" className="text-[9px] text-[#176f5f]">
                <Radio className="mr-1 h-3 w-3" /> {gpsConnectedCount}/{filteredBuses.length} GPS
              </Badge>
            </CardHeader>
            <CardContent>
              <div className="fleet-visual">
                <div className="fleet-chart">
                  <ResponsiveContainer width="100%" height={115} minWidth={0}>
                    <BarChart data={fleetReadinessData} layout="vertical" margin={{ top: 4, right: 12, left: -12, bottom: 0 }}>
                      <XAxis type="number" hide allowDecimals={false} />
                      <YAxis type="category" dataKey="name" axisLine={false} tickLine={false} tick={{ fill: 'var(--muted-foreground)', fontSize: 10 }} width={75} />
                      <ChartTooltip cursor={false} contentStyle={{ borderRadius: 10, borderColor: 'var(--border)', background: 'var(--card)', fontSize: 11 }} />
                      <Bar dataKey="value" radius={[0, 5, 5, 0]} barSize={14}>
                        {fleetReadinessData.map((entry) => (
                          <Cell key={entry.name} fill={entry.fill} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="fleet-total">
                  <Gauge />
                  <span><strong>{fleetUtilizationPct}%</strong><small>dispatch ready</small></span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Cost Breakdown + Route Capacity & Utilization */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Operating Cost & Fuel Efficiency */}
        <Card className="chart-card lg:col-span-6">
          <CardHeader className="chart-header">
            <div>
              <CardTitle>Operating cost &amp; vehicle efficiency analysis</CardTitle>
              <p>Spend by category and per-bus budget &amp; fuel consumption</p>
            </div>
            <Button variant="ghost" size="sm" className="h-7 text-[9px]" onClick={() => onNavigate('Fuel & costs')}>
              Full ledger <ArrowRight className="ml-1 h-3 w-3" />
            </Button>
          </CardHeader>
          <CardContent className="space-y-4 pt-3">
            <div className="h-[175px] w-full">
              {expenseByCategory.length === 0 ? (
                <div className="flex h-full items-center justify-center rounded-lg border border-dashed border-[#dce5df] text-[10px] text-[#76857f]">
                  No expenses recorded for current filter selection.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <BarChart data={expenseByCategory} margin={{ top: 8, right: 10, left: -8, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke="var(--chart-grid)" strokeDasharray="3 4" />
                    <XAxis dataKey="category" axisLine={false} tickLine={false} tick={{ fill: 'var(--muted-foreground)', fontSize: 10 }} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fill: 'var(--muted-foreground)', fontSize: 10 }} tickFormatter={formatCompactTzs} />
                    <ChartTooltip
                      cursor={{ fill: '#f3f7f4' }}
                      contentStyle={{ border: '1px solid var(--border)', borderRadius: 10, background: 'var(--card)', fontSize: 11 }}
                      formatter={(val: unknown) => [formatTzs(Number(val) || 0), 'Spend']}
                    />
                    <Bar dataKey="amount" radius={[6, 6, 0, 0]} barSize={26} fill="#176f5f" />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[9px] font-bold uppercase tracking-wider text-[#76857f]">
                <span>Per-vehicle spend &amp; fuel efficiency</span>
                <span>Click bus to inspect</span>
              </div>
              {busFinancialRows.slice(0, 4).map(({ vehicle, fin }) => {
                const budgetPct = vehicle.monthlyBudgetTzs
                  ? Math.min(100, Math.round((fin.monthTzs / vehicle.monthlyBudgetTzs) * 100))
                  : 0
                return (
                  <button
                    key={vehicle.id}
                    type="button"
                    onClick={() => onOpenBus(vehicle.id)}
                    className="flex w-full items-center justify-between gap-3 rounded-lg border border-[#e6ece8] bg-white px-3 py-2 text-left text-[10px] transition hover:border-[#b6cec2] hover:bg-[#f5faf7]"
                  >
                    <div className="min-w-0">
                      <strong className="text-[#19332e]">{vehicle.registrationNumber}</strong>
                      <span className="ml-1.5 text-[9px] text-[#76857f]">
                        {vehicle.fleetNumber} · {vehicle.assignedRouteCode ?? 'Unassigned'}
                      </span>
                      <div className="mt-0.5 text-[9px] text-[#52645e]">
                        {fin.kmPerLitre ? `${fin.kmPerLitre} km/L` : 'No fuel log'} · {fin.costPerKmTzs ? `${formatTzs(fin.costPerKmTzs)}/km` : '—'}
                      </div>
                    </div>
                    <div className="text-right">
                      <strong className="block text-[11px] text-[#19332e]">{formatTzs(fin.yearTzs)}</strong>
                      <span className={cn('text-[8px] font-semibold', budgetPct >= 85 ? 'text-[#bd5c4d]' : 'text-[#176f5f]')}>
                        {budgetPct}% of monthly budget
                      </span>
                    </div>
                  </button>
                )
              })}
            </div>
          </CardContent>
        </Card>

        {/* Route Capacity & Utilization */}
        <Card className="chart-card lg:col-span-6">
          <CardHeader className="chart-header">
            <div>
              <CardTitle>Route capacity, ridership &amp; evidence health</CardTitle>
              <p>Assigned students vs bus seat capacity across active routes</p>
            </div>
            <Button variant="ghost" size="sm" className="h-7 text-[9px]" onClick={() => onNavigate('Transport assignment')}>
              Routes <ArrowRight className="ml-1 h-3 w-3" />
            </Button>
          </CardHeader>
          <CardContent className="space-y-4 pt-3">
            <div className="h-[175px] w-full">
              {routeAnalytics.length === 0 ? (
                <div className="flex h-full items-center justify-center rounded-lg border border-dashed border-[#dce5df] text-[10px] text-[#76857f]">
                  No routes match the selected filters.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <BarChart data={routeAnalytics} margin={{ top: 8, right: 10, left: -14, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke="var(--chart-grid)" strokeDasharray="3 4" />
                    <XAxis dataKey="code" axisLine={false} tickLine={false} tick={{ fill: 'var(--muted-foreground)', fontSize: 10 }} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fill: 'var(--muted-foreground)', fontSize: 10 }} allowDecimals={false} />
                    <ChartTooltip
                      cursor={{ fill: '#f3f7f4' }}
                      contentStyle={{ border: '1px solid var(--border)', borderRadius: 10, background: 'var(--card)', fontSize: 11 }}
                    />
                    <Bar dataKey="students" name="Assigned students" fill="#176f5f" radius={[5, 5, 0, 0]} barSize={16} />
                    <Bar dataKey="capacity" name="Seat capacity" fill="#c7dbd1" radius={[5, 5, 0, 0]} barSize={16} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[9px] font-bold uppercase tracking-wider text-[#76857f]">
                <span>Route load &amp; daily scan accuracy</span>
                <span>Assigned / Capacity</span>
              </div>
              {routeAnalytics.slice(0, 4).map((r) => (
                <div
                  key={r.code}
                  className="flex items-center justify-between gap-3 rounded-lg border border-[#e6ece8] bg-white px-3 py-2 text-[10px]"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <RouteIcon className="h-3 w-3 shrink-0 text-[#176f5f]" />
                      <strong className="truncate text-[#19332e]">{r.code} · {r.name}</strong>
                    </div>
                    <div className="mt-0.5 text-[9px] text-[#76857f]">
                      Bus {r.busPlate} · {r.distanceKm} km · Evidence {r.evidencePct}% verified
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="font-semibold text-[#19332e]">{r.students}/{r.capacity}</span>
                    <Badge
                      variant="outline"
                      className={cn(
                        'text-[8px]',
                        r.utilizationPct > 100
                          ? 'border-[#ebc8be] bg-[#fdf3f0] text-[#bd5c4d]'
                          : r.utilizationPct >= 80
                            ? 'border-[#e6ccb9] bg-[#f8eee8] text-[#a85e3d]'
                            : 'border-[#c3dcd0] bg-[#edf6f1] text-[#176f5f]',
                      )}
                    >
                      {r.utilizationPct}% load
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Bottom Grid: Alerts Requiring Attention + Trend & Governance Scorecard */}
      <div className="lower-grid">
        <Card className="attention-card">
          <CardHeader className="section-card-header">
            <div>
              <div className="title-with-icon">
                <span className="section-icon coral"><ShieldAlert /></span>
                <CardTitle>Alerts requiring attention</CardTitle>
                <Badge variant="secondary" className="attention-count">{attentionAlerts.length}</Badge>
              </div>
              <p>Real compliance, safety, speed and evidence exceptions</p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => onNavigate('Notifications')}>
              View all <ArrowRight data-icon="inline-end" />
            </Button>
          </CardHeader>
          <CardContent className="task-list">
            {attentionAlerts.length === 0 ? (
              <div className="flex items-center gap-2 rounded-lg border border-[#d6e4dc] bg-[#f4f9f6] p-3 text-[11px] text-[#176f5f]">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>All vehicles, drivers and attendance evidence checks are currently clear.</span>
              </div>
            ) : (
              attentionAlerts.map((task) => (
                <button className="task-row" key={task.id} onClick={task.onClick}>
                  <span className={`task-icon ${task.color}`}><ShieldAlert /></span>
                  <span className="task-main">
                    <strong>{task.title}</strong>
                    <small>{task.detail}</small>
                  </span>
                  <Badge variant="outline" className="text-[8px]">{task.badge}</Badge>
                  <ChevronRight className="task-arrow" />
                </button>
              ))
            )}
          </CardContent>
        </Card>

        <div className="flex flex-col gap-3">
          <Card className="chart-card attendance-chart">
            <CardHeader className="chart-header">
              <div>
                <CardTitle>Transport evidence consistency</CardTitle>
                <p>Verified scan rate across {filteredStudents.length} filtered student(s)</p>
              </div>
              <Select value={period} onValueChange={(value) => onPeriodChange(value ?? 'This week')}>
                <SelectTrigger className="period-select" aria-label="Choose chart period"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="This week">This week</SelectItem>
                  <SelectItem value="Last week">Last week</SelectItem>
                  <SelectItem value="This month">This month</SelectItem>
                </SelectContent>
              </Select>
            </CardHeader>
            <CardContent className="chart-content">
              <div className="chart-legend">
                <span><i className="legend-green" />Verified %</span>
                <span><i className="legend-pale" />Manual / missing %</span>
                <span className="chart-total">{avgTrendVerified}% <small>average</small></span>
              </div>
              <div className="chart-area">
                <ResponsiveContainer width="100%" height={165} minWidth={0}>
                  <AreaChart data={trendData} margin={{ top: 10, right: 12, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="presentFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--chart-green)" stopOpacity={0.2} />
                        <stop offset="95%" stopColor="var(--chart-green)" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid vertical={false} stroke="var(--chart-grid)" strokeDasharray="3 4" />
                    <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: 'var(--muted-foreground)', fontSize: 10 }} dy={8} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fill: 'var(--muted-foreground)', fontSize: 10 }} tickFormatter={(value) => `${value}%`} domain={[50, 100]} />
                    <ChartTooltip
                      contentStyle={{ border: '1px solid var(--border)', borderRadius: 12, background: 'var(--card)', color: 'var(--foreground)', fontSize: 11 }}
                      formatter={(value: unknown, name: unknown) => [`${value}%`, name === 'verified' ? 'Verified scans' : 'Manual / missing']}
                    />
                    <Area type="monotone" dataKey="verified" stroke="var(--chart-green)" strokeWidth={2.5} fill="url(#presentFill)" activeDot={{ r: 5, fill: 'var(--chart-green)', stroke: 'var(--card)', strokeWidth: 3 }} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          {/* Governance & Workshop Health Scorecard */}
          <Card className="records-card">
            <CardHeader className="pb-2 pt-3.5">
              <div className="flex items-center justify-between">
                <CardTitle className="text-[12px]">Governance &amp; workshop health scorecard</CardTitle>
                <TrendingUp className="h-4 w-4 text-[#176f5f]" />
              </div>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-2.5 pb-4 text-[10px]">
              <button
                type="button"
                onClick={() => onNavigate('Documents')}
                className="rounded-lg border border-[#e6ece8] bg-[#fafcfb] p-2.5 text-left transition hover:bg-[#f2f7f4]"
              >
                <div className="flex items-center justify-between text-[#76857f]">
                  <span>Bus legal docs</span>
                  <strong className="text-[#176f5f]">{legalHealthPct}%</strong>
                </div>
                <Progress value={legalHealthPct} className="mt-1.5 h-1.5" />
                <span className="mt-1 block text-[8px] text-[#89958f]">
                  {verifiedLegalCount}/{filteredLegalDocs.length} verified &amp; current
                </span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('Drivers')}
                className="rounded-lg border border-[#e6ece8] bg-[#fafcfb] p-2.5 text-left transition hover:bg-[#f2f7f4]"
              >
                <div className="flex items-center justify-between text-[#76857f]">
                  <span>Driver eligibility</span>
                  <strong className="text-[#176f5f]">{eligibleDrivers.pct}%</strong>
                </div>
                <Progress value={eligibleDrivers.pct} className="mt-1.5 h-1.5" />
                <span className="mt-1 block text-[8px] text-[#89958f]">
                  {eligibleDrivers.eligible}/{eligibleDrivers.total} cleared to drive
                </span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('Inspections')}
                className="rounded-lg border border-[#e6ece8] bg-[#fafcfb] p-2.5 text-left transition hover:bg-[#f2f7f4]"
              >
                <div className="flex items-center justify-between text-[#76857f]">
                  <span>Inspection pass rate</span>
                  <strong className="text-[#176f5f]">{inspectionPassPct}%</strong>
                </div>
                <Progress value={inspectionPassPct} className="mt-1.5 h-1.5" />
                <span className="mt-1 block text-[8px] text-[#89958f]">
                  {filteredInspections.length} daily safety checks
                </span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('Inventory')}
                className="rounded-lg border border-[#e6ece8] bg-[#fafcfb] p-2.5 text-left transition hover:bg-[#f2f7f4]"
              >
                <div className="flex items-center justify-between text-[#76857f]">
                  <span>Spares stock health</span>
                  <strong className={lowStockParts.length > 0 ? 'text-[#a85e3d]' : 'text-[#176f5f]'}>
                    {inventory.length ? Math.round(((inventory.length - lowStockParts.length) / inventory.length) * 100) : 100}%
                  </strong>
                </div>
                <Progress
                  value={inventory.length ? Math.round(((inventory.length - lowStockParts.length) / inventory.length) * 100) : 100}
                  className="mt-1.5 h-1.5"
                />
                <span className="mt-1 block text-[8px] text-[#89958f]">
                  {lowStockParts.length} low-stock item(s) of {inventory.length}
                </span>
              </button>
            </CardContent>
          </Card>
        </div>
      </div>

      <div className="footer-note">
        <span><span className="sync-dot" />Connected Go Drop data store</span>
        <span>All times in East Africa Time (EAT) · Africa/Dar_es_Salaam</span>
        <button onClick={() => toast.info('Compliance, GPS, evidence and notification rules active.')}>
          System status <ArrowUpRight />
        </button>
      </div>
    </div>
  )
}
