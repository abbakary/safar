'use client'

import { useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft, ArrowRight, Bus, Check, CheckCircle2, FileSpreadsheet,
  GraduationCap, Plus, QrCode, ShieldCheck, Trash2, Upload, UserCheck, Users,
} from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import {
  FULL_PARENT_PERMISSIONS,
  LIMITED_GUARDIAN_PERMISSIONS,
  PICKUP_ONLY_PERMISSIONS,
  TODAY_ISO,
} from '@/lib/school-ops/seed-data'
import { type BulkStudentImportRow, type WizardGuardianInput, useSchoolOps } from '@/lib/school-ops/store'
import type {
  GuardianAccessLevel,
  GuardianPermissions,
  GuardianRelationship,
  Student,
} from '@/lib/school-ops/types'
import {
  StudentQrPassCard,
  resizeStudentPhotoToDataUrl,
} from '@/components/school-ops/student-qr-card'
import { cn } from '@/lib/utils'

const ALL_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']

const PERMISSION_LABELS: Array<{ key: keyof GuardianPermissions; label: string }> = [
  { key: 'canViewLiveBus', label: 'View live bus location' },
  { key: 'canViewAttendanceHistory', label: 'View boarding & arrival history' },
  { key: 'canReceiveBoardingDropoffAlerts', label: 'Receive boarding & drop-off alerts' },
  { key: 'canReceiveTripArrivalNotifications', label: 'Receive trip start & arrival alerts' },
  { key: 'canReceiveSchoolNotices', label: 'Receive school transport notices' },
  { key: 'canAuthorizedPickup', label: 'Authorized pickup person' },
  { key: 'canUpdateOwnContactDetails', label: 'Update own contact details' },
  { key: 'canManageAdditionalContacts', label: 'Request pickup contacts (school approval)' },
]

function presetPermissionsForTier(tier: GuardianAccessLevel): GuardianPermissions {
  if (tier === 'Full parent access') return { ...FULL_PARENT_PERMISSIONS }
  if (tier === 'Limited guardian') return { ...LIMITED_GUARDIAN_PERMISSIONS }
  if (tier === 'Pickup-only') return { ...PICKUP_ONLY_PERMISSIONS }
  return {
    canViewLiveBus: false,
    canViewAttendanceHistory: false,
    canReceiveBoardingDropoffAlerts: false,
    canReceiveTripArrivalNotifications: false,
    canReceiveSchoolNotices: true,
    canAuthorizedPickup: false,
    canUpdateOwnContactDetails: false,
    canManageAdditionalContacts: false,
  }
}

function emptyGuardian(isPrimary = false): WizardGuardianInput {
  return {
    fullName: '',
    relationship: isPrimary ? 'Father' : 'Mother',
    phone: '',
    email: '',
    address: '',
    preferredLanguage: 'English',
    notificationChannels: ['SMS', 'Push'],
    isPrimaryContact: isPrimary,
    emergencyContact: isPrimary,
    accessLevel: isPrimary ? 'Full parent access' : 'Limited guardian',
    permissions: presetPermissionsForTier(isPrimary ? 'Full parent access' : 'Limited guardian'),
  }
}

interface StudentRegistrationWizardProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  editStudent?: Student | null
  onStudentCreated?: (student: Student) => void
}

export function StudentRegistrationWizard({
  open,
  onOpenChange,
  editStudent,
  onStudentCreated,
}: StudentRegistrationWizardProps) {
  const {
    students,
    routes,
    vehicles,
    activeBranch,
    schoolCampuses,
    findExistingGuardian,
    getGuardiansForStudent,
    registerStudentWithOnboarding,
  } = useSchoolOps()

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1)

  // Step 1
  const [admissionNumber, setAdmissionNumber] = useState('')
  const [fullName, setFullName] = useState('')
  const [dateOfBirth, setDateOfBirth] = useState('2016-06-15')
  const [gender, setGender] = useState<'Male' | 'Female' | 'Prefer not to say'>('Female')
  const [photoName, setPhotoName] = useState('')
  const [photoDataUrl, setPhotoDataUrl] = useState<string>('')
  const [className, setClassName] = useState('Standard 4A')
  const [academicYear, setAcademicYear] = useState('2026')
  const [branch, setBranch] = useState(schoolCampuses[0] ?? 'Main Campus')
  const [status, setStatus] = useState<Student['status']>('Active')

  // Step 2
  const [guardians, setGuardians] = useState<WizardGuardianInput[]>([emptyGuardian(true)])

  // Step 3
  const [requiresTransport, setRequiresTransport] = useState(true)
  const [routeCode, setRouteCode] = useState(routes[0]?.code ?? 'R-04')
  const [pickupStop, setPickupStop] = useState(routes[0]?.stops[0]?.name ?? 'Mbezi Mwisho')
  const [dropoffStop, setDropoffStop] = useState(routes[0]?.stops[0]?.name ?? 'Mbezi Mwisho')
  const [serviceDirection, setServiceDirection] = useState<'Morning' | 'Afternoon' | 'Both'>('Both')
  const [scheduleDays, setScheduleDays] = useState<string[]>(ALL_DAYS)
  const [transportStartDate, setTransportStartDate] = useState(TODAY_ISO)
  const [assignedVehicleId, setAssignedVehicleId] = useState(vehicles[0]?.id ?? 'veh-001')

  useEffect(() => {
    if (!open) return
    setStep(1)
    if (editStudent) {
      setAdmissionNumber(editStudent.admissionNumber)
      setFullName(editStudent.fullName)
      setDateOfBirth(editStudent.dateOfBirth ?? '2016-06-15')
      setGender(editStudent.gender ?? 'Female')
      setPhotoName(editStudent.photoName ?? '')
      setPhotoDataUrl(editStudent.photoDataUrl ?? '')
      setClassName(editStudent.className)
      setAcademicYear(editStudent.academicYear)
      setBranch(editStudent.branch)
      setStatus(editStudent.status)
      const linked = getGuardiansForStudent(editStudent.id)
      if (linked.length > 0) {
        setGuardians(
          linked.map(({ guardian, link }) => ({
            fullName: guardian.fullName,
            relationship: link.relationship,
            phone: guardian.phone,
            email: guardian.email,
            address: guardian.address,
            preferredLanguage: guardian.preferredLanguage,
            notificationChannels: guardian.notificationChannels,
            isPrimaryContact: link.isPrimaryContact,
            emergencyContact: link.emergencyContact,
            accessLevel: link.accessLevel,
            permissions: { ...link.permissions },
          })),
        )
      } else {
        setGuardians([
          {
            ...emptyGuardian(true),
            fullName: editStudent.guardianName,
            phone: editStudent.guardianPhone,
            email: editStudent.guardianEmail,
            notificationChannels: editStudent.notificationChannels,
          },
        ])
      }
      setRequiresTransport(editStudent.requiresTransport !== false)
      setRouteCode(editStudent.routeCode === 'NO-BUS' ? (routes[0]?.code ?? 'R-04') : editStudent.routeCode)
      setPickupStop(editStudent.pickupStop ?? editStudent.assignedStop)
      setDropoffStop(editStudent.dropoffStop ?? editStudent.assignedStop)
      setServiceDirection(editStudent.serviceDirection ?? 'Both')
      setScheduleDays(editStudent.scheduleDays?.length ? editStudent.scheduleDays : ALL_DAYS)
      setTransportStartDate(editStudent.transportStartDate ?? TODAY_ISO)
      setAssignedVehicleId(editStudent.assignedVehicleId || (vehicles[0]?.id ?? ''))
    } else {
      const nextNum = 315 + students.length
      setAdmissionNumber(`GD-2026-0${nextNum}`)
      setFullName('')
      setDateOfBirth('2016-06-15')
      setGender('Female')
      setPhotoName('')
      setPhotoDataUrl('')
      setClassName('Standard 4A')
      setAcademicYear('2026')
      setBranch(activeBranch === 'All campuses' ? 'Main Campus' : activeBranch)
      setStatus('Active')
      setGuardians([emptyGuardian(true)])
      const firstRoute = routes[0]
      setRequiresTransport(true)
      setRouteCode(firstRoute?.code ?? 'R-04')
      setPickupStop(firstRoute?.stops[0]?.name ?? 'Mbezi Mwisho')
      setDropoffStop(firstRoute?.stops[0]?.name ?? 'Mbezi Mwisho')
      setServiceDirection('Both')
      setScheduleDays(ALL_DAYS)
      setTransportStartDate(TODAY_ISO)
      setAssignedVehicleId(vehicles.find((v) => v.assignedRouteCode === firstRoute?.code)?.id ?? vehicles[0]?.id ?? '')
    }
  }, [open, editStudent])

  const selectedRoute = useMemo(
    () => routes.find((r) => r.code === routeCode) ?? routes[0],
    [routes, routeCode],
  )
  const stopOptions = useMemo(
    () => selectedRoute?.stops.filter((s) => s.name !== 'Mwangaza Academy') ?? [],
    [selectedRoute],
  )

  const handleRouteChange = (nextCode: string) => {
    setRouteCode(nextCode)
    const r = routes.find((x) => x.code === nextCode)
    const firstStop = r?.stops[0]?.name ?? ''
    setPickupStop(firstStop)
    setDropoffStop(firstStop)
    const matchedVeh = vehicles.find((v) => v.assignedRouteCode === nextCode)
    if (matchedVeh) setAssignedVehicleId(matchedVeh.id)
  }

  const updateGuardian = (idx: number, patch: Partial<WizardGuardianInput>) => {
    setGuardians((prev) => prev.map((g, i) => (i === idx ? { ...g, ...patch } : g)))
  }

  const toggleDay = (day: string) => {
    setScheduleDays((prev) => (prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]))
  }

  const validateStep = (current: number): boolean => {
    if (current === 1) {
      if (!fullName.trim() || !admissionNumber.trim() || !className.trim()) {
        toast.error('Please enter Student Full Name, Admission Number, and Class / Grade.')
        return false
      }
      const duplicateAdm = students.find(
        (s) => s.id !== editStudent?.id && s.admissionNumber.trim().toLowerCase() === admissionNumber.trim().toLowerCase(),
      )
      if (duplicateAdm) {
        toast.error(`Admission number ${admissionNumber} already belongs to ${duplicateAdm.fullName}.`)
        return false
      }
    }
    if (current === 2) {
      if (guardians.length === 0 || !guardians[0].fullName.trim() || !guardians[0].phone.trim()) {
        toast.error('Please enter at least one Guardian Name and Mobile Phone Number.')
        return false
      }
    }
    return true
  }

  const submitOnboarding = (saveAsDraft = false) => {
    if (!saveAsDraft && (!validateStep(1) || !validateStep(2))) return
    if (!fullName.trim()) {
      toast.error('Enter at least the student full name before saving.')
      return
    }
    const res = registerStudentWithOnboarding({
      existingStudentId: editStudent?.id,
      saveAsDraft,
      student: {
        admissionNumber: admissionNumber.trim() || `GD-DRAFT-${Date.now().toString().slice(-4)}`,
        fullName: fullName.trim(),
        dateOfBirth,
        gender,
        photoName: photoName || undefined,
        photoDataUrl: photoDataUrl || undefined,
        className: className.trim() || 'Standard 4A',
        academicYear,
        branch,
        status: saveAsDraft ? 'Draft' : status,
      },
      guardians,
      transport: {
        requiresTransport,
        routeCode,
        pickupStop,
        dropoffStop,
        serviceDirection,
        scheduleDays,
        transportStartDate,
        assignedVehicleId,
      },
    })
    onOpenChange(false)
    if (saveAsDraft) {
      toast.success(`Saved ${res.student.fullName} as a Draft registration.`)
    } else {
      toast.success(
        `${res.student.fullName} activated · ${res.linkedGuardiansCount} guardian(s) linked · QR Bus Pass ready.`,
      )
      if (!editStudent && onStudentCreated) {
        onStudentCreated(res.student)
      }
    }
  }

  const cleanAdmPreview = admissionNumber.replace(/[^A-Z0-9]/gi, '').toUpperCase().slice(-8)
  const qrTokenPreview = editStudent?.qrCodeToken || `GD-PASS-${cleanAdmPreview || 'NEW'}`
  const selectedBus = vehicles.find((v) => v.id === assignedVehicleId)
  const previewStudent: Student = {
    id: editStudent?.id ?? 'preview-stu',
    admissionNumber: admissionNumber.trim() || 'GD-2026-NEW',
    fullName: fullName.trim() || 'New Student',
    dateOfBirth,
    gender,
    photoName: photoName || undefined,
    photoDataUrl: photoDataUrl || undefined,
    className: className.trim() || 'Standard 4A',
    academicYear,
    branch,
    requiresTransport,
    routeCode: requiresTransport ? routeCode : 'NO-BUS',
    assignedStop: requiresTransport ? pickupStop : 'Campus Drop-off Only',
    pickupStop: requiresTransport ? pickupStop : undefined,
    dropoffStop: requiresTransport ? dropoffStop : undefined,
    serviceDirection,
    scheduleDays,
    transportStartDate,
    qrCodeToken: qrTokenPreview,
    assignedVehicleId: requiresTransport ? (selectedBus?.id ?? '') : '',
    parentId: editStudent?.parentId ?? 'preview-par',
    guardianName: guardians[0]?.fullName || 'Primary Guardian',
    guardianPhone: guardians[0]?.phone || '+255 7XX XXX XXX',
    guardianEmail: guardians[0]?.email || '',
    relationship: guardians[0]?.relationship || 'Parent',
    notificationChannels: guardians[0]?.notificationChannels ?? ['SMS'],
    status,
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="action-dialog max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <DialogTitle>
                {editStudent ? `Edit student · ${editStudent.fullName}` : 'Student registration & parent onboarding'}
              </DialogTitle>
              <DialogDescription>
                Step {step} of 4 — Register once, link multiple guardians without duplicates, assign route/stops, and activate parent portal access.
              </DialogDescription>
            </div>
            <Badge variant="outline" className="border-[#cbe0d5] bg-[#f2f8f5] text-[11.5px] text-[#176f5f]">
              Step {step} / 4
            </Badge>
          </div>
        </DialogHeader>

        {/* Step Indicator */}
        <div className="grid grid-cols-4 gap-1.5 rounded-xl border border-[#e6ece8] bg-[#f7faf8] p-1.5">
          {[
            { num: 1 as const, label: '1. Student Info' },
            { num: 2 as const, label: '2. Guardians & Access' },
            { num: 3 as const, label: '3. Transport Setup' },
            { num: 4 as const, label: '4. Review & Activate' },
          ].map((item) => (
            <button
              key={item.num}
              type="button"
              onClick={() => {
                if (item.num < step || validateStep(step)) setStep(item.num)
              }}
              className={cn(
                'rounded-lg px-2 py-2 text-left text-[12px] font-semibold transition',
                step === item.num
                  ? 'bg-white text-[#176f5f] shadow-xs ring-1 ring-[#d3e5db]'
                  : item.num < step
                    ? 'bg-[#e8f3ee] text-[#176f5f]'
                    : 'text-[#76857f] hover:bg-white/60',
              )}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* STEP 1 */}
        {step === 1 && (
          <div className="dialog-fields">
            <div className="record-form-field">
              <label>Admission / Student ID <span>*</span></label>
              <Input value={admissionNumber} onChange={(e) => setAdmissionNumber(e.target.value)} placeholder="GD-2026-0324" />
            </div>
            <div className="record-form-field">
              <label>Student full name <span>*</span></label>
              <Input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="e.g. Halima Bakari" />
            </div>
            <div className="record-form-field">
              <label>Date of birth</label>
              <Input type="date" value={dateOfBirth} onChange={(e) => setDateOfBirth(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Gender</label>
              <Select value={gender} onValueChange={(v) => setGender((v ?? 'Female') as typeof gender)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Female">Female</SelectItem>
                  <SelectItem value="Male">Male</SelectItem>
                  <SelectItem value="Prefer not to say">Prefer not to say</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="record-form-field">
              <label>Class / grade <span>*</span></label>
              <Input value={className} onChange={(e) => setClassName(e.target.value)} placeholder="Standard 4A" />
            </div>
            <div className="record-form-field">
              <label>Academic year</label>
              <Input value={academicYear} onChange={(e) => setAcademicYear(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>School campus / branch</label>
              <Select value={branch} onValueChange={(v) => setBranch(v ?? (schoolCampuses[0] ?? 'Main Campus'))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {schoolCampuses.map((c) => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="record-form-field">
              <label>Student status</label>
              <Select value={status} onValueChange={(v) => setStatus((v ?? 'Active') as Student['status'])}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Active">Active</SelectItem>
                  <SelectItem value="Pending">Pending</SelectItem>
                  <SelectItem value="Inactive">Inactive</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="record-form-field record-form-field-wide">
              <label>Student profile photo (appears directly on the printable QR pass card &amp; attendant scanner)</label>
              <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#e6ece8] bg-[#f8faf8] p-2.5">
                {photoDataUrl ? (
                  <img
                    src={photoDataUrl}
                    alt={fullName || 'Student photo'}
                    className="h-14 w-12 shrink-0 rounded-lg border border-[#cbe0d5] object-cover"
                  />
                ) : (
                  <div className="grid h-14 w-12 shrink-0 place-items-center rounded-lg border border-dashed border-[#c2d4ca] bg-white text-[12px] font-bold text-[#76857f]">
                    ID
                  </div>
                )}
                <div className="min-w-0 flex-1 space-y-1">
                  <Input
                    type="file"
                    accept="image/*"
                    className="bg-white"
                    onChange={async (e) => {
                      const file = e.target.files?.[0]
                      if (!file) return
                      try {
                        const resized = await resizeStudentPhotoToDataUrl(file)
                        setPhotoName(resized.photoName)
                        setPhotoDataUrl(resized.photoDataUrl)
                      } catch {
                        toast.error('Could not load selected image file.')
                      }
                    }}
                  />
                  {photoName && (
                    <div className="flex items-center gap-2 text-[11.5px] text-[#176f5f]">
                      <Badge variant="secondary" className="text-[11.5px]">{photoName}</Badge>
                      <button
                        type="button"
                        className="text-[#bd5c4d] hover:underline"
                        onClick={() => {
                          setPhotoName('')
                          setPhotoDataUrl('')
                        }}
                      >
                        Remove photo
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* STEP 2 */}
        {step === 2 && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e6ece8] bg-[#f7faf8] px-3.5 py-2.5 text-[12px] text-[#52645e]">
              <span>
                Add Father, Mother, Legal Guardian, or Authorized Pickup contacts. Matching phone numbers or emails automatically link to existing Parent Portal accounts.
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 bg-white text-[12px]"
                onClick={() => setGuardians((prev) => [...prev, emptyGuardian(false)])}
              >
                <Plus className="mr-1 h-3 w-3" /> Add guardian / contact
              </Button>
            </div>

            {guardians.map((g, idx) => {
              const matched = findExistingGuardian(g.phone, g.email)
              return (
                <div key={idx} className="space-y-3 rounded-xl border border-[#e6ece8] bg-white p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#eff3f0] pb-2">
                    <div className="flex items-center gap-2">
                      <Users className="h-4 w-4 text-[#176f5f]" />
                      <strong className="text-[14.5px] text-[#19332e]">
                        Contact #{idx + 1} · {g.relationship}
                      </strong>
                      {g.isPrimaryContact && (
                        <Badge className="bg-[#e8f3ee] text-[11.5px] text-[#176f5f]">Primary contact</Badge>
                      )}
                      {matched && (
                        <Badge variant="outline" className="border-[#b7d9c7] bg-[#f1f9f4] text-[11.5px] text-[#176f5f]">
                          <UserCheck className="mr-1 h-3 w-3" /> Linked to existing {matched.accountCode} ({matched.fullName})
                        </Badge>
                      )}
                    </div>
                    {guardians.length > 1 && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-7 text-[11.5px] text-[#bd5c4d]"
                        onClick={() => setGuardians((prev) => prev.filter((_, i) => i !== idx))}
                      >
                        <Trash2 className="mr-1 h-3 w-3" /> Remove
                      </Button>
                    )}
                  </div>

                  <div className="dialog-fields">
                    <div className="record-form-field">
                      <label>Guardian full name <span>*</span></label>
                      <Input
                        value={g.fullName}
                        onChange={(e) => updateGuardian(idx, { fullName: e.target.value })}
                        placeholder="e.g. Hassan Abdallah"
                      />
                    </div>
                    <div className="record-form-field">
                      <label>Relationship <span>*</span></label>
                      <Select
                        value={g.relationship}
                        onValueChange={(v) => updateGuardian(idx, { relationship: (v ?? 'Guardian') as GuardianRelationship })}
                      >
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {(['Father', 'Mother', 'Guardian', 'Aunt', 'Uncle', 'Grandparent', 'Authorized Pickup'] as GuardianRelationship[]).map((rel) => (
                            <SelectItem key={rel} value={rel}>{rel}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="record-form-field">
                      <label>Mobile phone number <span>*</span></label>
                      <Input
                        type="tel"
                        value={g.phone}
                        onChange={(e) => updateGuardian(idx, { phone: e.target.value })}
                        placeholder="+255 754 221 640"
                      />
                    </div>
                    <div className="record-form-field">
                      <label>Email address</label>
                      <Input
                        type="email"
                        value={g.email}
                        onChange={(e) => updateGuardian(idx, { email: e.target.value })}
                        placeholder="parent@example.com"
                      />
                    </div>
                    <div className="record-form-field">
                      <label>Home address / area</label>
                      <Input
                        value={g.address}
                        onChange={(e) => updateGuardian(idx, { address: e.target.value })}
                        placeholder="Mbezi Beach · Plot 112"
                      />
                    </div>
                    <div className="record-form-field">
                      <label>Preferred language</label>
                      <Select
                        value={g.preferredLanguage}
                        onValueChange={(v) => updateGuardian(idx, { preferredLanguage: (v ?? 'English') as 'English' | 'Kiswahili' })}
                      >
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="English">English</SelectItem>
                          <SelectItem value="Kiswahili">Kiswahili</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="record-form-field">
                      <label>Portal access level</label>
                      <Select
                        value={g.accessLevel}
                        onValueChange={(v) => {
                          const tier = (v ?? 'Full parent access') as GuardianAccessLevel
                          updateGuardian(idx, { accessLevel: tier, permissions: presetPermissionsForTier(tier) })
                        }}
                      >
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Full parent access">Full parent access</SelectItem>
                          <SelectItem value="Limited guardian">Limited guardian</SelectItem>
                          <SelectItem value="Pickup-only">Pickup-only</SelectItem>
                          <SelectItem value="Emergency-only">Emergency-only</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="record-form-field">
                      <label>Primary &amp; emergency flags</label>
                      <div className="flex flex-wrap items-center gap-4 pt-1.5 text-[12px] text-[#31584e]">
                        <label className="flex cursor-pointer items-center gap-1.5 font-normal">
                          <Switch
                            checked={g.isPrimaryContact}
                            onCheckedChange={(val) =>
                              setGuardians((prev) =>
                                prev.map((item, i) => ({
                                  ...item,
                                  isPrimaryContact: i === idx ? val : val ? false : item.isPrimaryContact,
                                })),
                              )
                            }
                          />
                          Primary contact
                        </label>
                        <label className="flex cursor-pointer items-center gap-1.5 font-normal">
                          <Switch
                            checked={g.emergencyContact}
                            onCheckedChange={(val) => updateGuardian(idx, { emergencyContact: val })}
                          />
                          Emergency contact
                        </label>
                      </div>
                    </div>
                  </div>

                  {/* Granular 8-permission toggles */}
                  <div className="rounded-lg border border-[#edf2ee] bg-[#fafcfb] p-2.5">
                    <div className="mb-2 text-[11.5px] font-bold uppercase tracking-wider text-[#6c7b73]">
                      Guardian Portal &amp; Notification Permissions
                    </div>
                    <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                      {PERMISSION_LABELS.map((perm) => (
                        <label
                          key={perm.key}
                          className="flex cursor-pointer items-center justify-between gap-2 rounded-md bg-white px-2.5 py-1.5 text-[12px] text-[#31584e]"
                        >
                          <span>{perm.label}</span>
                          <Switch
                            checked={g.permissions[perm.key]}
                            onCheckedChange={(val) =>
                              updateGuardian(idx, { permissions: { ...g.permissions, [perm.key]: val } })
                            }
                          />
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {/* STEP 3 */}
        {step === 3 && (
          <div className="space-y-4">
            <div className="flex items-center justify-between rounded-xl border border-[#e6ece8] bg-[#f7faf8] px-4 py-3">
              <div>
                <strong className="text-[14.5px] text-[#19332e]">Requires school bus transport?</strong>
                <p className="text-[11.5px] text-[#76857f]">
                  Turn off for day scholars dropped off directly by parents; live bus tracking is only enabled for active transport riders.
                </p>
              </div>
              <Switch checked={requiresTransport} onCheckedChange={setRequiresTransport} />
            </div>

            {requiresTransport && (
              <div className="dialog-fields">
                <div className="record-form-field">
                  <label>Assigned route <span>*</span></label>
                  <Select value={routeCode} onValueChange={(v) => v && handleRouteChange(v)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {routes.map((r) => (
                        <SelectItem key={r.code} value={r.code}>
                          {r.code} · {r.name} ({r.distanceKm} km)
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="record-form-field">
                  <label>Assigned bus <span>*</span></label>
                  <Select value={assignedVehicleId} onValueChange={(v) => v && setAssignedVehicleId(v)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {vehicles.map((v) => (
                        <SelectItem key={v.id} value={v.id}>
                          {v.registrationNumber} ({v.fleetNumber} · {v.status})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="record-form-field">
                  <label>Morning pickup stop <span>*</span></label>
                  <Select value={pickupStop} onValueChange={(v) => v && setPickupStop(v)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {stopOptions.map((st) => (
                        <SelectItem key={st.name} value={st.name}>
                          {st.name} (ETA {st.etaMorning})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="record-form-field">
                  <label>Afternoon drop-off stop <span>*</span></label>
                  <Select value={dropoffStop} onValueChange={(v) => v && setDropoffStop(v)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {stopOptions.map((st) => (
                        <SelectItem key={st.name} value={st.name}>
                          {st.name} (ETA {st.etaAfternoon})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="record-form-field">
                  <label>Service direction</label>
                  <Select value={serviceDirection} onValueChange={(v) => setServiceDirection((v ?? 'Both') as typeof serviceDirection)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Both">Both Morning &amp; Afternoon</SelectItem>
                      <SelectItem value="Morning">Morning pickup only</SelectItem>
                      <SelectItem value="Afternoon">Afternoon drop-off only</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="record-form-field">
                  <label>Effective start date</label>
                  <Input type="date" value={transportStartDate} onChange={(e) => setTransportStartDate(e.target.value)} />
                </div>
                <div className="record-form-field record-form-field-wide">
                  <label>Active transport days</label>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {ALL_DAYS.map((d) => {
                      const active = scheduleDays.includes(d)
                      return (
                        <button
                          key={d}
                          type="button"
                          onClick={() => toggleDay(d)}
                          className={cn(
                            'rounded-lg border px-3 py-1.5 text-[12px] font-semibold transition',
                            active
                              ? 'border-[#176f5f] bg-[#e8f3ee] text-[#176f5f]'
                              : 'border-[#e6ece8] bg-white text-[#76857f]',
                          )}
                        >
                          {d}
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* STEP 4 */}
        {step === 4 && (
          <div className="space-y-3">
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2 text-[11.5px] font-bold uppercase tracking-wider text-[#6c7b73]">
                <span className="flex items-center gap-1.5">
                  <QrCode className="h-3.5 w-3.5 text-[#176f5f]" /> Auto-Generated Reusable QR Pass Card Preview
                </span>
                <span className="font-mono text-[#176f5f]">{qrTokenPreview}</span>
              </div>
              <StudentQrPassCard
                student={previewStudent}
                bus={selectedBus}
                route={selectedRoute}
                compact
              />
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="rounded-xl border border-[#e6ece8] bg-[#f8faf8] p-3.5 text-[12px]">
                <div className="mb-1.5 flex items-center gap-1.5 text-[11.5px] font-bold uppercase tracking-wider text-[#6c7b73]">
                  <GraduationCap className="h-3.5 w-3.5 text-[#176f5f]" /> Student Summary
                </div>
                <strong className="block text-[14.5px] text-[#19332e]">{fullName || 'Unnamed Student'}</strong>
                <div className="mt-1 space-y-0.5 text-[#52645e]">
                  <div>Admission No: <strong>{admissionNumber}</strong></div>
                  <div>Class &amp; Campus: <strong>{className} · {branch}</strong></div>
                  <div>DOB / Gender: <strong>{dateOfBirth} · {gender}</strong></div>
                  <div>Permanent Pass ID: <strong className="font-mono text-[#176f5f]">{qrTokenPreview}</strong></div>
                </div>
              </div>

              <div className="rounded-xl border border-[#e6ece8] bg-[#f8faf8] p-3.5 text-[12px]">
                <div className="mb-1.5 flex items-center gap-1.5 text-[11.5px] font-bold uppercase tracking-wider text-[#6c7b73]">
                  <Bus className="h-3.5 w-3.5 text-[#176f5f]" /> Transport Assignment Summary
                </div>
                {requiresTransport ? (
                  <div className="space-y-1 text-[#52645e]">
                    <div>Route: <strong className="text-[#19332e]">{routeCode} · {selectedRoute?.name}</strong></div>
                    <div>Assigned Bus: <strong className="text-[#19332e]">{selectedBus?.registrationNumber ?? '—'}</strong></div>
                    <div>Pickup Stop: <strong>{pickupStop}</strong></div>
                    <div>Drop-off Stop: <strong>{dropoffStop}</strong></div>
                    <div>Service: <strong>{serviceDirection}</strong> ({scheduleDays.join(', ')})</div>
                    <div>Starts: <strong>{transportStartDate}</strong></div>
                  </div>
                ) : (
                  <div className="text-[#76857f]">Day scholar — no school bus seat assigned.</div>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-[#d6e7dd] bg-[#f3f9f5] p-3.5 text-[12px] text-[#31584e]">
              <div className="mb-1.5 flex items-center gap-1.5 font-bold text-[#176f5f]">
                <ShieldCheck className="h-4 w-4" /> Automatic Parent Account Linking &amp; Secure Activation Preview
              </div>
              <div className="space-y-1.5">
                {guardians.map((g, i) => {
                  const existing = findExistingGuardian(g.phone, g.email)
                  return (
                    <div key={i} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white px-3 py-2">
                      <div>
                        <strong>{g.fullName || 'Contact'}</strong> ({g.relationship}) · {g.phone}
                        <span className="ml-2 text-[11.5px] text-[#76857f]">{g.accessLevel}</span>
                      </div>
                      {existing ? (
                        <Badge className="bg-[#e8f3ee] text-[11.5px] text-[#176f5f]">
                          Links to existing {existing.accountCode}
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="border-[#cbe0d5] text-[11.5px] text-[#176f5f]">
                          Creates Pending account + sends single-use OTP link (no plaintext password)
                        </Badge>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        )}

        <DialogFooter className="flex-wrap justify-between gap-2 pt-2">
          <div className="flex items-center gap-2">
            {step > 1 && (
              <Button type="button" variant="outline" onClick={() => setStep((s) => (s - 1) as 1 | 2 | 3 | 4)}>
                <ArrowLeft className="mr-1 h-3.5 w-3.5" /> Back
              </Button>
            )}
            <Button type="button" variant="ghost" onClick={() => submitOnboarding(true)}>
              Save Draft
            </Button>
          </div>
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            {step < 4 ? (
              <Button
                type="button"
                className="primary-action"
                onClick={() => {
                  if (validateStep(step)) setStep((s) => (s + 1) as 1 | 2 | 3 | 4)
                }}
              >
                Next step <ArrowRight className="ml-1 h-3.5 w-3.5" />
              </Button>
            ) : (
              <Button type="button" className="primary-action" onClick={() => submitOnboarding(false)}>
                <Check className="mr-1 h-3.5 w-3.5" />
                {editStudent ? 'Save student updates' : 'Confirm & activate student'}
              </Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

const SAMPLE_BULK_CSV = `admissionNumber,fullName,className,branch,routeCode,pickupStop,guardianName,relationship,guardianPhone,guardianEmail
GD-2026-0401,Zainab Kondo,Standard 3B,Main Campus,R-04,Mbezi Mwisho,Hassan Abdallah,Father,+255 754 221 640,hassan.abdallah@gmail.com
GD-2026-0402,Daniel Mbise,Standard 5A,Main Campus,R-02,Kimara Temboni,Rose Mbise,Mother,+255 718 902 441,rose.mbise@gmail.com
GD-2026-0403,Farida Juma,Standard 1A,Masaki Annex,R-03,Tegeta Nyuki,Juma Ally,Father,+255 764 115 890,juma.ally@gmail.com`

export function BulkStudentImportDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { bulkImportStudents } = useSchoolOps()
  const [csvText, setCsvText] = useState(SAMPLE_BULK_CSV)

  const parsedRows = useMemo<BulkStudentImportRow[]>(() => {
    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
    if (lines.length < 2) return []
    return lines.slice(1).map((line) => {
      const cols = line.split(',').map((c) => c.trim())
      return {
        admissionNumber: cols[0] ?? '',
        fullName: cols[1] ?? '',
        className: cols[2] ?? 'Standard 4A',
        branch: cols[3] ?? 'Main Campus',
        routeCode: cols[4] ?? 'R-04',
        pickupStop: cols[5] ?? 'Mbezi Mwisho',
        guardianName: cols[6] ?? 'Guardian',
        relationship: (cols[7] as GuardianRelationship) || 'Parent',
        guardianPhone: cols[8] ?? '',
        guardianEmail: cols[9] ?? '',
      }
    }).filter((r) => r.admissionNumber && r.fullName)
  }, [csvText])

  const handleImport = () => {
    if (parsedRows.length === 0) {
      toast.error('Paste valid CSV rows with headers before importing.')
      return
    }
    const res = bulkImportStudents(parsedRows)
    onOpenChange(false)
    toast.success(
      `Imported ${res.importedCount} student(s). Automatically linked existing families and queued ${res.invitationsQueued} new OTP invite(s).`,
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="action-dialog max-h-[88vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Bulk import students from CSV / Excel</DialogTitle>
          <DialogDescription>
            Upload or paste student + guardian records. Duplicate guardian phones/emails automatically share one parent account and receive a single-use activation link.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e6ece8] bg-[#f7faf8] px-3 py-2 text-[12px]">
            <span className="flex items-center gap-1.5 text-[#52645e]">
              <FileSpreadsheet className="h-4 w-4 text-[#176f5f]" /> Upload a `.csv` file or edit the preview batch below:
            </span>
            <Input
              type="file"
              accept=".csv,.txt"
              className="h-8 w-[220px] bg-white text-[12px]"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (!file) return
                file.text().then((txt) => setCsvText(txt))
              }}
            />
          </div>

          <textarea
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            rows={5}
            className="w-full rounded-xl border border-[#dce4df] bg-white p-3 font-mono text-[12px] text-[#19332e]"
          />

          <div className="rounded-xl border border-[#e6ece8] bg-white p-3">
            <div className="mb-2 flex items-center justify-between text-[12px] font-semibold text-[#19332e]">
              <span>Ready to import: {parsedRows.length} student(s)</span>
              <span className="text-[#176f5f]"><CheckCircle2 className="mr-1 inline h-3.5 w-3.5" /> Auto guardian deduplication enabled</span>
            </div>
            <div className="space-y-1 text-[12px]">
              {parsedRows.map((row, idx) => (
                <div key={idx} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#eff3f0] px-2.5 py-1.5">
                  <div>
                    <strong>{row.fullName}</strong> ({row.admissionNumber}) · {row.className}
                  </div>
                  <div className="text-[#76857f]">
                    {row.routeCode} ({row.pickupStop}) · {row.guardianName} ({row.guardianPhone})
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button className="primary-action" onClick={handleImport}>
            <Upload className="mr-1 h-3.5 w-3.5" /> Import {parsedRows.length} student(s)
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
