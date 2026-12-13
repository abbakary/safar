'use client'

import { useMemo, useState } from 'react'
import {
  Activity, ArrowRight, ArrowUpRight, Bell, BookOpen, Bus, CalendarDays,
  Check, ChevronRight, ClipboardCheck, Download, FileCheck2, FileSpreadsheet,
  FileText, Fuel, Gauge, GraduationCap, LayoutDashboard, MapPin, Menu, Navigation,
  Package, Plus, QrCode, Radio, RotateCcw, Route, Settings2, ShieldAlert,
  ShieldCheck, SlidersHorizontal, Sparkles, UserCheck, Users, Wrench, X,
} from 'lucide-react'
import {
  Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip as ChartTooltip,
  XAxis, YAxis, Bar, BarChart,
} from 'recharts'
import { toast } from 'sonner'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { DataTable, type OperationsRow } from '@/components/school-ops/data-table'
import { AccessControl } from '@/components/school-ops/access-control'
import { BusAttendance, ClassRegister } from '@/components/school-ops/attendance-workflows'
import { FleetModule } from '@/components/school-ops/bus-profile'
import { DriverModule } from '@/components/school-ops/driver-profile'
import { DriverPortal } from '@/components/school-ops/driver-portal'
import { GuardianAccountsPanel } from '@/components/school-ops/guardian-accounts-panel'
import { ParentPortal } from '@/components/school-ops/parent-portal'
import { RouteAssignmentModule } from '@/components/school-ops/route-assignment'
import { BulkStudentImportDialog, StudentRegistrationWizard } from '@/components/school-ops/student-registration-wizard'
import { StudentTransportModule } from '@/components/school-ops/student-transport'
import { DocumentCenterModule } from '@/components/school-ops/document-center'
import { NotificationsCenterModule } from '@/components/school-ops/notifications-center'
import { FleetGpsMap } from '@/components/school-ops/fleet-gps-map'
import { GoogleMapsProvider } from '@/components/school-ops/google-maps-provider'
import { LiveTrackingPage } from '@/components/school-ops/live-tracking-page'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Progress } from '@/components/ui/progress'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { getRecordFormSpec, RecordForm } from '@/components/school-ops/record-form'
import { TODAY_ISO } from '@/lib/school-ops/seed-data'
import { SchoolOpsProvider, daysUntil, formatTzs, useSchoolOps } from '@/lib/school-ops/store'
import type {
  ExpenseCategory,
  RepairJob,
  StaffMember,
  Student,
  Supplier,
  SupplierCategory,
  SupplierPaymentTerms,
  TransportEventType,
  UserRole,
} from '@/lib/school-ops/types'
import { cn } from '@/lib/utils'

const ALL_ROLES: UserRole[] = [
  'School director',
  'Transport manager',
  'HR manager',
  'Accountant',
  'Maintenance officer',
  'Driver',
  'Bus attendant',
  'Teacher',
  'Parent',
]

const navGroups = [
  {
    label: 'Workspace',
    items: [
      { name: 'Overview', icon: LayoutDashboard },
      { name: 'Parent portal', icon: ShieldCheck },
      { name: 'Attendance', icon: ClipboardCheck },
      { name: 'Class registers', icon: BookOpen },
      { name: 'Students', icon: GraduationCap },
      { name: 'Staff', icon: Users },
    ],
  },
  {
    label: 'Transport',
    items: [
      { name: 'Live tracking', icon: MapPin },
      { name: 'Driver portal', icon: Navigation },
      { name: 'Fleet', icon: Bus },
      { name: 'Drivers', icon: UserCheck },
      { name: 'Transport assignment', icon: Route },
      { name: 'GPS & Speed', icon: Radio },
      { name: 'Trips & routes', icon: Activity },
      { name: 'Bus attendance', icon: QrCode },
      { name: 'Student evidence', icon: ShieldAlert },
      { name: 'Inspections', icon: ClipboardCheck },
    ],
  },
  {
    label: 'Workshop & Finance',
    items: [
      { name: 'Repairs', icon: Wrench },
      { name: 'Inventory', icon: Package },
      { name: 'Fuel & costs', icon: Fuel },
    ],
  },
  {
    label: 'Governance',
    items: [
      { name: 'Documents', icon: FileCheck2 },
      { name: 'Notifications', icon: Bell },
      { name: 'Reports', icon: FileText },
    ],
  },
]

const trendData = [
  { day: 'Mon', present: 87, absent: 13 },
  { day: 'Tue', present: 91, absent: 9 },
  { day: 'Wed', present: 84, absent: 16 },
  { day: 'Thu', present: 94, absent: 6 },
  { day: 'Fri', present: 89, absent: 11 },
  { day: 'Mon', present: 96, absent: 4 },
  { day: 'Tue', present: 92, absent: 8 },
]

const pageCopy: Record<string, { title: string; subtitle: string; action: string }> = {
  Students: { title: 'Students', subtitle: 'Student records, guardians, routes and bus assignments.', action: 'Add student' },
  Attendance: { title: 'Attendance', subtitle: 'A live view of student presence across classes and transport events.', action: 'Take attendance' },
  'Class registers': { title: 'Class registers', subtitle: 'Complete each morning session and follow up with guardians.', action: 'Open class register' },
  'Bus attendance': { title: 'Bus attendance', subtitle: 'Record separate boarding and arrival events via QR or manual fallback — even offline.', action: 'Open current trip' },
  Staff: { title: 'Staff', subtitle: 'Staff directory, drivers, teachers and administrative accounts.', action: 'Add staff member' },
  'Trips & routes': { title: 'Trips & routes', subtitle: 'Monitor daily pickups, returns, route assignments and policy readiness.', action: 'Create trip' },
  Inspections: { title: 'Inspections', subtitle: 'Daily vehicle checks and safety defects requiring clearance.', action: 'New inspection' },
  Repairs: { title: 'Repairs', subtitle: 'Repair jobs from first report through approval and safety clearance.', action: 'Report a repair' },
  Inventory: { title: 'Inventory', subtitle: 'Parts catalogue, stock levels and workshop issues.', action: 'Receive stock' },
  'Fuel & costs': { title: 'Fuel & costs', subtitle: 'Track fuel, maintenance, spare parts, licensing and approvals.', action: 'Add expense' },
  Reports: { title: 'Reports', subtitle: 'Operational, compliance, financial and student transport reports.', action: 'Export report' },
  'Access control': { title: 'Access control', subtitle: 'Manage roles, permissions and parent isolation across your school.', action: 'Invite staff' },
}

export function SchoolDashboard({ mapsApiKey }: { mapsApiKey?: string }) {
  return (
    <GoogleMapsProvider apiKey={mapsApiKey}>
      <SchoolOpsProvider>
        <SchoolDashboardInner />
      </SchoolOpsProvider>
    </GoogleMapsProvider>
  )
}

function SchoolDashboardInner() {
  const {
    activeRole,
    setActiveRole,
    activeParentId,
    setActiveParentId,
    activeBranch,
    setActiveBranch,
    resetDemoData,
    vehicles,
    drivers,
    students,
    routes,
    trips,
    legalDocuments,
    gpsDevices,
    speedEvents,
    deviations,
    expenses,
    attendanceEvents,
    inspections,
    repairs,
    inventory,
    suppliers,
    classRegisters,
    attachments,
    notificationLogs,
    staffMembers,
    guardians,
    guardianLinks,
    parentInvitations,
    getGuardiansForStudent,
    getStudentsForGuardian,
    getBusCompliance,
    getDriverEligibility,
    canViewModule,
    addStudent,
    addTrip,
    addInspection,
    addRepair,
    addInventoryPart,
    addSupplier,
    addExpense,
    addStaffMember,
    addDriver,
    addDriverQualification,
    recordBusAttendanceEvent,
    uploadAttachment,
    acknowledgeSpeedEvent,
    resolveDeviation,
    updateRepairStatus,
  } = useSchoolOps()

  const [activePage, setActivePage] = useState('Overview')
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(null)
  const [selectedDriverId, setSelectedDriverId] = useState<string | null>(null)
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null)
  const [routeFilter, setRouteFilter] = useState('All routes')
  const [busStatusFilter, setBusStatusFilter] = useState('All statuses')
  const [search, setSearch] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [wizardOpen, setWizardOpen] = useState(false)
  const [wizardEditStudent, setWizardEditStudent] = useState<Student | null>(null)
  const [bulkImportOpen, setBulkImportOpen] = useState(false)
  const [classRegisterModalOpen, setClassRegisterModalOpen] = useState(false)
  const [quickAction, setQuickAction] = useState('')
  const [mobileNav, setMobileNav] = useState(false)
  const [period, setPeriod] = useState('This week')
  const [showAlerts, setShowAlerts] = useState(false)
  const [formPage, setFormPage] = useState('Students')

  // Enforce RBAC role redirect if on a restricted page
  const effectivePage = !canViewModule(activePage)
    ? activeRole === 'Parent'
      ? 'Parent portal'
      : activeRole === 'Driver'
        ? 'Driver portal'
        : 'Overview'
    : activePage

  const filteredOverviewBuses = useMemo(() => {
    return vehicles.filter((v) => {
      if (activeBranch !== 'All campuses' && v.branch !== activeBranch) return false
      if (routeFilter !== 'All routes' && v.assignedRouteCode !== routeFilter) return false
      if (busStatusFilter !== 'All statuses' && v.status !== busStatusFilter) return false
      return true
    })
  }, [vehicles, activeBranch, routeFilter, busStatusFilter])

  // Real computed metrics from store
  const legalDocsDueCount = useMemo(() => {
    return legalDocuments.filter((d) => {
      const left = daysUntil(d.expiryDate)
      return (
        d.verificationStatus === 'Expired' ||
        d.verificationStatus === 'Pending Verification' ||
        (left !== null && left <= 30)
      )
    }).length
  }, [legalDocuments])

  const maintenanceCount = vehicles.filter(
    (v) => v.status === 'Under Maintenance' || v.status === 'Restricted – Safety Defect' || v.criticalDefectOpen,
  ).length

  const activeOnTripsCount = vehicles.filter(
    (v) => v.status === 'On Trip' || v.status === 'Assigned to Route',
  ).length

  const boardingEventsToday = attendanceEvents.filter(
    (e) => e.eventDate === TODAY_ISO && e.eventType === 'Morning boarding' && e.evidenceState !== 'Missing evidence',
  ).length
  const arrivalEventsToday = attendanceEvents.filter(
    (e) => e.eventDate === TODAY_ISO && e.eventType === 'Arrival at school' && e.evidenceState !== 'Missing evidence',
  ).length
  const boardingPct = students.length ? Math.round((boardingEventsToday / students.length) * 100) : 0
  const arrivalPct = students.length ? Math.round((arrivalEventsToday / students.length) * 100) : 0

  const fleetData = [
    { name: 'Active', value: activeOnTripsCount + vehicles.filter((v) => v.status === 'Available').length },
    { name: 'Restricted', value: vehicles.filter((v) => v.status.startsWith('Restricted')).length },
    { name: 'Service', value: vehicles.filter((v) => v.status === 'Under Maintenance' || v.status === 'Out of Service').length },
  ]

  // Dynamic Alerts Requiring Attention
  const attentionAlerts = useMemo(() => {
    const items: {
      id: string
      title: string
      detail: string
      badge: string
      color: 'coral' | 'gold' | 'teal'
      onClick: () => void
    }[] = []

    vehicles.forEach((v) => {
      const comp = getBusCompliance(v.id)
      if (comp.expiredCount > 0) {
        items.push({
          id: `exp-${v.id}`,
          title: `${v.registrationNumber} · Expired legal document`,
          detail: comp.blockReasons[0] ?? 'Review legal compliance immediately',
          badge: 'Critical',
          color: 'coral',
          onClick: () => {
            setSelectedVehicleId(v.id)
            setActivePage('Fleet')
          },
        })
      }
      if (v.criticalDefectOpen) {
        items.push({
          id: `def-${v.id}`,
          title: `${v.registrationNumber} · Safety defect reported`,
          detail: 'Restricted from new trips until maintenance clears defect',
          badge: 'Needs action',
          color: 'coral',
          onClick: () => {
            setSelectedVehicleId(v.id)
            setActivePage('Fleet')
          },
        })
      }
    })

    const unackSpeeds = speedEvents.filter((s) => !s.acknowledged)
    if (unackSpeeds.length > 0) {
      items.push({
        id: 'spd-alerts',
        title: `${unackSpeeds.length} overspeed alert(s) to review`,
        detail: `${unackSpeeds[0].recordedSpeedKmh} km/h at ${unackSpeeds[0].location}`,
        badge: 'Speed',
        color: 'gold',
        onClick: () => setActivePage('GPS & Speed'),
      })
    }

    const missingEvidence = attendanceEvents.filter((e) => e.evidenceState === 'Missing evidence')
    if (missingEvidence.length > 0) {
      const stu = students.find((s) => s.id === missingEvidence[0].studentId)
      items.push({
        id: 'miss-ev',
        title: `${missingEvidence.length} missing student arrival event(s)`,
        detail: `${stu?.fullName ?? 'Student'} boarded without arrival confirmation`,
        badge: 'Evidence',
        color: 'coral',
        onClick: () => {
          if (stu) setSelectedStudentId(stu.id)
          setActivePage('Student evidence')
        },
      })
    }

    drivers.forEach((d) => {
      const elig = getDriverEligibility(d.id)
      if (!elig.eligible) {
        items.push({
          id: `drv-${d.id}`,
          title: `Driver ${d.fullName} · Licence ${elig.licenceStatus}`,
          detail: elig.reasons[0] ?? 'Update driver licence',
          badge: 'HR / Transport',
          color: 'gold',
          onClick: () => {
            setSelectedDriverId(d.id)
            setActivePage('Drivers')
          },
        })
      }
    })

    return items
  }, [vehicles, speedEvents, attendanceEvents, students, drivers, getBusCompliance, getDriverEligibility])

  // Table rows derived from connected store for list-based pages
  const tableRows = useMemo<OperationsRow[]>(() => {
    switch (effectivePage) {
      case 'Students':
        return students.map((s) => {
          const bus = vehicles.find((v) => v.id === s.assignedVehicleId)
          return {
            student: s.fullName,
            studentId: s.admissionNumber,
            class: s.className,
            route: `${s.routeCode} · ${s.assignedStop}`,
            bus: bus?.registrationNumber ?? '—',
            guardian: `${s.guardianName} (${s.guardianPhone})`,
            status: s.status,
          }
        })
      case 'Attendance':
        return attendanceEvents.map((e) => {
          const stu = students.find((s) => s.id === e.studentId)
          const bus = vehicles.find((v) => v.id === e.vehicleId)
          return {
            student: stu?.fullName ?? e.studentId,
            date: e.eventDate,
            stage: e.eventType,
            bus: bus?.registrationNumber ?? '—',
            time: e.timestamp,
            method: e.method,
            status: e.evidenceState,
          }
        })
      case 'Staff':
        return staffMembers.map((m) => ({
          staff: m.fullName,
          staffId: m.staffNumber,
          department: m.department,
          role: m.role,
          branch: m.branch,
          status: m.status,
        }))
      case 'Trips & routes':
        return trips.map((t) => {
          const bus = vehicles.find((v) => v.id === t.vehicleId)
          const drv = drivers.find((d) => d.id === t.driverId)
          return {
            trip: t.name,
            date: t.date,
            vehicle: bus?.registrationNumber ?? t.vehicleId,
            driver: drv?.fullName ?? '—',
            attendant: t.attendantName,
            departure: t.scheduledDeparture,
            arrival: t.actualArrival ?? '—',
            status: t.status,
          }
        })
      case 'Inspections':
        return inspections.map((ins) => {
          const bus = vehicles.find((v) => v.id === ins.vehicleId)
          return {
            vehicle: bus?.registrationNumber ?? ins.vehicleId,
            inspector: ins.inspectorName,
            date: `${ins.date} ${ins.time}`,
            odometer: `${ins.odometerKm.toLocaleString()} km`,
            result: ins.defectNotes ?? `${ins.passedItems}/${ins.totalItems} passed`,
            status: ins.result,
          }
        })
      case 'Repairs':
        return repairs.map((r) => {
          const bus = vehicles.find((v) => v.id === r.vehicleId)
          return {
            job: r.jobCode,
            vehicle: bus?.registrationNumber ?? r.vehicleId,
            priority: r.priority,
            issue: r.issue,
            workshop: r.workshop,
            cost: formatTzs(r.estimatedCostTzs),
            status: r.status,
          }
        })
      case 'Inventory':
        return inventory.map((p) => ({
          part: p.name,
          code: p.code,
          category: p.category,
          supplier: p.supplierName ?? suppliers.find((s) => s.id === p.supplierId)?.name ?? '—',
          stock: `${p.stock} ${p.unit}`,
          minimum: `${p.minimum} ${p.unit}`,
          unitCost: formatTzs(p.unitCostTzs),
          status: p.stock <= p.minimum ? 'Low stock' : 'In stock',
        }))
      case 'Fuel & costs':
        return expenses.map((e) => {
          const bus = vehicles.find((v) => v.id === e.vehicleId)
          return {
            date: e.date,
            vehicle: bus?.registrationNumber ?? e.vehicleId,
            category: e.category,
            supplier: e.supplierName ?? '—',
            description: e.description,
            amount: formatTzs(e.amountTzs),
            reference: e.reference,
            status: e.approvalStatus,
          }
        })
      case 'Class registers':
        return classRegisters.flatMap((reg) =>
          reg.studentIds.map((stuId) => {
            const stu = students.find((s) => s.id === stuId)
            return {
              class: reg.className,
              session: reg.sessionLabel,
              date: reg.date,
              teacher: reg.teacherName,
              student: stu?.fullName ?? stuId,
              admission: stu?.admissionNumber ?? '—',
              status: reg.entries[stuId] ?? 'Unmarked',
            }
          }),
        )
      case 'Reports':
        return [
          { report: 'Fleet legal compliance & expiry register', category: 'Compliance', period: 'Current', records: `${legalDocuments.length} docs`, format: 'CSV · PDF', status: 'Ready' },
          { report: 'Student transport boarding & arrival evidence', category: 'Transport Evidence', period: 'Day / Week / Month / Year', records: `${attendanceEvents.length} events`, format: 'CSV · PDF', status: 'Ready' },
          { report: 'Bus operating costs, fuel km/L & budget report', category: 'Finance', period: 'December 2026', records: `${expenses.length} entries`, format: 'CSV · Excel', status: 'Ready' },
          { report: 'Driver licence, punctuality & speed alert log', category: 'Drivers', period: 'December 2026', records: `${drivers.length} drivers`, format: 'CSV · PDF', status: 'Ready' },
          { report: 'Document attachments & system audit trail', category: 'Governance', period: 'All time', records: `${attachments.length} files`, format: 'CSV', status: 'Ready' },
        ]
      default:
        return []
    }
  }, [effectivePage, students, vehicles, attendanceEvents, drivers, staffMembers, trips, inspections, repairs, inventory, suppliers, expenses, classRegisters, legalDocuments, attachments])

  const supplierRows = useMemo<OperationsRow[]>(() => {
    return suppliers.map((s) => ({
      supplier: s.name,
      code: s.supplierCode,
      category: s.category,
      contact: s.contactPerson,
      phone: s.phone,
      tin: s.tinNumber,
      terms: s.paymentTerms,
      status: s.status,
    }))
  }, [suppliers])

  const copy = pageCopy[effectivePage]
  const formSpec = getRecordFormSpec(formPage)

  const openAction = (action: string, targetFormPage?: string) => {
    setFormPage(targetFormPage ?? (effectivePage === 'Overview' ? 'Students' : effectivePage))
    setQuickAction(action)
    setModalOpen(true)
  }

  const saveAction = (data: FormData) => {
    const val = (k: string, fb = '') => String(data.get(k) ?? '').trim() || fb
    const detectFormat = (fileName: string) => {
      const lower = fileName.toLowerCase()
      if (lower.endsWith('.jpg')) return 'JPG' as const
      if (lower.endsWith('.jpeg')) return 'JPEG' as const
      if (lower.endsWith('.png')) return 'PNG' as const
      return 'PDF' as const
    }

    if (formPage === 'Students') {
      const routeCode = val('route', routes[0]?.code ?? 'R-04')
      const busId = val('bus')
      const matchedBus = vehicles.find((v) => v.id === busId) ?? vehicles.find((v) => v.assignedRouteCode === routeCode) ?? vehicles[0]
      const pref = val('notificationPreference', 'SMS') as 'SMS' | 'WhatsApp' | 'Email' | 'Push'
      addStudent({
        admissionNumber: val('studentId', `GD-2026-0${students.length + 315}`),
        fullName: val('student', 'New Student'),
        className: val('class', 'Standard 4A'),
        academicYear: val('academicYear', '2026'),
        branch: val('branch', activeBranch === 'All campuses' ? 'Main Campus' : activeBranch),
        routeCode,
        assignedStop: val('boardingPoint', 'Mbezi Mwisho'),
        assignedVehicleId: matchedBus?.id ?? 'veh-001',
        parentId: val('parentId', 'par-001'),
        guardianName: val('guardian', 'Guardian'),
        guardianPhone: val('guardianPhone', '+255 7XX XXX XXX'),
        guardianEmail: val('guardianEmail', 'parent@example.com'),
        relationship: val('relationship', 'Parent'),
        notificationChannels: [pref],
        status: (val('status', 'Active') as 'Active' | 'Pending' | 'Inactive'),
      })
      toast.success('Student linked to route and transport roster.')
    } else if (formPage === 'Attendance') {
      const res = recordBusAttendanceEvent({
        studentId: val('studentId', students[0]?.id ?? ''),
        tripId: val('tripId', trips[0]?.id ?? ''),
        eventType: val('eventType', 'Morning boarding') as TransportEventType,
        method: val('method', 'QR scan') === 'Manual list' ? 'Manual list' : 'QR scan',
        manualReason: val('manualReason') || undefined,
        recorderName: val('recorderName', 'Rehema Peter'),
        deviceId: 'TAB-BUS01-A',
      })
      if (!res.ok) {
        toast.error(res.message)
        return
      }
      toast.success(res.message)
    } else if (formPage === 'Staff') {
      const fullName = val('staff', 'New Staff Member')
      const staffNumber = val('staffId', `STF-0${staffMembers.length + 1}`).toUpperCase()
      const phone = val('phone', '+255 7XX XXX XXX')
      const email = val('email', `${fullName.toLowerCase().replace(/\s+/g, '.')}@mwangaza.ac.tz`).toLowerCase()
      const branch = val('branch', activeBranch === 'All campuses' ? 'Main Campus' : activeBranch)
      const department = val('department', 'Transport')
      const role = val('role', 'Teacher') as UserRole
      const status = val('status', 'Active') as StaffMember['status']

      let linkedDriverId: string | undefined
      if (role === 'Driver') {
        const createdDriver = addDriver({
          staffNumber,
          fullName,
          phone,
          email,
          branch,
          residentialAddress: 'Dar es Salaam',
          emergencyContactName: 'Emergency contact',
          emergencyContactPhone: phone,
          employmentStatus: status === 'On leave' ? 'On Leave' : status === 'Suspended' ? 'Suspended' : 'Active',
          employmentDate: TODAY_ISO,
          assignedVehicleId: null,
          assignedRouteCode: null,
          punctualityPct: 100,
          attendancePct: 100,
          tripsCompletedMonth: 0,
          safetyScore: 100,
        })
        linkedDriverId = createdDriver.id
        const licenceNumber = val('licenceNumber')
        if (licenceNumber) {
          addDriverQualification({
            driverId: createdDriver.id,
            title: `Tanzania Driving Licence (${val('licenceClass', 'C1 · PSV')})`,
            type: 'Driving Licence',
            referenceNumber: licenceNumber,
            licenceClass: val('licenceClass', 'C1 · PSV'),
            issuingAuthority: 'Tanzania Police Traffic / TRA',
            issueDate: TODAY_ISO,
            expiryDate: val('licenceExpiry', '2028-12-12'),
            verificationStatus: 'Pending Verification',
          })
        }
      }

      addStaffMember({
        staffNumber,
        fullName,
        email,
        phone,
        department,
        role,
        branch,
        status,
        linkedDriverId,
      })
      toast.success(
        role === 'Driver'
          ? `${fullName} added to Staff and Driver Management.`
          : `${fullName} added to Staff directory.`,
      )
    } else if (formPage === 'Trips & routes') {
      const vehicleId = val('vehicleId', vehicles[0]?.id ?? 'veh-001')
      const bus = vehicles.find((v) => v.id === vehicleId) ?? vehicles[0]
      const routeCode = val('routeCode', bus?.assignedRouteCode ?? 'R-04')
      const routeObj = routes.find((r) => r.code === routeCode)
      const res = addTrip({
        name: val('trip', `Trip · ${routeCode}`),
        routeCode,
        direction: val('direction', 'Morning pickup') === 'Afternoon return' ? 'Afternoon return' : 'Morning pickup',
        date: val('serviceDate', TODAY_ISO),
        vehicleId: bus?.id ?? vehicleId,
        driverId: val('driverId', bus?.assignedDriverId ?? drivers[0]?.id ?? 'drv-001'),
        attendantName: val('attendant', 'Rehema Peter'),
        scheduledDeparture: val('departure', '06:30'),
        status: 'Scheduled',
        expectedStudents: Number(val('studentCount', '24')) || 24,
        distanceKm: Number(val('distanceKm', String(routeObj?.distanceKm ?? 18))) || 18,
      })
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      toast.success('Trip created and scheduled.')
    } else if (formPage === 'Inspections') {
      const vehicleId = val('vehicleId', vehicles[0]?.id ?? 'veh-001')
      const bus = vehicles.find((v) => v.id === vehicleId) ?? vehicles[0]
      const checklistKeys = [
        'brakes', 'tyres', 'steering', 'headlights', 'indicators',
        'seat_belts', 'emergency_exit', 'first_aid_kit', 'fire_extinguisher', 'oil_and_coolant',
      ]
      const passedItems = checklistKeys.filter((k) => val(k, 'Good') === 'Good').length
      const selectedResult = val('result', 'Good') as 'Good' | 'Defect' | 'Restricted'
      const result = passedItems < 10 && selectedResult === 'Good' ? 'Defect' : selectedResult
      const evidenceName = val('evidenceFileName')
      if (evidenceName) {
        uploadAttachment({
          entityType: 'VEHICLE',
          entityId: bus?.id ?? vehicleId,
          entityLabel: `Bus ${bus?.registrationNumber ?? vehicleId}`,
          title: evidenceName,
          category: 'Inspection',
          fileName: evidenceName,
          fileFormat: detectFormat(evidenceName),
          fileSizeKb: 420,
          referenceNumber: `INS-${TODAY_ISO}`,
          issueDate: val('date', TODAY_ISO),
          uploadedBy: val('inspector', 'Driver'),
        })
      }
      addInspection({
        vehicleId: bus?.id ?? vehicleId,
        driverId: bus?.assignedDriverId ?? 'drv-001',
        inspectorName: val('inspector', 'Driver'),
        date: val('date', TODAY_ISO),
        time: val('time', '06:00'),
        odometerKm: Number(val('mileage', String(bus?.odometerKm ?? 48000))) || 48000,
        passedItems,
        totalItems: 10,
        result,
        defectNotes: val('defectNotes') || undefined,
      })
      toast.success(
        result === 'Good'
          ? `Pre-trip inspection passed (${passedItems}/10).`
          : `Defect logged (${passedItems}/10 passed); bus restricted from dispatch.`,
      )
    }

    const resolveSupplierFromForm = (defaultCat: SupplierCategory): { supplierId?: string; supplierName?: string } => {
      const supId = val('supplierId')
      if (!supId) return {}
      if (supId === '__new__') {
        const created = addSupplier({
          supplierCode: val('newSupplierCode', `SUP-${String(suppliers.length + 1).padStart(3, '0')}`).toUpperCase(),
          name: val('newSupplierName', 'New Supplier'),
          category: val('newSupplierCategory', defaultCat) as SupplierCategory,
          contactPerson: val('newSupplierContact', 'Account contact'),
          phone: val('newSupplierPhone', '+255 7XX XXX XXX'),
          email: val('newSupplierEmail'),
          tinNumber: val('newSupplierTin', '100-000-000'),
          vrnNumber: val('newSupplierVrn') || undefined,
          address: val('newSupplierAddress', 'Dar es Salaam'),
          city: val('newSupplierCity', 'Dar es Salaam'),
          paymentTerms: val('newSupplierPaymentTerms', 'Net 30') as SupplierPaymentTerms,
          bankOrMpesaDetails: val('newSupplierBank') || undefined,
          status: val('newSupplierStatus', 'Active') as Supplier['status'],
          notes: val('newSupplierNotes') || undefined,
        })
        return { supplierId: created.id, supplierName: created.name }
      }
      const existing = suppliers.find((s) => s.id === supId)
      return { supplierId: supId, supplierName: existing?.name }
    }

    if (formPage === 'Repairs') {
      const vehicleId = val('vehicleId', vehicles[0]?.id ?? 'veh-001')
      const bus = vehicles.find((v) => v.id === vehicleId) ?? vehicles[0]
      const jobCode = val('job', `RJ-2026-0${43 + repairs.length}`)
      const { supplierId, supplierName } = resolveSupplierFromForm('Workshop & repairs')
      const evidenceName = val('evidenceFileName')
      let attachmentId: string | undefined
      if (evidenceName) {
        const att = uploadAttachment({
          entityType: 'MAINTENANCE',
          entityId: bus?.id ?? vehicleId,
          entityLabel: `Repair ${jobCode} · ${bus?.registrationNumber ?? vehicleId}`,
          title: evidenceName,
          category: 'Maintenance',
          fileName: evidenceName,
          fileFormat: detectFormat(evidenceName),
          fileSizeKb: 480,
          referenceNumber: jobCode,
          issueDate: val('date', TODAY_ISO),
          uploadedBy: activeRole,
        })
        attachmentId = att.id
      }
      addRepair({
        jobCode,
        vehicleId: bus?.id ?? vehicleId,
        issue: val('issue', 'Mechanical check'),
        priority: val('priority', 'Normal') as RepairJob['priority'],
        workshop: supplierName ?? 'Mikocheni Auto Care',
        supplierId,
        estimatedCostTzs: Number(val('estimatedCost', '0')) || 0,
        actualCostTzs: Number(val('actualCost', '0')) || 0,
        reportedAt: val('date', TODAY_ISO),
        status: val('status', 'Reported') as RepairJob['status'],
        attachmentId,
      })
      toast.success(`Repair job ${jobCode} logged.`)
    } else if (formPage === 'Inventory') {
      const { supplierId, supplierName } = resolveSupplierFromForm('Spare parts')
      addInventoryPart(
        {
          code: val('code', `PRT-${inventory.length + 10}`).toUpperCase(),
          name: val('part', 'Spare part'),
          category: val('category', 'Other'),
          stock: Number(val('quantity', '1')) || 1,
          minimum: Number(val('minimum', '2')) || 2,
          unit: val('unit', 'pcs'),
          unitCostTzs: Number(val('unitCost', '10000')) || 10000,
          supplierId,
          supplierName,
        },
        {
          supplier: supplierName,
          reference: val('reference'),
          receivedDate: val('receivedDate', TODAY_ISO),
        },
      )
      toast.success(`Inventory stock receipt logged${supplierName ? ` from ${supplierName}` : ''}.`)
    } else if (formPage === 'Suppliers') {
      const { supplierName } = resolveSupplierFromForm('Spare parts')
      toast.success(`Supplier ${supplierName ?? ''} added to directory.`)
    } else if (formPage === 'Fuel & costs') {
      const vehicleId = val('vehicleId', vehicles[0]?.id ?? 'veh-001')
      const bus = vehicles.find((v) => v.id === vehicleId) ?? vehicles[0]
      const category = val('category', 'Fuel') as ExpenseCategory
      const amountTzs = Number(val('amount', '0')) || 0
      const litresVal = Number(val('quantity', '0')) || 0
      const reference = val('reference', `REF-${Date.now()}`)
      const { supplierId, supplierName } = resolveSupplierFromForm('Fuel & lubricants')
      const receiptName = val('receiptFileName')
      let attachmentId: string | undefined
      if (receiptName) {
        const att = uploadAttachment({
          entityType: 'EXPENSE',
          entityId: bus?.id ?? vehicleId,
          entityLabel: `Expense ${reference} · ${bus?.registrationNumber ?? vehicleId}`,
          title: receiptName,
          category,
          fileName: receiptName,
          fileFormat: detectFormat(receiptName),
          fileSizeKb: 390,
          referenceNumber: reference,
          issueDate: val('date', TODAY_ISO),
          uploadedBy: val('recordedBy', activeRole),
        })
        attachmentId = att.id
      }
      addExpense({
        vehicleId: bus?.id ?? vehicleId,
        date: val('date', TODAY_ISO),
        category,
        amountTzs,
        litres: category === 'Fuel' && litresVal > 0 ? litresVal : undefined,
        pricePerLitre: category === 'Fuel' && litresVal > 0 ? Math.round(amountTzs / litresVal) : undefined,
        odometerKm: Number(val('odometer', '0')) || undefined,
        description: val('notes', `${category} expense`),
        reference,
        responsiblePerson: val('recordedBy', 'Staff'),
        supplierId,
        supplierName,
        approvalStatus: val('approvalStatus', 'Pending') as 'Pending' | 'Approved' | 'Rejected',
        attachmentId,
      })
      toast.success(`${category} expense (${formatTzs(amountTzs)}) saved.`)
    }
    setModalOpen(false)
  }

  const exportCurrentCsv = () => {
    if (tableRows.length === 0) {
      toast.info('Open a module table or Student Transport Reports to export.')
      return
    }
    const headers = Object.keys(tableRows[0])
    const csv = [
      headers.join(','),
      ...tableRows.map((row) => headers.map((h) => `"${String(row[h] ?? '').replace(/"/g, '""')}"`).join(',')),
    ].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `go-drop-${effectivePage.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`
    a.click()
    URL.revokeObjectURL(url)
    toast.success(`Exported ${effectivePage} CSV.`)
  }

  const navBadgeFor = (name: string): string | undefined => {
    if (name === 'Fleet') {
      const restricted = vehicles.filter((v) => getBusCompliance(v.id).tripBlocked).length
      return restricted > 0 ? String(restricted) : undefined
    }
    if (name === 'Notifications') {
      const unack = notificationLogs.filter((n) => !n.acknowledged).length
      return unack > 0 ? String(unack) : undefined
    }
    if (name === 'GPS & Speed') {
      const cnt = speedEvents.filter((s) => !s.acknowledged).length
      return cnt > 0 ? String(cnt) : undefined
    }
    if (name === 'Repairs') {
      const open = repairs.filter((r) => r.status !== 'Cleared').length
      return open > 0 ? String(open) : undefined
    }
    return undefined
  }

  const statCards = [
    {
      title: 'Total buses',
      value: String(filteredOverviewBuses.length),
      note: `${activeOnTripsCount} active on trips / routes`,
      trend: 'View fleet',
      icon: Bus,
      fill: Math.round((activeOnTripsCount / Math.max(1, filteredOverviewBuses.length)) * 100),
      tone: 'green',
      onClick: () => setActivePage('Fleet'),
    },
    {
      title: 'GPS connected',
      value: `${gpsDevices.filter((g) => g.connectivity === 'Connected').length} / ${vehicles.length}`,
      note: `${gpsDevices.filter((g) => g.connectivity !== 'Connected').length} tracker(s) unavailable`,
      trend: 'Live telemetry',
      icon: Radio,
      fill: Math.round((gpsDevices.filter((g) => g.connectivity === 'Connected').length / Math.max(1, vehicles.length)) * 100),
      tone: 'blue',
      onClick: () => setActivePage('GPS & Speed'),
    },
    {
      title: 'Legal documents due',
      value: String(legalDocsDueCount),
      note: 'Expired, pending or expiring ≤30d',
      trend: 'Review compliance',
      icon: FileCheck2,
      fill: Math.max(15, 100 - legalDocsDueCount * 15),
      tone: 'orange',
      onClick: () => setActivePage('Documents'),
    },
    {
      title: 'Maintenance & defects',
      value: String(maintenanceCount),
      note: `${repairs.filter((r) => r.status !== 'Cleared').length} open repair jobs`,
      trend: 'Workshop queue',
      icon: Wrench,
      fill: Math.max(20, maintenanceCount * 30),
      tone: 'violet',
      onClick: () => setActivePage('Repairs'),
    },
  ]

  return (
    <TooltipProvider>
      <div className="app-shell">
        <aside className={cn('sidebar', mobileNav && 'sidebar-open')}>
          <div className="brand-row">
            <div className="brand-mark"><Bus aria-hidden="true" /></div>
            <div className="brand-copy"><span>go drop</span><small>TRANSPORT &amp; EVIDENCE</small></div>
            <Button variant="ghost" size="icon" className="mobile-close" aria-label="Close navigation" onClick={() => setMobileNav(false)}><X /></Button>
          </div>

          <div className="mt-4">
            <Select value={activeBranch} onValueChange={(v) => setActiveBranch(v ?? 'All campuses')}>
              <SelectTrigger className="h-10 w-full rounded-xl border-[#e6ece8] bg-white px-2.5 text-left text-[11px]">
                <div className="flex items-center gap-2 truncate">
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-[#e8efe4] text-[11px] font-bold text-[#124c42]">M</span>
                  <span className="truncate font-semibold text-[#19332e]">{activeBranch}</span>
                </div>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="All campuses">Mwangaza · All campuses</SelectItem>
                <SelectItem value="Main Campus">Main Campus · Dar es Salaam</SelectItem>
                <SelectItem value="Masaki Annex">Masaki Annex</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="sidebar-divider" />

          <nav className="side-nav" aria-label="Main navigation">
            {navGroups.map((group) => {
              const visibleItems = group.items.filter((item) => canViewModule(item.name))
              if (visibleItems.length === 0) return null
              return (
                <div className="nav-group" key={group.label}>
                  <div className="nav-label">{group.label}</div>
                  {visibleItems.map(({ name, icon: Icon }) => {
                    const count = navBadgeFor(name)
                    return (
                      <button
                        key={name}
                        className={cn('nav-item', effectivePage === name && 'nav-active')}
                        onClick={() => {
                          setActivePage(name)
                          setSearch('')
                          setMobileNav(false)
                        }}
                      >
                        <Icon className="nav-icon" aria-hidden="true" />
                        <span>{name}</span>
                        {count && <span className="nav-count">{count}</span>}
                      </button>
                    )
                  })}
                </div>
              )
            })}
          </nav>

          <div className="sidebar-bottom">
            <div className="mb-2 rounded-xl border border-[#e6ece8] bg-[#f7faf8] p-2.5">
              <label className="mb-1 block text-[8px] font-bold uppercase tracking-wider text-[#76857f]">
                Active role preview
              </label>
              <Select
                value={activeRole}
                onValueChange={(v) => {
                  if (!v) return
                  const next = v as UserRole
                  setActiveRole(next)
                  if (next === 'Parent') setActivePage('Parent portal')
                  else if (next === 'Driver') setActivePage('Driver portal')
                  toast.info(`Switched view permissions to ${next}.`)
                }}
              >
                <SelectTrigger className="h-8 bg-white text-[10px]" aria-label="Switch active role">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ALL_ROLES.map((r) => (
                    <SelectItem key={r} value={r}>{r}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {activeRole === 'Parent' && (
                <Select value={activeParentId} onValueChange={(v) => v && setActiveParentId(v)}>
                  <SelectTrigger className="mt-1.5 h-7 bg-white text-[9px]" aria-label="Choose parent account">
                    <SelectValue>
                      {(val: string | null) => {
                        const g = guardians.find((item) => item.id === val)
                        if (!g) return val ?? ''
                        const childCount = getStudentsForGuardian(g.id).length
                        return `${g.fullName} (${childCount})`
                      }}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {guardians.map((g) => {
                      const childCount = getStudentsForGuardian(g.id).length
                      return (
                        <SelectItem key={g.id} value={g.id}>
                          {g.fullName} ({childCount} {childCount === 1 ? 'child' : 'children'} · {g.accountStatus})
                        </SelectItem>
                      )
                    })}
                  </SelectContent>
                </Select>
              )}
            </div>

            {activeRole !== 'Parent' && (
              <button
                className={cn('nav-item bottom-link', effectivePage === 'Access control' && 'nav-active')}
                onClick={() => {
                  setActivePage('Access control')
                  setSearch('')
                  setMobileNav(false)
                }}
              >
                <Settings2 className="nav-icon" />Access control
              </button>
            )}

            <div className="user-card">
              <Avatar className="user-avatar"><AvatarFallback>AM</AvatarFallback></Avatar>
              <div className="user-meta">
                <strong>{activeRole === 'Parent' ? 'Parent Portal' : 'Anna Mwakalinga'}</strong>
                <small>{activeRole}</small>
              </div>
              <Tooltip>
                <TooltipTrigger
                  render={
                    <button
                      aria-label="Reset sample data"
                      className="dots-button"
                      onClick={() => {
                        resetDemoData()
                        toast.success('Reset Go Drop data to initial defaults.')
                      }}
                    />
                  }
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </TooltipTrigger>
                <TooltipContent>Reset sample data</TooltipContent>
              </Tooltip>
            </div>
          </div>
        </aside>

        <main className="main-area">
          <header className="topbar">
            <div className="topbar-left">
              <Button variant="ghost" size="icon" className="mobile-menu" aria-label="Open navigation" onClick={() => setMobileNav(true)}>
                <Menu />
              </Button>
              <div className="breadcrumb">
                <span>Go Drop</span>
                <ChevronRight />
                <strong>{effectivePage}</strong>
              </div>
            </div>
            <div className="topbar-actions">
              <Badge variant="outline" className="hidden border-[#d7e5dd] bg-[#f4f8f5] text-[9px] text-[#176f5f] sm:inline-flex">
                Role: {activeRole}
              </Badge>
              <div className="live-indicator"><span /> School day live</div>
              <span className="topbar-date"><CalendarDays /> Fri, Dec 12, 2026</span>
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      variant="outline"
                      size="icon"
                      className="notification-button"
                      aria-label="Notifications"
                      onClick={() => setShowAlerts(!showAlerts)}
                    />
                  }
                >
                  <Bell />
                </TooltipTrigger>
                <TooltipContent>Notifications</TooltipContent>
              </Tooltip>
              <Avatar className="top-avatar"><AvatarFallback>AM</AvatarFallback></Avatar>
            </div>
          </header>

          {showAlerts && (
            <div className="notification-popover">
              <div className="notification-head">
                <strong>Alerts requiring attention</strong>
                <Badge variant="secondary">{attentionAlerts.length} active</Badge>
              </div>
              {attentionAlerts.slice(0, 4).map((alert) => (
                <button
                  className="notification-item"
                  key={alert.id}
                  onClick={() => {
                    alert.onClick()
                    setShowAlerts(false)
                  }}
                >
                  <span className={`task-icon ${alert.color}`}><ShieldAlert /></span>
                  <span>
                    <strong>{alert.title}</strong>
                    <small>{alert.detail}</small>
                  </span>
                </button>
              ))}
              <Button
                variant="outline"
                size="sm"
                className="mt-2 h-7 w-full text-[10px]"
                onClick={() => {
                  setActivePage('Notifications')
                  setShowAlerts(false)
                }}
              >
                Open Notifications Center
              </Button>
            </div>
          )}

          {effectivePage === 'Live tracking' ? (
            <div className="h-[calc(100dvh-62px)] overflow-hidden">
              <LiveTrackingPage
                onOpenBusProfile={(vehId) => {
                  setSelectedVehicleId(vehId)
                  setActivePage('Fleet')
                }}
                onOpenGpsLogs={() => setActivePage('GPS & Speed')}
              />
            </div>
          ) : (
          <div className="page-content">
            {effectivePage === 'Overview' ? (
              <div key="overview">
                  <div className="welcome-row">
                    <div>
                      <div className="eyebrow"><span className="eyebrow-dot" /> FRIDAY, 12 DECEMBER 2026 · {activeBranch.toUpperCase()}</div>
                      <h1>Go Drop – Transport Overview <span className="wave">✦</span></h1>
                      <p className="welcome-subtitle">
                        Live legal compliance, GPS tracking, student attendance evidence and operating costs across Mwangaza Academy.
                      </p>
                    </div>
                    <div className="welcome-actions">
                      <Button variant="outline" onClick={() => setActivePage('Live tracking')}>
                        <MapPin data-icon="inline-start" />Live tracking
                      </Button>
                      <Button variant="outline" onClick={() => setActivePage('Reports')}>
                        <Download data-icon="inline-start" />Reports
                      </Button>
                      <Button className="primary-action" onClick={() => setActivePage('Fleet')}>
                        <Bus data-icon="inline-start" />Open Fleet Profiles
                      </Button>
                    </div>
                  </div>

                  {/* Overview Filters Bar (Section 6) */}
                  <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-[#e6ece8] bg-white px-3.5 py-2.5">
                    <span className="flex items-center gap-1.5 text-[10px] font-semibold text-[#52645e]">
                      <SlidersHorizontal className="h-3.5 w-3.5 text-[#176f5f]" /> Dashboard filters:
                    </span>
                    <Select value={activeBranch} onValueChange={(v) => setActiveBranch(v ?? 'All campuses')}>
                      <SelectTrigger className="h-7 w-[155px] text-[10px]"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="All campuses">All campuses</SelectItem>
                        <SelectItem value="Main Campus">Main Campus</SelectItem>
                        <SelectItem value="Masaki Annex">Masaki Annex</SelectItem>
                      </SelectContent>
                    </Select>
                    <Select value={routeFilter} onValueChange={(v) => setRouteFilter(v ?? 'All routes')}>
                      <SelectTrigger className="h-7 w-[165px] text-[10px]"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="All routes">All routes</SelectItem>
                        {routes.map((r) => (
                          <SelectItem key={r.code} value={r.code}>{r.code} · {r.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Select value={busStatusFilter} onValueChange={(v) => setBusStatusFilter(v ?? 'All statuses')}>
                      <SelectTrigger className="h-7 w-[195px] text-[10px]"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="All statuses">All bus statuses</SelectItem>
                        <SelectItem value="On Trip">On Trip</SelectItem>
                        <SelectItem value="Assigned to Route">Assigned to Route</SelectItem>
                        <SelectItem value="Restricted – Safety Defect">Restricted – Safety Defect</SelectItem>
                        <SelectItem value="Restricted – Legal Document Expired">Restricted – Legal Document Expired</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* KPI Stat Cards */}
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

                  {/* Transport Evidence Monitoring + Live Fleet Map */}
                  <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
                    <div className="lg:col-span-8">
                      <FleetGpsMap
                        compact
                        onOpenLiveTracking={() => setActivePage('Live tracking')}
                        onSelectVehicle={(id) => {
                          setSelectedVehicleId(id)
                          setActivePage('Fleet')
                        }}
                      />
                    </div>

                    <div className="flex flex-col gap-3 lg:col-span-4">
                      <Card className="chart-card">
                        <CardHeader className="chart-header">
                          <div>
                            <CardTitle>Transport monitoring</CardTitle>
                            <p>Separate boarding &amp; arrival evidence today</p>
                          </div>
                          <Button variant="ghost" size="icon-sm" aria-label="Open Student evidence" onClick={() => setActivePage('Student evidence')}>
                            <ArrowRight />
                          </Button>
                        </CardHeader>
                        <CardContent className="space-y-4 pt-3">
                          <div>
                            <div className="mb-1 flex justify-between text-[11px]">
                              <span className="text-[#52645e]">Student boarding evidence</span>
                              <strong className="text-[#176f5f]">{boardingPct}%</strong>
                            </div>
                            <Progress value={boardingPct} />
                            <span className="mt-1 block text-[9px] text-[#89958f]">
                              {boardingEventsToday} of {students.length} assigned students recorded
                            </span>
                          </div>
                          <div>
                            <div className="mb-1 flex justify-between text-[11px]">
                              <span className="text-[#52645e]">Arrival at school evidence</span>
                              <strong className="text-[#176f5f]">{arrivalPct}%</strong>
                            </div>
                            <Progress value={arrivalPct} />
                            <span className="mt-1 block text-[9px] text-[#89958f]">
                              {arrivalEventsToday} of {students.length} arrival scans verified independently
                            </span>
                          </div>
                          <Separator />
                          <div className="flex items-center justify-between text-[10px]">
                            <span className="text-[#76857f]">Manual fallback entries today</span>
                            <Badge variant="secondary" className="text-[9px]">
                              {attendanceEvents.filter((e) => e.eventDate === TODAY_ISO && e.evidenceState === 'Manual entry').length} flagged
                            </Badge>
                          </div>
                          <Button variant="outline" className="fleet-link" onClick={() => setActivePage('Bus attendance')}>
                            Open QR &amp; trip capture <ArrowRight data-icon="inline-end" />
                          </Button>
                        </CardContent>
                      </Card>

                      <Card className="chart-card fleet-card">
                        <CardHeader className="chart-header">
                          <div>
                            <CardTitle>Fleet readiness</CardTitle>
                            <p>Compliance &amp; safety clearance</p>
                          </div>
                        </CardHeader>
                        <CardContent>
                          <div className="fleet-visual">
                            <div className="fleet-chart">
                              <ResponsiveContainer width="100%" height={115} minWidth={0}>
                                <BarChart data={fleetData} layout="vertical" margin={{ top: 4, right: 4, left: -25, bottom: 0 }}>
                                  <XAxis type="number" hide />
                                  <YAxis type="category" dataKey="name" axisLine={false} tickLine={false} tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }} />
                                  <ChartTooltip cursor={false} contentStyle={{ borderRadius: 10, borderColor: 'var(--border)', background: 'var(--card)', fontSize: 12 }} />
                                  <Bar dataKey="value" radius={[0, 5, 5, 0]} barSize={14} fill="var(--chart-green)" />
                                </BarChart>
                              </ResponsiveContainer>
                            </div>
                            <div className="fleet-total">
                              <Gauge />
                              <span><strong>{vehicles.length}</strong><small>total buses</small></span>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    </div>
                  </div>

                  {/* Attendance Trend & Alerts Requiring Attention */}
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
                        <Button variant="ghost" size="sm" onClick={() => setActivePage('Notifications')}>
                          View all <ArrowRight data-icon="inline-end" />
                        </Button>
                      </CardHeader>
                      <CardContent className="task-list">
                        {attentionAlerts.map((task) => (
                          <button className="task-row" key={task.id} onClick={task.onClick}>
                            <span className={`task-icon ${task.color}`}><ShieldAlert /></span>
                            <span className="task-main">
                              <strong>{task.title}</strong>
                              <small>{task.detail}</small>
                            </span>
                            <Badge variant="outline" className="text-[8px]">{task.badge}</Badge>
                            <ChevronRight className="task-arrow" />
                          </button>
                        ))}
                      </CardContent>
                    </Card>

                    <Card className="chart-card attendance-chart">
                      <CardHeader className="chart-header">
                        <div>
                          <CardTitle>Weekly transport attendance</CardTitle>
                          <p>Verified boarding &amp; arrival consistency</p>
                        </div>
                        <Select value={period} onValueChange={(value) => setPeriod(value ?? 'This week')}>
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
                          <span><i className="legend-green" />Verified</span>
                          <span><i className="legend-pale" />Missing / manual</span>
                          <span className="chart-total">92.4% <small>average</small></span>
                        </div>
                        <div className="chart-area">
                          <ResponsiveContainer width="100%" height={174} minWidth={0}>
                            <AreaChart data={trendData} margin={{ top: 12, right: 12, left: -20, bottom: 0 }}>
                              <defs>
                                <linearGradient id="presentFill" x1="0" y1="0" x2="0" y2="1">
                                  <stop offset="0%" stopColor="var(--chart-green)" stopOpacity={0.18} />
                                  <stop offset="95%" stopColor="var(--chart-green)" stopOpacity={0} />
                                </linearGradient>
                              </defs>
                              <CartesianGrid vertical={false} stroke="var(--chart-grid)" strokeDasharray="3 4" />
                              <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }} dy={9} />
                              <YAxis axisLine={false} tickLine={false} tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }} tickFormatter={(value) => `${value}%`} domain={[60, 100]} />
                              <ChartTooltip contentStyle={{ border: '1px solid var(--border)', borderRadius: 12, background: 'var(--card)', color: 'var(--foreground)', fontSize: 12 }} formatter={(value) => [`${value}%`, 'Verified']} />
                              <Area type="monotone" dataKey="present" stroke="var(--chart-green)" strokeWidth={2.5} fill="url(#presentFill)" activeDot={{ r: 5, fill: 'var(--chart-green)', stroke: 'var(--card)', strokeWidth: 3 }} />
                            </AreaChart>
                          </ResponsiveContainer>
                        </div>
                      </CardContent>
                    </Card>
                  </div>

                  <div className="footer-note">
                    <span><span className="sync-dot" />Connected Go Drop data store</span>
                    <span>All times in East Africa Time (EAT) · Africa/Dar_es_Salaam</span>
                    <button onClick={() => toast.info('Compliance, GPS, evidence and notification rules active.')}>
                      System status <ArrowUpRight />
                    </button>
                  </div>
              </div>
            ) : effectivePage === 'Parent portal' ? (
              <div key="parent-portal">
                <ParentPortal />
              </div>
            ) : effectivePage === 'Driver portal' ? (
              <div key="driver-portal">
                <DriverPortal onOpenBusAttendance={() => setActivePage('Bus attendance')} />
              </div>
            ) : effectivePage === 'Transport assignment' ? (
              <div key="transport-assignment">
                <RouteAssignmentModule />
              </div>
            ) : effectivePage === 'Fleet' ? (
              <div key="fleet">
                <FleetModule
                  selectedVehicleId={selectedVehicleId}
                  onSelectVehicle={setSelectedVehicleId}
                  onOpenDriver={(drvId) => {
                    setSelectedDriverId(drvId)
                    setActivePage('Drivers')
                  }}
                  onOpenStudent={(stuId) => {
                    setSelectedStudentId(stuId)
                    setActivePage('Student evidence')
                  }}
                />
              </div>
            ) : effectivePage === 'Drivers' ? (
              <div key="drivers">
                <DriverModule
                  selectedDriverId={selectedDriverId}
                  onSelectDriver={setSelectedDriverId}
                  onOpenBus={(vehId) => {
                    setSelectedVehicleId(vehId)
                    setActivePage('Fleet')
                  }}
                />
              </div>
            ) : effectivePage === 'Student evidence' ? (
              <div key="student-evidence">
                <StudentTransportModule
                  selectedStudentId={selectedStudentId}
                  onSelectStudent={setSelectedStudentId}
                  onOpenBus={(vehId) => {
                    setSelectedVehicleId(vehId)
                    setActivePage('Fleet')
                  }}
                />
              </div>
            ) : effectivePage === 'Documents' ? (
              <div key="documents">
                <DocumentCenterModule />
              </div>
            ) : effectivePage === 'Notifications' ? (
              <div key="notifications">
                <NotificationsCenterModule />
              </div>
            ) : effectivePage === 'GPS & Speed' ? (
              <div key="gps-speed" className="space-y-4">
                <div className="welcome-row module-welcome">
                  <div>
                    <div className="eyebrow"><span className="eyebrow-dot" />TELEMATICS &amp; ROAD SAFETY</div>
                    <h1>GPS &amp; speed monitoring</h1>
                    <p className="welcome-subtitle">
                      Live connected positions, truthful offline states, configurable speed thresholds, overspeed alerts and route deviations.
                    </p>
                  </div>
                  <div className="welcome-actions">
                    <Button className="primary-action" onClick={() => setActivePage('Live tracking')}>
                      <MapPin data-icon="inline-start" />Open Live Tracking
                    </Button>
                  </div>
                </div>
                <FleetGpsMap
                  onOpenLiveTracking={() => setActivePage('Live tracking')}
                  onSelectVehicle={(id) => {
                    setSelectedVehicleId(id)
                    setActivePage('Fleet')
                  }}
                />
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  <Card className="records-card">
                    <CardHeader><CardTitle className="text-[12px]">Over-speeding events ({speedEvents.length})</CardTitle></CardHeader>
                    <CardContent className="space-y-2">
                      {speedEvents.map((ev) => {
                        const bus = vehicles.find((v) => v.id === ev.vehicleId)
                        const drv = drivers.find((d) => d.id === ev.driverId)
                        return (
                          <div key={ev.id} className="flex items-center justify-between gap-2 rounded-xl border border-[#e6ece8] p-3 text-[10px]">
                            <div>
                              <strong className="text-[#bd5c4d]">{bus?.registrationNumber} · {ev.recordedSpeedKmh} km/h <span className="font-normal text-[#76857f]">(limit {ev.limitKmh} km/h)</span></strong>
                              <div className="text-[9px] text-[#52645e]">{drv?.fullName} · {ev.location}</div>
                              <div className="text-[8px] text-[#8a9690]">{ev.timestamp} · {ev.durationSec}s</div>
                            </div>
                            {ev.acknowledged ? (
                              <Badge variant="secondary" className="text-[8px]">Acknowledged</Badge>
                            ) : (
                              <Button size="sm" variant="outline" className="h-7 text-[9px]" onClick={() => { acknowledgeSpeedEvent(ev.id); toast.success('Speed alert acknowledged.') }}>
                                Acknowledge
                              </Button>
                            )}
                          </div>
                        )
                      })}
                    </CardContent>
                  </Card>
                  <Card className="records-card">
                    <CardHeader><CardTitle className="text-[12px]">Route deviations &amp; unplanned stops ({deviations.length})</CardTitle></CardHeader>
                    <CardContent className="space-y-2">
                      {deviations.map((dev) => {
                        const bus = vehicles.find((v) => v.id === dev.vehicleId)
                        return (
                          <div key={dev.id} className="flex items-center justify-between gap-2 rounded-xl border border-[#e6ece8] p-3 text-[10px]">
                            <div>
                              <strong className="text-[#a85e3d]">{bus?.registrationNumber} · {dev.type}</strong>
                              <div className="text-[9px] text-[#52645e]">{dev.location} ({dev.durationMin} min)</div>
                              <div className="text-[8px] text-[#8a9690]">{dev.notes}</div>
                            </div>
                            {dev.resolved ? (
                              <Badge variant="secondary" className="text-[8px]">Resolved</Badge>
                            ) : (
                              <Button size="sm" variant="outline" className="h-7 text-[9px]" onClick={() => { resolveDeviation(dev.id); toast.success('Deviation marked resolved.') }}>
                                Resolve
                              </Button>
                            )}
                          </div>
                        )
                      })}
                    </CardContent>
                  </Card>
                </div>
              </div>
            ) : (
              <div key={effectivePage}>
                  <div className="welcome-row module-welcome">
                    <div>
                      <div className="eyebrow"><span className="eyebrow-dot" />MWANGAZA ACADEMY · {activeBranch.toUpperCase()}</div>
                      <h1>{copy?.title ?? effectivePage}</h1>
                      <p className="welcome-subtitle">{copy?.subtitle ?? 'Manage your school operations in one place.'}</p>
                    </div>
                    {effectivePage !== 'Access control' && (
                      <div className="welcome-actions">
                        <Button variant="outline" onClick={exportCurrentCsv}>
                          <Download data-icon="inline-start" />Export CSV
                        </Button>
                        {effectivePage === 'Inventory' && (
                          <Button variant="outline" onClick={() => openAction('Add supplier', 'Suppliers')}>
                            <Plus data-icon="inline-start" />Add supplier
                          </Button>
                        )}
                        {effectivePage === 'Class registers' && (
                          <>
                            <Button
                              variant="outline"
                              onClick={() => {
                                setWizardEditStudent(null)
                                setWizardOpen(true)
                              }}
                            >
                              <Plus data-icon="inline-start" />Add student
                            </Button>
                            <Button className="primary-action" onClick={() => setClassRegisterModalOpen(true)}>
                              <Plus data-icon="inline-start" />New class register
                            </Button>
                          </>
                        )}
                        {effectivePage === 'Students' && (
                          <>
                            <Button variant="outline" onClick={() => setBulkImportOpen(true)}>
                              <FileSpreadsheet data-icon="inline-start" />Bulk Import CSV
                            </Button>
                            <Button
                              className="primary-action"
                              onClick={() => {
                                setWizardEditStudent(null)
                                setWizardOpen(true)
                              }}
                            >
                              <Plus data-icon="inline-start" />Register student (4-Step Wizard)
                            </Button>
                          </>
                        )}
                        {!['Bus attendance', 'Class registers', 'Reports', 'Students'].includes(effectivePage) && (
                          <Button className="primary-action" onClick={() => openAction(copy?.action ?? 'Add record')}>
                            <Plus data-icon="inline-start" />{copy?.action ?? 'Add record'}
                          </Button>
                        )}
                      </div>
                    )}
                  </div>

                  {effectivePage === 'Access control' ? (
                    <AccessControl />
                  ) : effectivePage === 'Bus attendance' ? (
                    <BusAttendance
                      onOpenStudent={(id) => {
                        setSelectedStudentId(id)
                        setActivePage('Student evidence')
                      }}
                    />
                  ) : effectivePage === 'Class registers' ? (
                    <ClassRegister
                      onAddStudent={() => {
                        setWizardEditStudent(null)
                        setWizardOpen(true)
                      }}
                      createModalExternalOpen={classRegisterModalOpen}
                      onCreateModalExternalOpenChange={setClassRegisterModalOpen}
                    />
                  ) : effectivePage === 'Students' ? (
                    <Tabs defaultValue="roster" className="space-y-4">
                      <TabsList className="flex-wrap">
                        <TabsTrigger value="roster">Students Roster ({students.length})</TabsTrigger>
                        <TabsTrigger value="guardians">
                          Guardians &amp; Parent Accounts ({guardians.length})
                        </TabsTrigger>
                        <TabsTrigger value="readiness">Transport Readiness</TabsTrigger>
                      </TabsList>

                      <TabsContent value="roster" className="space-y-4">
                        <Card className="records-card">
                          <CardHeader className="records-header">
                            <div>
                              <CardTitle>Registered students &amp; linked families</CardTitle>
                              <p>Manage single or bulk registrations, multiple guardians, QR badges and transport activation.</p>
                            </div>
                            <div className="records-actions">
                              <Button variant="outline" size="sm" onClick={() => setActivePage('Transport assignment')}>
                                <Route data-icon="inline-start" />Assign routes &amp; stops
                              </Button>
                              <Button variant="outline" size="sm" onClick={exportCurrentCsv}>
                                <Download data-icon="inline-start" />Export
                              </Button>
                            </div>
                          </CardHeader>
                          <CardContent className="space-y-4">
                            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                              {students
                                .filter((s) => activeBranch === 'All campuses' || s.branch === activeBranch)
                                .map((stu) => {
                                  const linked = getGuardiansForStudent(stu.id)
                                  const bus = vehicles.find((v) => v.id === stu.assignedVehicleId)
                                  return (
                                    <div
                                      key={stu.id}
                                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e6ece8] bg-white p-3.5 text-[10px]"
                                    >
                                      <div className="min-w-0 space-y-1">
                                        <div className="flex flex-wrap items-center gap-1.5">
                                          <strong className="text-[12px] text-[#19332e]">{stu.fullName}</strong>
                                          <Badge variant="outline" className="font-mono text-[8px]">{stu.admissionNumber}</Badge>
                                          <Badge
                                            variant={stu.status === 'Active' ? 'secondary' : 'outline'}
                                            className={cn(
                                              'text-[8px]',
                                              stu.status === 'Draft' && 'border-[#e8dec5] bg-[#fcfaf3] text-[#8f5e3b]',
                                            )}
                                          >
                                            {stu.status}
                                          </Badge>
                                        </div>
                                        <div className="text-[#52645e]">
                                          {stu.className} · {stu.branch} ·{' '}
                                          {stu.requiresTransport === false
                                            ? 'Self / private drop-off'
                                            : `${stu.routeCode} (${stu.pickupStop || stu.assignedStop}) · Bus ${bus?.registrationNumber ?? 'Unassigned'}`}
                                        </div>
                                        <div className="flex flex-wrap items-center gap-1.5 text-[9px] text-[#76857f]">
                                          <span>{linked.length} guardian(s): {linked.map((l) => `${l.guardian.fullName} (${l.guardian.accountStatus})`).join(', ') || stu.guardianName}</span>
                                        </div>
                                        {stu.qrCodeToken && (
                                          <div className="flex items-center gap-1 text-[8px] text-[#176f5f]">
                                            <QrCode className="h-3 w-3" /> QR Token: <span className="font-mono">{stu.qrCodeToken}</span>
                                          </div>
                                        )}
                                      </div>
                                      <div className="flex shrink-0 items-center gap-1.5">
                                        <Button
                                          size="sm"
                                          variant="outline"
                                          className="h-7 text-[9px]"
                                          onClick={() => {
                                            setWizardEditStudent(stu)
                                            setWizardOpen(true)
                                          }}
                                        >
                                          Edit in Wizard
                                        </Button>
                                        <Button
                                          size="sm"
                                          variant="outline"
                                          className="h-7 text-[9px]"
                                          onClick={() => {
                                            setSelectedStudentId(stu.id)
                                            setActivePage('Student evidence')
                                          }}
                                        >
                                          Evidence
                                        </Button>
                                      </div>
                                    </div>
                                  )
                                })}
                            </div>
                            <DataTable rows={tableRows} query={search} onQueryChange={setSearch} />
                          </CardContent>
                        </Card>
                      </TabsContent>

                      <TabsContent value="guardians">
                        <GuardianAccountsPanel />
                      </TabsContent>

                      <TabsContent value="readiness" className="space-y-3">
                        <Card className="records-card">
                          <CardHeader className="records-header">
                            <div>
                              <CardTitle>Onboarding &amp; transport readiness pipeline</CardTitle>
                              <p>Track draft students, pending parent activations and unassigned transport riders.</p>
                            </div>
                            <Button size="sm" className="primary-action" onClick={() => setActivePage('Transport assignment')}>
                              Open Route Assignment
                            </Button>
                          </CardHeader>
                          <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                            <div className="rounded-xl border border-[#e6ece8] bg-[#fafcfb] p-3.5">
                              <div className="text-[10px] font-bold uppercase text-[#76857f]">Draft / incomplete students</div>
                              <div className="mt-1 text-[22px] font-bold text-[#19332e]">
                                {students.filter((s) => s.status === 'Draft' || s.status === 'Pending').length}
                              </div>
                              <p className="mt-1 text-[10px] text-[#52645e]">
                                Complete via 4-step wizard before assigning to a live trip.
                              </p>
                            </div>
                            <div className="rounded-xl border border-[#e6ece8] bg-[#fafcfb] p-3.5">
                              <div className="text-[10px] font-bold uppercase text-[#76857f]">Pending parent activations</div>
                              <div className="mt-1 text-[22px] font-bold text-[#a85e3d]">
                                {parentInvitations.filter((inv) => inv.status !== 'Active').length}
                              </div>
                              <p className="mt-1 text-[10px] text-[#52645e]">
                                Single-use link + OTP invitations awaiting parent activation.
                              </p>
                            </div>
                            <div className="rounded-xl border border-[#e6ece8] bg-[#fafcfb] p-3.5">
                              <div className="text-[10px] font-bold uppercase text-[#76857f]">Pending guardian approvals</div>
                              <div className="mt-1 text-[22px] font-bold text-[#176f5f]">
                                {guardianLinks.filter((l) => l.approvalStatus === 'Pending School Approval').length}
                              </div>
                              <p className="mt-1 text-[10px] text-[#52645e]">
                                Review in Guardians &amp; Parent Accounts before enabling portal access.
                              </p>
                            </div>
                          </CardContent>
                        </Card>
                      </TabsContent>
                    </Tabs>
                  ) : (
                    <Card className="records-card">
                      <CardHeader className="records-header">
                        <div>
                          <CardTitle>{effectivePage} records</CardTitle>
                          <p>Live connected records from the Go Drop operations store.</p>
                        </div>
                        <div className="records-actions">
                          {effectivePage === 'Inventory' && (
                            <Button variant="outline" size="sm" onClick={() => openAction('Add supplier', 'Suppliers')}>
                              <Plus data-icon="inline-start" />Add supplier
                            </Button>
                          )}
                          {effectivePage === 'Repairs' && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                const firstOpen = repairs.find((r) => r.status !== 'Cleared')
                                if (!firstOpen) {
                                  toast.info('All repair jobs are already cleared.')
                                  return
                                }
                                updateRepairStatus(firstOpen.id, 'Cleared')
                                toast.success(`${firstOpen.jobCode} cleared. Safety restriction lifted if no other issues exist.`)
                              }}
                            >
                              Clear next repair
                            </Button>
                          )}
                          <Button variant="outline" size="sm" onClick={exportCurrentCsv}>
                            <Download data-icon="inline-start" />Export
                          </Button>
                        </div>
                      </CardHeader>
                      <CardContent className="records-content">
                        <Tabs defaultValue="all">
                          <TabsList>
                            <TabsTrigger value="all">All records <span>{tableRows.length}</span></TabsTrigger>
                            <TabsTrigger value="active">Active</TabsTrigger>
                            <TabsTrigger value="attention">Needs attention</TabsTrigger>
                            {effectivePage === 'Inventory' && (
                              <TabsTrigger value="suppliers">Suppliers <span>{supplierRows.length}</span></TabsTrigger>
                            )}
                          </TabsList>
                          <TabsContent value="all"><DataTable rows={tableRows} query={search} onQueryChange={setSearch} /></TabsContent>
                          <TabsContent value="active"><DataTable rows={tableRows.filter((row) => !/restricted|absent|defect|reported|low stock|missing/i.test(String(row.status ?? '')))} query={search} onQueryChange={setSearch} /></TabsContent>
                          <TabsContent value="attention"><DataTable rows={tableRows.filter((row) => /restricted|absent|defect|reported|low stock|pending|late|missing/i.test(String(row.status ?? '')))} query={search} onQueryChange={setSearch} /></TabsContent>
                          {effectivePage === 'Inventory' && (
                            <TabsContent value="suppliers"><DataTable rows={supplierRows} query={search} onQueryChange={setSearch} /></TabsContent>
                          )}
                        </Tabs>
                      </CardContent>
                    </Card>
                  )}

                  {effectivePage !== 'Access control' && activeRole !== 'Parent' && (
                    <div className="module-bottom">
                      <div>
                        <Sparkles />
                        <span>
                          <strong>Connected Go Drop workspace</strong>
                          <small>All buses, drivers, attendance events, expenses and documents stay synchronized.</small>
                        </span>
                      </div>
                      <Button variant="outline" onClick={() => setActivePage('Overview')}>
                        Back to overview <ArrowRight data-icon="inline-end" />
                      </Button>
                    </div>
                  )}
              </div>
            )}
          </div>
          )}
        </main>

        <Dialog open={modalOpen} onOpenChange={setModalOpen}>
          <DialogContent className="action-dialog">
            <DialogHeader>
              <DialogTitle>{formSpec?.title ?? quickAction}</DialogTitle>
              <DialogDescription>{formSpec?.description ?? 'Enter the details for this school operations record.'}</DialogDescription>
            </DialogHeader>
            <RecordForm page={formPage} onSubmit={saveAction} />
            <DialogFooter>
              <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
              <Button className="primary-action" type="submit" form="record-form">
                <Check data-icon="inline-start" />Save record
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <StudentRegistrationWizard
          open={wizardOpen}
          onOpenChange={setWizardOpen}
          editStudent={wizardEditStudent}
        />

        <BulkStudentImportDialog
          open={bulkImportOpen}
          onOpenChange={setBulkImportOpen}
        />

        <div className="mobile-bottom-nav">
          {[
            {
              name: activeRole === 'Parent' ? 'Parent portal' : activeRole === 'Driver' ? 'Driver portal' : 'Overview',
              icon: activeRole === 'Parent' ? ShieldCheck : activeRole === 'Driver' ? Navigation : LayoutDashboard,
            },
            { name: activeRole === 'Parent' ? 'Student evidence' : 'Fleet', icon: Bus },
            { name: 'Bus attendance', icon: QrCode },
            { name: 'Notifications', icon: Bell },
          ]
            .filter((item) => canViewModule(item.name))
            .map(({ name, icon: Icon }) => (
              <button key={name} className={effectivePage === name ? 'mobile-nav-active' : ''} onClick={() => setActivePage(name)}>
                <Icon /><span>{name}</span>
              </button>
            ))}
        </div>
      </div>
    </TooltipProvider>
  )
}
