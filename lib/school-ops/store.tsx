'use client'

import React, { createContext, useContext, useEffect, useMemo, useState } from 'react'
import {
  TODAY_ISO,
  initialAssignments,
  initialAttendanceEvents,
  initialAttachments,
  initialAuditLogs,
  initialCorrections,
  initialDeviations,
  initialDocumentRequirements,
  initialDriverIncidents,
  initialDriverQualifications,
  initialDrivers,
  initialExpenses,
  initialGpsDevices,
  initialInspections,
  initialInventory,
  initialLegalDocuments,
  initialLocationEvents,
  initialNotificationLogs,
  initialNotificationRules,
  initialRepairs,
  initialRoutes,
  initialSpeedEvents,
  initialStaffMembers,
  initialStudents,
  initialSuppliers,
  initialTrips,
  initialVehicles,
  initialClassRegisters,
  initialClassCorrections,
  initialGuardians,
  initialGuardianLinks,
  initialParentInvitations,
  initialPickupAuthorizations,
  initialPickupHandovers,
  initialStudentAssignments,
  initialParentChangeRequests,
  FULL_PARENT_PERMISSIONS,
} from './seed-data'
import type {
  AttachmentEntityType,
  AuditLog,
  BusOperationalStatus,
  ClassAttendanceStatus,
  ClassRegisterCorrection,
  ClassRegisterSession,
  DocumentAttachment,
  DocumentVerificationStatus,
  Driver,
  DriverIncident,
  DriverQualification,
  GpsDevice,
  Guardian,
  GuardianAccessLevel,
  GuardianAccountStatus,
  GuardianPermissions,
  GuardianRelationship,
  GuardianStudentLink,
  InventoryPart,
  LocationPoint,
  NotificationChannel,
  NotificationLog,
  NotificationRule,
  OwnershipType,
  ParentChangeRequest,
  ParentInvitation,
  PickupAuthorization,
  PickupHandoverRecord,
  RepairJob,
  RouteDeviation,
  SpeedEvent,
  StaffMember,
  Student,
  StudentTransportAssignment,
  Supplier,
  TransportEventType,
  TransportRoute,
  Trip,
  TripAttendanceCorrection,
  TripAttendanceEvent,
  UserRole,
  Vehicle,
  VehicleAssignment,
  VehicleDocumentRequirement,
  VehicleExpense,
  VehicleInspection,
  VehicleLegalDocument,
  VehicleType,
} from './types'

export function daysUntil(dateIso?: string): number | null {
  if (!dateIso) return null
  const today = new Date(`${TODAY_ISO}T00:00:00Z`).getTime()
  const target = new Date(`${dateIso}T00:00:00Z`).getTime()
  if (Number.isNaN(target)) return null
  return Math.round((target - today) / (1000 * 60 * 60 * 24))
}

export function formatTzs(amount: number): string {
  return `TZS ${Math.round(amount).toLocaleString('en-US')}`
}

export interface BusComplianceSummary {
  requiredCount: number
  verifiedValidCount: number
  pendingCount: number
  expiringSoonCount: number
  expiredCount: number
  missingCount: number
  overallStatus: 'Compliant' | 'Expiring soon' | 'Review required' | 'Restricted – Expired'
  tripBlocked: boolean
  blockReasons: string[]
}

export interface BusFinancialSummary {
  todayTzs: number
  weekTzs: number
  monthTzs: number
  yearTzs: number
  fuelTotalTzs: number
  fuelLitres: number
  maintenanceTzs: number
  costPerKmTzs: number
  fuelCostPerKmTzs: number
  kmPerLitre: number
  costPerTripTzs: number
  budgetUtilizationPct: number
}

interface SchoolOpsState {
  activeRole: UserRole
  activeParentId: string
  activeDriverId: string
  activeBranch: string
  vehicles: Vehicle[]
  documentRequirements: VehicleDocumentRequirement[]
  legalDocuments: VehicleLegalDocument[]
  gpsDevices: GpsDevice[]
  locationEvents: LocationPoint[]
  speedEvents: SpeedEvent[]
  deviations: RouteDeviation[]
  expenses: VehicleExpense[]
  assignments: VehicleAssignment[]
  routes: TransportRoute[]
  drivers: Driver[]
  driverQualifications: DriverQualification[]
  driverIncidents: DriverIncident[]
  students: Student[]
  trips: Trip[]
  attendanceEvents: TripAttendanceEvent[]
  corrections: TripAttendanceCorrection[]
  attachments: DocumentAttachment[]
  notificationRules: NotificationRule[]
  notificationLogs: NotificationLog[]
  auditLogs: AuditLog[]
  inspections: VehicleInspection[]
  repairs: RepairJob[]
  inventory: InventoryPart[]
  suppliers: Supplier[]
  staffMembers: StaffMember[]
  classRegisters: ClassRegisterSession[]
  classCorrections: ClassRegisterCorrection[]
  guardians: Guardian[]
  guardianLinks: GuardianStudentLink[]
  parentInvitations: ParentInvitation[]
  pickupAuthorizations: PickupAuthorization[]
  pickupHandovers: PickupHandoverRecord[]
  studentAssignments: StudentTransportAssignment[]
  parentChangeRequests: ParentChangeRequest[]
}

const defaultState: SchoolOpsState = {
  activeRole: 'School director',
  activeParentId: 'par-001',
  activeDriverId: 'drv-001',
  activeBranch: 'All campuses',
  vehicles: initialVehicles,
  documentRequirements: initialDocumentRequirements,
  legalDocuments: initialLegalDocuments,
  gpsDevices: initialGpsDevices,
  locationEvents: initialLocationEvents,
  speedEvents: initialSpeedEvents,
  deviations: initialDeviations,
  expenses: initialExpenses,
  assignments: initialAssignments,
  routes: initialRoutes,
  drivers: initialDrivers,
  driverQualifications: initialDriverQualifications,
  driverIncidents: initialDriverIncidents,
  students: initialStudents,
  trips: initialTrips,
  attendanceEvents: initialAttendanceEvents,
  corrections: initialCorrections,
  attachments: initialAttachments,
  notificationRules: initialNotificationRules,
  notificationLogs: initialNotificationLogs,
  auditLogs: initialAuditLogs,
  inspections: initialInspections,
  repairs: initialRepairs,
  inventory: initialInventory,
  suppliers: initialSuppliers,
  staffMembers: initialStaffMembers,
  classRegisters: initialClassRegisters,
  classCorrections: initialClassCorrections,
  guardians: initialGuardians,
  guardianLinks: initialGuardianLinks,
  parentInvitations: initialParentInvitations,
  pickupAuthorizations: initialPickupAuthorizations,
  pickupHandovers: initialPickupHandovers,
  studentAssignments: initialStudentAssignments,
  parentChangeRequests: initialParentChangeRequests,
}

const STORAGE_KEY = 'godrop_school_ops_v1'

export interface WizardGuardianInput {
  fullName: string
  relationship: GuardianRelationship
  phone: string
  email: string
  address: string
  preferredLanguage: 'English' | 'Kiswahili'
  notificationChannels: ('SMS' | 'WhatsApp' | 'Email' | 'Push')[]
  isPrimaryContact: boolean
  emergencyContact: boolean
  accessLevel: GuardianAccessLevel
  permissions: GuardianPermissions
}

export interface RegisterStudentOnboardingInput {
  existingStudentId?: string
  saveAsDraft?: boolean
  student: {
    admissionNumber: string
    fullName: string
    dateOfBirth?: string
    gender?: 'Male' | 'Female' | 'Prefer not to say'
    photoName?: string
    className: string
    academicYear: string
    branch: string
    status: Student['status']
  }
  guardians: WizardGuardianInput[]
  transport: {
    requiresTransport: boolean
    routeCode: string
    pickupStop: string
    dropoffStop: string
    serviceDirection: 'Morning' | 'Afternoon' | 'Both'
    scheduleDays: string[]
    transportStartDate: string
    assignedVehicleId?: string
  }
}

export interface BulkStudentImportRow {
  admissionNumber: string
  fullName: string
  className: string
  branch: string
  routeCode: string
  pickupStop: string
  guardianName: string
  relationship: GuardianRelationship
  guardianPhone: string
  guardianEmail: string
}

interface SchoolOpsContextValue extends SchoolOpsState {
  setActiveRole: (role: UserRole) => void
  setActiveParentId: (parentId: string) => void
  setActiveDriverId: (driverId: string) => void
  setActiveBranch: (branch: string) => void
  resetDemoData: () => void

  // Computed helpers
  getBusRequirements: (vehicle: Vehicle) => VehicleDocumentRequirement[]
  getBusCompliance: (vehicleId: string) => BusComplianceSummary
  getBusFinancials: (vehicleId: string) => BusFinancialSummary
  getDriverEligibility: (driverId: string) => { eligible: boolean; reasons: string[]; licenceStatus: 'Valid' | 'Expiring soon' | 'Expired' | 'Pending' }
  canViewModule: (moduleName: string) => boolean
  findExistingGuardian: (phone?: string, email?: string) => Guardian | undefined
  getGuardiansForStudent: (studentId: string) => Array<{ guardian: Guardian; link: GuardianStudentLink }>
  getStudentsForGuardian: (guardianId: string) => Array<{ student: Student; link: GuardianStudentLink }>
  canParentTrackBusLive: (guardianId: string, studentId: string) => {
    allowed: boolean
    reason: string
    vehicle?: Vehicle
    gps?: GpsDevice
    activeTrip?: Trip
  }

  // Mutations with Audit + Notification wiring
  addVehicle: (input: Omit<Vehicle, 'id'>) => Vehicle
  updateVehicleStatus: (vehicleId: string, status: BusOperationalStatus, reason?: string) => void
  updateVehicleSpeedLimit: (vehicleId: string, speedLimitKmh: number) => void
  assignDriverToVehicle: (vehicleId: string, driverId: string, routeCode: string) => { ok: boolean; error?: string }
  toggleDocumentRequirement: (reqId: string, vehicleType: VehicleType, ownership: OwnershipType, enabled: boolean) => void
  upsertLegalDocument: (doc: Omit<VehicleLegalDocument, 'id'> & { id?: string }) => void
  verifyLegalDocument: (docId: string, status: DocumentVerificationStatus) => void

  addExpense: (expense: Omit<VehicleExpense, 'id'>) => void
  updateExpenseApproval: (expenseId: string, status: 'Approved' | 'Rejected') => void

  addDriver: (driver: Omit<Driver, 'id'>) => Driver
  addDriverQualification: (qual: Omit<DriverQualification, 'id'>) => void
  verifyDriverQualification: (qualId: string, status: DocumentVerificationStatus) => void
  addDriverIncident: (incident: Omit<DriverIncident, 'id'>) => void
  addStaffMember: (member: Omit<StaffMember, 'id'>) => StaffMember
  updateStaffRole: (emailOrId: string, role: UserRole) => void

  addStudent: (student: Omit<Student, 'id'>) => Student
  registerStudentWithOnboarding: (input: RegisterStudentOnboardingInput) => {
    student: Student
    linkedGuardiansCount: number
    newInvitationsCount: number
  }
  bulkImportStudents: (rows: BulkStudentImportRow[]) => { importedCount: number; invitationsQueued: number }
  assignStudentTransport: (input: Omit<StudentTransportAssignment, 'id' | 'active' | 'updatedAt' | 'updatedBy'>) => { ok: boolean; message: string }
  addTransportRoute: (route: TransportRoute) => void
  toggleRouteStatus: (code: string) => void

  sendParentInvitation: (guardianId: string, studentIds: string[], channel: 'SMS' | 'WhatsApp' | 'Email') => ParentInvitation
  verifyInvitationOtp: (invitationId: string, otpCode: string) => { ok: boolean; message: string }
  activateParentAccount: (invitationId: string) => void
  updateGuardianStatus: (guardianId: string, status: GuardianAccountStatus) => void
  updateGuardianLinkPermissions: (linkId: string, accessLevel: GuardianAccessLevel, permissions: GuardianPermissions) => void
  approveGuardianLink: (linkId: string, approve: boolean) => void
  issuePickupAuthorization: (input: Omit<PickupAuthorization, 'id' | 'createdAt' | 'verificationCode'>) => PickupAuthorization
  recordPickupHandover: (input: Omit<PickupHandoverRecord, 'id' | 'timestamp' | 'date'>) => void
  updateParentProfile: (guardianId: string, updates: Partial<Pick<Guardian, 'phone' | 'email' | 'address' | 'preferredLanguage' | 'notificationChannels' | 'notifyBeforeBusArrivalMin'>>) => void
  submitParentChangeRequest: (input: Omit<ParentChangeRequest, 'id' | 'status' | 'createdAt'>) => void
  resolveParentChangeRequest: (requestId: string, approve: boolean) => void

  toggleDriverAppGps: (vehicleId: string, driverId: string, active: boolean) => void
  sendDriverGpsPing: (vehicleId: string, driverId: string, payload: { speedKmh: number; stopName: string; lat?: number; lng?: number }) => void
  simulateLiveGpsTick: () => void
  reportDriverSafetyIncident: (input: { driverId: string; vehicleId: string; summary: string; severity: 'Low' | 'Medium' | 'High'; restrictVehicle: boolean }) => void

  addTrip: (trip: Omit<Trip, 'id'>) => { ok: boolean; error?: string }
  updateTripStatus: (tripId: string, status: Trip['status']) => void

  recordBusAttendanceEvent: (input: {
    studentId: string
    tripId: string
    eventType: TransportEventType
    method: 'QR scan' | 'Manual list'
    manualReason?: string
    offline?: boolean
    recorderName: string
    deviceId?: string
  }) => { ok: boolean; duplicate?: boolean; message: string }
  syncOfflineEvents: () => number
  addAttendanceCorrection: (input: {
    originalEventId: string
    correctedState: string
    correctedTime: string
    reason: string
  }) => void

  uploadAttachment: (input: Omit<DocumentAttachment, 'id' | 'uploadedAt' | 'version' | 'verificationStatus'> & { verificationStatus?: DocumentVerificationStatus }) => DocumentAttachment
  replaceAttachment: (oldId: string, fileName: string, fileFormat: DocumentAttachment['fileFormat'], referenceNumber: string, expiryDate?: string) => void
  verifyAttachment: (attachmentId: string, status: DocumentVerificationStatus, notes?: string) => void
  logAttachmentDownload: (attachmentId: string) => void

  toggleNotificationRule: (ruleId: string, enabled: boolean) => void
  toggleRuleChannel: (ruleId: string, channel: NotificationChannel) => void
  updateRuleLeadTime: (ruleId: string, days: number) => void
  toggleRuleParentVisibility: (ruleId: string, visible: boolean) => void
  retryNotification: (logId: string) => void
  acknowledgeNotification: (logId: string) => void
  acknowledgeSpeedEvent: (eventId: string) => void
  resolveDeviation: (devId: string) => void
  addInspection: (inspection: Omit<VehicleInspection, 'id'>) => void
  addRepair: (repair: Omit<RepairJob, 'id'>) => void
  updateRepairStatus: (repairId: string, status: RepairJob['status']) => void
  addInventoryPart: (part: Omit<InventoryPart, 'id'>, receiptMeta?: { supplier?: string; reference?: string; receivedDate?: string }) => void
  addSupplier: (supplier: Omit<Supplier, 'id'>) => Supplier
  updateSupplierStatus: (supplierId: string, status: Supplier['status']) => void

  createClassRegister: (input: Omit<ClassRegisterSession, 'id' | 'submitted' | 'entries'> & { studentIds: string[] }) => ClassRegisterSession
  updateClassRegisterMeta: (sessionId: string, updates: Partial<Pick<ClassRegisterSession, 'classCode' | 'className' | 'branch' | 'teacherName' | 'sessionLabel' | 'closeTime'>>) => void
  addStudentToClassRegister: (sessionId: string, studentId: string) => void
  markClassStudent: (sessionId: string, studentId: string, status: ClassAttendanceStatus, note?: string) => void
  markAllClassPresent: (sessionId: string) => void
  submitClassRegister: (sessionId: string) => void
  reopenClassRegister: (sessionId: string, reason: string) => void
  requestClassCorrection: (input: { sessionId: string; studentId: string; requestedStatus: ClassAttendanceStatus; reason: string }) => void
  resolveClassCorrection: (correctionId: string, approve: boolean) => void
  notifyAbsentClassGuardians: (sessionId: string, channel: NotificationChannel, customNote?: string) => number
}

const SchoolOpsContext = createContext<SchoolOpsContextValue | null>(null)

function nowEat() {
  const d = new Date()
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  return `${TODAY_ISO} ${hh}:${mm} EAT`
}

function nowTime() {
  const d = new Date()
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

export function SchoolOpsProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<SchoolOpsState>(defaultState)
  const [hydrated, setHydrated] = useState(false)

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<SchoolOpsState>
        setState((prev) => ({
          ...prev,
          ...parsed,
          staffMembers: parsed.staffMembers?.length ? parsed.staffMembers : prev.staffMembers,
          suppliers: parsed.suppliers?.length ? parsed.suppliers : prev.suppliers,
          classRegisters: parsed.classRegisters?.length ? parsed.classRegisters : prev.classRegisters,
          classCorrections: parsed.classCorrections ?? prev.classCorrections,
          guardians: parsed.guardians?.length ? parsed.guardians : prev.guardians,
          guardianLinks: parsed.guardianLinks?.length ? parsed.guardianLinks : prev.guardianLinks,
          parentInvitations: parsed.parentInvitations?.length ? parsed.parentInvitations : prev.parentInvitations,
          pickupAuthorizations: parsed.pickupAuthorizations?.length ? parsed.pickupAuthorizations : prev.pickupAuthorizations,
          pickupHandovers: parsed.pickupHandovers ?? prev.pickupHandovers,
          studentAssignments: parsed.studentAssignments?.length ? parsed.studentAssignments : prev.studentAssignments,
          parentChangeRequests: parsed.parentChangeRequests ?? prev.parentChangeRequests,
        }))
      }
    } catch {
      // ignore corrupted local storage
    } finally {
      setHydrated(true)
    }
  }, [])

  useEffect(() => {
    if (!hydrated) return
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      // ignore storage quota errors
    }
  }, [state, hydrated])

  const appendAudit = (
    prev: SchoolOpsState,
    module: string,
    action: string,
    entityType: string,
    entityId: string,
    details: string,
  ): AuditLog => ({
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: nowEat(),
    actorName: prev.activeRole === 'Driver'
      ? (prev.drivers.find((d) => d.id === prev.activeDriverId)?.fullName ?? 'Driver')
      : prev.activeRole === 'Parent'
        ? 'Parent Portal User'
        : 'Anna Mwakalinga',
    actorRole: prev.activeRole,
    module,
    action,
    entityType,
    entityId,
    details,
  })

  const getBusRequirements = (vehicle: Vehicle) =>
    state.documentRequirements.filter(
      (req) =>
        req.appliesToTypes.includes(vehicle.vehicleType) &&
        req.appliesToOwnership.includes(vehicle.ownershipType),
    )

  const getBusCompliance = (vehicleId: string): BusComplianceSummary => {
    const vehicle = state.vehicles.find((v) => v.id === vehicleId)
    if (!vehicle) {
      return {
        requiredCount: 0,
        verifiedValidCount: 0,
        pendingCount: 0,
        expiringSoonCount: 0,
        expiredCount: 0,
        missingCount: 0,
        overallStatus: 'Review required',
        tripBlocked: false,
        blockReasons: [],
      }
    }
    const reqs = getBusRequirements(vehicle)
    const docs = state.legalDocuments.filter((d) => d.vehicleId === vehicleId)
    let verifiedValidCount = 0
    let pendingCount = 0
    let expiringSoonCount = 0
    let expiredCount = 0
    let missingCount = 0
    const blockReasons: string[] = []

    reqs.forEach((req) => {
      const doc = docs.find((d) => d.requirementId === req.id)
      if (!doc) {
        missingCount++
        if (req.mandatory) blockReasons.push(`Missing mandatory ${req.name}`)
        return
      }
      const dLeft = daysUntil(doc.expiryDate)
      const isDateExpired = dLeft !== null && dLeft < 0
      if (doc.verificationStatus === 'Expired' || isDateExpired) {
        expiredCount++
        if (req.mandatory) blockReasons.push(`${req.name} expired (${doc.expiryDate})`)
      } else if (doc.verificationStatus === 'Pending Verification' || doc.verificationStatus === 'Rejected') {
        pendingCount++
      } else if (doc.verificationStatus === 'Verified') {
        verifiedValidCount++
        if (dLeft !== null && dLeft <= req.defaultLeadDays) {
          expiringSoonCount++
        }
      }
    })

    if (vehicle.criticalDefectOpen) {
      blockReasons.push('Unresolved critical safety defect flagged on inspection')
    }
    if (vehicle.status === 'Out of Service' || vehicle.status === 'Inactive / Retired') {
      blockReasons.push(`Vehicle status is ${vehicle.status}`)
    }

    const overallStatus: BusComplianceSummary['overallStatus'] =
      expiredCount > 0
        ? 'Restricted – Expired'
        : pendingCount > 0 || missingCount > 0
          ? 'Review required'
          : expiringSoonCount > 0
            ? 'Expiring soon'
            : 'Compliant'

    return {
      requiredCount: reqs.length,
      verifiedValidCount,
      pendingCount,
      expiringSoonCount,
      expiredCount,
      missingCount,
      overallStatus,
      tripBlocked: blockReasons.length > 0,
      blockReasons,
    }
  }

  const getBusFinancials = (vehicleId: string): BusFinancialSummary => {
    const vehicle = state.vehicles.find((v) => v.id === vehicleId)
    const exps = state.expenses.filter((e) => e.vehicleId === vehicleId && e.approvalStatus !== 'Rejected')
    const todayTzs = exps.filter((e) => e.date === TODAY_ISO).reduce((s, e) => s + e.amountTzs, 0)
    const weekTzs = exps.filter((e) => {
      const diff = daysUntil(e.date)
      return diff !== null && diff <= 0 && diff >= -7
    }).reduce((s, e) => s + e.amountTzs, 0)
    const monthTzs = exps.filter((e) => e.date.startsWith('2026-12')).reduce((s, e) => s + e.amountTzs, 0)
    const yearTzs = exps.filter((e) => e.date.startsWith('2026')).reduce((s, e) => s + e.amountTzs, 0)
    const fuelExps = exps.filter((e) => e.category === 'Fuel')
    const fuelTotalTzs = fuelExps.reduce((s, e) => s + e.amountTzs, 0)
    const fuelLitres = fuelExps.reduce((s, e) => s + (e.litres ?? 0), 0)
    const maintenanceTzs = exps
      .filter((e) => e.category === 'Maintenance' || e.category === 'Spare parts')
      .reduce((s, e) => s + e.amountTzs, 0)

    const tripsCount = Math.max(1, state.trips.filter((t) => t.vehicleId === vehicleId).length * 10)
    const estimatedMonthlyKm = Math.max(400, (vehicle ? (state.routes.find((r) => r.code === vehicle.assignedRouteCode)?.distanceKm ?? 18) : 18) * 32)
    const budgetUtilizationPct = vehicle?.monthlyBudgetTzs
      ? Math.min(100, Math.round((monthTzs / vehicle.monthlyBudgetTzs) * 100))
      : 0

    return {
      todayTzs,
      weekTzs,
      monthTzs,
      yearTzs,
      fuelTotalTzs,
      fuelLitres,
      maintenanceTzs,
      costPerKmTzs: Math.round(monthTzs / estimatedMonthlyKm),
      fuelCostPerKmTzs: Math.round(fuelTotalTzs / Math.max(1, estimatedMonthlyKm * 0.25)),
      kmPerLitre: fuelLitres > 0 ? Number(((estimatedMonthlyKm * 0.25) / fuelLitres).toFixed(1)) : 0,
      costPerTripTzs: Math.round(yearTzs / tripsCount),
      budgetUtilizationPct,
    }
  }

  const getDriverEligibility = (driverId: string) => {
    const quals = state.driverQualifications.filter((q) => q.driverId === driverId)
    const licence = quals.find((q) => q.type === 'Driving Licence')
    const reasons: string[] = []
    let licenceStatus: 'Valid' | 'Expiring soon' | 'Expired' | 'Pending' = 'Valid'

    if (!licence) {
      licenceStatus = 'Pending'
      reasons.push('No driving licence recorded on profile')
    } else {
      const left = daysUntil(licence.expiryDate)
      if (licence.verificationStatus === 'Expired' || (left !== null && left < 0)) {
        licenceStatus = 'Expired'
        reasons.push(`Driving licence (${licence.referenceNumber}) expired on ${licence.expiryDate}`)
      } else if (licence.verificationStatus !== 'Verified') {
        licenceStatus = 'Pending'
        reasons.push('Driving licence awaiting verification')
      } else if (left !== null && left <= 30) {
        licenceStatus = 'Expiring soon'
      }
    }

    const driver = state.drivers.find((d) => d.id === driverId)
    if (driver && driver.employmentStatus !== 'Active') {
      reasons.push(`Employment status is ${driver.employmentStatus}`)
    }

    return { eligible: reasons.length === 0, reasons, licenceStatus }
  }

  const canViewModule = (moduleName: string): boolean => {
    const role = state.activeRole
    if (role === 'School director' || role === 'Transport manager') return true
    if (role === 'Parent') {
      return ['Parent portal', 'Live tracking', 'Student evidence', 'Notifications', 'Reports'].includes(moduleName)
    }
    if (role === 'HR manager') {
      return ['Overview', 'Staff', 'Drivers', 'Documents', 'Notifications', 'Reports'].includes(moduleName)
    }
    if (role === 'Accountant') {
      return ['Overview', 'Fleet', 'Fuel & costs', 'Repairs', 'Inventory', 'Documents', 'Reports', 'Notifications'].includes(moduleName)
    }
    if (role === 'Maintenance officer') {
      return ['Overview', 'Fleet', 'Inspections', 'Repairs', 'Inventory', 'Documents', 'Notifications'].includes(moduleName)
    }
    if (role === 'Driver') {
      return ['Driver portal', 'Live tracking', 'Overview', 'Drivers', 'Trips & routes', 'Inspections', 'GPS & Speed', 'Bus attendance', 'Notifications'].includes(moduleName)
    }
    if (role === 'Bus attendant') {
      return ['Overview', 'Live tracking', 'Bus attendance', 'Student evidence', 'Trips & routes', 'Students', 'Notifications'].includes(moduleName)
    }
    if (role === 'Teacher') {
      return ['Overview', 'Live tracking', 'Attendance', 'Class registers', 'Students', 'Student evidence', 'Notifications'].includes(moduleName)
    }
    return true
  }

  const normalizePhone = (raw?: string) => (raw ?? '').replace(/\D+/g, '')

  const findExistingGuardian = (phone?: string, email?: string) => {
    const cleanPhone = normalizePhone(phone)
    const cleanEmail = (email ?? '').trim().toLowerCase()
    return state.guardians.find((g) => {
      const gPhone = normalizePhone(g.phone)
      const gEmail = g.email.trim().toLowerCase()
      if (cleanPhone.length >= 6 && gPhone && cleanPhone === gPhone) return true
      if (cleanEmail && gEmail && cleanEmail === gEmail) return true
      return false
    })
  }

  const getGuardiansForStudent = (studentId: string) => {
    return state.guardianLinks
      .filter((l) => l.studentId === studentId && l.approvalStatus !== 'Revoked')
      .map((link) => {
        const guardian = state.guardians.find((g) => g.id === link.guardianId)
        return guardian ? { guardian, link } : null
      })
      .filter((x): x is { guardian: Guardian; link: GuardianStudentLink } => Boolean(x))
  }

  const getStudentsForGuardian = (guardianId: string) => {
    const links = state.guardianLinks.filter((l) => l.guardianId === guardianId && l.approvalStatus === 'Approved')
    const byLinks = links
      .map((link) => {
        const student = state.students.find((s) => s.id === link.studentId)
        return student ? { student, link } : null
      })
      .filter((x): x is { student: Student; link: GuardianStudentLink } => Boolean(x))
    if (byLinks.length > 0) return byLinks
    return state.students
      .filter((s) => s.parentId === guardianId)
      .map((student) => ({
        student,
        link: {
          id: `glink-fb-${student.id}`,
          guardianId,
          studentId: student.id,
          relationship: 'Guardian' as const,
          accessLevel: 'Full parent access' as const,
          isPrimaryContact: true,
          emergencyContact: true,
          approvalStatus: 'Approved' as const,
          permissions: FULL_PARENT_PERMISSIONS,
          createdAt: TODAY_ISO,
        },
      }))
  }

  const canParentTrackBusLive = (guardianId: string, studentId: string) => {
    const guardian = state.guardians.find((g) => g.id === guardianId)
    if (!guardian || guardian.accountStatus !== 'Active') {
      return {
        allowed: false,
        reason: `Parent account status is ${guardian?.accountStatus ?? 'Pending'}. Live tracking unlocks after OTP verification and activation.`,
      }
    }
    const link = state.guardianLinks.find(
      (l) => l.guardianId === guardianId && l.studentId === studentId && l.approvalStatus === 'Approved',
    )
    if (!link?.permissions.canViewLiveBus) {
      return {
        allowed: false,
        reason: 'Live bus location permission is disabled for this guardian link.',
      }
    }
    const student = state.students.find((s) => s.id === studentId)
    if (!student || student.requiresTransport === false) {
      return { allowed: false, reason: 'This student is not assigned to active school bus transport.' }
    }
    const vehicle = state.vehicles.find((v) => v.id === student.assignedVehicleId)
    if (!vehicle) {
      return { allowed: false, reason: 'No bus assigned to this student yet.' }
    }
    const activeTrip = state.trips.find((t) => t.vehicleId === vehicle.id && t.status === 'In Progress')
    if (!activeTrip) {
      return {
        allowed: false,
        reason: `Live bus location is only visible while ${vehicle.registrationNumber} is actively on a scheduled trip.`,
        vehicle,
      }
    }
    const gps = state.gpsDevices.find((g) => g.vehicleId === vehicle.id)
    return {
      allowed: true,
      reason: `Authorized active trip · ${activeTrip.name}`,
      vehicle,
      gps,
      activeTrip,
    }
  }

  const value: SchoolOpsContextValue = useMemo(
    () => ({
      ...state,
      setActiveRole: (activeRole) => setState((prev) => ({ ...prev, activeRole })),
      setActiveParentId: (activeParentId) => setState((prev) => ({ ...prev, activeParentId })),
      setActiveDriverId: (activeDriverId) => setState((prev) => ({ ...prev, activeDriverId })),
      setActiveBranch: (activeBranch) => setState((prev) => ({ ...prev, activeBranch })),
      resetDemoData: () => {
        window.localStorage.removeItem(STORAGE_KEY)
        setState(defaultState)
      },

      getBusRequirements,
      getBusCompliance,
      getBusFinancials,
      getDriverEligibility,
      canViewModule,
      findExistingGuardian,
      getGuardiansForStudent,
      getStudentsForGuardian,
      canParentTrackBusLive,

      addVehicle: (input) => {
        const newVeh: Vehicle = { ...input, id: `veh-${Date.now()}` }
        setState((prev) => {
          const audit = appendAudit(prev, 'Fleet', 'VEHICLE_REGISTERED', 'VEHICLE', newVeh.id, `Registered vehicle ${newVeh.registrationNumber} (${newVeh.fleetNumber}).`)
          const newGps: GpsDevice = {
            id: `gps-${Date.now()}`,
            vehicleId: newVeh.id,
            imei: 'UNASSIGNED',
            provider: 'No GPS tracker installed',
            simStatus: 'Inactive',
            connectivity: 'Not Installed',
            lastUpdateAt: null,
            currentSpeedKmh: null,
            speedLimitKmh: newVeh.speedLimitKmh,
            currentLat: null,
            currentLng: null,
            currentStopName: null,
            headingDeg: 0,
          }
          return { ...prev, vehicles: [newVeh, ...prev.vehicles], gpsDevices: [...prev.gpsDevices, newGps], auditLogs: [audit, ...prev.auditLogs] }
        })
        return newVeh
      },

      updateVehicleStatus: (vehicleId, status, reason) => {
        setState((prev) => {
          const veh = prev.vehicles.find((v) => v.id === vehicleId)
          const vehicles = prev.vehicles.map((v) => (v.id === vehicleId ? { ...v, status } : v))
          const audit = appendAudit(prev, 'Fleet', 'BUS_STATUS_UPDATED', 'VEHICLE', vehicleId, `${veh?.registrationNumber ?? vehicleId} status set to ${status}${reason ? ` (${reason})` : ''}.`)
          let logs = prev.notificationLogs
          if (status === 'Out of Service') {
            logs = [
              {
                id: `nlog-${Date.now()}`,
                ruleId: 'nr-m4',
                audience: 'School Management',
                recipientName: 'Transport Manager · School Director',
                recipientContact: 'In-app · Email',
                eventTitle: 'Bus marked out of service',
                message: `${veh?.registrationNumber} marked Out of Service.${reason ? ` Note: ${reason}` : ''}`,
                channel: 'In-app',
                sentAt: nowEat(),
                deliveryStatus: 'Delivered',
                retryCount: 0,
                acknowledged: false,
                relatedEntity: { type: 'VEHICLE', id: vehicleId },
              },
              ...logs,
            ]
          }
          return { ...prev, vehicles, notificationLogs: logs, auditLogs: [audit, ...prev.auditLogs] }
        })
      },

      updateVehicleSpeedLimit: (vehicleId, speedLimitKmh) => {
        setState((prev) => {
          const vehicles = prev.vehicles.map((v) => (v.id === vehicleId ? { ...v, speedLimitKmh } : v))
          const gpsDevices = prev.gpsDevices.map((g) => (g.vehicleId === vehicleId ? { ...g, speedLimitKmh } : g))
          const audit = appendAudit(prev, 'GPS & Speed', 'SPEED_LIMIT_UPDATED', 'VEHICLE', vehicleId, `Configured speed limit updated to ${speedLimitKmh} km/h.`)
          return { ...prev, vehicles, gpsDevices, auditLogs: [audit, ...prev.auditLogs] }
        })
      },

      assignDriverToVehicle: (vehicleId, driverId, routeCode) => {
        const driverCheck = getDriverEligibility(driverId)
        if (!driverCheck.eligible) {
          return { ok: false, error: `Assignment blocked: ${driverCheck.reasons.join('; ')}` }
        }
        const comp = getBusCompliance(vehicleId)
        if (comp.tripBlocked) {
          return { ok: false, error: `Vehicle restricted: ${comp.blockReasons[0]}` }
        }
        setState((prev) => {
          const drv = prev.drivers.find((d) => d.id === driverId)
          const veh = prev.vehicles.find((v) => v.id === vehicleId)
          const vehicles = prev.vehicles.map((v) =>
            v.id === vehicleId ? { ...v, assignedDriverId: driverId, assignedRouteCode: routeCode, status: v.status === 'Available' ? 'Assigned to Route' : v.status } : v,
          )
          const drivers = prev.drivers.map((d) =>
            d.id === driverId ? { ...d, assignedVehicleId: vehicleId, assignedRouteCode: routeCode } : d,
          )
          const assignments = [
            ...prev.assignments.map((a) => (a.vehicleId === vehicleId && a.active ? { ...a, active: false, endDate: TODAY_ISO } : a)),
            { id: `asg-${Date.now()}`, vehicleId, driverId, attendantName: 'Rehema Peter', routeCode, startDate: TODAY_ISO, active: true },
          ]
          const audit = appendAudit(prev, 'Fleet', 'DRIVER_ASSIGNED', 'VEHICLE', vehicleId, `Assigned ${drv?.fullName} to ${veh?.registrationNumber} on ${routeCode}.`)
          return { ...prev, vehicles, drivers, assignments, auditLogs: [audit, ...prev.auditLogs] }
        })
        return { ok: true }
      },

      toggleDocumentRequirement: (reqId, vehicleType, ownership, enabled) => {
        setState((prev) => {
          const documentRequirements = prev.documentRequirements.map((req) => {
            if (req.id !== reqId) return req
            const nextTypes = enabled
              ? Array.from(new Set([...req.appliesToTypes, vehicleType]))
              : req.appliesToTypes.filter((t) => t !== vehicleType)
            const nextOwnership = enabled
              ? Array.from(new Set([...req.appliesToOwnership, ownership]))
              : req.appliesToOwnership
            return { ...req, appliesToTypes: nextTypes, appliesToOwnership: nextOwnership }
          })
          const audit = appendAudit(prev, 'Compliance', 'CHECKLIST_CONFIGURED', 'CONFIG', reqId, `${enabled ? 'Enabled' : 'Disabled'} requirement for ${vehicleType} (${ownership}).`)
          return { ...prev, documentRequirements, auditLogs: [audit, ...prev.auditLogs] }
        })
      },

      upsertLegalDocument: (doc) => {
        setState((prev) => {
          const exists = doc.id && prev.legalDocuments.some((d) => d.id === doc.id)
          const newDoc: VehicleLegalDocument = {
            ...doc,
            id: doc.id ?? `ld-${Date.now()}`,
            verificationStatus: doc.verificationStatus ?? 'Pending Verification',
          }
          const legalDocuments = exists
            ? prev.legalDocuments.map((d) => (d.id === newDoc.id ? newDoc : d))
            : [newDoc, ...prev.legalDocuments]
          const audit = appendAudit(prev, 'Compliance', 'LEGAL_DOC_RECORDED', 'VEHICLE', doc.vehicleId, `Recorded ${doc.title} (${doc.referenceNumber}) as ${newDoc.verificationStatus}.`)
          return { ...prev, legalDocuments, auditLogs: [audit, ...prev.auditLogs] }
        })
      },

      verifyLegalDocument: (docId, status) => {
        setState((prev) => {
          const target = prev.legalDocuments.find((d) => d.id === docId)
          const legalDocuments = prev.legalDocuments.map((d) =>
            d.id === docId
              ? { ...d, verificationStatus: status, verifiedBy: 'Anna Mwakalinga', verifiedAt: TODAY_ISO }
              : d,
          )
          // Automatically update vehicle status if expired doc is replaced & verified
          let vehicles = prev.vehicles
          if (target) {
            const otherExpired = legalDocuments.some(
              (d) => d.vehicleId === target.vehicleId && (d.verificationStatus === 'Expired' || (daysUntil(d.expiryDate) ?? 0) < 0),
            )
            vehicles = prev.vehicles.map((v) => {
              if (v.id !== target.vehicleId) return v
              if (status === 'Expired') return { ...v, status: 'Restricted – Legal Document Expired' }
              if (status === 'Verified' && !otherExpired && v.status === 'Restricted – Legal Document Expired') {
                return { ...v, status: v.criticalDefectOpen ? 'Restricted – Safety Defect' : 'Available' }
              }
              return v
            })
          }
          const audit = appendAudit(prev, 'Compliance', 'LEGAL_DOC_VERIFIED', 'VEHICLE', target?.vehicleId ?? docId, `${target?.title ?? 'Document'} marked ${status}.`)
          return { ...prev, legalDocuments, vehicles, auditLogs: [audit, ...prev.auditLogs] }
        })
      },

      addExpense: (expense) => {
        setState((prev) => {
          const newExp: VehicleExpense = { ...expense, id: `exp-${Date.now()}` }
          const audit = appendAudit(prev, 'Expenses', 'EXPENSE_RECORDED', 'VEHICLE', expense.vehicleId, `Recorded ${expense.category} expense of ${formatTzs(expense.amountTzs)} (${expense.reference}).`)
          const nlog: NotificationLog = {
            id: `nlog-${Date.now()}`,
            ruleId: 'nr-m13',
            audience: 'School Management',
            recipientName: 'Accountant · School Director',
            recipientContact: 'In-app · Email',
            eventTitle: 'Fuel or maintenance expense submitted',
            message: `${expense.category} expense (${formatTzs(expense.amountTzs)}) submitted for approval · Ref ${expense.reference}.`,
            channel: 'In-app',
            sentAt: nowEat(),
            deliveryStatus: 'Delivered',
            retryCount: 0,
            acknowledged: false,
            relatedEntity: { type: 'EXPENSE', id: newExp.id },
          }
          return {
            ...prev,
            expenses: [newExp, ...prev.expenses],
            notificationLogs: [nlog, ...prev.notificationLogs],
            auditLogs: [audit, ...prev.auditLogs],
          }
        })
      },

      updateExpenseApproval: (expenseId, status) => {
        setState((prev) => {
          const exp = prev.expenses.find((e) => e.id === expenseId)
          const expenses = prev.expenses.map((e) => (e.id === expenseId ? { ...e, approvalStatus: status } : e))
          const audit = appendAudit(prev, 'Expenses', `EXPENSE_${status.toUpperCase()}`, 'EXPENSE', expenseId, `${exp?.reference ?? expenseId} marked ${status}.`)
          return { ...prev, expenses, auditLogs: [audit, ...prev.auditLogs] }
        })
      },

      addDriver: (driver) => {
        const newDrv: Driver = { ...driver, id: `drv-${Date.now()}` }
        setState((prev) => {
          const audit = appendAudit(prev, 'Drivers', 'DRIVER_CREATED', 'DRIVER', newDrv.id, `Created driver profile for ${newDrv.fullName} (${newDrv.staffNumber}).`)
          return { ...prev, drivers: [newDrv, ...prev.drivers], auditLogs: [audit, ...prev.auditLogs] }
        })
        return newDrv
      },

      addStaffMember: (member) => {
        const newMember: StaffMember = { ...member, id: `stf-${Date.now()}` }
        setState((prev) => {
          const audit = appendAudit(prev, 'Staff & Access', 'STAFF_ADDED', 'STAFF', newMember.id, `Added ${newMember.fullName} (${newMember.role}) in ${newMember.department}.`)
          return { ...prev, staffMembers: [newMember, ...prev.staffMembers], auditLogs: [audit, ...prev.auditLogs] }
        })
        return newMember
      },

      updateStaffRole: (emailOrId, role) => {
        setState((prev) => {
          const target = prev.staffMembers.find((m) => m.id === emailOrId || m.email === emailOrId)
          const staffMembers = prev.staffMembers.map((m) =>
            m.id === emailOrId || m.email === emailOrId ? { ...m, role } : m,
          )
          const audit = appendAudit(prev, 'Staff & Access', 'STAFF_ROLE_UPDATED', 'STAFF', target?.id ?? emailOrId, `Updated ${target?.fullName ?? emailOrId} role to ${role}.`)
          return { ...prev, staffMembers, auditLogs: [audit, ...prev.auditLogs] }
        })
      },

      addDriverQualification: (qual) => {
        setState((prev) => {
          const newQual: DriverQualification = { ...qual, id: `dq-${Date.now()}` }
          const audit = appendAudit(prev, 'Drivers', 'QUALIFICATION_ADDED', 'DRIVER', qual.driverId, `Added ${qual.type}: ${qual.referenceNumber} (status: ${qual.verificationStatus}).`)
          return { ...prev, driverQualifications: [newQual, ...prev.driverQualifications], auditLogs: [audit, ...prev.auditLogs] }
        })
      },

      verifyDriverQualification: (qualId, status) => {
        setState((prev) => {
          const qual = prev.driverQualifications.find((q) => q.id === qualId)
          const driverQualifications = prev.driverQualifications.map((q) =>
            q.id === qualId ? { ...q, verificationStatus: status } : q,
          )
          const audit = appendAudit(prev, 'Drivers', 'QUALIFICATION_VERIFIED', 'DRIVER', qual?.driverId ?? qualId, `${qual?.title} marked ${status}.`)
          return { ...prev, driverQualifications, auditLogs: [audit, ...prev.auditLogs] }
        })
      },

      addDriverIncident: (incident) => {
        setState((prev) => {
          const newInc: DriverIncident = { ...incident, id: `inc-${Date.now()}` }
          const audit = appendAudit(prev, 'Drivers', 'INCIDENT_LOGGED', 'DRIVER', incident.driverId, `Logged ${incident.severity} ${incident.type}: ${incident.summary}`)
          return { ...prev, driverIncidents: [newInc, ...prev.driverIncidents], auditLogs: [audit, ...prev.auditLogs] }
        })
      },

      addStudent: (student) => {
        const newStu: Student = { ...student, id: `stu-${Date.now()}` }
        setState((prev) => {
          const audit = appendAudit(prev, 'Students', 'STUDENT_ADDED', 'STUDENT', newStu.id, `Added ${newStu.fullName} (${newStu.admissionNumber}) to ${newStu.routeCode}.`)
          const classRegisters = prev.classRegisters.map((reg) =>
            !reg.submitted && reg.className.toLowerCase() === newStu.className.toLowerCase() && !reg.studentIds.includes(newStu.id)
              ? { ...reg, studentIds: [...reg.studentIds, newStu.id], entries: { ...reg.entries, [newStu.id]: null } }
              : reg,
          )
          return { ...prev, students: [newStu, ...prev.students], classRegisters, auditLogs: [audit, ...prev.auditLogs] }
        })
        return newStu
      },

      addTrip: (trip) => {
        const comp = getBusCompliance(trip.vehicleId)
        if (comp.tripBlocked) {
          return { ok: false, error: `Trip blocked by policy: ${comp.blockReasons.join('; ')}` }
        }
        const drv = getDriverEligibility(trip.driverId)
        if (!drv.eligible) {
          return { ok: false, error: `Driver blocked by policy: ${drv.reasons.join('; ')}` }
        }
        setState((prev) => {
          const newTrip: Trip = { ...trip, id: `trp-${Date.now()}` }
          const audit = appendAudit(prev, 'Trips & routes', 'TRIP_CREATED', 'TRIP', newTrip.id, `Created ${newTrip.name} (${newTrip.date}).`)
          return { ...prev, trips: [newTrip, ...prev.trips], auditLogs: [audit, ...prev.auditLogs] }
        })
        return { ok: true }
      },

      updateTripStatus: (tripId, status) => {
        setState((prev) => {
          const trip = prev.trips.find((t) => t.id === tripId)
          const trips = prev.trips.map((t) =>
            t.id === tripId
              ? {
                  ...t,
                  status,
                  actualStart: status === 'In Progress' && !t.actualStart ? nowTime() : t.actualStart,
                  actualArrival: status === 'Completed' ? nowTime() : t.actualArrival,
                }
              : t,
          )
          const audit = appendAudit(prev, 'Trips & routes', 'TRIP_STATUS_CHANGED', 'TRIP', tripId, `${trip?.name} status updated to ${status}.`)
          return { ...prev, trips, auditLogs: [audit, ...prev.auditLogs] }
        })
      },

      recordBusAttendanceEvent: ({ studentId, tripId, eventType, method, manualReason, offline, recorderName, deviceId }) => {
        const existing = state.attendanceEvents.find(
          (e) => e.studentId === studentId && e.eventDate === TODAY_ISO && e.eventType === eventType && e.evidenceState !== 'Missing evidence',
        )
        if (existing) {
          return { ok: false, duplicate: true, message: `Duplicate blocked: ${eventType} already recorded at ${existing.timestamp}.` }
        }
        const trip = state.trips.find((t) => t.id === tripId)
        const student = state.students.find((s) => s.id === studentId)
        if (!trip || !student) return { ok: false, message: 'Student or trip record not found.' }
        if (method === 'Manual list' && !manualReason?.trim()) {
          return { ok: false, message: 'A reason is required for manual attendance entry.' }
        }

        const time = nowTime()
        const gps = state.gpsDevices.find((g) => g.vehicleId === trip.vehicleId)
        const gpsAvailable = gps?.connectivity === 'Connected' && gps.currentLat !== null

        const newEvt: TripAttendanceEvent = {
          id: `evt-${Date.now()}`,
          studentId,
          tripId,
          vehicleId: trip.vehicleId,
          driverId: trip.driverId,
          eventType,
          eventDate: TODAY_ISO,
          timestamp: time,
          method,
          recorderId: 'att-active',
          recorderName,
          manualReason: method === 'Manual list' ? manualReason?.trim() : undefined,
          gpsAvailable: Boolean(gpsAvailable),
          gpsCoords: gpsAvailable ? `${gps!.currentLat!.toFixed(4)}, ${gps!.currentLng!.toFixed(4)}` : undefined,
          deviceId: deviceId ?? 'TAB-BUS01-A',
          syncStatus: offline ? 'Queued offline' : 'Synced',
          sessionClosed: false,
          evidenceState: method === 'QR scan' ? 'Verified' : 'Manual entry',
        }

        setState((prev) => {
          const audit = appendAudit(
            prev,
            'Bus attendance',
            method === 'QR scan' ? 'QR_ATTENDANCE_RECORDED' : 'MANUAL_ATTENDANCE_RECORDED',
            'STUDENT',
            studentId,
            `${student.fullName}: ${eventType} at ${time} via ${method}${manualReason ? ` (${manualReason})` : ''}.`,
          )
          const parentNotif: NotificationLog = {
            id: `nlog-${Date.now()}`,
            ruleId: eventType === 'Morning boarding' ? 'nr-p1' : eventType === 'Arrival at school' ? 'nr-p2' : eventType === 'Afternoon boarding' ? 'nr-p3' : 'nr-p4',
            audience: 'Parents',
            recipientName: `${student.guardianName} (Parent of ${student.fullName})`,
            recipientContact: student.guardianPhone,
            eventTitle: eventType,
            message: `${student.fullName} recorded for ${eventType} at ${time} via ${method}.`,
            channel: student.notificationChannels[0] ?? 'SMS',
            sentAt: nowEat(),
            deliveryStatus: offline ? 'Queued' : 'Delivered',
            retryCount: 0,
            acknowledged: false,
            relatedEntity: { type: 'STUDENT', id: studentId },
          }
          return {
            ...prev,
            attendanceEvents: [newEvt, ...prev.attendanceEvents],
            notificationLogs: [parentNotif, ...prev.notificationLogs],
            auditLogs: [audit, ...prev.auditLogs],
          }
        })

        return { ok: true, message: `${student.fullName} recorded for ${eventType} at ${time}.` }
      },

      syncOfflineEvents: () => {
        let count = 0
        setState((prev) => {
          const queued = prev.attendanceEvents.filter((e) => e.syncStatus === 'Queued offline')
          count = queued.length
          if (count === 0) return prev
          const attendanceEvents = prev.attendanceEvents.map((e) =>
            e.syncStatus === 'Queued offline' ? { ...e, syncStatus: 'Synced' as const } : e,
          )
          const notificationLogs = prev.notificationLogs.map((n) =>
            n.deliveryStatus === 'Queued' ? { ...n, deliveryStatus: 'Delivered' as const } : n,
          )
          const audit = appendAudit(prev, 'Bus attendance', 'OFFLINE_QUEUE_SYNCED', 'TRIP', 'sync', `Synced ${count} offline attendance events preserving original timestamps.`)
          return { ...prev, attendanceEvents, notificationLogs, auditLogs: [audit, ...prev.auditLogs] }
        })
        return count
      },

      addAttendanceCorrection: ({ originalEventId, correctedState, correctedTime, reason }) => {
        setState((prev) => {
          const orig = prev.attendanceEvents.find((e) => e.id === originalEventId)
          if (!orig) return prev
          const cor: TripAttendanceCorrection = {
            id: `cor-${Date.now()}`,
            originalEventId,
            studentId: orig.studentId,
            tripId: orig.tripId,
            eventType: orig.eventType,
            previousState: `${orig.evidenceState} (${orig.timestamp})`,
            correctedState,
            correctedTime,
            reason,
            approvedBy: 'Anna Mwakalinga',
            approvedRole: prev.activeRole,
            createdAt: nowEat(),
          }
          const audit = appendAudit(prev, 'Student Evidence', 'EVIDENCE_CORRECTION_ADDED', 'STUDENT', orig.studentId, `Added correction for ${orig.eventType} (${originalEventId}): ${reason}. Original record preserved.`)
          return { ...prev, corrections: [cor, ...prev.corrections], auditLogs: [audit, ...prev.auditLogs] }
        })
      },

      uploadAttachment: (input) => {
        const doc: DocumentAttachment = {
          ...input,
          id: `att-${Date.now()}`,
          uploadedAt: TODAY_ISO,
          version: 1,
          verificationStatus: input.verificationStatus ?? 'Pending Verification',
        }
        setState((prev) => {
          const audit = appendAudit(prev, 'Documents', 'ATTACHMENT_UPLOADED', input.entityType, input.entityId, `Uploaded ${doc.fileName} (${doc.category}) · status ${doc.verificationStatus}.`)
          const nlog: NotificationLog = {
            id: `nlog-${Date.now()}`,
            ruleId: 'nr-m15',
            audience: 'School Management',
            recipientName: 'Module Owner · Transport Manager',
            recipientContact: 'In-app',
            eventTitle: 'Document uploaded or replaced',
            message: `${doc.fileName} uploaded for ${doc.entityLabel}. Verification required before clearance.`,
            channel: 'In-app',
            sentAt: nowEat(),
            deliveryStatus: 'Delivered',
            retryCount: 0,
            acknowledged: false,
            attachmentId: doc.id,
            relatedEntity: { type: input.entityType, id: input.entityId },
          }
          return { ...prev, attachments: [doc, ...prev.attachments], notificationLogs: [nlog, ...prev.notificationLogs], auditLogs: [audit, ...prev.auditLogs] }
        })
        return doc
      },

      replaceAttachment: (oldId, fileName, fileFormat, referenceNumber, expiryDate) => {
        setState((prev) => {
          const old = prev.attachments.find((a) => a.id === oldId)
          if (!old) return prev
          const newId = `att-${Date.now()}`
          const replacement: DocumentAttachment = {
            ...old,
            id: newId,
            title: fileName,
            fileName,
            fileFormat,
            referenceNumber,
            issueDate: TODAY_ISO,
            expiryDate: expiryDate ?? old.expiryDate,
            uploadedBy: 'Anna Mwakalinga',
            uploadedAt: TODAY_ISO,
            verificationStatus: 'Pending Verification',
            verifiedBy: undefined,
            verifiedAt: undefined,
            version: old.version + 1,
            supersededById: undefined,
          }
          const attachments = [
            replacement,
            ...prev.attachments.map((a) => (a.id === oldId ? { ...a, verificationStatus: 'Superseded' as const, supersededById: newId } : a)),
          ]
          const audit = appendAudit(prev, 'Documents', 'ATTACHMENT_REPLACED', old.entityType, old.entityId, `Replaced ${old.fileName} (v${old.version}) with ${fileName} (v${replacement.version}).`)
          return { ...prev, attachments, auditLogs: [audit, ...prev.auditLogs] }
        })
      },

      verifyAttachment: (attachmentId, status, notes) => {
        setState((prev) => {
          const att = prev.attachments.find((a) => a.id === attachmentId)
          const attachments = prev.attachments.map((a) =>
            a.id === attachmentId
              ? { ...a, verificationStatus: status, verifiedBy: 'Anna Mwakalinga', verifiedAt: TODAY_ISO, notes: notes ?? a.notes }
              : a,
          )
          const audit = appendAudit(prev, 'Documents', 'ATTACHMENT_VERIFIED', att?.entityType ?? 'DOCUMENT', att?.entityId ?? attachmentId, `${att?.fileName} marked ${status}.`)
          return { ...prev, attachments, auditLogs: [audit, ...prev.auditLogs] }
        })
      },

      logAttachmentDownload: (attachmentId) => {
        setState((prev) => {
          const att = prev.attachments.find((a) => a.id === attachmentId)
          const audit = appendAudit(prev, 'Documents', 'ATTACHMENT_DOWNLOADED', att?.entityType ?? 'DOCUMENT', att?.entityId ?? attachmentId, `Downloaded ${att?.fileName ?? attachmentId} under school access control.`)
          return { ...prev, auditLogs: [audit, ...prev.auditLogs] }
        })
      },

      toggleNotificationRule: (ruleId, enabled) => {
        setState((prev) => ({
          ...prev,
          notificationRules: prev.notificationRules.map((r) => (r.id === ruleId ? { ...r, enabled } : r)),
        }))
      },

      toggleRuleChannel: (ruleId, channel) => {
        setState((prev) => ({
          ...prev,
          notificationRules: prev.notificationRules.map((r) => {
            if (r.id !== ruleId) return r
            const has = r.channels.includes(channel)
            return { ...r, channels: has ? r.channels.filter((c) => c !== channel) : [...r.channels, channel] }
          }),
        }))
      },

      updateRuleLeadTime: (ruleId, days) => {
        setState((prev) => ({
          ...prev,
          notificationRules: prev.notificationRules.map((r) => (r.id === ruleId ? { ...r, leadTimeDays: days } : r)),
        }))
      },

      toggleRuleParentVisibility: (ruleId, parentVisible) => {
        setState((prev) => ({
          ...prev,
          notificationRules: prev.notificationRules.map((r) => (r.id === ruleId ? { ...r, parentVisible } : r)),
        }))
      },

      retryNotification: (logId) => {
        setState((prev) => ({
          ...prev,
          notificationLogs: prev.notificationLogs.map((l) =>
            l.id === logId ? { ...l, deliveryStatus: 'Delivered', retryCount: l.retryCount + 1, sentAt: nowEat() } : l,
          ),
        }))
      },

      acknowledgeNotification: (logId) => {
        setState((prev) => ({
          ...prev,
          notificationLogs: prev.notificationLogs.map((l) =>
            l.id === logId ? { ...l, acknowledged: true, acknowledgedAt: nowEat() } : l,
          ),
        }))
      },

      acknowledgeSpeedEvent: (eventId) => {
        setState((prev) => {
          const audit = appendAudit(prev, 'GPS & Speed', 'SPEED_EVENT_ACKNOWLEDGED', 'SPEED_EVENT', eventId, 'Acknowledged overspeed event for driver debrief.')
          return {
            ...prev,
            speedEvents: prev.speedEvents.map((s) => (s.id === eventId ? { ...s, acknowledged: true } : s)),
            auditLogs: [audit, ...prev.auditLogs],
          }
        })
      },

      resolveDeviation: (devId) => {
        setState((prev) => ({
          ...prev,
          deviations: prev.deviations.map((d) => (d.id === devId ? { ...d, resolved: true } : d)),
        }))
      },

      addInspection: (inspection) => {
        setState((prev) => {
          const newIns: VehicleInspection = { ...inspection, id: `ins-${Date.now()}` }
          const vehicles = prev.vehicles.map((v) =>
            v.id === inspection.vehicleId && inspection.result !== 'Good'
              ? { ...v, criticalDefectOpen: true, status: 'Restricted – Safety Defect' as const }
              : v,
          )
          const audit = appendAudit(prev, 'Inspections', 'INSPECTION_SUBMITTED', 'VEHICLE', inspection.vehicleId, `Inspection submitted (${inspection.passedItems}/${inspection.totalItems}): ${inspection.result}.`)
          return { ...prev, inspections: [newIns, ...prev.inspections], vehicles, auditLogs: [audit, ...prev.auditLogs] }
        })
      },

      addRepair: (repair) => {
        setState((prev) => {
          const newRep: RepairJob = { ...repair, id: `rep-${Date.now()}` }
          const flagSafetyDefect = (repair.priority === 'Critical' || repair.priority === 'High') && repair.status !== 'Cleared'
          const vehicles = flagSafetyDefect
            ? prev.vehicles.map((v) =>
                v.id === repair.vehicleId
                  ? {
                      ...v,
                      criticalDefectOpen: repair.priority === 'Critical' ? true : v.criticalDefectOpen,
                      status: repair.priority === 'Critical' ? ('Restricted – Safety Defect' as const) : v.status,
                    }
                  : v,
              )
            : prev.vehicles
          const audit = appendAudit(prev, 'Repairs', 'REPAIR_REPORTED', 'VEHICLE', repair.vehicleId, `Repair ${repair.jobCode} (${repair.priority}): ${repair.issue}`)
          return { ...prev, repairs: [newRep, ...prev.repairs], vehicles, auditLogs: [audit, ...prev.auditLogs] }
        })
      },

      updateRepairStatus: (repairId, status) => {
        setState((prev) => {
          const rep = prev.repairs.find((r) => r.id === repairId)
          const repairs = prev.repairs.map((r) => (r.id === repairId ? { ...r, status } : r))
          let vehicles = prev.vehicles
          if (rep && status === 'Cleared') {
            vehicles = prev.vehicles.map((v) =>
              v.id === rep.vehicleId
                ? {
                    ...v,
                    criticalDefectOpen: false,
                    status: v.status === 'Restricted – Safety Defect' || v.status === 'Under Maintenance' ? 'Available' : v.status,
                  }
                : v,
            )
          }
          const audit = appendAudit(prev, 'Repairs', 'REPAIR_STATUS_UPDATED', 'VEHICLE', rep?.vehicleId ?? repairId, `${rep?.jobCode} marked ${status}.`)
          return { ...prev, repairs, vehicles, auditLogs: [audit, ...prev.auditLogs] }
        })
      },

      addInventoryPart: (part, receiptMeta) => {
        setState((prev) => {
          const newPart: InventoryPart = { ...part, id: `inv-${Date.now()}` }
          const metaSummary = receiptMeta?.supplier || receiptMeta?.reference || part.supplierName
            ? ` · Supplier: ${part.supplierName || receiptMeta?.supplier || '—'} · Ref: ${receiptMeta?.reference || '—'}`
            : ''
          const audit = appendAudit(prev, 'Inventory', 'STOCK_RECEIVED', 'INVENTORY', newPart.id, `Received ${newPart.stock} ${newPart.unit} of ${newPart.name} (${newPart.code})${metaSummary}.`)
          return {
            ...prev,
            inventory: [newPart, ...prev.inventory],
            auditLogs: [audit, ...prev.auditLogs],
          }
        })
      },

      addSupplier: (supplier) => {
        const newSup: Supplier = { ...supplier, id: `sup-${Date.now()}` }
        setState((prev) => {
          const audit = appendAudit(prev, 'Inventory', 'SUPPLIER_CREATED', 'SUPPLIER', newSup.id, `Created supplier ${newSup.name} (${newSup.supplierCode} · TIN ${newSup.tinNumber}).`)
          return {
            ...prev,
            suppliers: [newSup, ...prev.suppliers],
            auditLogs: [audit, ...prev.auditLogs],
          }
        })
        return newSup
      },

      updateSupplierStatus: (supplierId, status) => {
        setState((prev) => {
          const sup = prev.suppliers.find((s) => s.id === supplierId)
          const suppliers = prev.suppliers.map((s) => (s.id === supplierId ? { ...s, status } : s))
          const audit = appendAudit(prev, 'Inventory', 'SUPPLIER_STATUS_UPDATED', 'SUPPLIER', supplierId, `${sup?.name ?? supplierId} marked ${status}.`)
          return { ...prev, suppliers, auditLogs: [audit, ...prev.auditLogs] }
        })
      },

      createClassRegister: (input) => {
        const entries = Object.fromEntries(input.studentIds.map((id) => [id, null]))
        const session: ClassRegisterSession = {
          ...input,
          id: `reg-${Date.now()}`,
          submitted: false,
          entries,
          notes: {},
        }
        setState((prev) => {
          const audit = appendAudit(prev, 'Class registers', 'CLASS_REGISTER_CREATED', 'CLASS_REGISTER', session.id, `Created ${session.className} (${session.sessionLabel}) for ${session.date} · ${session.studentIds.length} students.`)
          return {
            ...prev,
            classRegisters: [session, ...prev.classRegisters],
            auditLogs: [audit, ...prev.auditLogs],
          }
        })
        return session
      },

      updateClassRegisterMeta: (sessionId, updates) => {
        setState((prev) => {
          const classRegisters = prev.classRegisters.map((reg) => (reg.id === sessionId ? { ...reg, ...updates } : reg))
          const audit = appendAudit(prev, 'Class registers', 'CLASS_REGISTER_UPDATED', 'CLASS_REGISTER', sessionId, `Updated register session details (${updates.className ?? sessionId}).`)
          return { ...prev, classRegisters, auditLogs: [audit, ...prev.auditLogs] }
        })
      },

      addStudentToClassRegister: (sessionId, studentId) => {
        setState((prev) => {
          const stu = prev.students.find((s) => s.id === studentId)
          const classRegisters = prev.classRegisters.map((reg) => {
            if (reg.id !== sessionId || reg.studentIds.includes(studentId)) return reg
            return {
              ...reg,
              studentIds: [...reg.studentIds, studentId],
              entries: { ...reg.entries, [studentId]: null },
            }
          })
          const audit = appendAudit(prev, 'Class registers', 'STUDENT_ADDED_TO_REGISTER', 'CLASS_REGISTER', sessionId, `Added ${stu?.fullName ?? studentId} to class register.`)
          return { ...prev, classRegisters, auditLogs: [audit, ...prev.auditLogs] }
        })
      },

      markClassStudent: (sessionId, studentId, status, note) => {
        setState((prev) => ({
          ...prev,
          classRegisters: prev.classRegisters.map((reg) => {
            if (reg.id !== sessionId || reg.submitted) return reg
            return {
              ...reg,
              entries: { ...reg.entries, [studentId]: status },
              notes: note !== undefined ? { ...(reg.notes ?? {}), [studentId]: note } : reg.notes,
            }
          }),
        }))
      },

      markAllClassPresent: (sessionId) => {
        setState((prev) => ({
          ...prev,
          classRegisters: prev.classRegisters.map((reg) => {
            if (reg.id !== sessionId || reg.submitted) return reg
            return {
              ...reg,
              entries: Object.fromEntries(reg.studentIds.map((id) => [id, 'Present' as const])),
            }
          }),
        }))
      },

      submitClassRegister: (sessionId) => {
        setState((prev) => {
          const reg = prev.classRegisters.find((r) => r.id === sessionId)
          const classRegisters = prev.classRegisters.map((r) =>
            r.id === sessionId ? { ...r, submitted: true, submittedAt: nowEat(), submittedBy: r.teacherName } : r,
          )
          const audit = appendAudit(prev, 'Class registers', 'CLASS_REGISTER_SUBMITTED', 'CLASS_REGISTER', sessionId, `Submitted ${reg?.className ?? sessionId} (${reg?.sessionLabel ?? 'Register'}).`)
          return { ...prev, classRegisters, auditLogs: [audit, ...prev.auditLogs] }
        })
      },

      reopenClassRegister: (sessionId, reason) => {
        setState((prev) => {
          const reg = prev.classRegisters.find((r) => r.id === sessionId)
          const classRegisters = prev.classRegisters.map((r) =>
            r.id === sessionId ? { ...r, submitted: false } : r,
          )
          const audit = appendAudit(prev, 'Class registers', 'CLASS_REGISTER_REOPENED', 'CLASS_REGISTER', sessionId, `Reopened ${reg?.className ?? sessionId}: ${reason}.`)
          return { ...prev, classRegisters, auditLogs: [audit, ...prev.auditLogs] }
        })
      },

      requestClassCorrection: ({ sessionId, studentId, requestedStatus, reason }) => {
        setState((prev) => {
          const reg = prev.classRegisters.find((r) => r.id === sessionId)
          const stu = prev.students.find((s) => s.id === studentId)
          if (!reg || !stu) return prev
          const cor: ClassRegisterCorrection = {
            id: `ccor-${Date.now()}`,
            sessionId,
            className: reg.className,
            studentId,
            studentName: stu.fullName,
            previousStatus: reg.entries[studentId] ?? 'Unmarked',
            requestedStatus,
            reason,
            requestedBy: reg.teacherName,
            status: 'Pending approval',
            createdAt: nowEat(),
          }
          const nlog: NotificationLog = {
            id: `nlog-${Date.now()}`,
            ruleId: 'nr-m12',
            audience: 'School Management',
            recipientName: 'School Director · Office Admin',
            recipientContact: 'In-app',
            eventTitle: 'Class register correction requested',
            message: `${reg.teacherName} requested changing ${stu.fullName} (${reg.className}) from ${cor.previousStatus} to ${requestedStatus}. Reason: ${reason}`,
            channel: 'In-app',
            sentAt: nowEat(),
            deliveryStatus: 'Delivered',
            retryCount: 0,
            acknowledged: false,
            relatedEntity: { type: 'STUDENT', id: studentId },
          }
          const audit = appendAudit(prev, 'Class registers', 'CLASS_CORRECTION_REQUESTED', 'STUDENT', studentId, `Requested correction for ${stu.fullName} in ${reg.className}: ${cor.previousStatus} -> ${requestedStatus}.`)
          return {
            ...prev,
            classCorrections: [cor, ...prev.classCorrections],
            notificationLogs: [nlog, ...prev.notificationLogs],
            auditLogs: [audit, ...prev.auditLogs],
          }
        })
      },

      resolveClassCorrection: (correctionId, approve) => {
        setState((prev) => {
          const cor = prev.classCorrections.find((c) => c.id === correctionId)
          if (!cor) return prev
          const classCorrections = prev.classCorrections.map((c) =>
            c.id === correctionId ? { ...c, status: (approve ? 'Approved' : 'Rejected') as ClassRegisterCorrection['status'] } : c,
          )
          const classRegisters = approve
            ? prev.classRegisters.map((reg) =>
                reg.id === cor.sessionId
                  ? { ...reg, entries: { ...reg.entries, [cor.studentId]: cor.requestedStatus } }
                  : reg,
              )
            : prev.classRegisters
          const audit = appendAudit(prev, 'Class registers', approve ? 'CLASS_CORRECTION_APPROVED' : 'CLASS_CORRECTION_REJECTED', 'STUDENT', cor.studentId, `${approve ? 'Approved' : 'Rejected'} ${cor.studentName} correction (${cor.requestedStatus}).`)
          return { ...prev, classCorrections, classRegisters, auditLogs: [audit, ...prev.auditLogs] }
        })
      },

      notifyAbsentClassGuardians: (sessionId, channel, customNote) => {
        let sentCount = 0
        setState((prev) => {
          const reg = prev.classRegisters.find((r) => r.id === sessionId)
          if (!reg) return prev
          const absentIds = reg.studentIds.filter((id) => reg.entries[id] === 'Absent' || reg.entries[id] === 'Sick')
          sentCount = absentIds.length
          if (absentIds.length === 0) return prev
          const newLogs: NotificationLog[] = absentIds.map((id, idx) => {
            const stu = prev.students.find((s) => s.id === id)
            const status = reg.entries[id] ?? 'Absent'
            return {
              id: `nlog-${Date.now()}-${idx}`,
              ruleId: 'nr-p5',
              audience: 'Parents',
              recipientName: `${stu?.guardianName ?? 'Guardian'} (Parent of ${stu?.fullName ?? id})`,
              recipientContact: stu?.guardianPhone ?? '—',
              eventTitle: `${reg.className} · Student marked ${status}`,
              message: customNote?.trim()
                ? `${stu?.fullName ?? 'Student'}: ${customNote.trim()}`
                : `${stu?.fullName ?? 'Student'} was marked ${status} in ${reg.className} (${reg.sessionLabel}) on ${reg.date}. Please contact the school office if unexpected.`,
              channel,
              sentAt: nowEat(),
              deliveryStatus: 'Delivered',
              retryCount: 0,
              acknowledged: false,
              relatedEntity: { type: 'STUDENT', id },
            }
          })
          const audit = appendAudit(prev, 'Class registers', 'CLASS_GUARDIANS_NOTIFIED', 'CLASS_REGISTER', sessionId, `Sent ${absentIds.length} guardian follow-up alert(s) via ${channel} for ${reg.className}.`)
          return {
            ...prev,
            notificationLogs: [...newLogs, ...prev.notificationLogs],
            auditLogs: [audit, ...prev.auditLogs],
          }
        })
        return sentCount
      },

      registerStudentWithOnboarding: (input) => {
        const nowStamp = Date.now()
        const studentId = input.existingStudentId ?? `stu-${nowStamp}`
        const routeBus =
          state.vehicles.find((v) => v.id === input.transport.assignedVehicleId) ??
          state.vehicles.find((v) => v.assignedRouteCode === input.transport.routeCode) ??
          state.vehicles[0]
        const primaryG = input.guardians.find((g) => g.isPrimaryContact) ?? input.guardians[0]

        const matchedPrimaryExisting = primaryG ? findExistingGuardian(primaryG.phone, primaryG.email) : undefined
        const primaryParentId = matchedPrimaryExisting?.id ?? `par-${nowStamp}-0`
        const qrCodeToken = `GD-QR-${input.student.admissionNumber.replace(/[^A-Z0-9]/gi, '').slice(-6)}-${input.transport.requiresTransport ? input.transport.routeCode : 'DAY'}`

        const studentRecord: Student = {
          id: studentId,
          admissionNumber: input.student.admissionNumber,
          fullName: input.student.fullName,
          dateOfBirth: input.student.dateOfBirth,
          gender: input.student.gender,
          photoName: input.student.photoName,
          className: input.student.className,
          academicYear: input.student.academicYear || '2026',
          branch: input.student.branch || 'Main Campus',
          requiresTransport: input.transport.requiresTransport,
          routeCode: input.transport.requiresTransport ? input.transport.routeCode : 'NO-BUS',
          assignedStop: input.transport.requiresTransport ? input.transport.pickupStop : 'Campus Drop-off Only',
          pickupStop: input.transport.requiresTransport ? input.transport.pickupStop : undefined,
          dropoffStop: input.transport.requiresTransport ? input.transport.dropoffStop : undefined,
          serviceDirection: input.transport.serviceDirection,
          scheduleDays: input.transport.scheduleDays,
          transportStartDate: input.transport.transportStartDate,
          qrCodeToken,
          assignedVehicleId: input.transport.requiresTransport ? (routeBus?.id ?? '') : '',
          parentId: primaryParentId,
          guardianName: primaryG?.fullName ?? 'Guardian',
          guardianPhone: primaryG?.phone ?? '',
          guardianEmail: primaryG?.email ?? '',
          relationship: primaryG?.relationship ?? 'Parent',
          notificationChannels: primaryG?.notificationChannels ?? ['SMS'],
          status: input.saveAsDraft ? 'Draft' : input.student.status,
        }

        let linkedGuardiansCount = 0
        let newInvitationsCount = 0

        setState((prev) => {
          const existsStudent = prev.students.some((s) => s.id === studentId)
          const students = existsStudent
            ? prev.students.map((s) => (s.id === studentId ? studentRecord : s))
            : [studentRecord, ...prev.students]

          let nextGuardians = [...prev.guardians]
          let nextLinks = [...prev.guardianLinks]
          let nextInvs = [...prev.parentInvitations]
          let nextNotifs = [...prev.notificationLogs]

          if (!input.saveAsDraft) {
            input.guardians.forEach((gIn, idx) => {
              if (!gIn.fullName.trim()) return
              const cleanPhone = normalizePhone(gIn.phone)
              const cleanEmail = gIn.email.trim().toLowerCase()
              let guardian = nextGuardians.find((g) => {
                const gp = normalizePhone(g.phone)
                const ge = g.email.trim().toLowerCase()
                return (cleanPhone.length >= 6 && gp === cleanPhone) || (cleanEmail && ge === cleanEmail)
              })

              if (!guardian) {
                const gId = idx === 0 ? primaryParentId : `par-${nowStamp}-${idx}`
                const code = `PARENT-${String(nextGuardians.length + 1).padStart(3, '0')}`
                guardian = {
                  id: gId,
                  accountCode: code,
                  fullName: gIn.fullName.trim(),
                  phone: gIn.phone.trim(),
                  email: gIn.email.trim(),
                  address: gIn.address.trim() || 'Dar es Salaam',
                  preferredLanguage: gIn.preferredLanguage,
                  notificationChannels: gIn.notificationChannels.length ? gIn.notificationChannels : ['SMS'],
                  accountStatus: 'Invitation Sent',
                  emergencyContact: gIn.emergencyContact,
                  createdAt: TODAY_ISO,
                  notifyBeforeBusArrivalMin: 10,
                }
                nextGuardians = [guardian, ...nextGuardians]

                const otp = String(Math.floor(100000 + Math.random() * 899999))
                const token = `GD-INV-${String(nowStamp).slice(-4)}-${idx + 1}`
                const inv: ParentInvitation = {
                  id: `inv-${nowStamp}-${idx}`,
                  guardianId: guardian.id,
                  studentIds: [studentId],
                  recipientPhone: guardian.phone,
                  recipientEmail: guardian.email,
                  token,
                  otpCode: otp,
                  channel: gIn.notificationChannels[0] === 'Email' ? 'Email' : gIn.notificationChannels[0] === 'WhatsApp' ? 'WhatsApp' : 'SMS',
                  status: 'Invitation Sent',
                  sentAt: nowEat(),
                  expiresAt: '2026-12-15 23:59 EAT',
                }
                nextInvs = [inv, ...nextInvs]
                newInvitationsCount++

                // Secure notification: single-use activation link + OTP instruction (never a plaintext password!)
                nextNotifs = [
                  {
                    id: `nlog-${nowStamp}-inv-${idx}`,
                    ruleId: 'nr-p1',
                    audience: 'Parents',
                    recipientName: `${guardian.fullName} (${guardian.accountCode})`,
                    recipientContact: guardian.phone || guardian.email,
                    eventTitle: 'Parent portal activation invite sent',
                    message: `Welcome to Mwangaza Academy Go Drop. Tap your single-use activation link (${token}) and verify via mobile OTP to link ${studentRecord.fullName}.`,
                    channel: inv.channel,
                    sentAt: nowEat(),
                    deliveryStatus: 'Delivered',
                    retryCount: 0,
                    acknowledged: false,
                    relatedEntity: { type: 'STUDENT', id: studentId },
                  },
                  ...nextNotifs,
                ]
              } else {
                // Auto-attach student to existing parent invitation if any
                nextInvs = nextInvs.map((inv) =>
                  inv.guardianId === guardian!.id && !inv.studentIds.includes(studentId)
                    ? { ...inv, studentIds: [...inv.studentIds, studentId] }
                    : inv,
                )
              }

              const alreadyLinked = nextLinks.some(
                (l) => l.guardianId === guardian!.id && l.studentId === studentId && l.approvalStatus !== 'Revoked',
              )
              if (!alreadyLinked) {
                nextLinks = [
                  {
                    id: `glink-${nowStamp}-${idx}`,
                    guardianId: guardian.id,
                    studentId,
                    relationship: gIn.relationship,
                    accessLevel: gIn.accessLevel,
                    isPrimaryContact: gIn.isPrimaryContact,
                    emergencyContact: gIn.emergencyContact,
                    approvalStatus: 'Approved',
                    permissions: gIn.permissions,
                    createdAt: TODAY_ISO,
                  },
                  ...nextLinks,
                ]
              } else {
                nextLinks = nextLinks.map((l) =>
                  l.guardianId === guardian!.id && l.studentId === studentId
                    ? {
                        ...l,
                        relationship: gIn.relationship,
                        accessLevel: gIn.accessLevel,
                        isPrimaryContact: gIn.isPrimaryContact,
                        emergencyContact: gIn.emergencyContact,
                        permissions: gIn.permissions,
                      }
                    : l,
                )
              }
              linkedGuardiansCount++
            })
          }

          let nextAssignments = prev.studentAssignments
          if (!input.saveAsDraft && input.transport.requiresTransport && routeBus) {
            const drvId = routeBus.assignedDriverId ?? prev.drivers[0]?.id ?? 'drv-001'
            const asg: StudentTransportAssignment = {
              id: `stasg-${nowStamp}`,
              studentId,
              routeCode: input.transport.routeCode,
              pickupStop: input.transport.pickupStop,
              dropoffStop: input.transport.dropoffStop,
              vehicleId: routeBus.id,
              driverId: drvId,
              attendantName: prev.assignments.find((a) => a.vehicleId === routeBus.id && a.active)?.attendantName ?? 'Rehema Peter',
              direction: input.transport.serviceDirection,
              scheduleDays: input.transport.scheduleDays,
              effectiveStartDate: input.transport.transportStartDate || TODAY_ISO,
              active: true,
              updatedAt: TODAY_ISO,
              updatedBy: 'Anna Mwakalinga',
            }
            nextAssignments = [
              asg,
              ...prev.studentAssignments.map((a) => (a.studentId === studentId && a.active ? { ...a, active: false } : a)),
            ]
          }

          const classRegisters = !input.saveAsDraft
            ? prev.classRegisters.map((reg) =>
                !reg.submitted &&
                reg.className.toLowerCase() === studentRecord.className.toLowerCase() &&
                !reg.studentIds.includes(studentId)
                  ? { ...reg, studentIds: [...reg.studentIds, studentId], entries: { ...reg.entries, [studentId]: null } }
                  : reg,
              )
            : prev.classRegisters

          const audit = appendAudit(
            prev,
            'Students',
            input.saveAsDraft ? 'STUDENT_DRAFT_SAVED' : input.existingStudentId ? 'STUDENT_UPDATED' : 'STUDENT_ONBOARDED',
            'STUDENT',
            studentId,
            `${studentRecord.fullName} (${studentRecord.admissionNumber}) ${input.saveAsDraft ? 'saved as draft' : `activated with ${linkedGuardiansCount} guardian(s) & ${input.transport.requiresTransport ? input.transport.routeCode : 'day scholar'}`}.`,
          )

          return {
            ...prev,
            students,
            guardians: nextGuardians,
            guardianLinks: nextLinks,
            parentInvitations: nextInvs,
            studentAssignments: nextAssignments,
            notificationLogs: nextNotifs,
            classRegisters,
            auditLogs: [audit, ...prev.auditLogs],
          }
        })

        return { student: studentRecord, linkedGuardiansCount, newInvitationsCount }
      },

      bulkImportStudents: (rows) => {
        let importedCount = 0
        let invitationsQueued = 0
        const baseTs = Date.now()

        setState((prev) => {
          let nextStudents = [...prev.students]
          let nextGuardians = [...prev.guardians]
          let nextLinks = [...prev.guardianLinks]
          let nextInvs = [...prev.parentInvitations]
          let nextAssignments = [...prev.studentAssignments]

          rows.forEach((row, idx) => {
            if (!row.fullName.trim() || !row.admissionNumber.trim()) return
            const stuId = `stu-imp-${baseTs}-${idx}`
            const routeBus = prev.vehicles.find((v) => v.assignedRouteCode === row.routeCode) ?? prev.vehicles[0]
            const cleanPhone = normalizePhone(row.guardianPhone)
            const cleanEmail = row.guardianEmail.trim().toLowerCase()

            let guardian = nextGuardians.find((g) => {
              const gp = normalizePhone(g.phone)
              const ge = g.email.trim().toLowerCase()
              return (cleanPhone.length >= 6 && gp === cleanPhone) || (cleanEmail && ge === cleanEmail)
            })

            if (!guardian) {
              const gId = `par-imp-${baseTs}-${idx}`
              guardian = {
                id: gId,
                accountCode: `PARENT-${String(nextGuardians.length + 1).padStart(3, '0')}`,
                fullName: row.guardianName.trim() || 'Parent / Guardian',
                phone: row.guardianPhone.trim(),
                email: row.guardianEmail.trim(),
                address: 'Dar es Salaam',
                preferredLanguage: 'English',
                notificationChannels: ['SMS'],
                accountStatus: 'Invitation Sent',
                emergencyContact: true,
                createdAt: TODAY_ISO,
                notifyBeforeBusArrivalMin: 10,
              }
              nextGuardians = [guardian, ...nextGuardians]
              nextInvs = [
                {
                  id: `inv-imp-${baseTs}-${idx}`,
                  guardianId: gId,
                  studentIds: [stuId],
                  recipientPhone: guardian.phone,
                  recipientEmail: guardian.email,
                  token: `GD-IMP-${String(baseTs).slice(-4)}-${idx + 1}`,
                  otpCode: String(Math.floor(100000 + Math.random() * 899999)),
                  channel: 'SMS',
                  status: 'Invitation Sent',
                  sentAt: nowEat(),
                  expiresAt: '2026-12-15 23:59 EAT',
                },
                ...nextInvs,
              ]
              invitationsQueued++
            }

            const newStu: Student = {
              id: stuId,
              admissionNumber: row.admissionNumber.trim(),
              fullName: row.fullName.trim(),
              className: row.className.trim() || 'Standard 4A',
              academicYear: '2026',
              branch: row.branch.trim() || 'Main Campus',
              requiresTransport: Boolean(row.routeCode),
              routeCode: row.routeCode || 'R-04',
              assignedStop: row.pickupStop || 'Mbezi Mwisho',
              pickupStop: row.pickupStop || 'Mbezi Mwisho',
              dropoffStop: row.pickupStop || 'Mbezi Mwisho',
              serviceDirection: 'Both',
              scheduleDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
              transportStartDate: TODAY_ISO,
              qrCodeToken: `GD-QR-${row.admissionNumber.replace(/[^A-Z0-9]/gi, '').slice(-6)}`,
              assignedVehicleId: routeBus?.id ?? 'veh-001',
              parentId: guardian.id,
              guardianName: guardian.fullName,
              guardianPhone: guardian.phone,
              guardianEmail: guardian.email,
              relationship: row.relationship || 'Parent',
              notificationChannels: guardian.notificationChannels,
              status: 'Active',
            }
            nextStudents = [newStu, ...nextStudents]
            nextLinks = [
              {
                id: `glink-imp-${baseTs}-${idx}`,
                guardianId: guardian.id,
                studentId: stuId,
                relationship: row.relationship || 'Guardian',
                accessLevel: 'Full parent access',
                isPrimaryContact: true,
                emergencyContact: true,
                approvalStatus: 'Approved',
                permissions: FULL_PARENT_PERMISSIONS,
                createdAt: TODAY_ISO,
              },
              ...nextLinks,
            ]
            if (routeBus) {
              nextAssignments = [
                {
                  id: `stasg-imp-${baseTs}-${idx}`,
                  studentId: stuId,
                  routeCode: newStu.routeCode,
                  pickupStop: newStu.assignedStop,
                  dropoffStop: newStu.assignedStop,
                  vehicleId: routeBus.id,
                  driverId: routeBus.assignedDriverId ?? 'drv-001',
                  attendantName: 'Rehema Peter',
                  direction: 'Both',
                  scheduleDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
                  effectiveStartDate: TODAY_ISO,
                  active: true,
                  updatedAt: TODAY_ISO,
                  updatedBy: 'Bulk Import',
                },
                ...nextAssignments,
              ]
            }
            importedCount++
          })

          const audit = appendAudit(
            prev,
            'Students',
            'BULK_STUDENTS_IMPORTED',
            'STUDENT',
            'bulk-import',
            `Imported ${importedCount} students and queued ${invitationsQueued} unique parent activation invite(s).`,
          )

          return {
            ...prev,
            students: nextStudents,
            guardians: nextGuardians,
            guardianLinks: nextLinks,
            parentInvitations: nextInvs,
            studentAssignments: nextAssignments,
            auditLogs: [audit, ...prev.auditLogs],
          }
        })

        return { importedCount, invitationsQueued }
      },

      assignStudentTransport: (input) => {
        const comp = getBusCompliance(input.vehicleId)
        if (comp.tripBlocked) {
          return { ok: false, message: `Assignment blocked: ${comp.blockReasons[0]}` }
        }
        const drvCheck = getDriverEligibility(input.driverId)
        if (!drvCheck.eligible) {
          return { ok: false, message: `Driver blocked: ${drvCheck.reasons[0]}` }
        }
        setState((prev) => {
          const stu = prev.students.find((s) => s.id === input.studentId)
          const bus = prev.vehicles.find((v) => v.id === input.vehicleId)
          const asg: StudentTransportAssignment = {
            ...input,
            id: `stasg-${Date.now()}`,
            active: true,
            updatedAt: TODAY_ISO,
            updatedBy: prev.activeRole,
          }
          const studentAssignments = [
            asg,
            ...prev.studentAssignments.map((a) => (a.studentId === input.studentId && a.active ? { ...a, active: false } : a)),
          ]
          const students = prev.students.map((s) =>
            s.id === input.studentId
              ? {
                  ...s,
                  requiresTransport: true,
                  routeCode: input.routeCode,
                  assignedStop: input.pickupStop,
                  pickupStop: input.pickupStop,
                  dropoffStop: input.dropoffStop,
                  assignedVehicleId: input.vehicleId,
                  serviceDirection: input.direction,
                  scheduleDays: input.scheduleDays,
                  transportStartDate: input.effectiveStartDate,
                }
              : s,
          )
          const audit = appendAudit(
            prev,
            'Transport assignment',
            'STUDENT_TRANSPORT_ASSIGNED',
            'STUDENT',
            input.studentId,
            `Assigned ${stu?.fullName ?? input.studentId} to Route ${input.routeCode} (${input.pickupStop} → ${input.dropoffStop}) on Bus ${bus?.registrationNumber ?? input.vehicleId}.`,
          )
          return { ...prev, studentAssignments, students, auditLogs: [audit, ...prev.auditLogs] }
        })
        return { ok: true, message: 'Student transport assignment saved and verified.' }
      },

      addTransportRoute: (route) => {
        setState((prev) => {
          const audit = appendAudit(prev, 'Transport assignment', 'ROUTE_CREATED', 'ROUTE', route.code, `Created route ${route.code} · ${route.name} (${route.stops.length} stops).`)
          return { ...prev, routes: [route, ...prev.routes], auditLogs: [audit, ...prev.auditLogs] }
        })
      },

      toggleRouteStatus: (code) => {
        setState((prev) => ({
          ...prev,
          routes: prev.routes.map((r) => (r.code === code ? { ...r, status: r.status === 'Paused' ? 'Active' : 'Paused' } : r)),
        }))
      },

      sendParentInvitation: (guardianId, studentIds, channel) => {
        const guardian = state.guardians.find((g) => g.id === guardianId)
        const inv: ParentInvitation = {
          id: `inv-${Date.now()}`,
          guardianId,
          studentIds,
          recipientPhone: guardian?.phone ?? '',
          recipientEmail: guardian?.email ?? '',
          token: `GD-INV-${String(Date.now()).slice(-5)}`,
          otpCode: String(Math.floor(100000 + Math.random() * 899999)),
          channel,
          status: 'Invitation Sent',
          sentAt: nowEat(),
          expiresAt: '2026-12-15 23:59 EAT',
        }
        setState((prev) => {
          const guardians = prev.guardians.map((g) =>
            g.id === guardianId ? { ...g, accountStatus: 'Invitation Sent' as const } : g,
          )
          const nlog: NotificationLog = {
            id: `nlog-${Date.now()}`,
            ruleId: 'nr-p1',
            audience: 'Parents',
            recipientName: guardian?.fullName ?? guardianId,
            recipientContact: guardian?.phone || guardian?.email || '—',
            eventTitle: 'Parent activation invite sent',
            message: `Single-use invite link (${inv.token}) sent via ${channel}. Verify OTP before creating portal access.`,
            channel,
            sentAt: nowEat(),
            deliveryStatus: 'Delivered',
            retryCount: 0,
            acknowledged: false,
          }
          const audit = appendAudit(prev, 'Students', 'PARENT_INVITE_SENT', 'GUARDIAN', guardianId, `Sent single-use invite ${inv.token} to ${guardian?.fullName} via ${channel}.`)
          return {
            ...prev,
            parentInvitations: [inv, ...prev.parentInvitations],
            guardians,
            notificationLogs: [nlog, ...prev.notificationLogs],
            auditLogs: [audit, ...prev.auditLogs],
          }
        })
        return inv
      },

      verifyInvitationOtp: (invitationId, otpCode) => {
        const inv = state.parentInvitations.find((i) => i.id === invitationId)
        if (!inv) return { ok: false, message: 'Invitation not found.' }
        if (otpCode.trim() !== inv.otpCode) {
          return { ok: false, message: `Invalid OTP. Expected ${inv.otpCode} for this preview invitation.` }
        }
        setState((prev) => {
          const parentInvitations = prev.parentInvitations.map((i) =>
            i.id === invitationId ? { ...i, status: 'OTP Verified' as const, verifiedAt: nowEat() } : i,
          )
          const guardians = prev.guardians.map((g) =>
            g.id === inv.guardianId ? { ...g, accountStatus: 'OTP Verified' as const } : g,
          )
          const audit = appendAudit(prev, 'Students', 'PARENT_OTP_VERIFIED', 'GUARDIAN', inv.guardianId, `OTP verified for invitation ${inv.token}.`)
          return { ...prev, parentInvitations, guardians, auditLogs: [audit, ...prev.auditLogs] }
        })
        return { ok: true, message: 'Mobile OTP verified. Set your portal passcode to finish activation.' }
      },

      activateParentAccount: (invitationId) => {
        setState((prev) => {
          const inv = prev.parentInvitations.find((i) => i.id === invitationId)
          if (!inv) return prev
          const parentInvitations = prev.parentInvitations.map((i) =>
            i.id === invitationId ? { ...i, status: 'Active' as const, verifiedAt: i.verifiedAt ?? nowEat(), activatedAt: nowEat() } : i,
          )
          const guardians = prev.guardians.map((g) =>
            g.id === inv.guardianId ? { ...g, accountStatus: 'Active' as const, lastActiveAt: nowEat() } : g,
          )
          const audit = appendAudit(prev, 'Students', 'PARENT_ACCOUNT_ACTIVATED', 'GUARDIAN', inv.guardianId, `Activated parent portal access via single-use invitation ${inv.token}.`)
          return { ...prev, parentInvitations, guardians, auditLogs: [audit, ...prev.auditLogs] }
        })
      },

      updateGuardianStatus: (guardianId, status) => {
        setState((prev) => {
          const g = prev.guardians.find((x) => x.id === guardianId)
          const guardians = prev.guardians.map((x) => (x.id === guardianId ? { ...x, accountStatus: status } : x))
          const audit = appendAudit(prev, 'Students', 'GUARDIAN_STATUS_CHANGED', 'GUARDIAN', guardianId, `${g?.fullName ?? guardianId} account marked ${status}.`)
          return { ...prev, guardians, auditLogs: [audit, ...prev.auditLogs] }
        })
      },

      updateGuardianLinkPermissions: (linkId, accessLevel, permissions) => {
        setState((prev) => {
          const guardianLinks = prev.guardianLinks.map((l) =>
            l.id === linkId ? { ...l, accessLevel, permissions } : l,
          )
          const audit = appendAudit(prev, 'Students', 'GUARDIAN_PERMISSIONS_UPDATED', 'GUARDIAN_LINK', linkId, `Updated guardian access tier to ${accessLevel}.`)
          return { ...prev, guardianLinks, auditLogs: [audit, ...prev.auditLogs] }
        })
      },

      approveGuardianLink: (linkId, approve) => {
        setState((prev) => {
          const guardianLinks = prev.guardianLinks.map((l) =>
            l.id === linkId ? { ...l, approvalStatus: (approve ? 'Approved' : 'Revoked') as GuardianStudentLink['approvalStatus'] } : l,
          )
          const audit = appendAudit(prev, 'Students', approve ? 'GUARDIAN_LINK_APPROVED' : 'GUARDIAN_LINK_REVOKED', 'GUARDIAN_LINK', linkId, `Guardian link marked ${approve ? 'Approved' : 'Revoked'}.`)
          return { ...prev, guardianLinks, auditLogs: [audit, ...prev.auditLogs] }
        })
      },

      issuePickupAuthorization: (input) => {
        const auth: PickupAuthorization = {
          ...input,
          id: `pauth-${Date.now()}`,
          verificationCode: `PK-${Math.floor(1000 + Math.random() * 8999)}`,
          createdAt: TODAY_ISO,
        }
        setState((prev) => {
          const audit = appendAudit(prev, 'Students', 'PICKUP_AUTH_CREATED', 'STUDENT', input.studentId, `Added authorized pickup contact ${input.personName} (${input.relationship}) · PIN ${auth.verificationCode}.`)
          return { ...prev, pickupAuthorizations: [auth, ...prev.pickupAuthorizations], auditLogs: [audit, ...prev.auditLogs] }
        })
        return auth
      },

      recordPickupHandover: (input) => {
        setState((prev) => {
          const stu = prev.students.find((s) => s.id === input.studentId)
          const hnd: PickupHandoverRecord = {
            ...input,
            id: `hnd-${Date.now()}`,
            timestamp: nowTime(),
            date: TODAY_ISO,
          }
          const audit = appendAudit(prev, 'Bus attendance', 'PICKUP_HANDOVER_VERIFIED', 'STUDENT', input.studentId, `${stu?.fullName ?? input.studentId} handed over to ${input.collectedByName} (${input.verificationMethod}).`)
          return { ...prev, pickupHandovers: [hnd, ...prev.pickupHandovers], auditLogs: [audit, ...prev.auditLogs] }
        })
      },

      updateParentProfile: (guardianId, updates) => {
        setState((prev) => {
          const guardians = prev.guardians.map((g) => (g.id === guardianId ? { ...g, ...updates } : g))
          const audit = appendAudit(prev, 'Parent portal', 'PARENT_PROFILE_UPDATED', 'GUARDIAN', guardianId, 'Parent updated own contact or notification preferences.')
          return { ...prev, guardians, auditLogs: [audit, ...prev.auditLogs] }
        })
      },

      submitParentChangeRequest: (input) => {
        setState((prev) => {
          const req: ParentChangeRequest = {
            ...input,
            id: `pcr-${Date.now()}`,
            status: 'Pending School Approval',
            createdAt: nowEat(),
          }
          const nlog: NotificationLog = {
            id: `nlog-${Date.now()}`,
            ruleId: 'nr-m15',
            audience: 'School Management',
            recipientName: 'Transport Manager · Office Admin',
            recipientContact: 'In-app',
            eventTitle: 'Parent change request pending approval',
            message: `${input.type}: ${input.summary}. Requires school approval before route or pickup changes take effect.`,
            channel: 'In-app',
            sentAt: nowEat(),
            deliveryStatus: 'Delivered',
            retryCount: 0,
            acknowledged: false,
            relatedEntity: { type: 'STUDENT', id: input.studentId },
          }
          const audit = appendAudit(prev, 'Parent portal', 'CHANGE_REQUEST_SUBMITTED', 'STUDENT', input.studentId, `Parent submitted ${input.type}: ${input.summary}.`)
          return {
            ...prev,
            parentChangeRequests: [req, ...prev.parentChangeRequests],
            notificationLogs: [nlog, ...prev.notificationLogs],
            auditLogs: [audit, ...prev.auditLogs],
          }
        })
      },

      resolveParentChangeRequest: (requestId, approve) => {
        setState((prev) => {
          const req = prev.parentChangeRequests.find((r) => r.id === requestId)
          const parentChangeRequests = prev.parentChangeRequests.map((r) =>
            r.id === requestId ? { ...r, status: (approve ? 'Approved' : 'Rejected') as ParentChangeRequest['status'], reviewedBy: 'Anna Mwakalinga' } : r,
          )
          const audit = appendAudit(prev, 'Students', approve ? 'PARENT_REQUEST_APPROVED' : 'PARENT_REQUEST_REJECTED', 'STUDENT', req?.studentId ?? requestId, `${req?.type ?? 'Request'} marked ${approve ? 'Approved' : 'Rejected'}.`)
          return { ...prev, parentChangeRequests, auditLogs: [audit, ...prev.auditLogs] }
        })
      },

      toggleDriverAppGps: (vehicleId, driverId, active) => {
        setState((prev) => {
          const drv = prev.drivers.find((d) => d.id === driverId)
          const gpsDevices = prev.gpsDevices.map((g) => {
            if (g.vehicleId !== vehicleId) return g
            const hasDedicatedHardware = g.imei && !g.imei.startsWith('DRIVER-APP') && g.imei !== 'UNASSIGNED' && g.connectivity === 'Connected' && g.source === 'Dedicated GPS tracker'
            if (active && !hasDedicatedHardware) {
              return {
                ...g,
                source: 'Driver mobile app' as const,
                connectivity: 'Connected' as const,
                deviceStatus: 'Connected' as const,
                driverGpsActive: true,
                driverGpsDriverId: driverId,
                lastUpdateAt: nowEat(),
                gpsTimestamp: nowTime() + ' EAT',
                serverReceivedAt: nowTime() + ' EAT',
                accuracyMeters: 11,
                currentLat: g.currentLat ?? -6.7599,
                currentLng: g.currentLng ?? 39.2612,
                currentSpeedKmh: g.currentSpeedKmh ?? 0,
                currentStopName: g.currentStopName ?? 'Duty Phone GPS Active',
              }
            }
            return {
              ...g,
              driverGpsActive: active,
              driverGpsDriverId: driverId,
              connectivity: !active && g.source === 'Driver mobile app' ? ('Offline' as const) : g.connectivity,
              deviceStatus: !active && g.source === 'Driver mobile app' ? ('Offline' as const) : g.deviceStatus,
            }
          })
          const audit = appendAudit(prev, 'Driver portal', active ? 'DRIVER_GPS_STARTED' : 'DRIVER_GPS_STOPPED', 'VEHICLE', vehicleId, `${drv?.fullName ?? driverId} ${active ? 'enabled' : 'stopped'} Driver App live GPS sharing.`)
          return { ...prev, gpsDevices, auditLogs: [audit, ...prev.auditLogs] }
        })
      },

      sendDriverGpsPing: (vehicleId, driverId, payload) => {
        setState((prev) => {
          const activeTrip = prev.trips.find((t) => t.vehicleId === vehicleId && t.status === 'In Progress')
          const vehicle = prev.vehicles.find((v) => v.id === vehicleId)
          const route = prev.routes.find((r) => r.code === vehicle?.assignedRouteCode)
          const matchedStop = route?.stops.find((s) => s.name === payload.stopName) ?? route?.stops[1] ?? route?.stops[0]
          const time = nowTime()

          const gpsDevices = prev.gpsDevices.map((g) => {
            if (g.vehicleId !== vehicleId) return g
            return {
              ...g,
              source: 'Driver mobile app' as const,
              connectivity: 'Connected' as const,
              deviceStatus: 'Connected' as const,
              driverGpsActive: true,
              driverGpsDriverId: driverId,
              currentSpeedKmh: payload.speedKmh,
              currentStopName: payload.stopName,
              currentLat: payload.lat ?? matchedStop?.lat ?? g.currentLat ?? -6.754,
              currentLng: payload.lng ?? matchedStop?.lng ?? g.currentLng ?? 39.242,
              lastUpdateAt: nowEat(),
              gpsTimestamp: `${time} EAT`,
              serverReceivedAt: `${time} EAT`,
              accuracyMeters: 9,
            }
          })

          const lp: LocationPoint = {
            id: `lp-${Date.now()}`,
            vehicleId,
            tripId: activeTrip?.id ?? 'live-ping',
            date: TODAY_ISO,
            time,
            lat: payload.lat ?? matchedStop?.lat ?? -6.754,
            lng: payload.lng ?? matchedStop?.lng ?? 39.242,
            mapX: matchedStop?.mapX ?? 54,
            mapY: matchedStop?.mapY ?? 46,
            speedKmh: payload.speedKmh,
            source: 'Driver mobile app',
            accuracyMeters: 9,
            serverReceivedAt: `${time} EAT`,
            stopName: payload.stopName,
            eventNote: `Driver app ping · ${payload.speedKmh} km/h`,
          }

          let speedEvents = prev.speedEvents
          if (vehicle && payload.speedKmh > vehicle.speedLimitKmh) {
            speedEvents = [
              {
                id: `spd-${Date.now()}`,
                vehicleId,
                driverId,
                tripId: activeTrip?.id ?? 'live-ping',
                recordedSpeedKmh: payload.speedKmh,
                limitKmh: vehicle.speedLimitKmh,
                location: payload.stopName,
                timestamp: nowEat(),
                durationSec: 24,
                acknowledged: false,
              },
              ...prev.speedEvents,
            ]
          }

          return {
            ...prev,
            gpsDevices,
            locationEvents: [...prev.locationEvents, lp],
            speedEvents,
          }
        })
      },

      simulateLiveGpsTick: () => {
        setState((prev) => {
          const time = nowTime()
          const full = nowEat()
          const gpsDevices = prev.gpsDevices.map((g, idx) => {
            if (g.connectivity !== 'Connected') return g
            const vehicle = prev.vehicles.find((v) => v.id === g.vehicleId)
            if (!vehicle || vehicle.status === 'Under Maintenance' || vehicle.status.startsWith('Restricted')) return g
            const route = prev.routes.find((r) => r.code === vehicle.assignedRouteCode)
            const stops = route?.stops.filter((s) => typeof s.lat === 'number' && typeof s.lng === 'number') ?? []
            const latBase = g.currentLat ?? stops[0]?.lat ?? -6.759
            const lngBase = g.currentLng ?? stops[0]?.lng ?? 39.258
            const targetStop = stops[stops.length - 1]
            const stepLat = targetStop?.lat !== undefined ? (targetStop.lat - latBase) * 0.14 : (idx % 2 === 0 ? -0.0012 : 0.0011)
            const stepLng = targetStop?.lng !== undefined ? (targetStop.lng - lngBase) * 0.14 : 0.0015
            const nextLat = Number((latBase + (Math.abs(stepLat) > 0.0002 ? stepLat : -0.0012)).toFixed(5))
            const nextLng = Number((lngBase + (Math.abs(stepLng) > 0.0002 ? stepLng : 0.0014)).toFixed(5))
            const baseSpeed = g.currentSpeedKmh && g.currentSpeedKmh > 0 ? g.currentSpeedKmh : 34
            const delta = ((Date.now() + idx * 7) % 9) - 4
            const nextSpeed = Math.max(18, Math.min(vehicle.speedLimitKmh + 6, baseSpeed + delta))
            return {
              ...g,
              currentLat: nextLat,
              currentLng: nextLng,
              currentSpeedKmh: nextSpeed,
              lastUpdateAt: full,
              gpsTimestamp: `${time} EAT`,
              serverReceivedAt: `${time} EAT`,
            }
          })
          return { ...prev, gpsDevices }
        })
      },

      reportDriverSafetyIncident: ({ driverId, vehicleId, summary, severity, restrictVehicle }) => {
        setState((prev) => {
          const drv = prev.drivers.find((d) => d.id === driverId)
          const veh = prev.vehicles.find((v) => v.id === vehicleId)
          const inc: DriverIncident = {
            id: `inc-${Date.now()}`,
            driverId,
            vehicleId,
            date: TODAY_ISO,
            type: 'Incident',
            severity,
            summary,
            actionTaken: restrictVehicle
              ? 'Vehicle placed on Restricted – Safety Defect hold; Transport Manager & Maintenance notified.'
              : 'Logged by driver for transport office review.',
          }
          const vehicles = restrictVehicle
            ? prev.vehicles.map((v) => (v.id === vehicleId ? { ...v, criticalDefectOpen: true, status: 'Restricted – Safety Defect' as const } : v))
            : prev.vehicles
          const nlog: NotificationLog = {
            id: `nlog-${Date.now()}`,
            ruleId: 'nr-m3',
            audience: 'School Management',
            recipientName: 'Transport Manager · Maintenance Officer',
            recipientContact: 'In-app · Push · SMS',
            eventTitle: 'Driver reported bus incident / breakdown',
            message: `${drv?.fullName ?? 'Driver'} on ${veh?.registrationNumber ?? vehicleId}: ${summary}`,
            channel: 'Push',
            sentAt: nowEat(),
            deliveryStatus: 'Delivered',
            retryCount: 0,
            acknowledged: false,
            relatedEntity: { type: 'VEHICLE', id: vehicleId },
          }
          const audit = appendAudit(prev, 'Driver portal', 'DRIVER_INCIDENT_REPORTED', 'VEHICLE', vehicleId, `${drv?.fullName}: ${summary}`)
          return {
            ...prev,
            driverIncidents: [inc, ...prev.driverIncidents],
            vehicles,
            notificationLogs: [nlog, ...prev.notificationLogs],
            auditLogs: [audit, ...prev.auditLogs],
          }
        })
      },
    }),
    [state],
  )

  return <SchoolOpsContext.Provider value={value}>{children}</SchoolOpsContext.Provider>
}

export function useSchoolOps() {
  const ctx = useContext(SchoolOpsContext)
  if (!ctx) throw new Error('useSchoolOps must be used within SchoolOpsProvider')
  return ctx
}
