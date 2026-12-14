export type UserRole =
  | 'School director'
  | 'Transport manager'
  | 'HR manager'
  | 'Accountant'
  | 'Maintenance officer'
  | 'Driver'
  | 'Bus attendant'
  | 'Teacher'
  | 'Parent'

export type VehicleType = 'School bus' | 'Minibus' | 'Van'
export type OwnershipType = 'School-owned' | 'Leased' | 'Hired'

export type BusOperationalStatus =
  | 'Available'
  | 'Assigned to Route'
  | 'On Trip'
  | 'Parked'
  | 'Under Maintenance'
  | 'Out of Service'
  | 'Restricted – Legal Document Expired'
  | 'Restricted – Safety Defect'
  | 'Inactive / Retired'

export type DocumentVerificationStatus =
  | 'Pending Verification'
  | 'Verified'
  | 'Rejected'
  | 'Expired'
  | 'Superseded'

export type AttachmentEntityType =
  | 'VEHICLE'
  | 'DRIVER'
  | 'MAINTENANCE'
  | 'EXPENSE'
  | 'TRIP'
  | 'STUDENT'
  | 'INCIDENT'
  | 'NOTIFICATION'

export interface VehicleDocumentRequirement {
  id: string
  code: string
  name: string
  category: 'Registration' | 'TRA' | 'LATRA' | 'Insurance' | 'Roadworthiness' | 'Other'
  appliesToTypes: VehicleType[]
  appliesToOwnership: OwnershipType[]
  mandatory: boolean
  defaultLeadDays: number
}

export interface VehicleLegalDocument {
  id: string
  vehicleId: string
  requirementId: string
  title: string
  category: VehicleDocumentRequirement['category']
  issuingAuthority: string
  referenceNumber: string
  coverageType?: string
  issueDate: string
  expiryDate: string
  verificationStatus: DocumentVerificationStatus
  verifiedBy?: string
  verifiedAt?: string
  attachmentId?: string
  notes?: string
}

export type GpsTrackingSource = 'Dedicated GPS tracker' | 'Driver mobile app'

export interface GpsDevice {
  id: string
  vehicleId: string
  imei: string
  provider: string
  source?: GpsTrackingSource
  simStatus: 'Active' | 'Inactive'
  connectivity: 'Connected' | 'Offline' | 'Not Installed'
  deviceStatus?: 'Connected' | 'Delayed' | 'Offline' | 'Not Installed'
  lastUpdateAt: string | null
  gpsTimestamp?: string | null
  serverReceivedAt?: string | null
  accuracyMeters?: number | null
  currentSpeedKmh: number | null
  speedLimitKmh: number
  currentLat: number | null
  currentLng: number | null
  currentStopName: string | null
  headingDeg: number
  driverGpsActive?: boolean
  driverGpsDriverId?: string | null
}

export interface LocationPoint {
  id: string
  vehicleId: string
  tripId: string
  date: string
  time: string
  lat: number
  lng: number
  mapX: number
  mapY: number
  speedKmh: number
  source?: GpsTrackingSource
  accuracyMeters?: number
  serverReceivedAt?: string
  stopName?: string
  eventNote?: string
  isUnplannedStop?: boolean
  isDeviation?: boolean
}

export interface SpeedEvent {
  id: string
  vehicleId: string
  driverId: string
  tripId: string
  recordedSpeedKmh: number
  limitKmh: number
  location: string
  timestamp: string
  durationSec: number
  acknowledged: boolean
}

export interface RouteDeviation {
  id: string
  vehicleId: string
  driverId: string
  tripId: string
  type: 'Route deviation' | 'Unplanned stop'
  location: string
  timestamp: string
  durationMin: number
  notes: string
  resolved: boolean
}

export type ExpenseCategory =
  | 'Fuel'
  | 'Maintenance'
  | 'Spare parts'
  | 'Insurance'
  | 'Licensing'
  | 'Inspection'
  | 'Trip expenses'
  | 'Other costs'

export interface VehicleExpense {
  id: string
  vehicleId: string
  date: string
  category: ExpenseCategory
  amountTzs: number
  litres?: number
  pricePerLitre?: number
  odometerKm?: number
  description: string
  reference: string
  responsiblePerson: string
  supplierId?: string
  supplierName?: string
  approvalStatus: 'Pending' | 'Approved' | 'Rejected'
  attachmentId?: string
}

export interface VehicleAssignment {
  id: string
  vehicleId: string
  driverId: string
  attendantName: string
  routeCode: string
  startDate: string
  endDate?: string
  active: boolean
}

export interface Vehicle {
  id: string
  fleetNumber: string
  registrationNumber: string
  branch: string
  vehicleType: VehicleType
  ownershipType: OwnershipType
  ownerDetails: string
  make: string
  model: string
  year: number
  colour: string
  seatingCapacity: number
  odometerKm: number
  monthlyBudgetTzs: number
  status: BusOperationalStatus
  assignedRouteCode: string | null
  assignedDriverId: string | null
  criticalDefectOpen: boolean
  speedLimitKmh: number
  photoUrl?: string
  markerImageUrl?: string
  directionArrowUrl?: string
  showDirectionArrow?: boolean
}

export interface RouteStop {
  order: number
  name: string
  zone?: string
  etaMorning: string
  etaAfternoon: string
  mapX: number
  mapY: number
  lat?: number
  lng?: number
}

export interface TransportRoute {
  code: string
  name: string
  branch: string
  distanceKm: number
  speedLimitKmh: number
  direction?: 'Morning & Afternoon' | 'Morning only' | 'Afternoon only'
  operatingDays?: string[]
  capacity?: number
  status?: 'Active' | 'Paused'
  stops: RouteStop[]
}

export interface DriverQualification {
  id: string
  driverId: string
  title: string
  type: 'Driving Licence' | 'PSV Permit' | 'Safety Training' | 'First Aid' | 'Background Check'
  referenceNumber: string
  licenceClass?: string
  issuingAuthority: string
  issueDate: string
  expiryDate: string
  verificationStatus: DocumentVerificationStatus
  attachmentId?: string
}

export interface DriverIncident {
  id: string
  driverId: string
  vehicleId: string
  date: string
  type: 'Incident' | 'Disciplinary' | 'Safety Commendation'
  severity: 'Low' | 'Medium' | 'High'
  summary: string
  actionTaken: string
  attachmentId?: string
}

export interface Driver {
  id: string
  staffNumber: string
  fullName: string
  phone: string
  email: string
  branch: string
  residentialAddress: string
  emergencyContactName: string
  emergencyContactPhone: string
  employmentStatus: 'Active' | 'On Leave' | 'Suspended' | 'Terminated'
  employmentDate: string
  assignedVehicleId: string | null
  assignedRouteCode: string | null
  punctualityPct: number
  attendancePct: number
  tripsCompletedMonth: number
  safetyScore: number
}

export type GuardianAccountStatus =
  | 'Pending'
  | 'Invitation Sent'
  | 'OTP Verified'
  | 'Active'
  | 'Suspended'
  | 'Revoked'

export type GuardianRelationship =
  | 'Father'
  | 'Mother'
  | 'Guardian'
  | 'Aunt'
  | 'Uncle'
  | 'Grandparent'
  | 'Authorized Pickup'

export type GuardianAccessLevel =
  | 'Full parent access'
  | 'Limited guardian'
  | 'Pickup-only'
  | 'Emergency-only'

export interface GuardianPermissions {
  canViewLiveBus: boolean
  canViewAttendanceHistory: boolean
  canReceiveBoardingDropoffAlerts: boolean
  canReceiveTripArrivalNotifications: boolean
  canReceiveSchoolNotices: boolean
  canAuthorizedPickup: boolean
  canUpdateOwnContactDetails: boolean
  canManageAdditionalContacts: boolean
}

export interface Guardian {
  id: string
  accountCode: string
  fullName: string
  phone: string
  email: string
  address: string
  preferredLanguage: 'English' | 'Kiswahili'
  notificationChannels: ('SMS' | 'WhatsApp' | 'Email' | 'Push')[]
  accountStatus: GuardianAccountStatus
  emergencyContact: boolean
  createdAt: string
  lastActiveAt?: string
  notifyBeforeBusArrivalMin?: number
}

export interface GuardianStudentLink {
  id: string
  guardianId: string
  studentId: string
  relationship: GuardianRelationship
  accessLevel: GuardianAccessLevel
  isPrimaryContact: boolean
  emergencyContact: boolean
  approvalStatus: 'Approved' | 'Pending School Approval' | 'Revoked'
  permissions: GuardianPermissions
  createdAt: string
}

export interface ParentInvitation {
  id: string
  guardianId: string
  studentIds: string[]
  recipientPhone: string
  recipientEmail: string
  token: string
  otpCode: string
  channel: 'SMS' | 'WhatsApp' | 'Email'
  status: GuardianAccountStatus
  sentAt: string
  expiresAt: string
  verifiedAt?: string
  activatedAt?: string
}

export interface PickupAuthorization {
  id: string
  studentId: string
  personName: string
  relationship: string
  phone: string
  nationalIdOrBadge: string
  verificationCode: string
  validUntil?: string
  requestedByGuardianId?: string
  approvalStatus: 'Approved' | 'Pending School Approval' | 'Revoked'
  createdAt: string
}

export interface PickupHandoverRecord {
  id: string
  studentId: string
  authorizationId?: string
  collectedByName: string
  relationship: string
  verificationMethod: 'Pickup PIN / Code' | 'ID Check & Guardian Approval' | 'School Office Sign-off'
  verifiedByStaff: string
  timestamp: string
  date: string
  notes?: string
}

export interface StudentTransportAssignment {
  id: string
  studentId: string
  routeCode: string
  pickupStop: string
  dropoffStop: string
  vehicleId: string
  driverId: string
  attendantName: string
  direction: 'Morning' | 'Afternoon' | 'Both'
  scheduleDays: string[]
  effectiveStartDate: string
  active: boolean
  updatedAt: string
  updatedBy: string
}

export interface ParentChangeRequest {
  id: string
  guardianId: string
  studentId: string
  type: 'Stop / pickup change' | 'Add authorized pickup person' | 'Update guardian contact'
  summary: string
  requestedDetails: string
  status: 'Pending School Approval' | 'Approved' | 'Rejected'
  createdAt: string
  reviewedBy?: string
}

export interface Student {
  id: string
  admissionNumber: string
  fullName: string
  dateOfBirth?: string
  gender?: 'Male' | 'Female' | 'Prefer not to say'
  photoName?: string
  photoDataUrl?: string
  className: string
  academicYear: string
  branch: string
  requiresTransport?: boolean
  routeCode: string
  assignedStop: string
  pickupStop?: string
  dropoffStop?: string
  serviceDirection?: 'Morning' | 'Afternoon' | 'Both'
  scheduleDays?: string[]
  transportStartDate?: string
  qrCodeToken?: string
  assignedVehicleId: string
  parentId: string
  guardianName: string
  guardianPhone: string
  guardianEmail: string
  relationship: string
  notificationChannels: ('SMS' | 'WhatsApp' | 'Email' | 'Push')[]
  status: 'Active' | 'Draft' | 'Pending' | 'Inactive'
}

export type TransportEventType =
  | 'Morning boarding'
  | 'Arrival at school'
  | 'Afternoon boarding'
  | 'Arrival at home stop'

export type VerificationMethod = 'QR scan' | 'Manual list' | 'System missing check'

export interface Trip {
  id: string
  name: string
  routeCode: string
  direction: 'Morning pickup' | 'Afternoon return'
  date: string
  vehicleId: string
  driverId: string
  attendantName: string
  scheduledDeparture: string
  actualStart?: string
  actualArrival?: string
  status: 'Scheduled' | 'In Progress' | 'Completed' | 'Cancelled'
  expectedStudents: number
  distanceKm: number
}

export interface TripAttendanceEvent {
  id: string
  studentId: string
  tripId: string
  vehicleId: string
  driverId: string
  eventType: TransportEventType
  eventDate: string
  timestamp: string
  method: VerificationMethod
  recorderId: string
  recorderName: string
  manualReason?: string
  gpsAvailable: boolean
  gpsCoords?: string
  deviceId: string
  syncStatus: 'Synced' | 'Queued offline'
  sessionClosed: boolean
  evidenceState: 'Verified' | 'Manual entry' | 'Missing evidence'
}

export interface TripAttendanceCorrection {
  id: string
  originalEventId: string
  studentId: string
  tripId: string
  eventType: TransportEventType
  previousState: string
  correctedState: string
  correctedTime: string
  reason: string
  approvedBy: string
  approvedRole: string
  createdAt: string
}

export type NotificationChannel = 'In-app' | 'Push' | 'SMS' | 'Email' | 'WhatsApp'

export interface NotificationRule {
  id: string
  audience: 'School Management' | 'Parents'
  eventKey: string
  eventTitle: string
  description: string
  recipients: string[]
  leadTimeDays?: number
  channels: NotificationChannel[]
  enabled: boolean
  parentVisible: boolean
}

export interface NotificationLog {
  id: string
  ruleId: string
  audience: 'School Management' | 'Parents'
  recipientName: string
  recipientContact: string
  eventTitle: string
  message: string
  channel: NotificationChannel
  sentAt: string
  deliveryStatus: 'Delivered' | 'Queued' | 'Failed'
  retryCount: number
  acknowledged: boolean
  acknowledgedAt?: string
  attachmentId?: string
  relatedEntity?: { type: AttachmentEntityType; id: string }
}

export interface DocumentAttachment {
  id: string
  entityType: AttachmentEntityType
  entityId: string
  entityLabel: string
  title: string
  category: string
  fileName: string
  fileFormat: 'PDF' | 'JPG' | 'JPEG' | 'PNG' | 'DOCX' | 'XLSX'
  fileSizeKb: number
  mimeType?: string
  dataUrl?: string
  referenceNumber: string
  issueDate: string
  expiryDate?: string
  uploadedBy: string
  uploadedAt: string
  verificationStatus: DocumentVerificationStatus
  verifiedBy?: string
  verifiedAt?: string
  version: number
  supersededById?: string
  notes?: string
}

export interface AuditLog {
  id: string
  timestamp: string
  actorName: string
  actorRole: string
  module: string
  action: string
  entityType: string
  entityId: string
  details: string
}

export interface VehicleInspection {
  id: string
  vehicleId: string
  driverId: string
  inspectorName: string
  date: string
  time: string
  odometerKm: number
  passedItems: number
  totalItems: number
  result: 'Good' | 'Defect' | 'Restricted'
  defectNotes?: string
}

export interface RepairJob {
  id: string
  jobCode: string
  vehicleId: string
  issue: string
  priority: 'Low' | 'Normal' | 'High' | 'Critical'
  workshop: string
  supplierId?: string
  estimatedCostTzs: number
  actualCostTzs: number
  reportedAt: string
  status: 'Reported' | 'Approved' | 'In progress' | 'Done' | 'Cleared'
  attachmentId?: string
}

export type SupplierCategory =
  | 'Spare parts'
  | 'Fuel & lubricants'
  | 'Workshop & repairs'
  | 'Tyres & batteries'
  | 'Insurance & licensing'
  | 'General supplies'

export type SupplierPaymentTerms =
  | 'Cash on delivery'
  | 'Net 15'
  | 'Net 30'
  | 'Mobile money'
  | 'Bank transfer'

export interface Supplier {
  id: string
  supplierCode: string
  name: string
  category: SupplierCategory
  contactPerson: string
  phone: string
  email: string
  tinNumber: string
  vrnNumber?: string
  address: string
  city: string
  paymentTerms: SupplierPaymentTerms
  bankOrMpesaDetails?: string
  status: 'Active' | 'Preferred' | 'Suspended'
  notes?: string
}

export interface InventoryPart {
  id: string
  code: string
  name: string
  category: string
  stock: number
  minimum: number
  unit: string
  unitCostTzs: number
  supplierId?: string
  supplierName?: string
}

export interface StaffMember {
  id: string
  staffNumber: string
  fullName: string
  email: string
  phone: string
  department: string
  role: UserRole
  branch: string
  status: 'Active' | 'On leave' | 'Suspended' | 'Invited' | 'Former staff'
  linkedDriverId?: string
}

export type ClassAttendanceStatus = 'Present' | 'Absent' | 'Late' | 'Excused' | 'Sick'

export interface ClassRegisterSession {
  id: string
  classCode: string
  className: string
  branch: string
  teacherName: string
  date: string
  sessionLabel: string
  closeTime: string
  submitted: boolean
  submittedAt?: string
  submittedBy?: string
  studentIds: string[]
  entries: Record<string, ClassAttendanceStatus | null>
  notes?: Record<string, string>
}

export interface ClassRegisterCorrection {
  id: string
  sessionId: string
  className: string
  studentId: string
  studentName: string
  previousStatus: string
  requestedStatus: ClassAttendanceStatus
  reason: string
  requestedBy: string
  status: 'Pending approval' | 'Approved' | 'Rejected'
  createdAt: string
}

export type SaasPlan = 'Starter' | 'Growth' | 'Multi-Campus Network'

export type TenantStatus = 'Active' | 'Trial' | 'Suspended'

export interface SchoolTenant {
  id: string
  code: string
  name: string
  city: string
  country: string
  plan: SaasPlan
  status?: TenantStatus
  campuses: string[]
  seedMode: 'sample' | 'clean'
  createdAt: string
  ownerUserId: string
  contactEmail: string
  contactPhone?: string
  maxBuses?: number
  maxStudents?: number
  trialEndsAt?: string
  notes?: string
}

export interface SaasUser {
  id: string
  fullName: string
  email: string
  password: string
  role: UserRole
  isSuperAdmin?: boolean
  schoolIds: string[]
  createdAt: string
}

export interface SaasSession {
  userId: string
  activeSchoolId: string
  signedInAt: string
  activeMode?: 'app' | 'super-admin'
}

export type PlatformAuditAction =
  | 'TENANT_PROVISIONED'
  | 'TENANT_UPDATED'
  | 'TENANT_STATUS_CHANGED'
  | 'TENANT_PLAN_CHANGED'
  | 'TENANT_CAMPUSES_UPDATED'
  | 'TENANT_WORKSPACE_RESET'
  | 'TENANT_ENTERED'
  | 'TENANT_DELETED'
  | 'USER_CREATED'
  | 'USER_UPDATED'
  | 'USER_REMOVED'

export interface PlatformAuditEvent {
  id: string
  timestamp: string
  actorName: string
  actorEmail: string
  action: PlatformAuditAction
  targetId: string
  targetLabel: string
  details: string
}

export interface TenantOperationalMetrics {
  schoolId: string
  vehicleCount: number
  activeTripsCount: number
  studentCount: number
  driverCount: number
  staffCount: number
  routeCount: number
  gpsConnectedCount: number
  restrictedBusesCount: number
  openRepairsCount: number
  storageSource: 'persisted' | 'seed'
}

