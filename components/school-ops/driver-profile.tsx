'use client'

import { useMemo, useState } from 'react'
import {
  AlertTriangle, ArrowLeft, Award, Bus, CheckCircle2, ClipboardCheck,
  Download, Edit3, Eye, FilePlus2, Phone, Plus, ShieldAlert, ShieldCheck, Trash2, UserCheck,
} from 'lucide-react'
import { toast } from 'sonner'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  DocumentPreviewDialog,
  readUploadedFile,
  triggerAttachmentDownload,
  type UploadedFilePayload,
} from '@/components/school-ops/document-preview'
import { daysUntil, useSchoolOps } from '@/lib/school-ops/store'
import type { DocumentAttachment, DriverQualification } from '@/lib/school-ops/types'
import { cn } from '@/lib/utils'

interface DriverModuleProps {
  selectedDriverId: string | null
  onSelectDriver: (id: string | null) => void
  onOpenBus: (vehicleId: string) => void
}

export function DriverModule({ selectedDriverId, onSelectDriver, onOpenBus }: DriverModuleProps) {
  const {
    drivers,
    vehicles,
    driverQualifications,
    activeBranch,
    getDriverEligibility,
    canCreateModule,
    canEditModule,
    canDeleteModule,
    addDriver,
    updateDriver,
    deleteDriver,
  } = useSchoolOps()

  const canCreateDriver = canCreateModule('Drivers')
  const canEditDriver = canEditModule('Drivers')
  const canDeleteDriver = canDeleteModule('Drivers')

  const [search, setSearch] = useState('')
  const [addOpen, setAddOpen] = useState(false)
  const [fullName, setFullName] = useState('')
  const [staffNumber, setStaffNumber] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [branch, setBranch] = useState('Main Campus')
  const [employmentDate, setEmploymentDate] = useState('2026-12-12')
  const [address, setAddress] = useState('')
  const [emergencyName, setEmergencyName] = useState('')
  const [emergencyPhone, setEmergencyPhone] = useState('')

  const [editDriverTarget, setEditDriverTarget] = useState<ReturnType<typeof useSchoolOps>['drivers'][number] | null>(null)
  const [deleteDriverTarget, setDeleteDriverTarget] = useState<ReturnType<typeof useSchoolOps>['drivers'][number] | null>(null)
  const [edName, setEdName] = useState('')
  const [edStaffNo, setEdStaffNo] = useState('')
  const [edPhone, setEdPhone] = useState('')
  const [edEmail, setEdEmail] = useState('')
  const [edBranch, setEdBranch] = useState('Main Campus')
  const [edStatus, setEdStatus] = useState<'Active' | 'On Leave' | 'Suspended' | 'Terminated'>('Active')
  const [edEmpDate, setEdEmpDate] = useState('')
  const [edAddress, setEdAddress] = useState('')
  const [edEmergName, setEdEmergName] = useState('')
  const [edEmergPhone, setEdEmergPhone] = useState('')

  const openEditDriver = (drv: ReturnType<typeof useSchoolOps>['drivers'][number]) => {
    setEditDriverTarget(drv)
    setEdName(drv.fullName)
    setEdStaffNo(drv.staffNumber)
    setEdPhone(drv.phone)
    setEdEmail(drv.email)
    setEdBranch(drv.branch)
    setEdStatus(drv.employmentStatus)
    setEdEmpDate(drv.employmentDate)
    setEdAddress(drv.residentialAddress)
    setEdEmergName(drv.emergencyContactName)
    setEdEmergPhone(drv.emergencyContactPhone)
  }

  const handleSaveEditDriver = () => {
    if (!editDriverTarget || !edName.trim() || !edStaffNo.trim()) {
      toast.error('Full name and staff number are required.')
      return
    }
    updateDriver(editDriverTarget.id, {
      fullName: edName.trim(),
      staffNumber: edStaffNo.trim().toUpperCase(),
      phone: edPhone.trim() || editDriverTarget.phone,
      email: edEmail.trim() || editDriverTarget.email,
      branch: edBranch || editDriverTarget.branch,
      employmentStatus: edStatus,
      employmentDate: edEmpDate || editDriverTarget.employmentDate,
      residentialAddress: edAddress.trim() || editDriverTarget.residentialAddress,
      emergencyContactName: edEmergName.trim() || editDriverTarget.emergencyContactName,
      emergencyContactPhone: edEmergPhone.trim() || editDriverTarget.emergencyContactPhone,
    })
    toast.success(`Updated driver ${edName.trim()}.`)
    setEditDriverTarget(null)
  }

  const filteredDrivers = useMemo(() => {
    return drivers.filter((d) => {
      if (activeBranch !== 'All campuses' && d.branch !== activeBranch) return false
      if (!search.trim()) return true
      const q = search.toLowerCase()
      return `${d.fullName} ${d.staffNumber} ${d.assignedRouteCode ?? ''}`.toLowerCase().includes(q)
    })
  }, [drivers, activeBranch, search])

  const selectedDriver = drivers.find((d) => d.id === selectedDriverId) ?? null

  if (selectedDriver) {
    return (
      <DriverProfileView
        key={selectedDriver.id}
        driver={selectedDriver}
        onBack={() => onSelectDriver(null)}
        onOpenBus={onOpenBus}
      />
    )
  }

  const handleAddDriver = () => {
    if (!fullName.trim() || !staffNumber.trim()) {
      toast.error('Enter full name and staff number.')
      return
    }
    addDriver({
      staffNumber: staffNumber.trim().toUpperCase(),
      fullName: fullName.trim(),
      phone: phone.trim() || '+255 7XX XXX XXX',
      email: email.trim() || `${fullName.trim().toLowerCase().replace(/\s+/g, '.')}@mwangaza.ac.tz`,
      branch: branch || (activeBranch === 'All campuses' ? 'Main Campus' : activeBranch),
      residentialAddress: address.trim() || 'Dar es Salaam',
      emergencyContactName: emergencyName.trim() || 'Emergency contact',
      emergencyContactPhone: emergencyPhone.trim() || '+255 7XX XXX XXX',
      employmentStatus: 'Active',
      employmentDate: employmentDate || '2026-12-12',
      assignedVehicleId: null,
      assignedRouteCode: null,
      punctualityPct: 100,
      attendancePct: 100,
      tripsCompletedMonth: 0,
      safetyScore: 100,
    })
    setAddOpen(false)
    setFullName('')
    setStaffNumber('')
    setPhone('')
    setEmail('')
    setAddress('')
    setEmergencyName('')
    setEmergencyPhone('')
    toast.success('Driver profile created. Upload and verify driving licence before assigning trips.')
  }

  const expiringCount = drivers.filter((d) => {
    const elig = getDriverEligibility(d.id)
    return elig.licenceStatus === 'Expiring soon' || elig.licenceStatus === 'Expired'
  }).length

  return (
    <div className="space-y-4">
      <div className="welcome-row module-welcome">
        <div>
          <div className="eyebrow"><span className="eyebrow-dot" />MWANGAZA ACADEMY · DRIVER MANAGEMENT</div>
          <h1>Drivers &amp; qualifications</h1>
          <p className="welcome-subtitle">
            Complete driver profiles, PSV licences, safety training, trip punctuality and bus assignments.
          </p>
        </div>
        <div className="welcome-actions">
          {canCreateDriver && (
            <Button className="primary-action" onClick={() => setAddOpen(true)}>
              <Plus data-icon="inline-start" /> Add driver
            </Button>
          )}
        </div>
      </div>

      <div className="module-summary-grid">
        <Card className="module-summary">
          <CardContent>
            <span className="summary-label">Total drivers</span>
            <strong>{filteredDrivers.length}</strong>
            <span className="summary-foot"><UserCheck /> {filteredDrivers.filter((d) => d.employmentStatus === 'Active').length} active on roster</span>
          </CardContent>
        </Card>
        <Card className="module-summary">
          <CardContent>
            <span className="summary-label">Licence alerts</span>
            <strong>{expiringCount}</strong>
            <span className="summary-foot warning-text"><ShieldAlert /> Expiring soon or expired</span>
          </CardContent>
        </Card>
        <Card className="module-summary">
          <CardContent>
            <span className="summary-label">Average safety score</span>
            <strong>{Math.round(filteredDrivers.reduce((s, d) => s + d.safetyScore, 0) / Math.max(1, filteredDrivers.length))}/100</strong>
            <span className="summary-foot"><Award /> Based on speed &amp; inspections</span>
          </CardContent>
        </Card>
      </div>

      <Card className="records-card">
        <CardHeader className="records-header">
          <div>
            <CardTitle>Driver directory</CardTitle>
            <p>Select a driver to view licence validity, assigned bus, speed alerts and inspection submissions.</p>
          </div>
          <Input
            aria-label="Search drivers"
            placeholder="Search driver name, ID or route…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-8 w-[220px] text-[12.5px]"
          />
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {filteredDrivers.map((drv) => {
            const bus = vehicles.find((v) => v.id === drv.assignedVehicleId)
            const elig = getDriverEligibility(drv.id)
            const licence = driverQualifications.find((q) => q.driverId === drv.id && q.type === 'Driving Licence')
            return (
              <div key={drv.id} className="flex flex-col justify-between gap-3 rounded-xl border border-[#e6ece8] bg-white p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Avatar className="h-10 w-10 border border-[#dce6e0] bg-[#e8f3ee] text-[#176f5f]">
                      <AvatarFallback className="text-[12.5px] font-bold">
                        {drv.fullName.split(' ').map((n) => n[0]).join('').slice(0, 2)}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <div className="flex items-center gap-2">
                        <strong className="text-[14.5px] text-[#19332e]">{drv.fullName}</strong>
                        <span className="rounded bg-[#f0f4f1] px-1.5 py-0.5 font-mono text-[11.5px] text-[#52645e]">{drv.staffNumber}</span>
                      </div>
                      <p className="text-[12px] text-[#76857f]">{drv.phone} · {drv.branch}</p>
                    </div>
                  </div>
                  <span className={cn('status-pill', elig.eligible ? 'status-positive' : 'status-negative')}>
                    <i />Licence: {elig.licenceStatus}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 rounded-lg bg-[#f7faf8] p-2.5 text-[12px]">
                  <div>
                    <span className="block text-[11px] text-[#89958f]">Assigned bus</span>
                    <strong>{bus ? `${bus.registrationNumber}` : 'Unassigned'}</strong>
                  </div>
                  <div>
                    <span className="block text-[11px] text-[#89958f]">Licence expiry</span>
                    <strong>{licence?.expiryDate ?? 'Missing'}</strong>
                  </div>
                  <div>
                    <span className="block text-[11px] text-[#89958f]">Punctuality / Safety</span>
                    <strong>{drv.punctualityPct}% · {drv.safetyScore}pts</strong>
                  </div>
                </div>

                {!elig.eligible && (
                  <div className="flex items-center gap-2 rounded-lg border border-[#efd7cf] bg-[#fdf4f1] px-2.5 py-1.5 text-[12px] text-[#9b4f3d]">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{elig.reasons[0]}</span>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11.5px] text-[#89958f]">Route {drv.assignedRouteCode ?? '—'} · {drv.tripsCompletedMonth} trips this month</span>
                  <div className="flex items-center gap-1.5">
                    {canEditDriver && (
                      <Button size="sm" variant="outline" className="h-7 px-2.5 text-[12px]" onClick={() => openEditDriver(drv)}>
                        <Edit3 className="mr-1 h-3 w-3" /> Edit
                      </Button>
                    )}
                    {canDeleteDriver && (
                      <Button size="sm" variant="outline" className="h-7 px-2.5 text-[12px] text-[#bd5c4d] hover:text-[#bd5c4d]" onClick={() => setDeleteDriverTarget(drv)}>
                        <Trash2 className="mr-1 h-3 w-3" /> Delete
                      </Button>
                    )}
                    <Button size="sm" className="primary-action h-7 px-3 text-[12px]" onClick={() => onSelectDriver(drv.id)}>
                      Open Driver Profile
                    </Button>
                  </div>
                </div>
              </div>
            )
          })}
        </CardContent>
      </Card>

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="action-dialog">
          <DialogHeader>
            <DialogTitle>Add driver profile</DialogTitle>
            <DialogDescription>Create a driver record linked to school employment and transport compliance.</DialogDescription>
          </DialogHeader>
          <div className="dialog-fields">
            <div className="record-form-field">
              <label>Full name <span>*</span></label>
              <Input placeholder="e.g. Musa Abdallah" value={fullName} onChange={(e) => setFullName(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Staff / employee number <span>*</span></label>
              <Input placeholder="DRV-006" value={staffNumber} onChange={(e) => setStaffNumber(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Phone</label>
              <Input placeholder="+255 7XX XXX XXX" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Work email</label>
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Campus / branch</label>
              <Select value={branch} onValueChange={(v) => setBranch(v ?? 'Main Campus')}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Main Campus">Main Campus</SelectItem>
                  <SelectItem value="Masaki Annex">Masaki Annex</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="record-form-field">
              <label>Employment date</label>
              <Input type="date" value={employmentDate} onChange={(e) => setEmploymentDate(e.target.value)} />
            </div>
            <div className="record-form-field record-form-field-wide">
              <label>Residential address</label>
              <Input value={address} onChange={(e) => setAddress(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Emergency contact name</label>
              <Input value={emergencyName} onChange={(e) => setEmergencyName(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Emergency contact phone</label>
              <Input value={emergencyPhone} onChange={(e) => setEmergencyPhone(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button className="primary-action" onClick={handleAddDriver}>Create driver</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Driver Dialog */}
      <Dialog open={Boolean(editDriverTarget)} onOpenChange={(o) => !o && setEditDriverTarget(null)}>
        <DialogContent className="action-dialog">
          <DialogHeader>
            <DialogTitle>Edit driver profile · {editDriverTarget?.fullName}</DialogTitle>
            <DialogDescription>Update contact details, employment status, campus and emergency contact.</DialogDescription>
          </DialogHeader>
          <div className="dialog-fields">
            <div className="record-form-field">
              <label>Full name <span>*</span></label>
              <Input value={edName} onChange={(e) => setEdName(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Staff / employee number <span>*</span></label>
              <Input value={edStaffNo} onChange={(e) => setEdStaffNo(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Phone</label>
              <Input value={edPhone} onChange={(e) => setEdPhone(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Work email</label>
              <Input type="email" value={edEmail} onChange={(e) => setEdEmail(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Employment status</label>
              <Select value={edStatus} onValueChange={(v) => setEdStatus((v ?? 'Active') as typeof edStatus)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Active">Active</SelectItem>
                  <SelectItem value="On Leave">On Leave</SelectItem>
                  <SelectItem value="Suspended">Suspended</SelectItem>
                  <SelectItem value="Terminated">Terminated</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="record-form-field">
              <label>Campus / branch</label>
              <Select value={edBranch} onValueChange={(v) => setEdBranch(v ?? 'Main Campus')}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Main Campus">Main Campus</SelectItem>
                  <SelectItem value="Masaki Annex">Masaki Annex</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="record-form-field">
              <label>Employment date</label>
              <Input type="date" value={edEmpDate} onChange={(e) => setEdEmpDate(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Residential address</label>
              <Input value={edAddress} onChange={(e) => setEdAddress(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Emergency contact name</label>
              <Input value={edEmergName} onChange={(e) => setEdEmergName(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Emergency contact phone</label>
              <Input value={edEmergPhone} onChange={(e) => setEdEmergPhone(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditDriverTarget(null)}>Cancel</Button>
            <Button className="primary-action" onClick={handleSaveEditDriver}>Save changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Driver Confirmation */}
      <Dialog open={Boolean(deleteDriverTarget)} onOpenChange={(o) => !o && setDeleteDriverTarget(null)}>
        <DialogContent className="action-dialog">
          <DialogHeader>
            <DialogTitle>Delete driver {deleteDriverTarget?.fullName}?</DialogTitle>
            <DialogDescription>
              This removes {deleteDriverTarget?.fullName} ({deleteDriverTarget?.staffNumber}) from the driver roster and clears any assigned vehicle link.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteDriverTarget(null)}>Cancel</Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (!deleteDriverTarget) return
                const name = deleteDriverTarget.fullName
                deleteDriver(deleteDriverTarget.id)
                setDeleteDriverTarget(null)
                toast.success(`Removed driver ${name}.`)
              }}
            >
              Delete driver
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function DriverProfileView({
  driver,
  onBack,
  onOpenBus,
}: {
  driver: ReturnType<typeof useSchoolOps>['drivers'][number]
  onBack: () => void
  onOpenBus: (vehicleId: string) => void
}) {
  const {
    vehicles,
    trips,
    driverQualifications,
    driverIncidents,
    speedEvents,
    deviations,
    inspections,
    assignments,
    attachments,
    activeRole,
    getDriverEligibility,
    canEditModule,
    canDeleteModule,
    hasPermission,
    updateDriver,
    deleteDriver,
    addDriverQualification,
    verifyDriverQualification,
    addDriverIncident,
    uploadAttachment,
    logAttachmentDownload,
  } = useSchoolOps()

  const canEditDriver = canEditModule('Drivers')
  const canDeleteDriver = canDeleteModule('Drivers')
  const canVerifyDocs = hasPermission('docs.verify')

  const elig = getDriverEligibility(driver.id)
  const bus = vehicles.find((v) => v.id === driver.assignedVehicleId)
  const quals = driverQualifications.filter((q) => q.driverId === driver.id)
  const drvTrips = trips.filter((t) => t.driverId === driver.id)
  const drvSpeeds = speedEvents.filter((s) => s.driverId === driver.id)
  const drvDevs = deviations.filter((d) => d.driverId === driver.id)
  const drvInsps = inspections.filter((i) => i.driverId === driver.id)
  const drvIncidents = driverIncidents.filter((i) => i.driverId === driver.id)
  const drvAssigns = assignments.filter((a) => a.driverId === driver.id)
  const drvDocs = attachments.filter((a) => a.entityType === 'DRIVER' && a.entityId === driver.id)

  const [qualOpen, setQualOpen] = useState(false)
  const [qType, setQType] = useState<DriverQualification['type']>('Driving Licence')
  const [qTitle, setQTitle] = useState('Tanzania Driving Licence (Class C1 / PSV)')
  const [qRef, setQRef] = useState('')
  const [qClass, setQClass] = useState('C1 · PSV')
  const [qAuthority, setQAuthority] = useState('Tanzania Police Traffic / TRA')
  const [qIssue, setQIssue] = useState('2026-12-12')
  const [qExpiry, setQExpiry] = useState('2028-12-12')
  const [qFile, setQFile] = useState('')
  const [qFileMeta, setQFileMeta] = useState<UploadedFilePayload | null>(null)
  const [previewDoc, setPreviewDoc] = useState<DocumentAttachment | null>(null)

  const [incOpen, setIncOpen] = useState(false)
  const [incType, setIncType] = useState<'Incident' | 'Disciplinary' | 'Safety Commendation'>('Incident')
  const [incSeverity, setIncSeverity] = useState<'Low' | 'Medium' | 'High'>('Low')
  const [incSummary, setIncSummary] = useState('')
  const [incAction, setIncAction] = useState('')

  const [editProfileOpen, setEditProfileOpen] = useState(false)
  const [deleteProfileOpen, setDeleteProfileOpen] = useState(false)
  const [epName, setEpName] = useState(driver.fullName)
  const [epStaffNo, setEpStaffNo] = useState(driver.staffNumber)
  const [epPhone, setEpPhone] = useState(driver.phone)
  const [epEmail, setEpEmail] = useState(driver.email)
  const [epBranch, setEpBranch] = useState(driver.branch)
  const [epStatus, setEpStatus] = useState(driver.employmentStatus)
  const [epAddress, setEpAddress] = useState(driver.residentialAddress)
  const [epEmergName, setEpEmergName] = useState(driver.emergencyContactName)
  const [epEmergPhone, setEpEmergPhone] = useState(driver.emergencyContactPhone)

  const openProfileEdit = () => {
    setEpName(driver.fullName)
    setEpStaffNo(driver.staffNumber)
    setEpPhone(driver.phone)
    setEpEmail(driver.email)
    setEpBranch(driver.branch)
    setEpStatus(driver.employmentStatus)
    setEpAddress(driver.residentialAddress)
    setEpEmergName(driver.emergencyContactName)
    setEpEmergPhone(driver.emergencyContactPhone)
    setEditProfileOpen(true)
  }

  const handleSaveProfileEdit = () => {
    if (!epName.trim() || !epStaffNo.trim()) {
      toast.error('Full name and staff number are required.')
      return
    }
    updateDriver(driver.id, {
      fullName: epName.trim(),
      staffNumber: epStaffNo.trim().toUpperCase(),
      phone: epPhone.trim() || driver.phone,
      email: epEmail.trim() || driver.email,
      branch: epBranch || driver.branch,
      employmentStatus: epStatus,
      residentialAddress: epAddress.trim() || driver.residentialAddress,
      emergencyContactName: epEmergName.trim() || driver.emergencyContactName,
      emergencyContactPhone: epEmergPhone.trim() || driver.emergencyContactPhone,
    })
    setEditProfileOpen(false)
    toast.success('Driver profile updated.')
  }

  const canViewDisciplinary = ['School director', 'Transport manager', 'HR manager'].includes(activeRole)

  const handleSaveQual = () => {
    if (!qRef.trim()) {
      toast.error('Enter certificate or licence reference number.')
      return
    }
    let attId: string | undefined
    const effectiveFileName = qFile.trim() || qFileMeta?.fileName || ''
    if (effectiveFileName) {
      const lower = effectiveFileName.toLowerCase()
      const fmt = qFileMeta?.fileFormat ?? (lower.endsWith('.jpg') ? 'JPG' : lower.endsWith('.jpeg') ? 'JPEG' : lower.endsWith('.png') ? 'PNG' : 'PDF')
      const att = uploadAttachment({
        entityType: 'DRIVER',
        entityId: driver.id,
        entityLabel: `Driver ${driver.staffNumber} · ${driver.fullName}`,
        title: effectiveFileName,
        category: qType,
        fileName: effectiveFileName,
        fileFormat: fmt,
        fileSizeKb: qFileMeta?.fileSizeKb ?? 360,
        mimeType: qFileMeta?.mimeType,
        dataUrl: qFileMeta?.dataUrl,
        referenceNumber: qRef.trim(),
        issueDate: qIssue || '2026-12-12',
        expiryDate: qExpiry,
        uploadedBy: 'HR Manager',
      })
      attId = att.id
    }
    addDriverQualification({
      driverId: driver.id,
      title: qTitle.trim() || qType,
      type: qType,
      referenceNumber: qRef.trim(),
      licenceClass: qType === 'Driving Licence' ? qClass : undefined,
      issuingAuthority: qAuthority.trim() || (qType === 'Driving Licence' ? 'Tanzania Police Traffic / TRA' : 'Mwangaza Safety Academy'),
      issueDate: qIssue || '2026-12-12',
      expiryDate: qExpiry,
      verificationStatus: 'Pending Verification',
      attachmentId: attId,
    })
    setQualOpen(false)
    setQRef('')
    setQFile('')
    setQFileMeta(null)
    toast.success('Qualification added as Pending Verification.')
  }

  const handleSaveIncident = () => {
    if (!incSummary.trim()) {
      toast.error('Enter summary details.')
      return
    }
    addDriverIncident({
      driverId: driver.id,
      vehicleId: driver.assignedVehicleId ?? '',
      date: '2026-12-12',
      type: incType,
      severity: incSeverity,
      summary: incSummary.trim(),
      actionTaken: incAction.trim() || 'Logged for HR & Transport review.',
    })
    setIncOpen(false)
    setIncSummary('')
    setIncAction('')
    toast.success('Record saved to driver profile.')
  }

  return (
    <div className="space-y-4">
      <Button variant="ghost" size="sm" onClick={onBack} className="h-8 px-2 text-[12.5px] text-[#52645e]">
        <ArrowLeft className="mr-1.5 h-3.5 w-3.5" /> Back to Drivers
      </Button>

      {/* Driver Profile Header matching Section 2 */}
      <Card className="records-card">
        <CardContent className="p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <Avatar className="h-12 w-12 border border-[#d6e4dc] bg-[#e8f3ee] text-[#176f5f]">
                <AvatarFallback className="text-[12px] font-bold">
                  {driver.fullName.split(' ').map((n) => n[0]).join('').slice(0, 2)}
                </AvatarFallback>
              </Avatar>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11.5px] font-bold uppercase tracking-wider text-[#76857f]">DRIVER PROFILE</span>
                  <span className={cn('status-pill', driver.employmentStatus === 'Active' ? 'status-positive' : 'status-warning')}>
                    <i />{driver.employmentStatus}
                  </span>
                </div>
                <h1 className="mt-1 text-[22px] font-bold text-[#19332e]">{driver.fullName}</h1>
                <p className="text-[13px] text-[#52645e]">
                  Driver ID: <strong>{driver.staffNumber}</strong> · Assigned bus:{' '}
                  {bus ? (
                    <button onClick={() => onOpenBus(bus.id)} className="font-semibold text-[#176f5f] hover:underline">
                      {bus.registrationNumber} ({bus.fleetNumber})
                    </button>
                  ) : 'Unassigned'} · Route {driver.assignedRouteCode ?? '—'}
                </p>
                <p className="mt-1 text-[12px] text-[#76857f]">
                  {driver.phone} · {driver.email} · Emergency: {driver.emergencyContactName} ({driver.emergencyContactPhone})
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {canEditDriver && (
                <>
                  <Button variant="outline" size="sm" className="h-8 text-[12px]" onClick={openProfileEdit}>
                    <Edit3 className="mr-1.5 h-3.5 w-3.5" /> Edit driver
                  </Button>
                  <Button variant="outline" size="sm" className="h-8 text-[12px]" onClick={() => setQualOpen(true)}>
                    <FilePlus2 className="mr-1.5 h-3.5 w-3.5" /> Add licence / training
                  </Button>
                </>
              )}
              {canViewDisciplinary && canEditDriver && (
                <Button variant="outline" size="sm" className="h-8 text-[12px]" onClick={() => setIncOpen(true)}>
                  <Plus className="mr-1.5 h-3.5 w-3.5" /> Log incident / note
                </Button>
              )}
              {canDeleteDriver && (
                <Button variant="outline" size="sm" className="h-8 text-[12px] text-[#bd5c4d] hover:text-[#bd5c4d]" onClick={() => setDeleteProfileOpen(true)}>
                  <Trash2 className="mr-1.5 h-3.5 w-3.5" /> Delete
                </Button>
              )}
            </div>
          </div>

          {!elig.eligible && (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-[#ebc8be] bg-[#fdf3f0] p-3 text-[13px] text-[#964231]">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              <span><strong>Trip assignment restricted:</strong> {elig.reasons.join('. ')}</span>
            </div>
          )}

          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-lg border border-[#e6ece8] bg-[#fafcfb] p-3">
              <span className="text-[11.5px] text-[#76857f]">Driving licence</span>
              <div className={cn('mt-1 text-[12px] font-semibold', elig.licenceStatus === 'Valid' ? 'text-[#176f5f]' : 'text-[#bd5c4d]')}>
                {elig.licenceStatus}
              </div>
            </div>
            <div className="rounded-lg border border-[#e6ece8] bg-[#fafcfb] p-3">
              <span className="text-[11.5px] text-[#76857f]">Punctuality</span>
              <div className="mt-1 text-[12px] font-semibold text-[#19332e]">{driver.punctualityPct}%</div>
            </div>
            <div className="rounded-lg border border-[#e6ece8] bg-[#fafcfb] p-3">
              <span className="text-[11.5px] text-[#76857f]">Safety score</span>
              <div className="mt-1 text-[12px] font-semibold text-[#19332e]">{driver.safetyScore} / 100</div>
            </div>
            <div className="rounded-lg border border-[#e6ece8] bg-[#fafcfb] p-3">
              <span className="text-[11.5px] text-[#76857f]">Employed since</span>
              <div className="mt-1 text-[12px] font-semibold text-[#19332e]">{driver.employmentDate}</div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="licences">
        <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1 rounded-xl border border-[#e6ece8] bg-white p-1.5">
          <TabsTrigger value="licences" className="rounded-lg px-3 py-1.5 text-[12px] data-active:bg-[#e8f3ee] data-active:text-[#176f5f]">Licences &amp; Training ({quals.length})</TabsTrigger>
          <TabsTrigger value="trips" className="rounded-lg px-3 py-1.5 text-[12px] data-active:bg-[#e8f3ee] data-active:text-[#176f5f]">Trips &amp; Assignments ({drvTrips.length})</TabsTrigger>
          <TabsTrigger value="safety" className="rounded-lg px-3 py-1.5 text-[12px] data-active:bg-[#e8f3ee] data-active:text-[#176f5f]">Speed &amp; Deviations ({drvSpeeds.length + drvDevs.length})</TabsTrigger>
          <TabsTrigger value="inspections" className="rounded-lg px-3 py-1.5 text-[12px] data-active:bg-[#e8f3ee] data-active:text-[#176f5f]">Inspections &amp; Incidents</TabsTrigger>
          <TabsTrigger value="docs" className="rounded-lg px-3 py-1.5 text-[12px] data-active:bg-[#e8f3ee] data-active:text-[#176f5f]">Documents ({drvDocs.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="licences" className="mt-3">
          <Card className="records-card">
            <CardHeader><CardTitle className="text-[14px]">Driving licences &amp; safety qualifications</CardTitle></CardHeader>
            <CardContent className="space-y-2.5">
              {quals.map((q) => {
                const left = daysUntil(q.expiryDate)
                const qAtt = q.attachmentId ? attachments.find((a) => a.id === q.attachmentId) : undefined
                return (
                  <div key={q.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e6ece8] p-3.5 text-[12px]">
                    <div>
                      <div className="flex items-center gap-2">
                        <strong className="text-[14px] text-[#19332e]">{q.title}</strong>
                        <Badge variant="secondary" className="text-[11px]">{q.type}</Badge>
                        {q.licenceClass && <Badge variant="outline" className="text-[11px]">{q.licenceClass}</Badge>}
                      </div>
                      <div className="mt-1 text-[#52645e]">
                        Ref: <strong className="font-mono">{q.referenceNumber}</strong> · {q.issuingAuthority} · Expires <strong>{q.expiryDate}</strong>
                        {left !== null && (
                          <span className={cn('ml-2 font-semibold', left < 0 ? 'text-[#bd5c4d]' : left <= 30 ? 'text-[#a85e3d]' : 'text-[#176f5f]')}>
                            ({left < 0 ? `Expired ${Math.abs(left)}d ago` : `${left}d left`})
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={cn('status-pill', q.verificationStatus === 'Verified' ? 'status-positive' : q.verificationStatus === 'Expired' ? 'status-negative' : 'status-warning')}>
                        <i />{q.verificationStatus}
                      </span>
                      {qAtt && (
                        <Button size="sm" variant="outline" className="h-7 text-[11.5px]" onClick={() => setPreviewDoc(qAtt)}>
                          <Eye className="mr-1 h-3 w-3" /> Preview
                        </Button>
                      )}
                      {canVerifyDocs && q.verificationStatus === 'Pending Verification' && (
                        <Button size="sm" variant="outline" className="h-7 text-[11.5px]" onClick={() => { verifyDriverQualification(q.id, 'Verified'); toast.success('Qualification verified.') }}>
                          <CheckCircle2 className="mr-1 h-3 w-3" /> Verify
                        </Button>
                      )}
                    </div>
                  </div>
                )
              })}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="trips" className="mt-3">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card className="records-card">
              <CardHeader><CardTitle className="text-[14px]">Today&apos;s &amp; recent trips</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {drvTrips.map((t) => (
                  <div key={t.id} className="flex items-center justify-between rounded-lg border border-[#e6ece8] px-3 py-2 text-[12px]">
                    <div>
                      <strong>{t.name}</strong>
                      <span className="block text-[11.5px] text-[#76857f]">{t.date} · Planned {t.scheduledDeparture} · Actual {t.actualStart ?? '—'}</span>
                    </div>
                    <span className={cn('status-pill', t.status === 'Completed' ? 'status-positive' : 'status-warning')}><i />{t.status}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
            <Card className="records-card">
              <CardHeader><CardTitle className="text-[14px]">Vehicle assignment history</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {drvAssigns.map((a) => {
                  const v = vehicles.find((veh) => veh.id === a.vehicleId)
                  return (
                    <div key={a.id} className="flex items-center justify-between rounded-lg border border-[#e6ece8] px-3 py-2 text-[12px]">
                      <div>
                        <strong>{v?.registrationNumber ?? a.vehicleId} · Route {a.routeCode}</strong>
                        <span className="block text-[11.5px] text-[#76857f]">Attendant: {a.attendantName}</span>
                      </div>
                      <span className="text-[11.5px] text-[#76857f]">{a.startDate} – {a.endDate ?? 'Present'}</span>
                    </div>
                  )
                })}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="safety" className="mt-3">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card className="records-card">
              <CardHeader><CardTitle className="text-[14px]">Speed alerts ({drvSpeeds.length})</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {drvSpeeds.length === 0 ? <p className="text-[12px] text-[#76857f]">Clean record — no speed alerts.</p> : drvSpeeds.map((s) => (
                  <div key={s.id} className="rounded-lg border border-[#e6ece8] p-2.5 text-[12px]">
                    <strong className="text-[#bd5c4d]">{s.recordedSpeedKmh} km/h (limit {s.limitKmh} km/h)</strong>
                    <p className="text-[11.5px] text-[#52645e]">{s.location} · {s.timestamp}</p>
                  </div>
                ))}
              </CardContent>
            </Card>
            <Card className="records-card">
              <CardHeader><CardTitle className="text-[14px]">Route deviations ({drvDevs.length})</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {drvDevs.length === 0 ? <p className="text-[12px] text-[#76857f]">No route deviations recorded.</p> : drvDevs.map((d) => (
                  <div key={d.id} className="rounded-lg border border-[#e6ece8] p-2.5 text-[12px]">
                    <strong className="text-[#a85e3d]">{d.type}</strong>
                    <p className="text-[11.5px] text-[#52645e]">{d.location} · {d.notes}</p>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="inspections" className="mt-3">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card className="records-card">
              <CardHeader><CardTitle className="text-[14px]">Daily vehicle inspections ({drvInsps.length})</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {drvInsps.map((ins) => (
                  <div key={ins.id} className="flex items-center justify-between rounded-lg border border-[#e6ece8] px-3 py-2 text-[12px]">
                    <div>
                      <strong>{ins.date} {ins.time} · {ins.odometerKm.toLocaleString()} km</strong>
                      {ins.defectNotes && <span className="block text-[11.5px] text-[#bd5c4d]">{ins.defectNotes}</span>}
                    </div>
                    <span className={cn('status-pill', ins.result === 'Good' ? 'status-positive' : 'status-negative')}><i />{ins.result}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
            <Card className="records-card">
              <CardHeader><CardTitle className="text-[14px]">Incidents &amp; disciplinary records</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {!canViewDisciplinary ? (
                  <p className="text-[12px] text-[#76857f]">Restricted to authorised HR, Transport Management and Director roles.</p>
                ) : drvIncidents.length === 0 ? (
                  <p className="text-[12px] text-[#76857f]">No incidents or disciplinary actions recorded.</p>
                ) : (
                  drvIncidents.map((inc) => (
                    <div key={inc.id} className="rounded-lg border border-[#e6ece8] p-2.5 text-[12px]">
                      <div className="flex items-center justify-between">
                        <strong>{inc.type} · {inc.severity}</strong>
                        <span className="text-[11px] text-[#8a9690]">{inc.date}</span>
                      </div>
                      <p className="mt-1 text-[#52645e]">{inc.summary}</p>
                      <p className="mt-0.5 text-[11.5px] text-[#76857f]">Action: {inc.actionTaken}</p>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="docs" className="mt-3">
          <Card className="records-card">
            <CardHeader><CardTitle className="text-[14px]">Driver documents &amp; contracts ({drvDocs.length})</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {drvDocs.length === 0 ? (
                <p className="text-[12px] text-[#76857f]">No attached files yet. Add a licence or document above.</p>
              ) : (
                drvDocs.map((att) => (
                  <div key={att.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#e6ece8] px-3 py-2 text-[12px]">
                    <div>
                      <button
                        type="button"
                        onClick={() => setPreviewDoc(att)}
                        className="font-semibold text-[#19332e] hover:text-[#176f5f] hover:underline"
                      >
                        {att.fileName}
                      </button>
                      <span className="block text-[11.5px] text-[#76857f]">
                        {att.category} · Ref {att.referenceNumber} · {att.fileFormat} ({att.fileSizeKb} KB) · Uploaded {att.uploadedAt}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className={cn('status-pill', att.verificationStatus === 'Verified' ? 'status-positive' : att.verificationStatus === 'Expired' ? 'status-negative' : 'status-warning')}>
                        <i />{att.verificationStatus}
                      </span>
                      <Button size="sm" variant="outline" className="h-7 px-2 text-[11.5px]" onClick={() => setPreviewDoc(att)}>
                        <Eye className="mr-1 h-3 w-3" /> Preview
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 px-2 text-[11.5px]"
                        onClick={() => {
                          logAttachmentDownload(att.id)
                          triggerAttachmentDownload(att)
                          toast.success(`Download logged for ${att.fileName}`)
                        }}
                      >
                        <Download className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Add Qualification Dialog */}
      <Dialog open={qualOpen} onOpenChange={setQualOpen}>
        <DialogContent className="action-dialog">
          <DialogHeader>
            <DialogTitle>Add licence or training certificate</DialogTitle>
            <DialogDescription>Uploaded credentials require authorised HR or Transport verification.</DialogDescription>
          </DialogHeader>
          <div className="dialog-fields">
            <div className="record-form-field">
              <label>Qualification type</label>
              <Select value={qType} onValueChange={(v) => setQType((v ?? 'Driving Licence') as DriverQualification['type'])}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Driving Licence">Driving Licence</SelectItem>
                  <SelectItem value="PSV Permit">PSV Permit</SelectItem>
                  <SelectItem value="Safety Training">Safety Training</SelectItem>
                  <SelectItem value="First Aid">First Aid</SelectItem>
                  <SelectItem value="Background Check">Background Check</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="record-form-field">
              <label>Reference / licence number <span>*</span></label>
              <Input placeholder="DL-TZ-..." value={qRef} onChange={(e) => setQRef(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Title</label>
              <Input value={qTitle} onChange={(e) => setQTitle(e.target.value)} />
            </div>
            {qType === 'Driving Licence' && (
              <div className="record-form-field">
                <label>Licence class</label>
                <Input value={qClass} onChange={(e) => setQClass(e.target.value)} />
              </div>
            )}
            <div className="record-form-field">
              <label>Issuing authority</label>
              <Input value={qAuthority} onChange={(e) => setQAuthority(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Issue date</label>
              <Input type="date" value={qIssue} onChange={(e) => setQIssue(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Expiry date</label>
              <Input type="date" value={qExpiry} onChange={(e) => setQExpiry(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Upload certificate file (PDF / JPG / PNG)</label>
              <Input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                onChange={async (e) => {
                  const f = e.target.files?.[0]
                  if (!f) {
                    setQFileMeta(null)
                    return
                  }
                  try {
                    const meta = await readUploadedFile(f)
                    setQFileMeta(meta)
                    setQFile(meta.fileName)
                  } catch {
                    setQFile(f.name)
                  }
                }}
              />
              {qFileMeta && (
                <span className="mt-1 block text-[11.5px] text-[#176f5f]">
                  Ready for preview: {qFileMeta.fileName} ({qFileMeta.fileSizeKb} KB)
                </span>
              )}
            </div>
            <div className="record-form-field">
              <label>Evidence filename</label>
              <Input placeholder="Driver_Licence_Renewed.pdf" value={qFile} onChange={(e) => setQFile(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setQualOpen(false)}>Cancel</Button>
            <Button className="primary-action" onClick={handleSaveQual}>Save qualification</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Incident Dialog */}
      <Dialog open={incOpen} onOpenChange={setIncOpen}>
        <DialogContent className="action-dialog">
          <DialogHeader>
            <DialogTitle>Log incident or commendation</DialogTitle>
            <DialogDescription>Visible only to authorised School Director, HR and Transport management roles.</DialogDescription>
          </DialogHeader>
          <div className="dialog-fields">
            <div className="record-form-field">
              <label>Record type</label>
              <Select value={incType} onValueChange={(v) => setIncType((v ?? 'Incident') as 'Incident' | 'Disciplinary' | 'Safety Commendation')}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Incident">Incident</SelectItem>
                  <SelectItem value="Disciplinary">Disciplinary</SelectItem>
                  <SelectItem value="Safety Commendation">Safety Commendation</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="record-form-field">
              <label>Severity</label>
              <Select value={incSeverity} onValueChange={(v) => setIncSeverity((v ?? 'Low') as 'Low' | 'Medium' | 'High')}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Low">Low</SelectItem>
                  <SelectItem value="Medium">Medium</SelectItem>
                  <SelectItem value="High">High</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="record-form-field record-form-field-wide">
              <label>Summary <span>*</span></label>
              <Input value={incSummary} onChange={(e) => setIncSummary(e.target.value)} placeholder="Describe what happened…" />
            </div>
            <div className="record-form-field record-form-field-wide">
              <label>Action taken</label>
              <Input value={incAction} onChange={(e) => setIncAction(e.target.value)} placeholder="Follow-up action…" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIncOpen(false)}>Cancel</Button>
            <Button className="primary-action" onClick={handleSaveIncident}>Save record</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Driver Profile Dialog */}
      <Dialog open={editProfileOpen} onOpenChange={setEditProfileOpen}>
        <DialogContent className="action-dialog">
          <DialogHeader>
            <DialogTitle>Edit driver · {driver.fullName}</DialogTitle>
            <DialogDescription>Update contact information, employment status, campus and emergency details.</DialogDescription>
          </DialogHeader>
          <div className="dialog-fields">
            <div className="record-form-field">
              <label>Full name <span>*</span></label>
              <Input value={epName} onChange={(e) => setEpName(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Staff number <span>*</span></label>
              <Input value={epStaffNo} onChange={(e) => setEpStaffNo(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Phone</label>
              <Input value={epPhone} onChange={(e) => setEpPhone(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Email</label>
              <Input type="email" value={epEmail} onChange={(e) => setEpEmail(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Employment status</label>
              <Select value={epStatus} onValueChange={(v) => setEpStatus((v ?? 'Active') as typeof epStatus)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Active">Active</SelectItem>
                  <SelectItem value="On Leave">On Leave</SelectItem>
                  <SelectItem value="Suspended">Suspended</SelectItem>
                  <SelectItem value="Terminated">Terminated</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="record-form-field">
              <label>Campus / branch</label>
              <Select value={epBranch} onValueChange={(v) => setEpBranch(v ?? 'Main Campus')}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Main Campus">Main Campus</SelectItem>
                  <SelectItem value="Masaki Annex">Masaki Annex</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="record-form-field record-form-field-wide">
              <label>Residential address</label>
              <Input value={epAddress} onChange={(e) => setEpAddress(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Emergency contact name</label>
              <Input value={epEmergName} onChange={(e) => setEpEmergName(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Emergency contact phone</label>
              <Input value={epEmergPhone} onChange={(e) => setEpEmergPhone(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditProfileOpen(false)}>Cancel</Button>
            <Button className="primary-action" onClick={handleSaveProfileEdit}>Save changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Driver Confirmation */}
      <Dialog open={deleteProfileOpen} onOpenChange={setDeleteProfileOpen}>
        <DialogContent className="action-dialog">
          <DialogHeader>
            <DialogTitle>Delete driver {driver.fullName}?</DialogTitle>
            <DialogDescription>
              This removes {driver.fullName} ({driver.staffNumber}) from the roster and clears any assigned vehicle link.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteProfileOpen(false)}>Cancel</Button>
            <Button
              variant="destructive"
              onClick={() => {
                const name = driver.fullName
                deleteDriver(driver.id)
                setDeleteProfileOpen(false)
                toast.success(`Removed driver ${name}.`)
                onBack()
              }}
            >
              Delete driver
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <DocumentPreviewDialog
        doc={previewDoc}
        onClose={() => setPreviewDoc(null)}
        onDownload={(doc) => {
          logAttachmentDownload(doc.id)
          triggerAttachmentDownload(doc)
          toast.success(`Download logged for ${doc.fileName}`)
        }}
      />
    </div>
  )
}
