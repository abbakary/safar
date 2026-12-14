import {
  initialDrivers,
  initialGpsDevices,
  initialRepairs,
  initialRoutes,
  initialStaffMembers,
  initialStudents,
  initialTrips,
  initialVehicles,
} from './seed-data'
import { buildKilimanjaroOverrides } from './tenant-seeds'
import type {
  GpsDevice,
  RepairJob,
  SaasPlan,
  SchoolTenant,
  TenantOperationalMetrics,
  Trip,
  Vehicle,
} from './types'

export interface PlanQuotaSpec {
  plan: SaasPlan
  monthlyUsd: number
  defaultMaxBuses: number
  defaultMaxStudents: number
  maxCampusesLabel: string
  summary: string
}

export const PLAN_QUOTA_SPECS: Record<SaasPlan, PlanQuotaSpec> = {
  Starter: {
    plan: 'Starter',
    monthlyUsd: 49,
    defaultMaxBuses: 5,
    defaultMaxStudents: 300,
    maxCampusesLabel: '1 campus',
    summary: 'Core fleet compliance, QR boarding, and guardian alerts.',
  },
  Growth: {
    plan: 'Growth',
    monthlyUsd: 129,
    defaultMaxBuses: 25,
    defaultMaxStudents: 1500,
    maxCampusesLabel: 'Up to 2 campuses',
    summary: 'Live GPS routes, inspection locks, repairs, and TZS ledger.',
  },
  'Multi-Campus Network': {
    plan: 'Multi-Campus Network',
    monthlyUsd: 290,
    defaultMaxBuses: 250,
    defaultMaxStudents: 25000,
    maxCampusesLabel: 'Unlimited campuses',
    summary: 'Multi-campus network oversight, full audit exports, and unlimited fleet.',
  },
}

interface PartialPersistedOps {
  vehicles?: Vehicle[]
  trips?: Trip[]
  students?: unknown[]
  drivers?: unknown[]
  staffMembers?: unknown[]
  routes?: unknown[]
  gpsDevices?: GpsDevice[]
  repairs?: RepairJob[]
}

export function getTenantStorageKey(schoolId: string): string {
  return `godrop_school_ops_v2_${schoolId}`
}

function summarizeArrays(
  schoolId: string,
  storageSource: 'persisted' | 'seed',
  data: PartialPersistedOps,
): TenantOperationalMetrics {
  const vehicles = Array.isArray(data.vehicles) ? data.vehicles : []
  const trips = Array.isArray(data.trips) ? data.trips : []
  const students = Array.isArray(data.students) ? data.students : []
  const drivers = Array.isArray(data.drivers) ? data.drivers : []
  const staffMembers = Array.isArray(data.staffMembers) ? data.staffMembers : []
  const routes = Array.isArray(data.routes) ? data.routes : []
  const gpsDevices = Array.isArray(data.gpsDevices) ? data.gpsDevices : []
  const repairs = Array.isArray(data.repairs) ? data.repairs : []

  return {
    schoolId,
    vehicleCount: vehicles.length,
    activeTripsCount: trips.filter((t) => t.status === 'In Progress').length,
    studentCount: students.length,
    driverCount: drivers.length,
    staffCount: staffMembers.length,
    routeCount: routes.length,
    gpsConnectedCount: gpsDevices.filter(
      (g) => g.connectivity === 'Connected' || g.deviceStatus === 'Connected',
    ).length,
    restrictedBusesCount: vehicles.filter(
      (v) =>
        v.status.startsWith('Restricted') ||
        v.status === 'Out of Service' ||
        v.criticalDefectOpen,
    ).length,
    openRepairsCount: repairs.filter(
      (r) => r.status !== 'Done' && r.status !== 'Cleared',
    ).length,
    storageSource,
  }
}

export function computeTenantOperationalMetrics(
  school: SchoolTenant,
): TenantOperationalMetrics {
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(getTenantStorageKey(school.id))
      if (raw) {
        const parsed = JSON.parse(raw) as PartialPersistedOps
        return summarizeArrays(school.id, 'persisted', parsed)
      }
    } catch {
      // fall through to seed calculation
    }
  }

  if (school.id === 'sch-kilimanjaro') {
    const klm = buildKilimanjaroOverrides(school)
    return summarizeArrays(school.id, 'seed', {
      vehicles: klm.vehicles,
      trips: klm.trips,
      students: klm.students,
      drivers: klm.drivers,
      staffMembers: klm.staffMembers,
      routes: klm.routes,
      gpsDevices: klm.gpsDevices,
      repairs: [],
    })
  }

  if (school.id === 'sch-mwangaza' || school.seedMode === 'sample') {
    return summarizeArrays(school.id, 'seed', {
      vehicles: initialVehicles,
      trips: initialTrips,
      students: initialStudents,
      drivers: initialDrivers,
      staffMembers: initialStaffMembers,
      routes: initialRoutes,
      gpsDevices: initialGpsDevices,
      repairs: initialRepairs,
    })
  }

  return summarizeArrays(school.id, 'seed', {
    vehicles: [],
    trips: [],
    students: [],
    drivers: [],
    staffMembers: [{ id: 'owner' }],
    routes: [],
    gpsDevices: [],
    repairs: [],
  })
}
