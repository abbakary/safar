'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Activity, ArrowRight, Bell, BookOpen, Building2, Bus, CalendarDays,
  Check, ChevronRight, ClipboardCheck, Download, Eye, FileCheck2, FileSpreadsheet,
  FileText, Fuel, GraduationCap, LayoutDashboard, LogOut, MapPin, Menu, Navigation,
  Package, Pencil, Plus, Printer, QrCode, Radio, RotateCcw, Route, Settings2, ShieldAlert,
  ShieldCheck, SlidersHorizontal, Sparkles, Trash2, UserCheck, Users, Wrench, X,
} from 'lucide-react'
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
import { OverviewAnalytics } from '@/components/school-ops/overview-analytics'
import { ParentPortal } from '@/components/school-ops/parent-portal'
import { RouteAssignmentModule } from '@/components/school-ops/route-assignment'
import { BulkStudentImportDialog, StudentRegistrationWizard } from '@/components/school-ops/student-registration-wizard'
import {
  BatchQrCardsDialog,
  StudentPhotoAvatar,
  StudentQrCardDialog,
  StudentQrPassCard,
  getStudentQrToken,
  resolveStudentByQr,
} from '@/components/school-ops/student-qr-card'
import { StudentTransportModule } from '@/components/school-ops/student-transport'
import { DocumentCenterModule } from '@/components/school-ops/document-center'
import { DocumentPreviewDialog, triggerAttachmentDownload } from '@/components/school-ops/document-preview'
import { GreenNotificationPopover } from '@/components/school-ops/green-alerts-card'
import { NotificationsCenterModule } from '@/components/school-ops/notifications-center'
import { FleetGpsMap } from '@/components/school-ops/fleet-gps-map'
import { GoogleMapsProvider } from '@/components/school-ops/google-maps-provider'
import { LiveTrackingPage } from '@/components/school-ops/live-tracking-page'
import { AuthPortal } from '@/components/school-ops/auth-portal'
import { LandingPage } from '@/components/school-ops/landing-page'
import { SuperAdminPortal } from '@/components/school-ops/super-admin-portal'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { getRecordFormSpec, RecordForm } from '@/components/school-ops/record-form'
import { TODAY_ISO } from '@/lib/school-ops/seed-data'
import { SaasAuthProvider, useSaasAuth } from '@/lib/school-ops/saas-auth'
import { SchoolOpsProvider, daysUntil, formatTzs, useSchoolOps } from '@/lib/school-ops/store'
import type {
  DocumentAttachment,
  ExpenseCategory,
  RepairJob,
  SaasPlan,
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

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'GD'
  return parts.map((p) => p[0]?.toUpperCase() ?? '').slice(0, 2).join('')
}

export function SchoolDashboard({ mapsApiKey }: { mapsApiKey?: string }) {
  return (
    <GoogleMapsProvider apiKey={mapsApiKey}>
      <SaasAuthProvider>
        <SchoolSaasRouter />
      </SaasAuthProvider>
    </GoogleMapsProvider>
  )
}

function SchoolSaasRouter() {
  const { hydrated, viewMode, activeSchool, currentUser, activeMode } = useSaasAuth()

  if (!hydrated) {
    return (
      <div className="grid min-h-screen place-items-center bg-[#f4f7f5] text-sm text-[#52645e]">
        Loading Go Drop workspace…
      </div>
    )
  }

  if (viewMode === 'landing') {
    return <LandingPage />
  }

  if (viewMode === 'auth' || (!activeSchool && activeMode !== 'super-admin')) {
    return <AuthPortal />
  }

  if (activeMode === 'super-admin' && currentUser?.isSuperAdmin) {
    return <SuperAdminPortal />
  }

  if (!activeSchool) {
    return <AuthPortal />
  }

  return (
    <SchoolOpsProvider key={activeSchool.id} school={activeSchool} currentUser={currentUser}>
      <SchoolDashboardInner />
    </SchoolOpsProvider>
  )
}

function SchoolDashboardInner() {
  const {
    activeSchool,
    tenants,
    userSchools,
    currentUser,
    isSuperAdminSession,
    enterSuperAdminConsole,
    switchSchool,
    createAdditionalSchool,
    logout,
    goToLanding,
  } = useSaasAuth()

  const {
    hydrated,
    schoolName,
    schoolCampuses,
    schoolCity,
    actorName,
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
    corrections,
    getGuardiansForStudent,
    getStudentsForGuardian,
    getBusCompliance,
    getDriverEligibility,
    canViewModule,
    canCreateModule,
    canEditModule,
    canDeleteModule,
    hasPermission,
    addStudent,
    updateStudent,
    deleteStudent,
    addTrip,
    updateTrip,
    deleteTrip,
    updateTripStatus,
    addInspection,
    updateInspection,
    deleteInspection,
    addRepair,
    updateRepair,
    deleteRepair,
    updateInventoryPart,
    deleteInventoryPart,
    addInventoryPart,
    addSupplier,
    updateSupplier,
    deleteSupplier,
    addExpense,
    updateExpense,
    deleteExpense,
    updateExpenseApproval,
    addStaffMember,
    updateStaffMember,
    deleteStaffMember,
    addDriver,
    addDriverQualification,
    recordBusAttendanceEvent,
    deleteAttendanceEvent,
    addAttendanceCorrection,
    uploadAttachment,
    logAttachmentDownload,
    acknowledgeSpeedEvent,
    resolveDeviation,
    updateRepairStatus,
    acknowledgeNotification,
    retryNotification,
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
  const [detailTarget, setDetailTarget] = useState<{ page: string; id: string } | null>(null)
  const [editTarget, setEditTarget] = useState<{ page: string; id: string } | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<{ page: string; id: string; label: string } | null>(null)
  const [previewAttachment, setPreviewAttachment] = useState<DocumentAttachment | null>(null)
  const [qrCardStudentId, setQrCardStudentId] = useState<string | null>(null)
  const [batchQrOpen, setBatchQrOpen] = useState(false)
  const [scannedInfoStudentId, setScannedInfoStudentId] = useState<string | null>(null)
  const [addSchoolOpen, setAddSchoolOpen] = useState(false)
  const [newSchoolName, setNewSchoolName] = useState('')
  const [newSchoolCity, setNewSchoolCity] = useState('Dar es Salaam')
  const [newSchoolCountry, setNewSchoolCountry] = useState('Tanzania')
  const [newPrimaryCampus, setNewPrimaryCampus] = useState('Main Campus')
  const [newSecondaryCampus, setNewSecondaryCampus] = useState('')
  const [newSchoolPlan, setNewSchoolPlan] = useState<SaasPlan>('Growth')
  const [newSchoolSeedMode, setNewSchoolSeedMode] = useState<'sample' | 'clean'>('clean')

  const qrCheckedRef = useRef(false)

  useEffect(() => {
    if (!hydrated || qrCheckedRef.current || typeof window === 'undefined') return
    qrCheckedRef.current = true
    const params = new URLSearchParams(window.location.search)
    const qrParam = params.get('qr')
    if (qrParam) {
      const matched = resolveStudentByQr(students, qrParam)
      if (matched) {
        setScannedInfoStudentId(matched.id)
      } else {
        toast.error(`QR Pass "${qrParam}" did not match any registered student.`)
      }
    }
  }, [hydrated, students])

  // Enforce RBAC role redirect if on a restricted page
  const effectivePage = !canViewModule(activePage)
    ? activeRole === 'Parent'
      ? 'Parent portal'
      : activeRole === 'Driver'
        ? 'Driver portal'
        : 'Overview'
    : activePage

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
        return students
          .filter((s) => activeBranch === 'All campuses' || s.branch === activeBranch)
          .map((s) => {
            const bus = vehicles.find((v) => v.id === s.assignedVehicleId)
            return {
              _id: s.id,
              student: s.fullName,
              studentId: s.admissionNumber,
              qrPass: getStudentQrToken(s),
              class: s.className,
              route: s.requiresTransport === false ? 'Day scholar' : `${s.routeCode} · ${s.assignedStop}`,
              bus: s.requiresTransport === false ? 'No bus' : (bus?.registrationNumber ?? '—'),
              guardian: `${s.guardianName} (${s.guardianPhone})`,
              status: s.status,
            }
          })
      case 'Attendance':
        return attendanceEvents.map((e) => {
          const stu = students.find((s) => s.id === e.studentId)
          const bus = vehicles.find((v) => v.id === e.vehicleId)
          return {
            _id: e.id,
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
          _id: m.id,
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
            _id: t.id,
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
            _id: ins.id,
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
            _id: r.id,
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
          _id: p.id,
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
            _id: e.id,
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
              _id: `${reg.id}::${stuId}`,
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
          { _id: 'rep-compliance', report: 'Fleet legal compliance & expiry register', category: 'Compliance', period: 'Current', records: `${legalDocuments.length} docs`, format: 'CSV · PDF', status: 'Ready' },
          { _id: 'rep-evidence', report: 'Student transport boarding & arrival evidence', category: 'Transport Evidence', period: 'Day / Week / Month / Year', records: `${attendanceEvents.length} events`, format: 'CSV · PDF', status: 'Ready' },
          { _id: 'rep-finance', report: 'Bus operating costs, fuel km/L & budget report', category: 'Finance', period: 'December 2026', records: `${expenses.length} entries`, format: 'CSV · Excel', status: 'Ready' },
          { _id: 'rep-drivers', report: 'Driver licence, punctuality & speed alert log', category: 'Drivers', period: 'December 2026', records: `${drivers.length} drivers`, format: 'CSV · PDF', status: 'Ready' },
          { _id: 'rep-governance', report: 'Document attachments & system audit trail', category: 'Governance', period: 'All time', records: `${attachments.length} files`, format: 'CSV', status: 'Ready' },
        ]
      default:
        return []
    }
  }, [effectivePage, students, vehicles, attendanceEvents, drivers, staffMembers, trips, inspections, repairs, inventory, suppliers, expenses, classRegisters, legalDocuments, attachments])

  const supplierRows = useMemo<OperationsRow[]>(() => {
    return suppliers.map((s) => ({
      _id: s.id,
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
  const formSpec = getRecordFormSpec(formPage, Boolean(editTarget))

  const getEditInitialValues = (page: string, id: string): Record<string, string | number | undefined> => {
    if (page === 'Students') {
      const s = students.find((x) => x.id === id)
      if (!s) return {}
      return {
        student: s.fullName,
        studentId: s.admissionNumber,
        class: s.className,
        academicYear: s.academicYear,
        branch: s.branch,
        route: s.routeCode,
        boardingPoint: s.assignedStop,
        bus: s.assignedVehicleId,
        parentId: s.parentId,
        guardian: s.guardianName,
        relationship: s.relationship,
        guardianPhone: s.guardianPhone,
        guardianEmail: s.guardianEmail,
        notificationPreference: s.notificationChannels[0] ?? 'SMS',
        status: s.status,
      }
    }
    if (page === 'Attendance') {
      const evt = attendanceEvents.find((x) => x.id === id)
      if (!evt) return {}
      return {
        correctedState: evt.evidenceState === 'Missing evidence' ? 'Verified' : evt.evidenceState,
        correctedTime: evt.timestamp,
        reason: evt.manualReason ?? '',
      }
    }
    if (page === 'Staff') {
      const m = staffMembers.find((x) => x.id === id)
      if (!m) return {}
      return {
        staff: m.fullName,
        staffId: m.staffNumber,
        phone: m.phone,
        email: m.email,
        branch: m.branch,
        department: m.department,
        role: m.role,
        status: m.status,
      }
    }
    if (page === 'Trips & routes') {
      const t = trips.find((x) => x.id === id)
      if (!t) return {}
      return {
        trip: t.name,
        routeCode: t.routeCode,
        direction: t.direction,
        serviceDate: t.date,
        departure: t.scheduledDeparture,
        vehicleId: t.vehicleId,
        driverId: t.driverId,
        attendant: t.attendantName,
        studentCount: t.expectedStudents,
        distanceKm: t.distanceKm,
        status: t.status,
        actualStart: t.actualStart,
        actualArrival: t.actualArrival,
      }
    }
    if (page === 'Inspections') {
      const ins = inspections.find((x) => x.id === id)
      if (!ins) return {}
      return {
        vehicleId: ins.vehicleId,
        inspector: ins.inspectorName,
        date: ins.date,
        time: ins.time,
        mileage: ins.odometerKm,
        passedItems: ins.passedItems,
        result: ins.result,
        defectNotes: ins.defectNotes,
      }
    }
    if (page === 'Repairs') {
      const r = repairs.find((x) => x.id === id)
      if (!r) return {}
      return {
        job: r.jobCode,
        vehicleId: r.vehicleId,
        date: r.reportedAt,
        priority: r.priority,
        supplierId: r.supplierId,
        estimatedCost: r.estimatedCostTzs,
        actualCost: r.actualCostTzs ?? 0,
        status: r.status,
        issue: r.issue,
      }
    }
    if (page === 'Inventory') {
      const p = inventory.find((x) => x.id === id)
      if (!p) return {}
      return {
        part: p.name,
        code: p.code,
        category: p.category,
        unit: p.unit,
        quantity: p.stock,
        minimum: p.minimum,
        unitCost: p.unitCostTzs,
        supplierId: p.supplierId,
      }
    }
    if (page === 'Suppliers') {
      const sup = suppliers.find((x) => x.id === id)
      if (!sup) return {}
      return {
        name: sup.name,
        supplierCode: sup.supplierCode,
        category: sup.category,
        status: sup.status,
        contactPerson: sup.contactPerson,
        phone: sup.phone,
        email: sup.email,
        tinNumber: sup.tinNumber,
        vrnNumber: sup.vrnNumber,
        paymentTerms: sup.paymentTerms,
        address: sup.address,
        city: sup.city,
        bankOrMpesaDetails: sup.bankOrMpesaDetails,
        notes: sup.notes,
      }
    }
    if (page === 'Fuel & costs') {
      const e = expenses.find((x) => x.id === id)
      if (!e) return {}
      return {
        date: e.date,
        vehicleId: e.vehicleId,
        category: e.category,
        amount: e.amountTzs,
        quantity: e.litres,
        odometer: e.odometerKm,
        reference: e.reference,
        recordedBy: e.responsiblePerson,
        approvalStatus: e.approvalStatus,
        supplierId: e.supplierId,
        notes: e.description,
      }
    }
    return {}
  }

  const openAction = (action: string, targetFormPage?: string) => {
    setEditTarget(null)
    setFormPage(targetFormPage ?? (effectivePage === 'Overview' ? 'Students' : effectivePage))
    setQuickAction(action)
    setModalOpen(true)
  }

  const openEditModal = (targetPage: string, id: string) => {
    if (!canEditModule(targetPage)) {
      toast.error(`Your role (${activeRole}) does not have permission to edit ${targetPage} records.`)
      return
    }
    setFormPage(targetPage)
    setEditTarget({ page: targetPage, id })
    setQuickAction(`Edit ${targetPage}`)
    setModalOpen(true)
  }

  const openDeleteConfirm = (targetPage: string, id: string, label: string) => {
    if (!canDeleteModule(targetPage)) {
      toast.error(`Your role (${activeRole}) does not have permission to delete ${targetPage} records.`)
      return
    }
    setDeleteTarget({ page: targetPage, id, label })
  }

  const confirmDelete = () => {
    if (!deleteTarget) return
    const { page, id, label } = deleteTarget
    if (page === 'Students') {
      deleteStudent(id)
    } else if (page === 'Attendance') {
      deleteAttendanceEvent(id)
    } else if (page === 'Staff') {
      const res = deleteStaffMember(id)
      if (!res.ok) {
        toast.error(res.error)
        return
      }
    } else if (page === 'Trips & routes') {
      deleteTrip(id)
    } else if (page === 'Inspections') {
      deleteInspection(id)
    } else if (page === 'Repairs') {
      deleteRepair(id)
    } else if (page === 'Inventory') {
      deleteInventoryPart(id)
    } else if (page === 'Suppliers') {
      deleteSupplier(id)
    } else if (page === 'Fuel & costs') {
      deleteExpense(id)
    }
    setDeleteTarget(null)
    if (detailTarget?.id === id && detailTarget?.page === page) {
      setDetailTarget(null)
    }
    toast.success(`Deleted ${label}.`)
  }

  const saveAction = (data: FormData) => {
    const val = (k: string, fb = '') => {
      const raw = data.get(k)
      const str = typeof raw === 'string' ? raw.trim() : ''
      return str || fb
    }
    const detectFormat = (fileName: string) => {
      const lower = fileName.toLowerCase()
      if (lower.endsWith('.jpg')) return 'JPG' as const
      if (lower.endsWith('.jpeg')) return 'JPEG' as const
      if (lower.endsWith('.png')) return 'PNG' as const
      return 'PDF' as const
    }

    const isEditing = Boolean(editTarget && editTarget.page === formPage)
    const editId = editTarget?.id ?? ''

    if (formPage === 'Students') {
      const routeCode = val('route', routes[0]?.code ?? 'R-04')
      const busId = val('bus')
      const matchedBus = vehicles.find((v) => v.id === busId) ?? vehicles.find((v) => v.assignedRouteCode === routeCode) ?? vehicles[0]
      const pref = val('notificationPreference', 'SMS') as 'SMS' | 'WhatsApp' | 'Email' | 'Push'
      const stopVal = val('boardingPoint', 'Mbezi Mwisho')
      const existingStu = isEditing ? students.find((s) => s.id === editId) : undefined
      const payload = {
        admissionNumber: val('studentId', `GD-2026-0${students.length + 315}`),
        fullName: val('student', 'New Student'),
        className: val('class', 'Standard 4A'),
        academicYear: val('academicYear', '2026'),
        branch: val('branch', activeBranch === 'All campuses' ? (schoolCampuses[0] ?? 'Main Campus') : activeBranch),
        requiresTransport: true,
        routeCode,
        assignedStop: stopVal,
        pickupStop: stopVal,
        dropoffStop: existingStu?.dropoffStop && existingStu.routeCode === routeCode ? existingStu.dropoffStop : stopVal,
        assignedVehicleId: matchedBus?.id ?? 'veh-001',
        parentId: val('parentId', 'par-001'),
        guardianName: val('guardian', 'Guardian'),
        guardianPhone: val('guardianPhone', '+255 7XX XXX XXX'),
        guardianEmail: val('guardianEmail', 'parent@example.com'),
        relationship: val('relationship', 'Parent'),
        notificationChannels: existingStu
          ? Array.from(new Set([pref, ...existingStu.notificationChannels]))
          : [pref],
        status: (val('status', 'Active') as Student['status']),
      }
      if (isEditing) {
        updateStudent(editId, payload)
        toast.success(`Updated student record for ${payload.fullName}.`)
      } else {
        const createdStu = addStudent(payload)
        toast.success('Student linked to route and QR Bus Pass generated.')
        setQrCardStudentId(createdStu.id)
      }
    } else if (formPage === 'Attendance') {
      if (isEditing) {
        addAttendanceCorrection({
          originalEventId: editId,
          correctedState: val('correctedState', 'Verified'),
          correctedTime: val('correctedTime', '07:15'),
          reason: val('reason', 'Authorised supervisor review'),
        })
        toast.success('Linked attendance correction logged with original evidence preserved.')
      } else {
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
      }
    } else if (formPage === 'Staff') {
      const fullName = val('staff', 'New Staff Member')
      const staffNumber = val('staffId', `STF-0${staffMembers.length + 1}`).toUpperCase()
      const phone = val('phone', '+255 7XX XXX XXX')
      const email = val('email', `${fullName.toLowerCase().replace(/\s+/g, '.')}@mwangaza.ac.tz`).toLowerCase()
      const branch = val('branch', activeBranch === 'All campuses' ? (schoolCampuses[0] ?? 'Main Campus') : activeBranch)
      const department = val('department', 'Transport')
      const role = val('role', 'Teacher') as UserRole
      const status = val('status', 'Active') as StaffMember['status']

      if (isEditing) {
        updateStaffMember(editId, {
          staffNumber,
          fullName,
          email,
          phone,
          department,
          role,
          branch,
          status,
        })
        toast.success(`Updated staff profile for ${fullName}.`)
      } else {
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
      }
    } else if (formPage === 'Trips & routes') {
      const vehicleId = val('vehicleId', vehicles[0]?.id ?? 'veh-001')
      const bus = vehicles.find((v) => v.id === vehicleId) ?? vehicles[0]
      const routeCode = val('routeCode', bus?.assignedRouteCode ?? 'R-04')
      const routeObj = routes.find((r) => r.code === routeCode)
      const payload = {
        name: val('trip', `Trip · ${routeCode}`),
        routeCode,
        direction: (val('direction', 'Morning pickup') === 'Afternoon return' ? 'Afternoon return' : 'Morning pickup') as 'Morning pickup' | 'Afternoon return',
        date: val('serviceDate', TODAY_ISO),
        vehicleId: bus?.id ?? vehicleId,
        driverId: val('driverId', bus?.assignedDriverId ?? drivers[0]?.id ?? 'drv-001'),
        attendantName: val('attendant', 'Rehema Peter'),
        scheduledDeparture: val('departure', '06:30'),
        expectedStudents: Number(val('studentCount', '24')) || 24,
        distanceKm: Number(val('distanceKm', String(routeObj?.distanceKm ?? 18))) || 18,
      }
      if (isEditing) {
        const res = updateTrip(editId, {
          ...payload,
          status: val('status', 'Scheduled') as 'Scheduled' | 'In Progress' | 'Completed' | 'Cancelled',
          actualStart: val('actualStart') || undefined,
          actualArrival: val('actualArrival') || undefined,
        })
        if (!res.ok) {
          toast.error(res.error)
          return
        }
        toast.success(`Updated trip ${payload.name}.`)
      } else {
        const res = addTrip({ ...payload, status: 'Scheduled' })
        if (!res.ok) {
          toast.error(res.error)
          return
        }
        toast.success('Trip created and scheduled.')
      }
    } else if (formPage === 'Inspections') {
      const vehicleId = val('vehicleId', vehicles[0]?.id ?? 'veh-001')
      const bus = vehicles.find((v) => v.id === vehicleId) ?? vehicles[0]
      const checklistKeys = [
        'brakes', 'tyres', 'steering', 'headlights', 'indicators',
        'seat_belts', 'emergency_exit', 'first_aid_kit', 'fire_extinguisher', 'oil_and_coolant',
      ]
      const passedItems = isEditing
        ? Math.min(10, Math.max(0, Number(val('passedItems', '10')) || 0))
        : checklistKeys.filter((k) => val(k, 'Good') === 'Good').length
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
          fileSizeKb: Number(val('evidenceFile__sizeKb', '420')) || 420,
          mimeType: val('evidenceFile__mime') || undefined,
          dataUrl: val('evidenceFile__dataUrl') || undefined,
          referenceNumber: `INS-${TODAY_ISO}`,
          issueDate: val('date', TODAY_ISO),
          uploadedBy: val('inspector', 'Driver'),
        })
      }
      const payload = {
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
      }
      if (isEditing) {
        updateInspection(editId, payload)
        toast.success(`Updated inspection record (${passedItems}/10 · ${result}).`)
      } else {
        addInspection(payload)
        toast.success(
          result === 'Good'
            ? `Pre-trip inspection passed (${passedItems}/10).`
            : `Defect logged (${passedItems}/10 passed); bus restricted from dispatch.`,
        )
      }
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
          fileSizeKb: Number(val('evidenceFile__sizeKb', '480')) || 480,
          mimeType: val('evidenceFile__mime') || undefined,
          dataUrl: val('evidenceFile__dataUrl') || undefined,
          referenceNumber: jobCode,
          issueDate: val('date', TODAY_ISO),
          uploadedBy: activeRole,
        })
        attachmentId = att.id
      }
      const payload = {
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
        ...(attachmentId ? { attachmentId } : {}),
      }
      if (isEditing) {
        updateRepair(editId, payload)
        toast.success(`Updated repair job ${jobCode}.`)
      } else {
        addRepair(payload)
        toast.success(`Repair job ${jobCode} logged.`)
      }
    } else if (formPage === 'Inventory') {
      const { supplierId, supplierName } = resolveSupplierFromForm('Spare parts')
      const payload = {
        code: val('code', `PRT-${inventory.length + 10}`).toUpperCase(),
        name: val('part', 'Spare part'),
        category: val('category', 'Other'),
        stock: Number(val('quantity', '0')) || 0,
        minimum: Number(val('minimum', '2')) || 0,
        unit: val('unit', 'pcs'),
        unitCostTzs: Number(val('unitCost', '10000')) || 10000,
        supplierId,
        supplierName,
      }
      if (isEditing) {
        updateInventoryPart(editId, payload)
        toast.success(`Updated stock item ${payload.name}.`)
      } else {
        addInventoryPart(
          { ...payload, stock: Number(val('quantity', '1')) || 1 },
          {
            supplier: supplierName,
            reference: val('reference'),
            receivedDate: val('receivedDate', TODAY_ISO),
          },
        )
        toast.success(`Inventory stock receipt logged${supplierName ? ` from ${supplierName}` : ''}.`)
      }
    } else if (formPage === 'Suppliers') {
      if (isEditing) {
        updateSupplier(editId, {
          name: val('name', 'Supplier'),
          supplierCode: val('supplierCode').toUpperCase(),
          category: val('category', 'Spare parts') as SupplierCategory,
          status: val('status', 'Active') as Supplier['status'],
          contactPerson: val('contactPerson'),
          phone: val('phone'),
          email: val('email'),
          tinNumber: val('tinNumber'),
          vrnNumber: val('vrnNumber') || undefined,
          paymentTerms: val('paymentTerms', 'Net 30') as SupplierPaymentTerms,
          address: val('address'),
          city: val('city', 'Dar es Salaam'),
          bankOrMpesaDetails: val('bankOrMpesaDetails') || undefined,
          notes: val('notes') || undefined,
        })
        toast.success(`Updated supplier ${val('name')}.`)
      } else {
        const { supplierName } = resolveSupplierFromForm('Spare parts')
        toast.success(`Supplier ${supplierName ?? ''} added to directory.`)
      }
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
          fileSizeKb: Number(val('receiptFile__sizeKb', '390')) || 390,
          mimeType: val('receiptFile__mime') || undefined,
          dataUrl: val('receiptFile__dataUrl') || undefined,
          referenceNumber: reference,
          issueDate: val('date', TODAY_ISO),
          uploadedBy: val('recordedBy', activeRole),
        })
        attachmentId = att.id
      }
      const payload = {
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
        ...(attachmentId ? { attachmentId } : {}),
      }
      if (isEditing) {
        updateExpense(editId, payload)
        toast.success(`Updated ${category} expense (${formatTzs(amountTzs)}).`)
      } else {
        addExpense(payload)
        toast.success(`${category} expense (${formatTzs(amountTzs)}) saved.`)
      }
    }
    setModalOpen(false)
    setEditTarget(null)
  }

  const downloadCsv = (filename: string, rawRows: Record<string, string | number | undefined>[]) => {
    if (rawRows.length === 0) {
      toast.info('No rows available to export.')
      return
    }
    const headers = Object.keys(rawRows[0]).filter((k) => !k.startsWith('_'))
    const csv = [
      headers.join(','),
      ...rawRows.map((row) => headers.map((h) => `"${String(row[h] ?? '').replace(/"/g, '""')}"`).join(',')),
    ].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    a.click()
    URL.revokeObjectURL(url)
    toast.success(`Downloaded ${filename}.`)
  }

  const exportReportById = (reportId: string) => {
    if (reportId === 'rep-compliance') {
      downloadCsv(
        'go-drop-fleet-compliance-register.csv',
        legalDocuments.map((d) => ({
          vehicle: vehicles.find((v) => v.id === d.vehicleId)?.registrationNumber ?? d.vehicleId,
          document: d.title,
          category: d.category,
          authority: d.issuingAuthority,
          reference: d.referenceNumber,
          issueDate: d.issueDate,
          expiryDate: d.expiryDate,
          status: d.verificationStatus,
        })),
      )
    } else if (reportId === 'rep-evidence') {
      downloadCsv(
        'go-drop-student-transport-evidence.csv',
        attendanceEvents.map((e) => ({
          student: students.find((s) => s.id === e.studentId)?.fullName ?? e.studentId,
          date: e.eventDate,
          stage: e.eventType,
          time: e.timestamp,
          method: e.method,
          recorder: e.recorderName,
          state: e.evidenceState,
        })),
      )
    } else if (reportId === 'rep-finance') {
      downloadCsv(
        'go-drop-operating-costs-report.csv',
        expenses.map((e) => ({
          date: e.date,
          vehicle: vehicles.find((v) => v.id === e.vehicleId)?.registrationNumber ?? e.vehicleId,
          category: e.category,
          supplier: e.supplierName ?? '—',
          amountTzs: e.amountTzs,
          litres: e.litres ?? '',
          reference: e.reference,
          approvalStatus: e.approvalStatus,
        })),
      )
    } else if (reportId === 'rep-drivers') {
      downloadCsv(
        'go-drop-driver-safety-and-licences.csv',
        drivers.map((d) => ({
          staffNumber: d.staffNumber,
          fullName: d.fullName,
          branch: d.branch,
          route: d.assignedRouteCode ?? '—',
          licenceStatus: getDriverEligibility(d.id).licenceStatus,
          punctualityPct: d.punctualityPct,
          safetyScore: d.safetyScore,
          status: d.employmentStatus,
        })),
      )
    } else {
      downloadCsv(
        'go-drop-documents-vault.csv',
        attachments.map((a) => ({
          fileName: a.fileName,
          entityType: a.entityType,
          entityLabel: a.entityLabel,
          category: a.category,
          reference: a.referenceNumber,
          uploadedAt: a.uploadedAt,
          expiryDate: a.expiryDate ?? '—',
          status: a.verificationStatus,
        })),
      )
    }
  }

  const exportCurrentCsv = () => {
    if (tableRows.length === 0) {
      toast.info('Open a module table or Student Transport Reports to export.')
      return
    }
    downloadCsv(`go-drop-${effectivePage.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`, tableRows)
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

  return (
    <TooltipProvider>
      <div className="app-shell">
        <aside className={cn('sidebar', mobileNav && 'sidebar-open')}>
          <div className="brand-row">
            <div className="brand-mark"><Bus aria-hidden="true" /></div>
            <div className="brand-copy"><span>go drop</span><small>TRANSPORT &amp; EVIDENCE</small></div>
            <Button variant="ghost" size="icon" className="mobile-close" aria-label="Close navigation" onClick={() => setMobileNav(false)}><X /></Button>
          </div>

          <div className="mt-4 space-y-2">
            {/* Multi-School Workspace Switcher */}
            <div>
              <Select
                value={activeSchool?.id ?? ''}
                onValueChange={(v) => {
                  if (!v) return
                  if (v === '__new_school__') {
                    setAddSchoolOpen(true)
                    return
                  }
                  const target = tenants.find((t) => t.id === v)
                  switchSchool(v)
                  setSelectedVehicleId(null)
                  setSelectedDriverId(null)
                  setSelectedStudentId(null)
                  setActivePage('Overview')
                  if (target) toast.success(`Switched workspace to ${target.name}.`)
                }}
              >
                <SelectTrigger className="h-11 w-full rounded-xl border-white/75 bg-white/80 px-2.5 text-left text-[13px] backdrop-blur-xs hover:bg-white/95">
                  <div className="flex items-center gap-2.5 truncate">
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[#4b2b82] font-display text-[12.5px] font-bold text-white">
                      {getInitials(schoolName)}
                    </span>
                    <div className="min-w-0 flex-1 leading-tight">
                      <div className="truncate font-semibold text-[#24183d]">{schoolName}</div>
                      <div className="truncate text-[11.5px] text-[#5b4d78]">
                        {schoolCity} · {activeSchool?.plan ?? 'Growth'}
                      </div>
                    </div>
                  </div>
                </SelectTrigger>
                <SelectContent>
                  {userSchools.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.name} ({t.code}){t.status && t.status !== 'Active' ? ` · ${t.status}` : ''}
                    </SelectItem>
                  ))}
                  <SelectItem value="__new_school__">+ Register another school…</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Campus Filter */}
            <Select value={activeBranch} onValueChange={(v) => setActiveBranch(v ?? 'All campuses')}>
              <SelectTrigger className="h-9 w-full rounded-lg border-white/75 bg-white/78 px-2.5 text-left text-[13px] backdrop-blur-xs hover:bg-white/95">
                <div className="flex items-center gap-2 truncate">
                  <Building2 className="h-3.5 w-3.5 shrink-0 text-[#4b2b82]" />
                  <span className="truncate font-medium text-[#2c1f49]">
                    {activeBranch === 'All campuses' ? `${schoolCampuses.length} campuses · All` : activeBranch}
                  </span>
                </div>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="All campuses">All campuses ({schoolCampuses.length})</SelectItem>
                {schoolCampuses.map((campus) => (
                  <SelectItem key={campus} value={campus}>{campus}</SelectItem>
                ))}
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
            <div className="mb-2 rounded-xl border border-white/75 bg-white/72 p-2.5 backdrop-blur-xs">
              <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#544473]">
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
                <SelectTrigger className="h-8 border-white/80 bg-white/90 text-[12px] text-[#24183d]" aria-label="Switch active role">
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
                  <SelectTrigger className="mt-1.5 h-7 border-white/80 bg-white/90 text-[11.5px] text-[#24183d]" aria-label="Choose parent account">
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

            {isSuperAdminSession && (
              <button
                type="button"
                className="nav-item bottom-link"
                onClick={() => {
                  enterSuperAdminConsole()
                  setMobileNav(false)
                }}
              >
                <ShieldCheck className="nav-icon" />Platform Console
              </button>
            )}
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
              <Avatar className="user-avatar"><AvatarFallback>{getInitials(actorName)}</AvatarFallback></Avatar>
              <div className="user-meta">
                <strong className="truncate">{activeRole === 'Parent' ? 'Parent Portal' : actorName}</strong>
                <small className="truncate">{activeRole}</small>
              </div>
              <div className="flex items-center gap-0.5">
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <button
                        aria-label="Reset sample data"
                        className="dots-button"
                        onClick={() => {
                          resetDemoData()
                          toast.success(`Reset ${schoolName} data to initial defaults.`)
                        }}
                      />
                    }
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </TooltipTrigger>
                  <TooltipContent>Reset school data</TooltipContent>
                </Tooltip>
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <button
                        aria-label="Sign out"
                        className="dots-button"
                        onClick={() => {
                          logout()
                          toast.info('Signed out of Go Drop.')
                        }}
                      />
                    }
                  >
                    <LogOut className="h-3.5 w-3.5" />
                  </TooltipTrigger>
                  <TooltipContent>Sign out</TooltipContent>
                </Tooltip>
              </div>
            </div>
          </div>
        </aside>

        <main className={cn('main-area', effectivePage === 'Live tracking' && 'flex h-dvh flex-col overflow-hidden')}>
          <header className={cn('topbar', effectivePage === 'Live tracking' && 'shrink-0 h-[46px]! px-4! lg:px-6!')}>
            <div className="topbar-left">
              <Button variant="ghost" size="icon" className="mobile-menu shrink-0" aria-label="Open navigation" onClick={() => setMobileNav(true)}>
                <Menu />
              </Button>
              <div className="breadcrumb">
                <button
                  type="button"
                  onClick={goToLanding}
                  className="shrink-0 whitespace-nowrap cursor-pointer border-0 bg-transparent p-0 text-[12.5px] font-medium text-[#64756d] hover:text-[#124c42] hover:underline"
                >
                  Go Drop
                </button>
                <ChevronRight className="shrink-0" />
                <span className="hidden max-w-[160px] truncate lg:inline xl:max-w-[240px]" title={schoolName}>{schoolName}</span>
                <ChevronRight className="hidden shrink-0 lg:inline" />
                <strong className="shrink-0 whitespace-nowrap">{effectivePage}</strong>
              </div>
            </div>
            <div className="topbar-actions">
              <Badge variant="outline" className="hidden shrink-0 whitespace-nowrap border-[#d7e5dd] bg-[#f4f8f5] text-[11.5px] text-[#176f5f] md:inline-flex">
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
                      className="notification-button shrink-0"
                      aria-label="Notifications"
                      onClick={() => setShowAlerts((prev) => !prev)}
                    />
                  }
                >
                  <Bell />
                </TooltipTrigger>
                <TooltipContent>Notifications</TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger
                  render={
                    <button
                      type="button"
                      onClick={() => setAddSchoolOpen(true)}
                      aria-label="Register new school"
                      className="hidden h-8 shrink-0 items-center gap-1.5 rounded-lg border border-[#d7e5dd] bg-white px-3 text-[12px] font-semibold whitespace-nowrap text-[#176f5f] transition hover:bg-[#f2f7f4] md:inline-flex cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5 shrink-0" /> Add school
                    </button>
                  }
                />
                <TooltipContent>Register another school workspace</TooltipContent>
              </Tooltip>
              {isSuperAdminSession && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={enterSuperAdminConsole}
                  className="hidden h-8 shrink-0 whitespace-nowrap border-[#d8ccef] bg-[#f5effc] px-3 text-[12px] font-semibold text-[#45257a] hover:bg-[#ece1fa] sm:inline-flex"
                >
                  <ShieldCheck className="mr-1.5 h-3.5 w-3.5" />
                  Platform Console
                </Button>
              )}
              <Avatar className="top-avatar shrink-0"><AvatarFallback>{getInitials(actorName)}</AvatarFallback></Avatar>
            </div>
          </header>

          {activeSchool?.status === 'Suspended' && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e8c1ba] bg-[#fbf0ee] px-6 py-2 text-[12.5px] font-medium text-[#9b3d2d]">
              <span>
                Inspecting suspended tenant workspace ({activeSchool.name}). Standard school staff sign-ins are blocked until reactivated.
              </span>
              {isSuperAdminSession && (
                <button
                  type="button"
                  onClick={enterSuperAdminConsole}
                  className="cursor-pointer border-0 bg-transparent p-0 font-semibold text-[#9b3d2d] underline"
                >
                  Return to Platform Console
                </button>
              )}
            </div>
          )}

          <GreenNotificationPopover
            open={showAlerts}
            alerts={attentionAlerts}
            notifications={notificationLogs}
            onClose={() => setShowAlerts(false)}
            onOpenNotificationsCenter={() => setActivePage('Notifications')}
            onAcknowledgeNotification={acknowledgeNotification}
            onRetryNotification={retryNotification}
          />

          {effectivePage === 'Live tracking' ? (
            <div className="relative min-h-0 flex-1 overflow-hidden max-[700px]:pb-[59px]">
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
                      <div className="eyebrow"><span className="eyebrow-dot" /> FRIDAY, 12 DECEMBER 2026 · {schoolName.toUpperCase()} · {activeBranch.toUpperCase()}</div>
                      <h1>{schoolName} – Transport Overview <span className="wave">✦</span></h1>
                      <p className="welcome-subtitle">
                        Live legal compliance, GPS tracking, student attendance evidence and operating costs across {schoolName}{currentUser ? ` · Signed in as ${currentUser.fullName}` : ''}.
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
                    <span className="flex items-center gap-1.5 text-[12px] font-semibold text-[#52645e]">
                      <SlidersHorizontal className="h-3.5 w-3.5 text-[#176f5f]" /> Dashboard filters:
                    </span>
                    <Select value={activeBranch} onValueChange={(v) => setActiveBranch(v ?? 'All campuses')}>
                      <SelectTrigger className="h-7 w-[155px] text-[12px]"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="All campuses">All campuses</SelectItem>
                        {schoolCampuses.map((campus) => (
                          <SelectItem key={campus} value={campus}>{campus}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Select value={routeFilter} onValueChange={(v) => setRouteFilter(v ?? 'All routes')}>
                      <SelectTrigger className="h-7 w-[165px] text-[12px]"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="All routes">All routes</SelectItem>
                        {routes.map((r) => (
                          <SelectItem key={r.code} value={r.code}>{r.code} · {r.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Select value={busStatusFilter} onValueChange={(v) => setBusStatusFilter(v ?? 'All statuses')}>
                      <SelectTrigger className="h-7 w-[195px] text-[12px]"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="All statuses">All bus statuses</SelectItem>
                        <SelectItem value="On Trip">On Trip</SelectItem>
                        <SelectItem value="Assigned to Route">Assigned to Route</SelectItem>
                        <SelectItem value="Restricted – Safety Defect">Restricted – Safety Defect</SelectItem>
                        <SelectItem value="Restricted – Legal Document Expired">Restricted – Legal Document Expired</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <OverviewAnalytics
                    activeBranch={activeBranch}
                    routeFilter={routeFilter}
                    busStatusFilter={busStatusFilter}
                    period={period}
                    onPeriodChange={setPeriod}
                    onClearFilters={() => {
                      setActiveBranch('All campuses')
                      setRouteFilter('All routes')
                      setBusStatusFilter('All statuses')
                    }}
                    onNavigate={(page) => setActivePage(page)}
                    onOpenBus={(vehId) => {
                      setSelectedVehicleId(vehId)
                      setActivePage('Fleet')
                    }}
                    onOpenStudent={(stuId) => {
                      setSelectedStudentId(stuId)
                      setActivePage('Student evidence')
                    }}
                    attentionAlerts={attentionAlerts}
                  />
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
                <NotificationsCenterModule attentionAlerts={attentionAlerts} />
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
                    <CardHeader><CardTitle className="text-[14px]">Over-speeding events ({speedEvents.length})</CardTitle></CardHeader>
                    <CardContent className="space-y-2">
                      {speedEvents.map((ev) => {
                        const bus = vehicles.find((v) => v.id === ev.vehicleId)
                        const drv = drivers.find((d) => d.id === ev.driverId)
                        return (
                          <div key={ev.id} className="flex items-center justify-between gap-2 rounded-xl border border-[#e6ece8] p-3 text-[12px]">
                            <div>
                              <strong className="text-[#bd5c4d]">{bus?.registrationNumber} · {ev.recordedSpeedKmh} km/h <span className="font-normal text-[#76857f]">(limit {ev.limitKmh} km/h)</span></strong>
                              <div className="text-[11.5px] text-[#52645e]">{drv?.fullName} · {ev.location}</div>
                              <div className="text-[11px] text-[#8a9690]">{ev.timestamp} · {ev.durationSec}s</div>
                            </div>
                            {ev.acknowledged ? (
                              <Badge variant="secondary" className="text-[11px]">Acknowledged</Badge>
                            ) : (
                              <Button size="sm" variant="outline" className="h-7 text-[11.5px]" onClick={() => { acknowledgeSpeedEvent(ev.id); toast.success('Speed alert acknowledged.') }}>
                                Acknowledge
                              </Button>
                            )}
                          </div>
                        )
                      })}
                    </CardContent>
                  </Card>
                  <Card className="records-card">
                    <CardHeader><CardTitle className="text-[14px]">Route deviations &amp; unplanned stops ({deviations.length})</CardTitle></CardHeader>
                    <CardContent className="space-y-2">
                      {deviations.map((dev) => {
                        const bus = vehicles.find((v) => v.id === dev.vehicleId)
                        return (
                          <div key={dev.id} className="flex items-center justify-between gap-2 rounded-xl border border-[#e6ece8] p-3 text-[12px]">
                            <div>
                              <strong className="text-[#a85e3d]">{bus?.registrationNumber} · {dev.type}</strong>
                              <div className="text-[11.5px] text-[#52645e]">{dev.location} ({dev.durationMin} min)</div>
                              <div className="text-[11px] text-[#8a9690]">{dev.notes}</div>
                            </div>
                            {dev.resolved ? (
                              <Badge variant="secondary" className="text-[11px]">Resolved</Badge>
                            ) : (
                              <Button size="sm" variant="outline" className="h-7 text-[11.5px]" onClick={() => { resolveDeviation(dev.id); toast.success('Deviation marked resolved.') }}>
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
                        {effectivePage === 'Inventory' && canCreateModule('Suppliers') && (
                          <Button variant="outline" onClick={() => openAction('Add supplier', 'Suppliers')}>
                            <Plus data-icon="inline-start" />Add supplier
                          </Button>
                        )}
                        {effectivePage === 'Class registers' && canCreateModule('Students') && (
                          <Button
                            variant="outline"
                            onClick={() => {
                              setWizardEditStudent(null)
                              setWizardOpen(true)
                            }}
                          >
                            <Plus data-icon="inline-start" />Add student
                          </Button>
                        )}
                        {effectivePage === 'Class registers' && canCreateModule('Class registers') && (
                          <Button className="primary-action" onClick={() => setClassRegisterModalOpen(true)}>
                            <Plus data-icon="inline-start" />New class register
                          </Button>
                        )}
                        {effectivePage === 'Students' && canCreateModule('Students') && (
                          <>
                            <Button variant="outline" onClick={() => setBatchQrOpen(true)}>
                              <Printer data-icon="inline-start" />Batch QR Cards
                            </Button>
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
                        {!['Bus attendance', 'Class registers', 'Reports', 'Students'].includes(effectivePage) && canCreateModule(effectivePage) && (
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
                            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                              {students
                                .filter((s) => activeBranch === 'All campuses' || s.branch === activeBranch)
                                .filter((s) =>
                                  !search.trim() ||
                                  `${s.fullName} ${s.admissionNumber} ${s.className} ${s.routeCode} ${s.assignedStop} ${getStudentQrToken(s)}`
                                    .toLowerCase()
                                    .includes(search.toLowerCase()),
                                )
                                .map((stu) => {
                                  const linked = getGuardiansForStudent(stu.id)
                                  const bus = vehicles.find((v) => v.id === stu.assignedVehicleId)
                                  return (
                                    <div
                                      key={stu.id}
                                      className="flex flex-col justify-between gap-3 rounded-xl border border-[#e6ece8] bg-white p-4 text-[12.5px] transition hover:border-[#cbe0d5]"
                                    >
                                      <div className="flex items-start gap-3.5">
                                        <StudentPhotoAvatar student={stu} size="md" />
                                        <div className="min-w-0 flex-1 space-y-1">
                                          <div className="flex flex-wrap items-center gap-1.5">
                                            <strong className="text-[14.5px] font-bold text-[#19332e]">{stu.fullName}</strong>
                                            <Badge variant="outline" className="font-mono text-[11.5px]">{stu.admissionNumber}</Badge>
                                            <Badge
                                              variant={stu.status === 'Active' ? 'secondary' : 'outline'}
                                              className={cn(
                                                'text-[11.5px]',
                                                stu.status === 'Draft' && 'border-[#e8dec5] bg-[#fcfaf3] text-[#8f5e3b]',
                                              )}
                                            >
                                              {stu.status}
                                            </Badge>
                                          </div>
                                          <div className="text-[13px] leading-snug text-[#52645e]">
                                            {stu.className} · {stu.branch} ·{' '}
                                            {stu.requiresTransport === false
                                              ? 'Self / private drop-off'
                                              : `${stu.routeCode} (${stu.pickupStop || stu.assignedStop}) · Bus ${bus?.registrationNumber ?? 'Unassigned'}`}
                                          </div>
                                          <div className="text-[12px] leading-snug text-[#76857f]">
                                            {linked.length} guardian(s):{' '}
                                            {linked.map((l) => `${l.guardian.fullName} (${l.guardian.accountStatus})`).join(', ') || stu.guardianName}
                                          </div>
                                          <div className="flex items-center gap-1.5 pt-0.5 text-[11.5px] font-medium text-[#176f5f]">
                                            <QrCode className="h-3.5 w-3.5 shrink-0" />
                                            <span>Permanent Pass:</span>
                                            <span className="font-mono font-semibold">{getStudentQrToken(stu)}</span>
                                          </div>
                                        </div>
                                      </div>

                                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#eff3f0] pt-2.5">
                                        <div className="flex flex-wrap items-center gap-1.5">
                                          <Button
                                            size="sm"
                                            variant="outline"
                                            className="h-7 border-[#cbe0d5] bg-[#f4faf7] text-[12px] text-[#176f5f]"
                                            onClick={() => setQrCardStudentId(stu.id)}
                                          >
                                            <QrCode className="mr-1 h-3 w-3" />QR Card
                                          </Button>
                                          <Button
                                            size="sm"
                                            variant="outline"
                                            className="h-7 text-[12px]"
                                            onClick={() => setDetailTarget({ page: 'Students', id: stu.id })}
                                          >
                                            <Eye className="mr-1 h-3 w-3" />View
                                          </Button>
                                          {canEditModule('Students') && (
                                            <Button
                                              size="sm"
                                              variant="outline"
                                              className="h-7 text-[12px]"
                                              onClick={() => {
                                                setWizardEditStudent(stu)
                                                setWizardOpen(true)
                                              }}
                                            >
                                              <Pencil className="mr-1 h-3 w-3" />Edit
                                            </Button>
                                          )}
                                          <Button
                                            size="sm"
                                            variant="outline"
                                            className="h-7 text-[12px]"
                                            onClick={() => {
                                              setSelectedStudentId(stu.id)
                                              setActivePage('Student evidence')
                                            }}
                                          >
                                            Evidence
                                          </Button>
                                        </div>
                                        {canDeleteModule('Students') && (
                                          <Button
                                            size="sm"
                                            variant="outline"
                                            className="h-7 text-[12px] text-[#bd5c4d] hover:bg-[#fdf3f0]"
                                            onClick={() => openDeleteConfirm('Students', stu.id, `${stu.fullName} (${stu.admissionNumber})`)}
                                          >
                                            <Trash2 className="mr-1 h-3 w-3" />Delete
                                          </Button>
                                        )}
                                      </div>
                                    </div>
                                  )
                                })}
                            </div>
                            <DataTable
                              rows={tableRows}
                              query={search}
                              onQueryChange={setSearch}
                              onView={(row) => setDetailTarget({ page: 'Students', id: String(row._id) })}
                              onEdit={(row) => openEditModal('Students', String(row._id))}
                              onDelete={(row) => openDeleteConfirm('Students', String(row._id), `${row.student} (${row.studentId})`)}
                              canEdit={() => canEditModule('Students')}
                              canDelete={() => canDeleteModule('Students')}
                            />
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
                              <div className="text-[11.5px] font-bold uppercase text-[#76857f]">Draft / incomplete students</div>
                              <div className="mt-1 text-[22px] font-bold text-[#19332e]">
                                {students.filter((s) => s.status === 'Draft' || s.status === 'Pending').length}
                              </div>
                              <p className="mt-1 text-[12px] text-[#52645e]">
                                Complete via 4-step wizard before assigning to a live trip.
                              </p>
                            </div>
                            <div className="rounded-xl border border-[#e6ece8] bg-[#fafcfb] p-3.5">
                              <div className="text-[11.5px] font-bold uppercase text-[#76857f]">Pending parent activations</div>
                              <div className="mt-1 text-[22px] font-bold text-[#a85e3d]">
                                {parentInvitations.filter((inv) => inv.status !== 'Active').length}
                              </div>
                              <p className="mt-1 text-[12px] text-[#52645e]">
                                Single-use link + OTP invitations awaiting parent activation.
                              </p>
                            </div>
                            <div className="rounded-xl border border-[#e6ece8] bg-[#fafcfb] p-3.5">
                              <div className="text-[11.5px] font-bold uppercase text-[#76857f]">Pending guardian approvals</div>
                              <div className="mt-1 text-[22px] font-bold text-[#176f5f]">
                                {guardianLinks.filter((l) => l.approvalStatus === 'Pending School Approval').length}
                              </div>
                              <p className="mt-1 text-[12px] text-[#52645e]">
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
                          {effectivePage === 'Inventory' && canCreateModule('Suppliers') && (
                            <Button variant="outline" size="sm" onClick={() => openAction('Add supplier', 'Suppliers')}>
                              <Plus data-icon="inline-start" />Add supplier
                            </Button>
                          )}
                          {effectivePage === 'Repairs' && canEditModule('Repairs') && (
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
                          {(() => {
                            const handleRowView = (row: OperationsRow) => setDetailTarget({ page: effectivePage, id: String(row._id) })
                            const handleRowEdit = effectivePage === 'Reports'
                              ? undefined
                              : (row: OperationsRow) => openEditModal(effectivePage, String(row._id))
                            const handleRowDelete = effectivePage === 'Reports'
                              ? undefined
                              : (row: OperationsRow) => {
                                  const label = String(
                                    row.student ?? row.staff ?? row.trip ?? row.job ?? row.part ?? row.reference ?? row.vehicle ?? row._id,
                                  )
                                  openDeleteConfirm(effectivePage, String(row._id), label)
                                }
                            const allowEdit = () => canEditModule(effectivePage)
                            const allowDelete = () => canDeleteModule(effectivePage)
                            const extraRowActions = (row: OperationsRow) => {
                              if (effectivePage === 'Reports') {
                                return (
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    className="h-7 px-2 text-[12px] text-[#176f5f] hover:bg-[#e8f3ee]"
                                    onClick={() => exportReportById(String(row._id))}
                                  >
                                    <Download className="mr-1 h-3 w-3" />
                                    CSV
                                  </Button>
                                )
                              }
                              if (effectivePage === 'Fuel & costs' && String(row.status) === 'Pending' && hasPermission('finance.approve')) {
                                return (
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    className="h-7 px-2 text-[12px] text-[#176f5f] hover:bg-[#e8f3ee]"
                                    onClick={() => {
                                      updateExpenseApproval(String(row._id), 'Approved')
                                      toast.success(`Approved ${row.reference}.`)
                                    }}
                                  >
                                    <Check className="mr-1 h-3 w-3" />
                                    Approve
                                  </Button>
                                )
                              }
                              if (effectivePage === 'Trips & routes' && String(row.status) === 'Scheduled' && canEditModule('Trips & routes')) {
                                return (
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    className="h-7 px-2 text-[12px] text-[#176f5f] hover:bg-[#e8f3ee]"
                                    onClick={() => {
                                      updateTripStatus(String(row._id), 'In Progress')
                                      toast.success(`${row.trip} started.`)
                                    }}
                                  >
                                    Start
                                  </Button>
                                )
                              }
                              return null
                            }
                            return (
                              <>
                                <TabsContent value="all">
                                  <DataTable
                                    rows={tableRows}
                                    query={search}
                                    onQueryChange={setSearch}
                                    onView={handleRowView}
                                    onEdit={handleRowEdit}
                                    onDelete={handleRowDelete}
                                    canEdit={allowEdit}
                                    canDelete={allowDelete}
                                    extraActions={extraRowActions}
                                  />
                                </TabsContent>
                                <TabsContent value="active">
                                  <DataTable
                                    rows={tableRows.filter((row) => !/restricted|absent|defect|reported|low stock|missing|rejected|suspended/i.test(String(row.status ?? '')))}
                                    query={search}
                                    onQueryChange={setSearch}
                                    onView={handleRowView}
                                    onEdit={handleRowEdit}
                                    onDelete={handleRowDelete}
                                    canEdit={allowEdit}
                                    canDelete={allowDelete}
                                    extraActions={extraRowActions}
                                  />
                                </TabsContent>
                                <TabsContent value="attention">
                                  <DataTable
                                    rows={tableRows.filter((row) => /restricted|absent|defect|reported|low stock|pending|late|missing|rejected|suspended/i.test(String(row.status ?? '')))}
                                    query={search}
                                    onQueryChange={setSearch}
                                    onView={handleRowView}
                                    onEdit={handleRowEdit}
                                    onDelete={handleRowDelete}
                                    canEdit={allowEdit}
                                    canDelete={allowDelete}
                                    extraActions={extraRowActions}
                                  />
                                </TabsContent>
                              </>
                            )
                          })()}
                          {effectivePage === 'Inventory' && (
                            <TabsContent value="suppliers">
                              <DataTable
                                rows={supplierRows}
                                query={search}
                                onQueryChange={setSearch}
                                onView={(row) => setDetailTarget({ page: 'Suppliers', id: String(row._id) })}
                                onEdit={(row) => openEditModal('Suppliers', String(row._id))}
                                onDelete={(row) => openDeleteConfirm('Suppliers', String(row._id), `${row.supplier} (${row.code})`)}
                                canEdit={() => canEditModule('Suppliers')}
                                canDelete={() => canDeleteModule('Suppliers')}
                              />
                            </TabsContent>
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

        <Dialog
          open={modalOpen}
          onOpenChange={(open) => {
            setModalOpen(open)
            if (!open) setEditTarget(null)
          }}
        >
          <DialogContent className="action-dialog">
            <DialogHeader>
              <DialogTitle>{formSpec?.title ?? quickAction}</DialogTitle>
              <DialogDescription>{formSpec?.description ?? 'Enter the details for this school operations record.'}</DialogDescription>
            </DialogHeader>
            <RecordForm
              key={`${formPage}-${editTarget?.id ?? 'create'}`}
              page={formPage}
              onSubmit={saveAction}
              isEdit={Boolean(editTarget)}
              initialValues={editTarget ? getEditInitialValues(formPage, editTarget.id) : undefined}
            />
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => {
                  setModalOpen(false)
                  setEditTarget(null)
                }}
              >
                Cancel
              </Button>
              <Button className="primary-action" type="submit" form="record-form">
                <Check data-icon="inline-start" />{editTarget ? 'Save changes' : 'Save record'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Record Details Dialog */}
        <Dialog open={Boolean(detailTarget)} onOpenChange={(open) => !open && setDetailTarget(null)}>
          <DialogContent className="action-dialog">
            {detailTarget && (() => {
              const { page, id } = detailTarget
              const allowEdit = page !== 'Reports' && canEditModule(page)
              const allowDelete = page !== 'Reports' && canDeleteModule(page)

              let title = 'Record details'
              let subtitle = page
              let fields: Array<{ label: string; value: string }> = []
              let note = ''
              let deleteLabel = id
              let extraActionButton: React.ReactNode = null

              if (page === 'Students') {
                const s = students.find((x) => x.id === id)
                if (s) {
                  const bus = vehicles.find((v) => v.id === s.assignedVehicleId)
                  const linked = getGuardiansForStudent(s.id)
                  title = s.fullName
                  subtitle = `${s.admissionNumber} · ${s.className} · ${s.branch}`
                  deleteLabel = `${s.fullName} (${s.admissionNumber})`
                  fields = [
                    { label: 'Status', value: s.status },
                    { label: 'Academic Year', value: s.academicYear },
                    { label: 'Assigned Route', value: s.requiresTransport === false ? 'Day scholar / No bus' : `${s.routeCode} · ${s.pickupStop || s.assignedStop}` },
                    { label: 'Assigned Bus', value: bus ? `${bus.registrationNumber} (${bus.fleetNumber})` : 'Unassigned' },
                    { label: 'Service Direction', value: s.serviceDirection ?? 'Both' },
                    { label: 'QR Code Token', value: s.qrCodeToken ?? '—' },
                    { label: 'Primary Guardian', value: `${s.guardianName} (${s.relationship})` },
                    { label: 'Guardian Contact', value: `${s.guardianPhone} · ${s.guardianEmail}` },
                    { label: 'Linked Guardians', value: linked.map((l) => `${l.guardian.fullName} (${l.guardian.accountStatus})`).join(', ') || '1 linked' },
                    { label: 'Alert Channels', value: s.notificationChannels.join(', ') },
                  ]
                  extraActionButton = (
                    <div className="flex flex-wrap gap-1.5">
                      <Button
                        size="sm"
                        className="primary-action"
                        onClick={() => {
                          setDetailTarget(null)
                          setQrCardStudentId(s.id)
                        }}
                      >
                        <QrCode className="mr-1 h-3.5 w-3.5" />QR Pass Card
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setDetailTarget(null)
                          setSelectedStudentId(s.id)
                          setActivePage('Student evidence')
                        }}
                      >
                        Student Evidence
                      </Button>
                      {allowEdit && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setDetailTarget(null)
                            setWizardEditStudent(s)
                            setWizardOpen(true)
                          }}
                        >
                          Edit in 4-Step Wizard
                        </Button>
                      )}
                    </div>
                  )
                }
              } else if (page === 'Attendance') {
                const evt = attendanceEvents.find((x) => x.id === id)
                if (evt) {
                  const stu = students.find((s) => s.id === evt.studentId)
                  const bus = vehicles.find((v) => v.id === evt.vehicleId)
                  const trip = trips.find((t) => t.id === evt.tripId)
                  const evtCors = corrections.filter((c) => c.originalEventId === evt.id)
                  title = `${stu?.fullName ?? evt.studentId} · ${evt.eventType}`
                  subtitle = `${evt.eventDate} at ${evt.timestamp} · ${evt.evidenceState}`
                  deleteLabel = `${stu?.fullName ?? evt.studentId} (${evt.eventType})`
                  fields = [
                    { label: 'Student', value: `${stu?.fullName ?? evt.studentId} (${stu?.admissionNumber ?? '—'})` },
                    { label: 'Trip', value: trip?.name ?? evt.tripId },
                    { label: 'Vehicle', value: bus?.registrationNumber ?? evt.vehicleId },
                    { label: 'Verification Method', value: evt.method },
                    { label: 'Recorded By', value: evt.recorderName },
                    { label: 'Device / Sync', value: `${evt.deviceId} · ${evt.syncStatus}` },
                    { label: 'GPS Coordinates', value: evt.gpsAvailable ? (evt.gpsCoords ?? 'Available') : 'Unavailable' },
                    { label: 'Manual Reason', value: evt.manualReason ?? '—' },
                  ]
                  if (evtCors.length > 0) {
                    note = `Linked audit corrections (${evtCors.length}): ${evtCors.map((c) => `${c.correctedState} (${c.correctedTime}) — ${c.reason}`).join(' | ')}`
                  }
                  if (stu) {
                    extraActionButton = (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setDetailTarget(null)
                          setSelectedStudentId(stu.id)
                          setActivePage('Student evidence')
                        }}
                      >
                        Open Student Evidence
                      </Button>
                    )
                  }
                }
              } else if (page === 'Staff') {
                const m = staffMembers.find((x) => x.id === id)
                if (m) {
                  title = m.fullName
                  subtitle = `${m.staffNumber} · ${m.role} · ${m.branch}`
                  deleteLabel = `${m.fullName} (${m.staffNumber})`
                  fields = [
                    { label: 'Department', value: m.department },
                    { label: 'System Role', value: m.role },
                    { label: 'Employment Status', value: m.status },
                    { label: 'Work Email', value: m.email },
                    { label: 'Phone', value: m.phone },
                    { label: 'Campus / Branch', value: m.branch },
                  ]
                  if (m.linkedDriverId) {
                    extraActionButton = (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setDetailTarget(null)
                          setSelectedDriverId(m.linkedDriverId!)
                          setActivePage('Drivers')
                        }}
                      >
                        Open Driver Profile
                      </Button>
                    )
                  }
                }
              } else if (page === 'Trips & routes') {
                const t = trips.find((x) => x.id === id)
                if (t) {
                  const bus = vehicles.find((v) => v.id === t.vehicleId)
                  const drv = drivers.find((d) => d.id === t.driverId)
                  title = t.name
                  subtitle = `${t.routeCode} · ${t.direction} · ${t.date}`
                  deleteLabel = t.name
                  fields = [
                    { label: 'Status', value: t.status },
                    { label: 'Assigned Vehicle', value: bus ? `${bus.registrationNumber} (${bus.fleetNumber})` : t.vehicleId },
                    { label: 'Assigned Driver', value: drv?.fullName ?? 'Unassigned' },
                    { label: 'Bus Attendant', value: t.attendantName },
                    { label: 'Planned Departure', value: t.scheduledDeparture },
                    { label: 'Actual Times', value: `Start: ${t.actualStart ?? '—'} · Arrival: ${t.actualArrival ?? '—'}` },
                    { label: 'Expected Students', value: String(t.expectedStudents) },
                    { label: 'Route Distance', value: `${t.distanceKm} km` },
                  ]
                  if (bus) {
                    extraActionButton = (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setDetailTarget(null)
                          setSelectedVehicleId(bus.id)
                          setActivePage('Fleet')
                        }}
                      >
                        Open Bus Profile
                      </Button>
                    )
                  }
                }
              } else if (page === 'Inspections') {
                const ins = inspections.find((x) => x.id === id)
                if (ins) {
                  const bus = vehicles.find((v) => v.id === ins.vehicleId)
                  title = `${bus?.registrationNumber ?? ins.vehicleId} · Inspection`
                  subtitle = `${ins.date} at ${ins.time} · ${ins.result}`
                  deleteLabel = `${bus?.registrationNumber ?? ins.vehicleId} (${ins.date})`
                  fields = [
                    { label: 'Inspector', value: ins.inspectorName },
                    { label: 'Odometer', value: `${ins.odometerKm.toLocaleString()} km` },
                    { label: 'Checklist Score', value: `${ins.passedItems} / ${ins.totalItems} passed` },
                    { label: 'Overall Result', value: ins.result },
                    { label: 'Defect Notes', value: ins.defectNotes ?? 'None reported' },
                  ]
                  if (bus) {
                    extraActionButton = (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setDetailTarget(null)
                          setSelectedVehicleId(bus.id)
                          setActivePage('Fleet')
                        }}
                      >
                        Open Bus Profile
                      </Button>
                    )
                  }
                }
              } else if (page === 'Repairs') {
                const r = repairs.find((x) => x.id === id)
                if (r) {
                  const bus = vehicles.find((v) => v.id === r.vehicleId)
                  const repAtt = r.attachmentId ? attachments.find((a) => a.id === r.attachmentId) : undefined
                  title = `${r.jobCode} · ${bus?.registrationNumber ?? r.vehicleId}`
                  subtitle = `${r.priority} Priority · ${r.status}`
                  deleteLabel = r.jobCode
                  fields = [
                    { label: 'Reported Date', value: r.reportedAt },
                    { label: 'Workshop / Supplier', value: r.workshop },
                    { label: 'Estimated Cost', value: formatTzs(r.estimatedCostTzs) },
                    { label: 'Actual Cost', value: r.actualCostTzs ? formatTzs(r.actualCostTzs) : '—' },
                    { label: 'Status', value: r.status },
                    { label: 'Issue & Safety Impact', value: r.issue },
                  ]
                  extraActionButton = (
                    <div className="flex flex-wrap gap-1.5">
                      {repAtt && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setPreviewAttachment(repAtt)}
                        >
                          <Eye className="mr-1 h-3.5 w-3.5" />Preview Attachment
                        </Button>
                      )}
                      {bus && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setDetailTarget(null)
                            setSelectedVehicleId(bus.id)
                            setActivePage('Fleet')
                          }}
                        >
                          Open Bus Profile
                        </Button>
                      )}
                      {allowEdit && r.status !== 'Cleared' && (
                        <Button
                          size="sm"
                          className="primary-action"
                          onClick={() => {
                            updateRepairStatus(r.id, 'Cleared')
                            toast.success(`${r.jobCode} marked Cleared.`)
                            setDetailTarget(null)
                          }}
                        >
                          <Check className="mr-1 h-3.5 w-3.5" />Clear Repair
                        </Button>
                      )}
                    </div>
                  )
                }
              } else if (page === 'Inventory') {
                const p = inventory.find((x) => x.id === id)
                if (p) {
                  const sup = suppliers.find((s) => s.id === p.supplierId)
                  title = p.name
                  subtitle = `SKU ${p.code} · ${p.category}`
                  deleteLabel = `${p.name} (${p.code})`
                  fields = [
                    { label: 'Current Stock', value: `${p.stock} ${p.unit}` },
                    { label: 'Minimum Threshold', value: `${p.minimum} ${p.unit}` },
                    { label: 'Unit Cost', value: formatTzs(p.unitCostTzs) },
                    { label: 'Stock Value', value: formatTzs(p.stock * p.unitCostTzs) },
                    { label: 'Supplier', value: p.supplierName ?? sup?.name ?? '—' },
                    { label: 'Status', value: p.stock <= p.minimum ? 'Low stock' : 'In stock' },
                  ]
                }
              } else if (page === 'Suppliers') {
                const s = suppliers.find((x) => x.id === id)
                if (s) {
                  title = s.name
                  subtitle = `${s.supplierCode} · ${s.category} · ${s.status}`
                  deleteLabel = `${s.name} (${s.supplierCode})`
                  fields = [
                    { label: 'Contact Person', value: s.contactPerson },
                    { label: 'Phone', value: s.phone },
                    { label: 'Email', value: s.email || '—' },
                    { label: 'TIN / VRN', value: `${s.tinNumber}${s.vrnNumber ? ` / ${s.vrnNumber}` : ''}` },
                    { label: 'Payment Terms', value: s.paymentTerms },
                    { label: 'Address', value: `${s.address}, ${s.city}` },
                    { label: 'Bank / M-Pesa', value: s.bankOrMpesaDetails ?? '—' },
                    { label: 'Notes', value: s.notes ?? '—' },
                  ]
                }
              } else if (page === 'Fuel & costs') {
                const e = expenses.find((x) => x.id === id)
                if (e) {
                  const bus = vehicles.find((v) => v.id === e.vehicleId)
                  const expAtt = e.attachmentId ? attachments.find((a) => a.id === e.attachmentId) : undefined
                  title = `${e.category} · ${formatTzs(e.amountTzs)}`
                  subtitle = `${bus?.registrationNumber ?? e.vehicleId} · ${e.date} · Ref ${e.reference}`
                  deleteLabel = `${e.category} (${e.reference})`
                  fields = [
                    { label: 'Approval Status', value: e.approvalStatus },
                    { label: 'Vendor / Supplier', value: e.supplierName ?? '—' },
                    { label: 'Recorded By', value: e.responsiblePerson },
                    { label: 'Odometer', value: e.odometerKm ? `${e.odometerKm.toLocaleString()} km` : '—' },
                    { label: 'Fuel Quantity', value: e.litres ? `${e.litres} L (${formatTzs(e.pricePerLitre ?? 0)}/L)` : '—' },
                    { label: 'Description', value: e.description },
                  ]
                  if (expAtt || (e.approvalStatus === 'Pending' && hasPermission('finance.approve'))) {
                    extraActionButton = (
                      <div className="flex flex-wrap gap-1.5">
                        {expAtt && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setPreviewAttachment(expAtt)}
                          >
                            <Eye className="mr-1 h-3.5 w-3.5" />Preview Receipt
                          </Button>
                        )}
                        {e.approvalStatus === 'Pending' && hasPermission('finance.approve') && (
                          <>
                            <Button
                              size="sm"
                              className="primary-action"
                              onClick={() => {
                                updateExpenseApproval(e.id, 'Approved')
                                toast.success(`Approved ${e.reference}.`)
                                setDetailTarget(null)
                              }}
                            >
                              <Check className="mr-1 h-3.5 w-3.5" />Approve
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="text-[#bd5c4d]"
                              onClick={() => {
                                updateExpenseApproval(e.id, 'Rejected')
                                toast.info(`Rejected ${e.reference}.`)
                                setDetailTarget(null)
                              }}
                            >
                              Reject
                            </Button>
                          </>
                        )}
                      </div>
                    )
                  }
                }
              } else if (page === 'Reports') {
                const repRow = tableRows.find((r) => String(r._id) === id)
                title = String(repRow?.report ?? 'Operational Report')
                subtitle = `${repRow?.category ?? 'Report'} · ${repRow?.period ?? ''}`
                fields = [
                  { label: 'Dataset Coverage', value: String(repRow?.records ?? '—') },
                  { label: 'Export Formats', value: String(repRow?.format ?? 'CSV') },
                  { label: 'Status', value: String(repRow?.status ?? 'Ready') },
                  { label: 'Campus Scope', value: activeBranch },
                ]
                extraActionButton = (
                  <Button
                    size="sm"
                    className="primary-action"
                    onClick={() => exportReportById(id)}
                  >
                    <Download className="mr-1 h-3.5 w-3.5" />Download CSV Report
                  </Button>
                )
              }

              return (
                <>
                  <DialogHeader>
                    <DialogTitle>{title}</DialogTitle>
                    <DialogDescription>{subtitle}</DialogDescription>
                  </DialogHeader>
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 gap-2.5 rounded-xl border border-[#e6ece8] bg-[#f8faf8] p-3.5 text-[13px] sm:grid-cols-2">
                      {fields.map((f) => (
                        <div key={f.label}>
                          <span className="block text-[11.5px] font-semibold uppercase tracking-wider text-[#76857f]">{f.label}</span>
                          <strong className="mt-0.5 block font-medium text-[#19332e]">{f.value || '—'}</strong>
                        </div>
                      ))}
                    </div>
                    {note && (
                      <div className="rounded-lg border border-[#d6e4dc] bg-[#f3f8f5] p-2.5 text-[12px] text-[#31584e]">
                        {note}
                      </div>
                    )}
                  </div>
                  <DialogFooter className="flex-wrap gap-2">
                    {extraActionButton}
                    <div className="ml-auto flex flex-wrap gap-2">
                      {allowEdit && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setDetailTarget(null)
                            openEditModal(page, id)
                          }}
                        >
                          <Pencil className="mr-1 h-3.5 w-3.5" />Edit
                        </Button>
                      )}
                      {allowDelete && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-[#bd5c4d] hover:bg-[#fdf3f0]"
                          onClick={() => {
                            setDetailTarget(null)
                            openDeleteConfirm(page, id, deleteLabel)
                          }}
                        >
                          <Trash2 className="mr-1 h-3.5 w-3.5" />Delete
                        </Button>
                      )}
                      <Button variant="outline" size="sm" onClick={() => setDetailTarget(null)}>Close</Button>
                    </div>
                  </DialogFooter>
                </>
              )
            })()}
          </DialogContent>
        </Dialog>

        {/* Delete Confirmation Dialog */}
        <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Confirm deletion</DialogTitle>
              <DialogDescription>
                Remove <strong>{deleteTarget?.label}</strong> from {deleteTarget?.page}? This change is recorded in the Go Drop audit trail.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</Button>
              <Button variant="destructive" onClick={confirmDelete}>
                <Trash2 className="mr-1.5 h-3.5 w-3.5" />Delete record
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <StudentRegistrationWizard
          open={wizardOpen}
          onOpenChange={setWizardOpen}
          editStudent={wizardEditStudent}
          onStudentCreated={(newStu) => {
            setQrCardStudentId(newStu.id)
          }}
        />

        <BulkStudentImportDialog
          open={bulkImportOpen}
          onOpenChange={setBulkImportOpen}
        />

        <StudentQrCardDialog
          studentId={qrCardStudentId}
          open={Boolean(qrCardStudentId)}
          onOpenChange={(o) => !o && setQrCardStudentId(null)}
          onOpenStudentEvidence={(stuId) => {
            setSelectedStudentId(stuId)
            setActivePage('Student evidence')
          }}
        />

        <BatchQrCardsDialog
          open={batchQrOpen}
          onOpenChange={setBatchQrOpen}
        />

        {/* Deep-link ?qr= Scanned Student Info Dialog */}
        <Dialog open={Boolean(scannedInfoStudentId)} onOpenChange={(o) => !o && setScannedInfoStudentId(null)}>
          <DialogContent className="action-dialog max-w-2xl">
            {(() => {
              const scanned = students.find((s) => s.id === scannedInfoStudentId)
              if (!scanned) return null
              const bus = vehicles.find((v) => v.id === scanned.assignedVehicleId)
              const route = routes.find((r) => r.code === scanned.routeCode)
              return (
                <>
                  <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                      <ShieldCheck className="h-4 w-4 text-[#176f5f]" />
                      Scanned Student Pass · Live School Info
                    </DialogTitle>
                    <DialogDescription>
                      Automatically resolved from permanent QR Pass {getStudentQrToken(scanned)}. Shows live class, route, bus, and guardian contact.
                    </DialogDescription>
                  </DialogHeader>
                  <StudentQrPassCard student={scanned} bus={bus} route={route} />
                  <DialogFooter className="flex-wrap justify-between gap-2">
                    <Button
                      variant="outline"
                      onClick={() => {
                        setScannedInfoStudentId(null)
                        setActivePage('Bus attendance')
                      }}
                    >
                      <QrCode className="mr-1 h-3.5 w-3.5" /> Open Bus Scanner
                    </Button>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        onClick={() => {
                          setScannedInfoStudentId(null)
                          setSelectedStudentId(scanned.id)
                          setActivePage('Student evidence')
                        }}
                      >
                        View Attendance Evidence
                      </Button>
                      <Button className="primary-action" onClick={() => setScannedInfoStudentId(null)}>
                        Done
                      </Button>
                    </div>
                  </DialogFooter>
                </>
              )
            })()}
          </DialogContent>
        </Dialog>

        <DocumentPreviewDialog
          doc={previewAttachment}
          onClose={() => setPreviewAttachment(null)}
          onDownload={(doc) => {
            logAttachmentDownload(doc.id)
            triggerAttachmentDownload(doc)
            toast.success(`Download logged for ${doc.fileName}`)
          }}
        />

        {/* Add Another School Tenant Dialog */}
        <Dialog open={addSchoolOpen} onOpenChange={setAddSchoolOpen}>
          <DialogContent className="action-dialog max-w-lg">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-[#176f5f]" />
                Register Another School Workspace
              </DialogTitle>
              <DialogDescription>
                Provision an isolated school tenant under your Go Drop account with custom campuses and its own fleet, student, and financial ledger.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-3.5 py-2 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-[12.5px] font-semibold text-[#314840]">School name *</label>
                <Input
                  value={newSchoolName}
                  onChange={(e) => setNewSchoolName(e.target.value)}
                  placeholder="e.g. Lakeview Preparatory School"
                />
              </div>
              <div>
                <label className="mb-1 block text-[12.5px] font-semibold text-[#314840]">City</label>
                <Input value={newSchoolCity} onChange={(e) => setNewSchoolCity(e.target.value)} placeholder="Mwanza" />
              </div>
              <div>
                <label className="mb-1 block text-[12.5px] font-semibold text-[#314840]">Country</label>
                <Input value={newSchoolCountry} onChange={(e) => setNewSchoolCountry(e.target.value)} placeholder="Tanzania" />
              </div>
              <div>
                <label className="mb-1 block text-[12.5px] font-semibold text-[#314840]">Primary campus</label>
                <Input value={newPrimaryCampus} onChange={(e) => setNewPrimaryCampus(e.target.value)} placeholder="Main Campus" />
              </div>
              <div>
                <label className="mb-1 block text-[12.5px] font-semibold text-[#314840]">Second campus (optional)</label>
                <Input value={newSecondaryCampus} onChange={(e) => setNewSecondaryCampus(e.target.value)} placeholder="e.g. East Annex" />
              </div>
              <div>
                <label className="mb-1 block text-[12.5px] font-semibold text-[#314840]">Plan tier</label>
                <Select value={newSchoolPlan} onValueChange={(v) => v && setNewSchoolPlan(v as SaasPlan)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Starter">Starter</SelectItem>
                    <SelectItem value="Growth">Growth</SelectItem>
                    <SelectItem value="Multi-Campus Network">Multi-Campus Network</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-[12.5px] font-semibold text-[#314840]">Initial workspace data</label>
                <Select value={newSchoolSeedMode} onValueChange={(v) => v && setNewSchoolSeedMode(v as 'sample' | 'clean')}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="clean">Clean empty workspace</SelectItem>
                    <SelectItem value="sample">Sample transport template</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setAddSchoolOpen(false)}>Cancel</Button>
              <Button
                className="primary-action"
                onClick={() => {
                  const res = createAdditionalSchool({
                    schoolName: newSchoolName,
                    city: newSchoolCity,
                    country: newSchoolCountry,
                    primaryCampus: newPrimaryCampus,
                    secondaryCampus: newSecondaryCampus,
                    plan: newSchoolPlan,
                    seedMode: newSchoolSeedMode,
                  })
                  if (!res.ok) {
                    toast.error(res.error)
                    return
                  }
                  setAddSchoolOpen(false)
                  setNewSchoolName('')
                  setNewSecondaryCampus('')
                  setActivePage('Overview')
                  toast.success(`Created and switched to ${res.school?.name}.`)
                }}
              >
                <Plus className="mr-1.5 h-3.5 w-3.5" /> Create School Workspace
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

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
