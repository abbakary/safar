'use client'

import { useMemo, useState } from 'react'
import {
  AlertTriangle, ArrowLeft, Bus, Check, CheckCircle2, ClipboardCheck,
  Clock3, DollarSign, Edit3, Eye, FileCheck2, FilePlus2, Fuel, Gauge, History,
  MapPin, Plus, Radio, ShieldAlert, ShieldCheck, SlidersHorizontal,
  Trash2, Users, WifiOff, Wrench, XCircle,
} from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Progress } from '@/components/ui/progress'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { FleetGpsMap } from '@/components/school-ops/fleet-gps-map'
import {
  DocumentPreviewDialog,
  readUploadedFile,
  triggerAttachmentDownload,
  type UploadedFilePayload,
} from '@/components/school-ops/document-preview'
import { SupplierPicker } from '@/components/school-ops/supplier-picker'
import {
  VehicleMediaConfigFields,
  VehicleMediaSummaryCard,
  type VehicleMediaDraft,
} from '@/components/school-ops/vehicle-media-config'
import { daysUntil, formatTzs, useSchoolOps } from '@/lib/school-ops/store'
import type {
  BusOperationalStatus,
  DocumentAttachment,
  ExpenseCategory,
  OwnershipType,
  Supplier,
  SupplierCategory,
  SupplierPaymentTerms,
  VehicleDocumentRequirement,
  VehicleType,
} from '@/lib/school-ops/types'
import { cn } from '@/lib/utils'

const ALL_BUS_STATUSES: BusOperationalStatus[] = [
  'Available',
  'Assigned to Route',
  'On Trip',
  'Parked',
  'Under Maintenance',
  'Out of Service',
  'Restricted – Legal Document Expired',
  'Restricted – Safety Defect',
  'Inactive / Retired',
]

export function busStatusTone(status: BusOperationalStatus): 'positive' | 'warning' | 'negative' | 'neutral' {
  if (status === 'Available' || status === 'On Trip' || status === 'Assigned to Route') return 'positive'
  if (status === 'Parked' || status === 'Under Maintenance') return 'warning'
  if (status.startsWith('Restricted') || status === 'Out of Service') return 'negative'
  return 'neutral'
}

interface FleetModuleProps {
  selectedVehicleId: string | null
  onSelectVehicle: (id: string | null) => void
  onOpenDriver: (driverId: string) => void
  onOpenStudent: (studentId: string) => void
}

export function FleetModule({
  selectedVehicleId,
  onSelectVehicle,
  onOpenDriver,
  onOpenStudent,
}: FleetModuleProps) {
  const {
    vehicles,
    drivers,
    routes,
    gpsDevices,
    legalDocuments,
    documentRequirements,
    expenses,
    assignments,
    speedEvents,
    deviations,
    trips,
    inspections,
    repairs,
    students,
    attachments,
    auditLogs,
    activeBranch,
    schoolName,
    schoolCampuses,
    getBusCompliance,
    getBusFinancials,
    getBusRequirements,
    getDriverEligibility,
    canCreateModule,
    canEditModule,
    canDeleteModule,
    addVehicle,
    updateVehicle,
    deleteVehicle,
    updateVehicleStatus,
    updateVehicleSpeedLimit,
    assignDriverToVehicle,
    toggleDocumentRequirement,
    upsertLegalDocument,
    verifyLegalDocument,
    addExpense,
    updateExpenseApproval,
    uploadAttachment,
    acknowledgeSpeedEvent,
    resolveDeviation,
    addTrip,
  } = useSchoolOps()

  const canCreateFleet = canCreateModule('Fleet & buses')
  const canEditFleet = canEditModule('Fleet & buses')
  const canDeleteFleet = canDeleteModule('Fleet & buses')

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [registerOpen, setRegisterOpen] = useState(false)
  const [checklistOpen, setChecklistOpen] = useState(false)
  const [checklistType, setChecklistType] = useState<VehicleType>('School bus')
  const [checklistOwner, setChecklistOwner] = useState<OwnershipType>('School-owned')

  // Register bus form state
  const [newPlate, setNewPlate] = useState('')
  const [newFleetNo, setNewFleetNo] = useState('')
  const [newMake, setNewMake] = useState('Toyota')
  const [newModel, setNewModel] = useState('Coaster')
  const [newYear, setNewYear] = useState('2024')
  const [newColour, setNewColour] = useState('School Yellow')
  const [newCapacity, setNewCapacity] = useState('30')
  const [newType, setNewType] = useState<VehicleType>('School bus')
  const [newOwnership, setNewOwnership] = useState<OwnershipType>('School-owned')
  const [newOwnerDetails, setNewOwnerDetails] = useState(`${schoolName} Trust`)
  const [newBudget, setNewBudget] = useState('2200000')
  const [newBranch, setNewBranch] = useState(schoolCampuses[0] ?? 'Main Campus')
  const [newOdometer, setNewOdometer] = useState('0')
  const [newSpeedLimit, setNewSpeedLimit] = useState('50')
  const [newAssignedRoute, setNewAssignedRoute] = useState('NONE')
  const [newMedia, setNewMedia] = useState<VehicleMediaDraft>({
    photoUrl: '',
    markerImageUrl: '',
    directionArrowUrl: '',
    showDirectionArrow: true,
  })

  // Edit / Delete bus state
  const [editBusTarget, setEditBusTarget] = useState<ReturnType<typeof useSchoolOps>['vehicles'][number] | null>(null)
  const [deleteBusTarget, setDeleteBusTarget] = useState<ReturnType<typeof useSchoolOps>['vehicles'][number] | null>(null)
  const [editPlate, setEditPlate] = useState('')
  const [editFleetNo, setEditFleetNo] = useState('')
  const [editMake, setEditMake] = useState('')
  const [editModel, setEditModel] = useState('')
  const [editYear, setEditYear] = useState('2024')
  const [editColour, setEditColour] = useState('')
  const [editCapacity, setEditCapacity] = useState('28')
  const [editType, setEditType] = useState<VehicleType>('School bus')
  const [editOwnership, setEditOwnership] = useState<OwnershipType>('School-owned')
  const [editOwnerDetails, setEditOwnerDetails] = useState('')
  const [editBudget, setEditBudget] = useState('2200000')
  const [editBranch, setEditBranch] = useState(schoolCampuses[0] ?? 'Main Campus')
  const [editOdometer, setEditOdometer] = useState('0')
  const [editSpeedLimit, setEditSpeedLimit] = useState('50')
  const [editAssignedRoute, setEditAssignedRoute] = useState('NONE')
  const [editMedia, setEditMedia] = useState<VehicleMediaDraft>({
    photoUrl: '',
    markerImageUrl: '',
    directionArrowUrl: '',
    showDirectionArrow: true,
  })

  const openEditBus = (bus: ReturnType<typeof useSchoolOps>['vehicles'][number]) => {
    setEditBusTarget(bus)
    setEditPlate(bus.registrationNumber)
    setEditFleetNo(bus.fleetNumber)
    setEditMake(bus.make)
    setEditModel(bus.model)
    setEditYear(String(bus.year))
    setEditColour(bus.colour)
    setEditCapacity(String(bus.seatingCapacity))
    setEditType(bus.vehicleType)
    setEditOwnership(bus.ownershipType)
    setEditOwnerDetails(bus.ownerDetails)
    setEditBudget(String(bus.monthlyBudgetTzs))
    setEditBranch(bus.branch)
    setEditOdometer(String(bus.odometerKm))
    setEditSpeedLimit(String(bus.speedLimitKmh))
    setEditAssignedRoute(bus.assignedRouteCode ?? 'NONE')
    setEditMedia({
      photoUrl: bus.photoUrl ?? '',
      markerImageUrl: bus.markerImageUrl ?? '',
      directionArrowUrl: bus.directionArrowUrl ?? '',
      showDirectionArrow: bus.showDirectionArrow !== false,
    })
  }

  const handleSaveEditBus = () => {
    if (!editBusTarget || !editPlate.trim() || !editFleetNo.trim()) {
      toast.error('Registration plate and fleet number are required.')
      return
    }
    updateVehicle(editBusTarget.id, {
      registrationNumber: editPlate.trim().toUpperCase(),
      fleetNumber: editFleetNo.trim().toUpperCase(),
      make: editMake.trim() || editBusTarget.make,
      model: editModel.trim() || editBusTarget.model,
      year: Number(editYear) || editBusTarget.year,
      colour: editColour.trim() || editBusTarget.colour,
      seatingCapacity: Number(editCapacity) || editBusTarget.seatingCapacity,
      vehicleType: editType,
      ownershipType: editOwnership,
      ownerDetails: editOwnerDetails.trim() || editBusTarget.ownerDetails,
      monthlyBudgetTzs: Number(editBudget) || editBusTarget.monthlyBudgetTzs,
      branch: editBranch || editBusTarget.branch,
      odometerKm: Number(editOdometer) || 0,
      speedLimitKmh: Number(editSpeedLimit) || editBusTarget.speedLimitKmh,
      assignedRouteCode: editAssignedRoute === 'NONE' ? null : editAssignedRoute,
      photoUrl: editMedia.photoUrl.trim() || undefined,
      markerImageUrl: editMedia.markerImageUrl.trim() || undefined,
      directionArrowUrl: editMedia.directionArrowUrl.trim() || undefined,
      showDirectionArrow: editMedia.showDirectionArrow,
    })
    toast.success(`Updated bus ${editPlate.trim().toUpperCase()}.`)
    setEditBusTarget(null)
  }

  const filteredVehicles = useMemo(() => {
    return vehicles.filter((v) => {
      if (activeBranch !== 'All campuses' && v.branch !== activeBranch) return false
      if (statusFilter !== 'All' && v.status !== statusFilter) return false
      if (!search.trim()) return true
      const q = search.toLowerCase()
      return `${v.registrationNumber} ${v.fleetNumber} ${v.make} ${v.model} ${v.assignedRouteCode ?? ''}`.toLowerCase().includes(q)
    })
  }, [vehicles, activeBranch, statusFilter, search])

  const selectedVehicle = vehicles.find((v) => v.id === selectedVehicleId) ?? null

  if (selectedVehicle) {
    return (
      <BusProfileView
        key={selectedVehicle.id}
        vehicle={selectedVehicle}
        onBack={() => onSelectVehicle(null)}
        onOpenDriver={onOpenDriver}
        onOpenStudent={onOpenStudent}
      />
    )
  }

  const handleRegisterBus = () => {
    if (!newPlate.trim() || !newFleetNo.trim()) {
      toast.error('Enter registration plate and fleet number.')
      return
    }
    const routeCode = newAssignedRoute === 'NONE' ? null : newAssignedRoute
    const created = addVehicle({
      fleetNumber: newFleetNo.trim().toUpperCase(),
      registrationNumber: newPlate.trim().toUpperCase(),
      branch: newBranch || (activeBranch === 'All campuses' ? 'Main Campus' : activeBranch),
      vehicleType: newType,
      ownershipType: newOwnership,
      ownerDetails: newOwnerDetails.trim() || 'Mwangaza Academy',
      make: newMake.trim() || 'Toyota',
      model: newModel.trim() || 'Coaster',
      year: Number(newYear) || 2024,
      colour: newColour.trim() || 'School Yellow',
      seatingCapacity: Number(newCapacity) || 28,
      odometerKm: Number(newOdometer) || 0,
      monthlyBudgetTzs: Number(newBudget) || 2000000,
      status: routeCode ? 'Assigned to Route' : 'Available',
      assignedRouteCode: routeCode,
      assignedDriverId: null,
      criticalDefectOpen: false,
      speedLimitKmh: Number(newSpeedLimit) || 50,
      photoUrl: newMedia.photoUrl.trim() || undefined,
      markerImageUrl: newMedia.markerImageUrl.trim() || undefined,
      directionArrowUrl: newMedia.directionArrowUrl.trim() || undefined,
      showDirectionArrow: newMedia.showDirectionArrow,
    })
    setRegisterOpen(false)
    setNewPlate('')
    setNewFleetNo('')
    setNewOdometer('0')
    setNewSpeedLimit('50')
    setNewAssignedRoute('NONE')
    setNewMedia({
      photoUrl: '',
      markerImageUrl: '',
      directionArrowUrl: '',
      showDirectionArrow: true,
    })
    toast.success(`Registered ${created.registrationNumber}. Opening bus profile…`)
    onSelectVehicle(created.id)
  }

  return (
    <div className="space-y-4">
      <div className="welcome-row module-welcome">
        <div>
          <div className="eyebrow"><span className="eyebrow-dot" />MWANGAZA ACADEMY · FLEET COMPLIANCE &amp; PROFILES</div>
          <h1>Fleet &amp; bus profiles</h1>
          <p className="welcome-subtitle">
            Central source of truth for bus identity, configurable legal documents, live GPS, costs and trip readiness.
          </p>
        </div>
        <div className="welcome-actions">
          {canEditFleet && (
            <Button variant="outline" onClick={() => setChecklistOpen(true)}>
              <SlidersHorizontal data-icon="inline-start" />
              Legal checklist rules
            </Button>
          )}
          {canCreateFleet && (
            <Button className="primary-action" onClick={() => setRegisterOpen(true)}>
              <Plus data-icon="inline-start" />
              Register bus
            </Button>
          )}
        </div>
      </div>

      {/* Fleet Summary Strip */}
      <div className="module-summary-grid">
        <Card className="module-summary">
          <CardContent>
            <span className="summary-label">Registered fleet</span>
            <strong>{filteredVehicles.length}</strong>
            <span className="summary-foot">
              <Bus /> {filteredVehicles.filter((v) => !v.status.startsWith('Restricted') && v.status !== 'Out of Service').length} cleared for operations
            </span>
          </CardContent>
        </Card>
        <Card className="module-summary">
          <CardContent>
            <span className="summary-label">Restricted / compliance alerts</span>
            <strong>
              {filteredVehicles.filter((v) => getBusCompliance(v.id).tripBlocked).length}
            </strong>
            <span className="summary-foot warning-text">
              <ShieldAlert /> Blocked from new trip assignment
            </span>
          </CardContent>
        </Card>
        <Card className="module-summary">
          <CardContent>
            <span className="summary-label">Monthly fleet spend</span>
            <strong>{formatTzs(filteredVehicles.reduce((s, v) => s + getBusFinancials(v.id).monthTzs, 0))}</strong>
            <span className="summary-foot">
              <DollarSign /> Fuel, maintenance, parts &amp; licensing
            </span>
          </CardContent>
        </Card>
      </div>

      {/* Fleet Filter + Cards / Table */}
      <Card className="records-card">
        <CardHeader className="records-header">
          <div>
            <CardTitle>Bus directory</CardTitle>
            <p>Select any bus to inspect its complete legal, GPS, driver, financial and student profile.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Input
              aria-label="Search buses"
              placeholder="Search plate, fleet ID, route…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-8 w-[210px] text-[12.5px]"
            />
            <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v ?? 'All')}>
              <SelectTrigger className="h-8 w-[215px] text-[12px]" aria-label="Filter by operational status">
                <SelectValue>{(val: string | null) => (val === 'All' ? 'All operational statuses' : val ?? 'All operational statuses')}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="All">All operational statuses</SelectItem>
                {ALL_BUS_STATUSES.map((st) => (
                  <SelectItem key={st} value={st}>{st}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>

        <CardContent className="pt-0">
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {filteredVehicles.map((bus) => {
              const comp = getBusCompliance(bus.id)
              const fin = getBusFinancials(bus.id)
              const gps = gpsDevices.find((g) => g.vehicleId === bus.id)
              const driver = drivers.find((d) => d.id === bus.assignedDriverId)
              const tone = busStatusTone(bus.status)
              return (
                <div
                  key={bus.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-[#e6ece8] bg-white p-4 transition hover:border-[#b9d0c4] hover:shadow-xs"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="grid h-11 w-14 shrink-0 place-items-center overflow-hidden rounded-xl border border-[#dce7e0] bg-[#e8f3ee] text-[#176f5f]">
                        {bus.photoUrl ? (
                          <img src={bus.photoUrl} alt={bus.registrationNumber} className="h-full w-full object-cover" />
                        ) : (
                          <Bus className="h-5 w-5" />
                        )}
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-[14px] font-bold tracking-tight text-[#19332e]">{bus.registrationNumber}</h3>
                          <span className="rounded-md bg-[#f0f4f1] px-1.5 py-0.5 font-mono text-[11.5px] font-semibold text-[#52645e]">
                            {bus.fleetNumber}
                          </span>
                        </div>
                        <p className="text-[12px] text-[#76857f]">
                          {bus.make} {bus.model} ({bus.year}) · {bus.seatingCapacity} seats · {bus.ownershipType}
                        </p>
                      </div>
                    </div>
                    <span className={cn('status-pill', `status-${tone}`)}>
                      <i />
                      {bus.status}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 rounded-lg bg-[#f7faf8] p-2.5 text-[12px] sm:grid-cols-4">
                    <div>
                      <span className="block text-[11px] font-semibold uppercase tracking-wide text-[#89958f]">Legal docs</span>
                      <strong className={cn('text-[14px]', comp.expiredCount > 0 ? 'text-[#bd5c4d]' : comp.pendingCount > 0 || comp.missingCount > 0 ? 'text-[#a85e3d]' : 'text-[#176f5f]')}>
                        {comp.verifiedValidCount}/{comp.requiredCount} verified
                      </strong>
                    </div>
                    <div>
                      <span className="block text-[11px] font-semibold uppercase tracking-wide text-[#89958f]">GPS tracker</span>
                      <strong className={cn('text-[14px]', gps?.connectivity === 'Connected' ? 'text-[#176f5f]' : 'text-[#a85e3d]')}>
                        {gps?.connectivity === 'Connected' ? `${gps.currentSpeedKmh} km/h · Live` : gps?.connectivity ?? 'Unavailable'}
                      </strong>
                    </div>
                    <div>
                      <span className="block text-[11px] font-semibold uppercase tracking-wide text-[#89958f]">Driver &amp; route</span>
                      <strong className="truncate block text-[14px] text-[#19332e]">
                        {driver ? driver.fullName : 'Unassigned'} · {bus.assignedRouteCode ?? '—'}
                      </strong>
                    </div>
                    <div>
                      <span className="block text-[11px] font-semibold uppercase tracking-wide text-[#89958f]">Month cost</span>
                      <strong className="text-[14px] text-[#19332e]">{formatTzs(fin.monthTzs)}</strong>
                    </div>
                  </div>

                  {comp.tripBlocked && (
                    <div className="flex items-center gap-2 rounded-lg border border-[#efd7cf] bg-[#fdf4f1] px-2.5 py-1.5 text-[12px] text-[#9b4f3d]">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">Trip dispatch blocked: {comp.blockReasons[0]}</span>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                    <span className="text-[11.5px] text-[#89958f]">
                      {bus.branch} · Speed limit {bus.speedLimitKmh} km/h
                    </span>
                    <div className="flex items-center gap-1.5">
                      {canEditFleet && (
                        <Button size="sm" variant="outline" className="h-7 px-2.5 text-[12px]" onClick={() => openEditBus(bus)}>
                          <Edit3 className="mr-1 h-3 w-3" /> Edit
                        </Button>
                      )}
                      {canDeleteFleet && (
                        <Button size="sm" variant="outline" className="h-7 px-2.5 text-[12px] text-[#bd5c4d] hover:text-[#bd5c4d]" onClick={() => setDeleteBusTarget(bus)}>
                          <Trash2 className="mr-1 h-3 w-3" /> Delete
                        </Button>
                      )}
                      <Button size="sm" className="primary-action h-7 px-3 text-[12px]" onClick={() => onSelectVehicle(bus.id)}>
                        Open Bus Profile
                      </Button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </CardContent>
      </Card>

      {/* Register Bus Dialog */}
      <Dialog open={registerOpen} onOpenChange={setRegisterOpen}>
        <DialogContent className="action-dialog">
          <DialogHeader>
            <DialogTitle>Register school transport vehicle</DialogTitle>
            <DialogDescription>
              Create a permanent digital bus profile with ownership arrangement and configurable legal checklist.
            </DialogDescription>
          </DialogHeader>
          <div className="dialog-fields">
            <div className="record-form-field">
              <label>Registration number <span>*</span></label>
              <Input placeholder="e.g. T 123 ABC" value={newPlate} onChange={(e) => setNewPlate(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Fleet ID <span>*</span></label>
              <Input placeholder="e.g. BUS-006" value={newFleetNo} onChange={(e) => setNewFleetNo(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Vehicle type</label>
              <Select value={newType} onValueChange={(v) => setNewType((v ?? 'School bus') as VehicleType)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="School bus">School bus</SelectItem>
                  <SelectItem value="Minibus">Minibus</SelectItem>
                  <SelectItem value="Van">Van</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="record-form-field">
              <label>Operating arrangement</label>
              <Select value={newOwnership} onValueChange={(v) => setNewOwnership((v ?? 'School-owned') as OwnershipType)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="School-owned">School-owned</SelectItem>
                  <SelectItem value="Leased">Leased</SelectItem>
                  <SelectItem value="Hired">Hired</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="record-form-field">
              <label>Make</label>
              <Input value={newMake} onChange={(e) => setNewMake(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Model</label>
              <Input value={newModel} onChange={(e) => setNewModel(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Year</label>
              <Input type="number" value={newYear} onChange={(e) => setNewYear(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Seating capacity</label>
              <Input type="number" value={newCapacity} onChange={(e) => setNewCapacity(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Colour</label>
              <Input value={newColour} onChange={(e) => setNewColour(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Monthly budget (TZS)</label>
              <Input type="number" value={newBudget} onChange={(e) => setNewBudget(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Campus / branch</label>
              <Select value={newBranch} onValueChange={(v) => setNewBranch(v ?? (schoolCampuses[0] ?? 'Main Campus'))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {schoolCampuses.map((c) => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="record-form-field">
              <label>Current odometer (km)</label>
              <Input type="number" min={0} value={newOdometer} onChange={(e) => setNewOdometer(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Speed threshold (km/h)</label>
              <Input type="number" min={20} max={100} value={newSpeedLimit} onChange={(e) => setNewSpeedLimit(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Initial route assignment (optional)</label>
              <Select value={newAssignedRoute} onValueChange={(v) => setNewAssignedRoute(v ?? 'NONE')}>
                <SelectTrigger>
                  <SelectValue>
                    {(val: string | null) => {
                      if (!val || val === 'NONE') return 'Unassigned (Available)'
                      const r = routes.find((x) => x.code === val)
                      return r ? `${r.code} · ${r.name}` : val
                    }}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="NONE">Unassigned (Available)</SelectItem>
                  {routes.map((r) => (
                    <SelectItem key={r.code} value={r.code}>{r.code} · {r.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="record-form-field record-form-field-wide">
              <label>Owner / leasing company details</label>
              <Input value={newOwnerDetails} onChange={(e) => setNewOwnerDetails(e.target.value)} />
            </div>
            <div className="record-form-field record-form-field-wide">
              <VehicleMediaConfigFields
                draft={newMedia}
                onChange={setNewMedia}
                previewVehicle={{
                  id: 'new-bus',
                  fleetNumber: newFleetNo || 'BUS-NEW',
                  registrationNumber: newPlate || 'SB-001',
                  speedLimitKmh: Number(newSpeedLimit) || 50,
                }}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRegisterOpen(false)}>Cancel</Button>
            <Button className="primary-action" onClick={handleRegisterBus}>
              <Check data-icon="inline-start" />
              Create Bus Profile
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Configurable Legal Document Checklist Modal */}
      <Dialog open={checklistOpen} onOpenChange={setChecklistOpen}>
        <DialogContent className="action-dialog">
          <DialogHeader>
            <DialogTitle>Configurable legal-document checklist</DialogTitle>
            <DialogDescription>
              Requirements adjust automatically by vehicle type and operating arrangement (school-owned, leased or hired).
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3 py-2">
            <div>
              <label className="mb-1 block text-[12px] font-semibold text-[#52645e]">Vehicle type</label>
              <Select value={checklistType} onValueChange={(v) => setChecklistType((v ?? 'School bus') as VehicleType)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="School bus">School bus</SelectItem>
                  <SelectItem value="Minibus">Minibus</SelectItem>
                  <SelectItem value="Van">Van</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-semibold text-[#52645e]">Operating arrangement</label>
              <Select value={checklistOwner} onValueChange={(v) => setChecklistOwner((v ?? 'School-owned') as OwnershipType)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="School-owned">School-owned</SelectItem>
                  <SelectItem value="Leased">Leased</SelectItem>
                  <SelectItem value="Hired">Hired</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-2 py-2">
            {documentRequirements.map((req) => {
              const active = req.appliesToTypes.includes(checklistType) && req.appliesToOwnership.includes(checklistOwner)
              return (
                <div key={req.id} className="flex items-center justify-between gap-3 rounded-lg border border-[#e6ece8] px-3 py-2.5">
                  <div>
                    <div className="flex items-center gap-2 text-[13px] font-semibold text-[#19332e]">
                      {req.name}
                      <Badge variant="secondary" className="text-[11px]">{req.category}</Badge>
                    </div>
                    <div className="text-[11.5px] text-[#76857f]">
                      Reminder lead time: {req.defaultLeadDays} days · {req.mandatory ? 'Mandatory for dispatch' : 'Optional'}
                    </div>
                  </div>
                  <Switch
                    checked={active}
                    onCheckedChange={(checked) => {
                      toggleDocumentRequirement(req.id, checklistType, checklistOwner, checked)
                      toast.success(`${req.name} ${checked ? 'enabled' : 'disabled'} for ${checklistType}.`)
                    }}
                  />
                </div>
              )
            })}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setChecklistOpen(false)}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Bus Dialog */}
      <Dialog open={Boolean(editBusTarget)} onOpenChange={(o) => !o && setEditBusTarget(null)}>
        <DialogContent className="action-dialog">
          <DialogHeader>
            <DialogTitle>Edit bus profile · {editBusTarget?.registrationNumber}</DialogTitle>
            <DialogDescription>Update vehicle identity, capacity, speed policy, route assignment and budget.</DialogDescription>
          </DialogHeader>
          <div className="dialog-fields">
            <div className="record-form-field">
              <label>Registration number <span>*</span></label>
              <Input value={editPlate} onChange={(e) => setEditPlate(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Fleet ID <span>*</span></label>
              <Input value={editFleetNo} onChange={(e) => setEditFleetNo(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Vehicle type</label>
              <Select value={editType} onValueChange={(v) => setEditType((v ?? 'School bus') as VehicleType)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="School bus">School bus</SelectItem>
                  <SelectItem value="Minibus">Minibus</SelectItem>
                  <SelectItem value="Van">Van</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="record-form-field">
              <label>Operating arrangement</label>
              <Select value={editOwnership} onValueChange={(v) => setEditOwnership((v ?? 'School-owned') as OwnershipType)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="School-owned">School-owned</SelectItem>
                  <SelectItem value="Leased">Leased</SelectItem>
                  <SelectItem value="Hired">Hired</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="record-form-field">
              <label>Make</label>
              <Input value={editMake} onChange={(e) => setEditMake(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Model</label>
              <Input value={editModel} onChange={(e) => setEditModel(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Year</label>
              <Input type="number" value={editYear} onChange={(e) => setEditYear(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Seating capacity</label>
              <Input type="number" value={editCapacity} onChange={(e) => setEditCapacity(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Colour</label>
              <Input value={editColour} onChange={(e) => setEditColour(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Monthly budget (TZS)</label>
              <Input type="number" value={editBudget} onChange={(e) => setEditBudget(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Campus / branch</label>
              <Select value={editBranch} onValueChange={(v) => setEditBranch(v ?? (schoolCampuses[0] ?? 'Main Campus'))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {schoolCampuses.map((c) => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="record-form-field">
              <label>Odometer (km)</label>
              <Input type="number" min={0} value={editOdometer} onChange={(e) => setEditOdometer(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Speed threshold (km/h)</label>
              <Input type="number" min={20} max={100} value={editSpeedLimit} onChange={(e) => setEditSpeedLimit(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Assigned route</label>
              <Select value={editAssignedRoute} onValueChange={(v) => setEditAssignedRoute(v ?? 'NONE')}>
                <SelectTrigger>
                  <SelectValue>
                    {(val: string | null) => {
                      if (!val || val === 'NONE') return 'Unassigned'
                      const r = routes.find((x) => x.code === val)
                      return r ? `${r.code} · ${r.name}` : val
                    }}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="NONE">Unassigned</SelectItem>
                  {routes.map((r) => (
                    <SelectItem key={r.code} value={r.code}>{r.code} · {r.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="record-form-field record-form-field-wide">
              <label>Owner / leasing company details</label>
              <Input value={editOwnerDetails} onChange={(e) => setEditOwnerDetails(e.target.value)} />
            </div>
            <div className="record-form-field record-form-field-wide">
              <VehicleMediaConfigFields
                draft={editMedia}
                onChange={setEditMedia}
                previewVehicle={{
                  id: editBusTarget?.id ?? 'edit-bus',
                  fleetNumber: editFleetNo || 'BUS-001',
                  registrationNumber: editPlate || 'SB-001',
                  speedLimitKmh: Number(editSpeedLimit) || 50,
                }}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditBusTarget(null)}>Cancel</Button>
            <Button className="primary-action" onClick={handleSaveEditBus}>Save changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Bus Confirmation Dialog */}
      <Dialog open={Boolean(deleteBusTarget)} onOpenChange={(o) => !o && setDeleteBusTarget(null)}>
        <DialogContent className="action-dialog">
          <DialogHeader>
            <DialogTitle>Remove bus {deleteBusTarget?.registrationNumber}?</DialogTitle>
            <DialogDescription>
              This removes {deleteBusTarget?.registrationNumber} ({deleteBusTarget?.fleetNumber}) from the active fleet and clears driver or student references.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteBusTarget(null)}>Cancel</Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (!deleteBusTarget) return
                const label = deleteBusTarget.registrationNumber
                deleteVehicle(deleteBusTarget.id)
                setDeleteBusTarget(null)
                toast.success(`Removed vehicle ${label}.`)
              }}
            >
              Delete vehicle
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function BusProfileView({
  vehicle,
  onBack,
  onOpenDriver,
  onOpenStudent,
}: {
  vehicle: ReturnType<typeof useSchoolOps>['vehicles'][number]
  onBack: () => void
  onOpenDriver: (driverId: string) => void
  onOpenStudent: (studentId: string) => void
}) {
  const {
    drivers,
    routes,
    gpsDevices,
    legalDocuments,
    expenses,
    assignments,
    speedEvents,
    deviations,
    trips,
    inspections,
    repairs,
    students,
    attachments,
    auditLogs,
    suppliers,
    schoolCampuses,
    getBusCompliance,
    getBusFinancials,
    getBusRequirements,
    getDriverEligibility,
    canCreateModule,
    canEditModule,
    canDeleteModule,
    hasPermission,
    updateVehicle,
    deleteVehicle,
    updateVehicleStatus,
    updateVehicleSpeedLimit,
    assignDriverToVehicle,
    upsertLegalDocument,
    verifyLegalDocument,
    addExpense,
    deleteExpense,
    addSupplier,
    updateExpenseApproval,
    uploadAttachment,
    logAttachmentDownload,
    acknowledgeSpeedEvent,
    resolveDeviation,
    addTrip,
  } = useSchoolOps()

  const canEditFleet = canEditModule('Fleet & buses')
  const canDeleteFleet = canDeleteModule('Fleet & buses')
  const canVerifyDocs = hasPermission('docs.verify')
  const canApproveFinance = hasPermission('finance.approve')
  const canCreateExpense = canCreateModule('Fuel & costs')
  const canDeleteExpense = canDeleteModule('Fuel & costs')
  const canCreateTrip = canCreateModule('Trips & routes')

  const compliance = getBusCompliance(vehicle.id)
  const financials = getBusFinancials(vehicle.id)
  const requirements = getBusRequirements(vehicle)
  const gps = gpsDevices.find((g) => g.vehicleId === vehicle.id)
  const assignedDriver = drivers.find((d) => d.id === vehicle.assignedDriverId)
  const assignedRoute = routes.find((r) => r.code === vehicle.assignedRouteCode)
  const busDocs = legalDocuments.filter((d) => d.vehicleId === vehicle.id)
  const busExpenses = expenses.filter((e) => e.vehicleId === vehicle.id)
  const busSpeedEvents = speedEvents.filter((s) => s.vehicleId === vehicle.id)
  const busDeviations = deviations.filter((d) => d.vehicleId === vehicle.id)
  const busTrips = trips.filter((t) => t.vehicleId === vehicle.id)
  const busInspections = inspections.filter((i) => i.vehicleId === vehicle.id)
  const busRepairs = repairs.filter((r) => r.vehicleId === vehicle.id)
  const busStudents = students.filter((s) => s.assignedVehicleId === vehicle.id)
  const busAssignments = assignments.filter((a) => a.vehicleId === vehicle.id)
  const busAudit = auditLogs.filter((a) => a.entityId === vehicle.id || (a.entityType === 'VEHICLE' && a.details.includes(vehicle.registrationNumber)))

  const [speedInput, setSpeedInput] = useState(String(vehicle.speedLimitKmh))
  const [docModalOpen, setDocModalOpen] = useState(false)
  const [docReqId, setDocReqId] = useState(requirements[0]?.id ?? 'req-bima')
  const [docAuthority, setDocAuthority] = useState('')
  const [docRef, setDocRef] = useState('')
  const [docCoverage, setDocCoverage] = useState('')
  const [docIssue, setDocIssue] = useState('2026-12-12')
  const [docExpiry, setDocExpiry] = useState('2027-12-11')
  const [docFileName, setDocFileName] = useState('')
  const [docFileMeta, setDocFileMeta] = useState<UploadedFilePayload | null>(null)
  const [docNotes, setDocNotes] = useState('')
  const [previewDoc, setPreviewDoc] = useState<DocumentAttachment | null>(null)

  const [expModalOpen, setExpModalOpen] = useState(false)
  const [expCat, setExpCat] = useState<ExpenseCategory>('Fuel')
  const [expAmount, setExpAmount] = useState('')
  const [expLitres, setExpLitres] = useState('')
  const [expOdometer, setExpOdometer] = useState(String(vehicle.odometerKm))
  const [expRef, setExpRef] = useState('')
  const [expDesc, setExpDesc] = useState('')
  const [expReceipt, setExpReceipt] = useState('')
  const [expFileMeta, setExpFileMeta] = useState<UploadedFilePayload | null>(null)

  const [assignModalOpen, setAssignModalOpen] = useState(false)
  const [pickDriverId, setPickDriverId] = useState(vehicle.assignedDriverId ?? drivers[0]?.id ?? '')
  const [pickRouteCode, setPickRouteCode] = useState(vehicle.assignedRouteCode ?? routes[0]?.code ?? 'R-04')

  const [tripModalOpen, setTripModalOpen] = useState(false)
  const [tripName, setTripName] = useState(`Special trip · ${vehicle.assignedRouteCode ?? 'R-04'}`)
  const [tripDirection, setTripDirection] = useState<'Morning pickup' | 'Afternoon return'>('Morning pickup')
  const [tripDate, setTripDate] = useState('2026-12-12')
  const [tripTime, setTripTime] = useState('06:30')
  const [tripAttendant, setTripAttendant] = useState('Rehema Peter')

  const [editProfileOpen, setEditProfileOpen] = useState(false)
  const [deleteProfileOpen, setDeleteProfileOpen] = useState(false)
  const [deleteExpId, setDeleteExpId] = useState<string | null>(null)
  const [epPlate, setEpPlate] = useState(vehicle.registrationNumber)
  const [epFleetNo, setEpFleetNo] = useState(vehicle.fleetNumber)
  const [epMake, setEpMake] = useState(vehicle.make)
  const [epModel, setEpModel] = useState(vehicle.model)
  const [epYear, setEpYear] = useState(String(vehicle.year))
  const [epColour, setEpColour] = useState(vehicle.colour)
  const [epCapacity, setEpCapacity] = useState(String(vehicle.seatingCapacity))
  const [epBudget, setEpBudget] = useState(String(vehicle.monthlyBudgetTzs))
  const [epOdometer, setEpOdometer] = useState(String(vehicle.odometerKm))
  const [epOwnerDetails, setEpOwnerDetails] = useState(vehicle.ownerDetails)
  const [epBranch, setEpBranch] = useState(vehicle.branch)
  const [epMedia, setEpMedia] = useState<VehicleMediaDraft>({
    photoUrl: vehicle.photoUrl ?? '',
    markerImageUrl: vehicle.markerImageUrl ?? '',
    directionArrowUrl: vehicle.directionArrowUrl ?? '',
    showDirectionArrow: vehicle.showDirectionArrow !== false,
  })

  const openProfileEdit = () => {
    setEpPlate(vehicle.registrationNumber)
    setEpFleetNo(vehicle.fleetNumber)
    setEpMake(vehicle.make)
    setEpModel(vehicle.model)
    setEpYear(String(vehicle.year))
    setEpColour(vehicle.colour)
    setEpCapacity(String(vehicle.seatingCapacity))
    setEpBudget(String(vehicle.monthlyBudgetTzs))
    setEpOdometer(String(vehicle.odometerKm))
    setEpOwnerDetails(vehicle.ownerDetails)
    setEpBranch(vehicle.branch)
    setEpMedia({
      photoUrl: vehicle.photoUrl ?? '',
      markerImageUrl: vehicle.markerImageUrl ?? '',
      directionArrowUrl: vehicle.directionArrowUrl ?? '',
      showDirectionArrow: vehicle.showDirectionArrow !== false,
    })
    setEditProfileOpen(true)
  }

  const handleSaveProfileEdit = () => {
    if (!epPlate.trim() || !epFleetNo.trim()) {
      toast.error('Registration plate and fleet number are required.')
      return
    }
    updateVehicle(vehicle.id, {
      registrationNumber: epPlate.trim().toUpperCase(),
      fleetNumber: epFleetNo.trim().toUpperCase(),
      make: epMake.trim() || vehicle.make,
      model: epModel.trim() || vehicle.model,
      year: Number(epYear) || vehicle.year,
      colour: epColour.trim() || vehicle.colour,
      seatingCapacity: Number(epCapacity) || vehicle.seatingCapacity,
      monthlyBudgetTzs: Number(epBudget) || vehicle.monthlyBudgetTzs,
      odometerKm: Number(epOdometer) || 0,
      ownerDetails: epOwnerDetails.trim() || vehicle.ownerDetails,
      branch: epBranch || vehicle.branch,
      photoUrl: epMedia.photoUrl.trim() || undefined,
      markerImageUrl: epMedia.markerImageUrl.trim() || undefined,
      directionArrowUrl: epMedia.directionArrowUrl.trim() || undefined,
      showDirectionArrow: epMedia.showDirectionArrow,
    })
    setEditProfileOpen(false)
    toast.success('Bus details updated.')
  }

  const openDocModalForReq = (reqId: string) => {
    const existing = busDocs.find((d) => d.requirementId === reqId)
    setDocReqId(reqId)
    setDocAuthority(existing?.issuingAuthority ?? '')
    setDocRef(existing?.referenceNumber ?? '')
    setDocCoverage(existing?.coverageType ?? '')
    setDocIssue(existing?.issueDate ?? '2026-12-12')
    setDocExpiry(existing?.expiryDate ?? '2027-12-11')
    setDocNotes(existing?.notes ?? '')
    setDocFileName('')
    setDocFileMeta(null)
    setDocModalOpen(true)
  }

  const handleSaveLegalDoc = () => {
    const req = requirements.find((r) => r.id === docReqId)
    if (!req || !docAuthority.trim() || !docRef.trim()) {
      toast.error('Enter issuing authority and reference number.')
      return
    }
    let attachmentId: string | undefined
    const effectiveFileName = docFileName.trim() || docFileMeta?.fileName || ''
    if (effectiveFileName) {
      const lower = effectiveFileName.toLowerCase()
      const fmt = docFileMeta?.fileFormat ?? (lower.endsWith('.jpg') ? 'JPG' : lower.endsWith('.jpeg') ? 'JPEG' : lower.endsWith('.png') ? 'PNG' : 'PDF')
      const att = uploadAttachment({
        entityType: 'VEHICLE',
        entityId: vehicle.id,
        entityLabel: `Bus ${vehicle.registrationNumber}`,
        title: effectiveFileName,
        category: req.category,
        fileName: effectiveFileName,
        fileFormat: fmt,
        fileSizeKb: docFileMeta?.fileSizeKb ?? 540,
        mimeType: docFileMeta?.mimeType,
        dataUrl: docFileMeta?.dataUrl,
        referenceNumber: docRef.trim(),
        issueDate: docIssue,
        expiryDate: docExpiry,
        uploadedBy: 'Anna Mwakalinga',
        notes: docNotes.trim() || undefined,
      })
      attachmentId = att.id
    }
    const existing = busDocs.find((d) => d.requirementId === req.id)
    upsertLegalDocument({
      id: existing?.id,
      vehicleId: vehicle.id,
      requirementId: req.id,
      title: req.name,
      category: req.category,
      issuingAuthority: docAuthority.trim(),
      referenceNumber: docRef.trim(),
      coverageType: docCoverage.trim() || undefined,
      issueDate: docIssue,
      expiryDate: docExpiry,
      verificationStatus: 'Pending Verification',
      attachmentId: attachmentId ?? existing?.attachmentId,
      notes: docNotes.trim() || undefined,
    })
    setDocModalOpen(false)
    setDocAuthority('')
    setDocRef('')
    setDocCoverage('')
    setDocNotes('')
    setDocFileName('')
    setDocFileMeta(null)
    toast.success('Document saved as Pending Verification. Authorised staff must verify before clearance.')
  }

  const handleSaveExpense = (fd: FormData) => {
    const amt = Number(expAmount)
    if (!amt || !expRef.trim()) {
      toast.error('Enter a valid amount and receipt reference.')
      return
    }
    const fval = (k: string, fb = '') => String(fd.get(k) ?? '').trim() || fb
    let supplierId = fval('supplierId')
    let supplierName: string | undefined
    if (supplierId === '__new__') {
      const created = addSupplier({
        supplierCode: fval('newSupplierCode', `SUP-${String(suppliers.length + 1).padStart(3, '0')}`).toUpperCase(),
        name: fval('newSupplierName', 'New Supplier'),
        category: fval('newSupplierCategory', 'Fuel & lubricants') as SupplierCategory,
        contactPerson: fval('newSupplierContact', 'Account contact'),
        phone: fval('newSupplierPhone', '+255 7XX XXX XXX'),
        email: fval('newSupplierEmail'),
        tinNumber: fval('newSupplierTin', '100-000-000'),
        vrnNumber: fval('newSupplierVrn') || undefined,
        address: fval('newSupplierAddress', 'Dar es Salaam'),
        city: fval('newSupplierCity', 'Dar es Salaam'),
        paymentTerms: fval('newSupplierPaymentTerms', 'Net 30') as SupplierPaymentTerms,
        bankOrMpesaDetails: fval('newSupplierBank') || undefined,
        status: fval('newSupplierStatus', 'Active') as Supplier['status'],
        notes: fval('newSupplierNotes') || undefined,
      })
      supplierId = created.id
      supplierName = created.name
    } else {
      supplierName = suppliers.find((s) => s.id === supplierId)?.name
    }

    let attachmentId: string | undefined
    const effectiveReceipt = expReceipt.trim() || expFileMeta?.fileName || ''
    if (effectiveReceipt) {
      const lower = effectiveReceipt.toLowerCase()
      const fmt = expFileMeta?.fileFormat ?? (lower.endsWith('.pdf') ? 'PDF' : lower.endsWith('.png') ? 'PNG' : lower.endsWith('.jpeg') ? 'JPEG' : 'JPG')
      const att = uploadAttachment({
        entityType: 'EXPENSE',
        entityId: vehicle.id,
        entityLabel: `Expense ${expRef.trim()} · ${vehicle.registrationNumber}`,
        title: effectiveReceipt,
        category: expCat,
        fileName: effectiveReceipt,
        fileFormat: fmt,
        fileSizeKb: expFileMeta?.fileSizeKb ?? 410,
        mimeType: expFileMeta?.mimeType,
        dataUrl: expFileMeta?.dataUrl,
        referenceNumber: expRef.trim(),
        issueDate: '2026-12-12',
        uploadedBy: 'Anna Mwakalinga',
      })
      attachmentId = att.id
    }
    addExpense({
      vehicleId: vehicle.id,
      date: '2026-12-12',
      category: expCat,
      amountTzs: amt,
      litres: expCat === 'Fuel' && expLitres ? Number(expLitres) : undefined,
      pricePerLitre: expCat === 'Fuel' && expLitres ? Math.round(amt / Number(expLitres)) : undefined,
      odometerKm: expOdometer ? Number(expOdometer) : undefined,
      description: expDesc.trim() || `${expCat} expense for ${vehicle.registrationNumber}`,
      reference: expRef.trim(),
      responsiblePerson: assignedDriver?.fullName ?? 'Transport Manager',
      supplierId: supplierId || undefined,
      supplierName,
      approvalStatus: 'Pending',
      attachmentId,
    })
    setExpModalOpen(false)
    setExpAmount('')
    setExpLitres('')
    setExpRef('')
    setExpDesc('')
    setExpReceipt('')
    setExpFileMeta(null)
    toast.success('Expense submitted for approval.')
  }

  const handleAssignDriver = () => {
    const res = assignDriverToVehicle(vehicle.id, pickDriverId, pickRouteCode)
    if (!res.ok) {
      toast.error(res.error)
      return
    }
    setAssignModalOpen(false)
    toast.success('Driver and route assigned.')
  }

  const handleCreateTrip = () => {
    const res = addTrip({
      name: tripName.trim() || `Trip · ${vehicle.assignedRouteCode ?? 'R-04'}`,
      routeCode: vehicle.assignedRouteCode ?? 'R-04',
      direction: tripDirection,
      date: tripDate || '2026-12-12',
      vehicleId: vehicle.id,
      driverId: vehicle.assignedDriverId ?? '',
      attendantName: tripAttendant.trim() || 'Rehema Peter',
      scheduledDeparture: tripTime,
      status: 'Scheduled',
      expectedStudents: busStudents.length,
      distanceKm: assignedRoute?.distanceKm ?? 18,
    })
    if (!res.ok) {
      toast.error(res.error)
      return
    }
    setTripModalOpen(false)
    toast.success('Trip scheduled.')
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button variant="ghost" size="sm" onClick={onBack} className="h-8 px-2 text-[12.5px] text-[#52645e]">
          <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
          Back to Fleet Directory
        </Button>
        <div className="flex flex-wrap items-center gap-2">
          <Select
            disabled={!canEditFleet}
            value={vehicle.status}
            onValueChange={(val) => {
              if (!val) return
              updateVehicleStatus(vehicle.id, val as BusOperationalStatus)
              toast.success(`Bus status updated to ${val}.`)
            }}
          >
            <SelectTrigger className="h-8 w-[240px] text-[12px]" aria-label="Change bus operational status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ALL_BUS_STATUSES.map((st) => (
                <SelectItem key={st} value={st}>{st}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          {canEditFleet && (
            <Button variant="outline" size="sm" className="h-8 text-[12px]" onClick={openProfileEdit}>
              <Edit3 className="mr-1.5 h-3.5 w-3.5" /> Edit details
            </Button>
          )}
          {canDeleteFleet && (
            <Button variant="outline" size="sm" className="h-8 text-[12px] text-[#bd5c4d] hover:text-[#bd5c4d]" onClick={() => setDeleteProfileOpen(true)}>
              <Trash2 className="mr-1.5 h-3.5 w-3.5" /> Delete bus
            </Button>
          )}
        </div>
      </div>

      {/* Bus Profile Header Card matching Prompt Section 1E */}
      <Card className="records-card">
        <CardContent className="p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="grid h-14 w-18 shrink-0 place-items-center overflow-hidden rounded-xl border border-[#d6e4dc] bg-[#e8f3ee] text-[#176f5f]">
                {vehicle.photoUrl ? (
                  <img src={vehicle.photoUrl} alt={`${vehicle.registrationNumber} photo`} className="h-full w-full object-cover" />
                ) : (
                  <Bus className="h-6 w-6" />
                )}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11.5px] font-bold uppercase tracking-wider text-[#76857f]">BUS PROFILE</span>
                  <span className={cn('status-pill', `status-${busStatusTone(vehicle.status)}`)}>
                    <i />
                    {vehicle.status}
                  </span>
                </div>
                <h1 className="mt-1 text-[22px] font-bold tracking-tight text-[#19332e]">
                  {vehicle.registrationNumber}
                </h1>
                <p className="text-[13px] text-[#52645e]">
                  Fleet ID: <strong>{vehicle.fleetNumber}</strong> · {vehicle.vehicleType} · {vehicle.ownershipType} · Capacity: <strong>{vehicle.seatingCapacity} students</strong>
                </p>
                <p className="mt-1 text-[12px] text-[#76857f]">
                  Current driver:{' '}
                  {assignedDriver ? (
                    <button
                      onClick={() => onOpenDriver(assignedDriver.id)}
                      className="font-semibold text-[#176f5f] underline-offset-2 hover:underline"
                    >
                      {assignedDriver.fullName} ({assignedDriver.staffNumber})
                    </button>
                  ) : (
                    <span>Unassigned</span>
                  )}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {canEditFleet && (
                <Button variant="outline" size="sm" className="h-8 text-[12px]" onClick={() => setAssignModalOpen(true)}>
                  <Users className="mr-1.5 h-3.5 w-3.5" /> Assign driver / route
                </Button>
              )}
              {canCreateTrip && (
                <Button variant="outline" size="sm" className="h-8 text-[12px]" onClick={() => setTripModalOpen(true)}>
                  <Plus className="mr-1.5 h-3.5 w-3.5" /> Schedule trip
                </Button>
              )}
            </div>
          </div>

          {compliance.tripBlocked && (
            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#ebc8be] bg-[#fdf3f0] p-3 text-[13px] text-[#964231]">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <strong className="font-semibold">Dispatch policy alert — New trips blocked</strong>
                <ul className="mt-0.5 list-disc pl-4 text-[12px]">
                  {compliance.blockReasons.map((reason) => (
                    <li key={reason}>{reason}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {/* 6 KPI Summary Tiles from Prompt Section 1E */}
          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
            <div className="rounded-lg border border-[#e6ece8] bg-[#fafcfb] p-3">
              <span className="text-[11.5px] text-[#76857f]">GPS status</span>
              <div className={cn('mt-1 text-[12px] font-semibold', gps?.connectivity === 'Connected' ? 'text-[#176f5f]' : 'text-[#a85e3d]')}>
                {gps?.connectivity ?? 'Unavailable'}
              </div>
              <span className="text-[11px] text-[#8a9690]">{gps?.lastUpdateAt ? 'Heartbeat OK' : 'No tracker'}</span>
            </div>
            <div className="rounded-lg border border-[#e6ece8] bg-[#fafcfb] p-3">
              <span className="text-[11.5px] text-[#76857f]">Current speed</span>
              <div className="mt-1 text-[12px] font-semibold text-[#19332e]">
                {gps?.connectivity === 'Connected' ? `${gps.currentSpeedKmh} km/h` : 'Unavailable'}
              </div>
              <span className="text-[11px] text-[#8a9690]">Limit {vehicle.speedLimitKmh} km/h</span>
            </div>
            <div className="rounded-lg border border-[#e6ece8] bg-[#fafcfb] p-3">
              <span className="text-[11.5px] text-[#76857f]">Legal documents</span>
              <div className={cn('mt-1 text-[12px] font-semibold', compliance.overallStatus === 'Compliant' ? 'text-[#176f5f]' : compliance.overallStatus.startsWith('Restricted') ? 'text-[#bd5c4d]' : 'text-[#a85e3d]')}>
                {compliance.overallStatus}
              </div>
              <span className="text-[11px] text-[#8a9690]">{compliance.verifiedValidCount}/{compliance.requiredCount} verified</span>
            </div>
            <div className="rounded-lg border border-[#e6ece8] bg-[#fafcfb] p-3">
              <span className="text-[11.5px] text-[#76857f]">Maintenance</span>
              <div className={cn('mt-1 text-[12px] font-semibold', vehicle.criticalDefectOpen ? 'text-[#bd5c4d]' : 'text-[#176f5f]')}>
                {vehicle.criticalDefectOpen ? 'Critical defect' : 'Up to date'}
              </div>
              <span className="text-[11px] text-[#8a9690]">{busRepairs.length} repair records</span>
            </div>
            <div className="rounded-lg border border-[#e6ece8] bg-[#fafcfb] p-3">
              <span className="text-[11.5px] text-[#76857f]">Monthly costs</span>
              <div className="mt-1 text-[12px] font-semibold text-[#19332e]">{formatTzs(financials.monthTzs)}</div>
              <span className="text-[11px] text-[#8a9690]">{financials.budgetUtilizationPct}% of budget</span>
            </div>
            <div className="rounded-lg border border-[#e6ece8] bg-[#fafcfb] p-3">
              <span className="text-[11.5px] text-[#76857f]">Assigned route</span>
              <div className="mt-1 text-[12px] font-semibold text-[#19332e]">
                {assignedRoute ? `${assignedRoute.code} · ${assignedRoute.name}` : 'Unassigned'}
              </div>
              <span className="text-[11px] text-[#8a9690]">{busStudents.length} assigned students</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 9 Profile Tabs */}
      <Tabs defaultValue="overview" className="w-full">
        <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1 rounded-xl border border-[#e6ece8] bg-white p-1.5">
          {[
            ['overview', 'Overview'],
            ['legal', `Legal Documents (${compliance.verifiedValidCount}/${compliance.requiredCount})`],
            ['driver', 'Driver'],
            ['gps', 'GPS & Speed'],
            ['routes', 'Routes & Trips'],
            ['maintenance', 'Maintenance'],
            ['expenses', 'Expenses'],
            ['students', `Students (${busStudents.length})`],
            ['history', 'History'],
          ].map(([val, label]) => (
            <TabsTrigger key={val} value={val} className="rounded-lg px-3 py-1.5 text-[12px] data-active:bg-[#e8f3ee] data-active:text-[#176f5f]">
              {label}
            </TabsTrigger>
          ))}
        </TabsList>

        {/* 1. Overview */}
        <TabsContent value="overview" className="mt-3">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card className="records-card">
              <CardHeader><CardTitle className="text-[14px]">Vehicle identity &amp; ownership</CardTitle></CardHeader>
              <CardContent className="grid grid-cols-2 gap-3 text-[12.5px]">
                <div><span className="block text-[11.5px] text-[#76857f]">Registration</span><strong>{vehicle.registrationNumber}</strong></div>
                <div><span className="block text-[11.5px] text-[#76857f]">Fleet number</span><strong>{vehicle.fleetNumber}</strong></div>
                <div><span className="block text-[11.5px] text-[#76857f]">Make &amp; model</span><strong>{vehicle.make} {vehicle.model} ({vehicle.year})</strong></div>
                <div><span className="block text-[11.5px] text-[#76857f]">Colour &amp; seats</span><strong>{vehicle.colour} · {vehicle.seatingCapacity} seats</strong></div>
                <div><span className="block text-[11.5px] text-[#76857f]">Ownership</span><strong>{vehicle.ownershipType}</strong></div>
                <div><span className="block text-[11.5px] text-[#76857f]">Owner / company</span><strong>{vehicle.ownerDetails}</strong></div>
                <div><span className="block text-[11.5px] text-[#76857f]">Current odometer</span><strong>{vehicle.odometerKm.toLocaleString()} km</strong></div>
                <div><span className="block text-[11.5px] text-[#76857f]">Campus / branch</span><strong>{vehicle.branch}</strong></div>
              </CardContent>
            </Card>

            <Card className="records-card">
              <CardHeader><CardTitle className="text-[14px]">Budget &amp; compliance snapshot</CardTitle></CardHeader>
              <CardContent className="space-y-3 text-[12.5px]">
                <div>
                  <div className="mb-1 flex justify-between text-[12px]">
                    <span className="text-[#76857f]">Monthly expenditure vs budget ({formatTzs(vehicle.monthlyBudgetTzs)})</span>
                    <strong>{formatTzs(financials.monthTzs)} ({financials.budgetUtilizationPct}%)</strong>
                  </div>
                  <Progress value={financials.budgetUtilizationPct} />
                </div>
                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <div className="rounded-lg bg-[#f7faf8] p-2.5">
                    <span className="text-[11.5px] text-[#76857f]">Cost per km</span>
                    <div className="font-semibold text-[#19332e]">{formatTzs(financials.costPerKmTzs)}</div>
                  </div>
                  <div className="rounded-lg bg-[#f7faf8] p-2.5">
                    <span className="text-[11.5px] text-[#76857f]">Cost per trip</span>
                    <div className="font-semibold text-[#19332e]">{formatTzs(financials.costPerTripTzs)}</div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          <Card className="records-card mt-4">
            <CardContent className="p-4">
              <VehicleMediaSummaryCard
                key={`${vehicle.id}-${vehicle.photoUrl ?? ''}-${vehicle.markerImageUrl ?? ''}-${vehicle.directionArrowUrl ?? ''}-${vehicle.showDirectionArrow ?? true}`}
                vehicle={vehicle}
                canEdit={canEditFleet}
                onSaveMedia={(updates) => updateVehicle(vehicle.id, updates)}
              />
            </CardContent>
          </Card>
        </TabsContent>

        {/* 2. Legal Documents */}
        <TabsContent value="legal" className="mt-3">
          <Card className="records-card">
            <CardHeader className="records-header">
              <div>
                <CardTitle>Configurable legal-document checklist ({vehicle.vehicleType} · {vehicle.ownershipType})</CardTitle>
                <p>Uploading a file records evidence only — authorised staff must verify official documents before clearance.</p>
              </div>
              {canEditFleet && (
                <Button size="sm" className="primary-action h-8 text-[12px]" onClick={() => openDocModalForReq(requirements[0]?.id ?? 'req-bima')}>
                  <FilePlus2 className="mr-1.5 h-3.5 w-3.5" /> Add / update document
                </Button>
              )}
            </CardHeader>
            <CardContent className="space-y-2.5">
              {requirements.map((req) => {
                const doc = busDocs.find((d) => d.requirementId === req.id)
                const att = doc?.attachmentId ? attachments.find((a) => a.id === doc.attachmentId) : undefined
                const dLeft = daysUntil(doc?.expiryDate)
                return (
                  <div key={req.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e6ece8] bg-white p-3.5">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <strong className="text-[14px] text-[#19332e]">{req.name}</strong>
                        <Badge variant="secondary" className="text-[11px]">{req.category}</Badge>
                        {req.mandatory && <Badge variant="outline" className="text-[11px]">Mandatory</Badge>}
                      </div>
                      {doc ? (
                        <div className="mt-1 text-[12px] text-[#52645e]">
                          Authority: <strong>{doc.issuingAuthority}</strong> · Ref: <strong className="font-mono">{doc.referenceNumber}</strong> · Issued {doc.issueDate} · Expires <strong>{doc.expiryDate}</strong>
                          {dLeft !== null && (
                            <span className={cn('ml-2 font-semibold', dLeft < 0 ? 'text-[#bd5c4d]' : dLeft <= 30 ? 'text-[#a85e3d]' : 'text-[#176f5f]')}>
                              ({dLeft < 0 ? `Expired ${Math.abs(dLeft)}d ago` : `${dLeft}d remaining`})
                            </span>
                          )}
                          {att && (
                            <button
                              type="button"
                              onClick={() => setPreviewDoc(att)}
                              className="mt-1 inline-flex items-center gap-1 text-[11.5px] font-medium text-[#176f5f] hover:underline"
                            >
                              <Eye className="h-3 w-3" /> Attachment: {att.fileName} (v{att.version})
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="mt-1 text-[12px] text-[#a85e3d]">
                          No legal record submitted yet. Upload evidence and record reference number.
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {doc ? (
                        <>
                          <span className={cn('status-pill', doc.verificationStatus === 'Verified' ? 'status-positive' : doc.verificationStatus === 'Expired' || doc.verificationStatus === 'Rejected' ? 'status-negative' : 'status-warning')}>
                            <i />
                            {doc.verificationStatus}
                          </span>
                          {att && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 text-[11.5px]"
                              onClick={() => setPreviewDoc(att)}
                            >
                              <Eye className="mr-1 h-3 w-3" /> Preview
                            </Button>
                          )}
                          {canVerifyDocs && doc.verificationStatus !== 'Verified' && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 text-[11.5px] text-[#176f5f]"
                              onClick={() => {
                                verifyLegalDocument(doc.id, 'Verified')
                                toast.success(`${doc.title} verified.`)
                              }}
                            >
                              <CheckCircle2 className="mr-1 h-3 w-3" /> Verify
                            </Button>
                          )}
                          {canVerifyDocs && doc.verificationStatus === 'Pending Verification' && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 text-[11.5px] text-[#bd5c4d]"
                              onClick={() => {
                                verifyLegalDocument(doc.id, 'Rejected')
                                toast.info(`${doc.title} rejected.`)
                              }}
                            >
                              <XCircle className="mr-1 h-3 w-3" /> Reject
                            </Button>
                          )}
                        </>
                      ) : canEditFleet ? (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 text-[11.5px]"
                          onClick={() => openDocModalForReq(req.id)}
                        >
                          Record document
                        </Button>
                      ) : null}
                    </div>
                  </div>
                )
              })}
            </CardContent>
          </Card>
        </TabsContent>

        {/* 3. Driver */}
        <TabsContent value="driver" className="mt-3">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card className="records-card">
              <CardHeader className="records-header">
                <div><CardTitle>Current assigned driver</CardTitle></div>
                {canEditFleet && (
                  <Button size="sm" variant="outline" className="h-7 text-[12px]" onClick={() => setAssignModalOpen(true)}>Change assignment</Button>
                )}
              </CardHeader>
              <CardContent>
                {assignedDriver ? (
                  <div className="space-y-3">
                    {(() => {
                      const elig = getDriverEligibility(assignedDriver.id)
                      return (
                        <>
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <strong className="text-[14.5px] text-[#19332e]">{assignedDriver.fullName}</strong>
                              <p className="text-[12px] text-[#76857f]">{assignedDriver.staffNumber} · {assignedDriver.phone}</p>
                            </div>
                            <span className={cn('status-pill', elig.eligible ? 'status-positive' : 'status-negative')}>
                              <i />Licence: {elig.licenceStatus}
                            </span>
                          </div>
                          {!elig.eligible && (
                            <div className="rounded-lg border border-[#efd7cf] bg-[#fdf4f1] p-2.5 text-[12px] text-[#9b4f3d]">
                              {elig.reasons.join('. ')}
                            </div>
                          )}
                          <div className="grid grid-cols-3 gap-2 rounded-lg bg-[#f7faf8] p-2.5 text-[12px]">
                            <div><span className="block text-[13px] text-[#76857f]">Punctuality</span><strong>{assignedDriver.punctualityPct}%</strong></div>
                            <div><span className="block text-[13px] text-[#76857f]">Safety score</span><strong>{assignedDriver.safetyScore}/100</strong></div>
                            <div><span className="block text-[13px] text-[#76857f]">Trips / month</span><strong>{assignedDriver.tripsCompletedMonth}</strong></div>
                          </div>
                          <Button size="sm" variant="outline" className="w-full text-[12px]" onClick={() => onOpenDriver(assignedDriver.id)}>
                            Open Full Driver Profile
                          </Button>
                        </>
                      )
                    })()}
                  </div>
                ) : (
                  <p className="text-[13px] text-[#76857f]">No driver currently assigned to this bus.</p>
                )}
              </CardContent>
            </Card>

            <Card className="records-card">
              <CardHeader><CardTitle className="text-[14px]">Assignment history</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {busAssignments.map((a) => {
                  const drv = drivers.find((d) => d.id === a.driverId)
                  return (
                    <div key={a.id} className="flex items-center justify-between rounded-lg border border-[#e6ece8] px-3 py-2 text-[12px]">
                      <div>
                        <strong>{drv?.fullName ?? a.driverId}</strong>
                        <span className="block text-[11.5px] text-[#76857f]">Route {a.routeCode} · Attendant {a.attendantName}</span>
                      </div>
                      <div className="text-right">
                        <Badge variant={a.active ? 'secondary' : 'outline'} className="text-[11px]">{a.active ? 'Active' : 'Past'}</Badge>
                        <span className="mt-0.5 block text-[11px] text-[#8a9690]">{a.startDate}{a.endDate ? ` – ${a.endDate}` : ' – Present'}</span>
                      </div>
                    </div>
                  )
                })}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* 4. GPS & Speed */}
        <TabsContent value="gps" className="mt-3 space-y-4">
          <FleetGpsMap vehicleId={vehicle.id} />

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <Card className="records-card">
              <CardHeader><CardTitle className="text-[14px]">Speed threshold policy</CardTitle></CardHeader>
              <CardContent className="space-y-3 text-[12.5px]">
                <p className="text-[12px] text-[#76857f]">
                  Configure the permitted speed limit for {vehicle.registrationNumber}. Alerts trigger automatically when live GPS exceeds this threshold.
                </p>
                <div className="flex items-center gap-2">
                  <Input
                    type="number"
                    min={20}
                    max={100}
                    disabled={!canEditFleet}
                    value={speedInput}
                    onChange={(e) => setSpeedInput(e.target.value)}
                    className="h-8 w-24 text-[12.5px]"
                  />
                  <span className="text-[12px] text-[#76857f]">km/h</span>
                  {canEditFleet && (
                    <Button
                      size="sm"
                      className="primary-action ml-auto h-8 text-[12px]"
                      onClick={() => {
                        const val = Number(speedInput)
                        if (val < 20 || val > 100) {
                          toast.error('Speed limit must be between 20 and 100 km/h.')
                          return
                        }
                        updateVehicleSpeedLimit(vehicle.id, val)
                        toast.success(`Speed limit updated to ${val} km/h.`)
                      }}
                    >
                      Save limit
                    </Button>
                  )}
                </div>
                <div className="rounded-lg bg-[#f7faf8] p-2.5 text-[12px]">
                  <div>Tracker IMEI: <strong className="font-mono">{gps?.imei ?? 'None'}</strong></div>
                  <div>Provider: <strong>{gps?.provider ?? 'Not installed'}</strong></div>
                </div>
              </CardContent>
            </Card>

            <Card className="records-card">
              <CardHeader><CardTitle className="text-[14px]">Over-speeding events ({busSpeedEvents.length})</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {busSpeedEvents.length === 0 ? (
                  <p className="text-[12px] text-[#76857f]">No overspeed events recorded.</p>
                ) : (
                  busSpeedEvents.map((ev) => (
                    <div key={ev.id} className="rounded-lg border border-[#e6ece8] p-2.5 text-[12px]">
                      <div className="flex items-center justify-between">
                        <strong className="text-[#bd5c4d]">{ev.recordedSpeedKmh} km/h <span className="font-normal text-[#76857f]">(limit {ev.limitKmh})</span></strong>
                        <span className="text-[11px] text-[#8a9690]">{ev.durationSec}s</span>
                      </div>
                      <div className="mt-0.5 text-[11.5px] text-[#52645e]">{ev.location}</div>
                      <div className="mt-1 flex items-center justify-between">
                        <span className="text-[11px] text-[#8a9690]">{ev.timestamp}</span>
                        {ev.acknowledged ? (
                          <Badge variant="secondary" className="text-[11px]">Acknowledged</Badge>
                        ) : canEditFleet ? (
                          <Button size="sm" variant="outline" className="h-7 px-2 text-[12.5px]" onClick={() => { acknowledgeSpeedEvent(ev.id); toast.success('Speed event acknowledged.') }}>
                            Acknowledge
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card className="records-card">
              <CardHeader><CardTitle className="text-[14px]">Route deviations &amp; unplanned stops</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {busDeviations.length === 0 ? (
                  <p className="text-[12px] text-[#76857f]">No deviations or unplanned stops recorded.</p>
                ) : (
                  busDeviations.map((dev) => (
                    <div key={dev.id} className="rounded-lg border border-[#e6ece8] p-2.5 text-[12px]">
                      <div className="flex items-center justify-between">
                        <strong className="text-[#a85e3d]">{dev.type}</strong>
                        <span className="text-[11px] text-[#8a9690]">{dev.durationMin} min</span>
                      </div>
                      <div className="mt-0.5 text-[11.5px] text-[#52645e]">{dev.location}</div>
                      <div className="mt-0.5 text-[11.5px] text-[#76857f]">{dev.notes}</div>
                      <div className="mt-1 flex items-center justify-between">
                        <span className="text-[11px] text-[#8a9690]">{dev.timestamp}</span>
                        {dev.resolved ? (
                          <Badge variant="secondary" className="text-[11px]">Resolved</Badge>
                        ) : canEditFleet ? (
                          <Button size="sm" variant="outline" className="h-7 px-2 text-[12.5px]" onClick={() => { resolveDeviation(dev.id); toast.success('Deviation resolved.') }}>
                            Mark resolved
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* 5. Routes & Trips */}
        <TabsContent value="routes" className="mt-3">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card className="records-card">
              <CardHeader><CardTitle className="text-[14px]">Assigned route corridor</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {assignedRoute ? (
                  <>
                    <div className="mb-2 text-[13px] font-semibold text-[#19332e]">
                      {assignedRoute.code} · {assignedRoute.name} ({assignedRoute.distanceKm} km)
                    </div>
                    {assignedRoute.stops.map((st) => (
                      <div key={st.order} className="flex items-center justify-between rounded-lg border border-[#e6ece8] px-3 py-2 text-[12px]">
                        <div className="flex items-center gap-2">
                          <span className="grid h-5 w-5 place-items-center rounded-full bg-[#e8f3ee] text-[11.5px] font-bold text-[#176f5f]">{st.order}</span>
                          <strong>{st.name}</strong>
                        </div>
                        <span className="text-[11.5px] text-[#76857f]">AM {st.etaMorning} · PM {st.etaAfternoon}</span>
                      </div>
                    ))}
                  </>
                ) : (
                  <p className="text-[13px] text-[#76857f]">No route assigned.</p>
                )}
              </CardContent>
            </Card>

            <Card className="records-card">
              <CardHeader className="records-header">
                <div><CardTitle>Trips on this bus ({busTrips.length})</CardTitle></div>
                {canCreateTrip && (
                  <Button size="sm" variant="outline" className="h-7 text-[12px]" onClick={() => setTripModalOpen(true)}>Schedule trip</Button>
                )}
              </CardHeader>
              <CardContent className="space-y-2">
                {busTrips.map((tr) => (
                  <div key={tr.id} className="flex items-center justify-between rounded-lg border border-[#e6ece8] px-3 py-2.5 text-[12px]">
                    <div>
                      <strong className="text-[#19332e]">{tr.name}</strong>
                      <span className="block text-[11.5px] text-[#76857f]">
                        {tr.date} · Planned {tr.scheduledDeparture} {tr.actualStart ? `· Started ${tr.actualStart}` : ''} {tr.actualArrival ? `· Arrived ${tr.actualArrival}` : ''}
                      </span>
                    </div>
                    <span className={cn('status-pill', tr.status === 'Completed' ? 'status-positive' : tr.status === 'In Progress' ? 'status-warning' : 'status-neutral')}>
                      <i />{tr.status}
                    </span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* 6. Maintenance */}
        <TabsContent value="maintenance" className="mt-3">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card className="records-card">
              <CardHeader><CardTitle className="text-[14px]">Daily vehicle inspections ({busInspections.length})</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {busInspections.map((ins) => (
                  <div key={ins.id} className="rounded-lg border border-[#e6ece8] p-3 text-[12px]">
                    <div className="flex items-center justify-between">
                      <strong>{ins.date} · {ins.time} · {ins.inspectorName}</strong>
                      <span className={cn('status-pill', ins.result === 'Good' ? 'status-positive' : 'status-negative')}>
                        <i />{ins.result} ({ins.passedItems}/{ins.totalItems})
                      </span>
                    </div>
                    <div className="mt-1 text-[11.5px] text-[#76857f]">Odometer: {ins.odometerKm.toLocaleString()} km</div>
                    {ins.defectNotes && <div className="mt-1 text-[12px] text-[#bd5c4d]">{ins.defectNotes}</div>}
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card className="records-card">
              <CardHeader><CardTitle className="text-[14px]">Repair &amp; workshop jobs ({busRepairs.length})</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {busRepairs.length === 0 ? (
                  <p className="text-[12px] text-[#76857f]">No repair jobs recorded.</p>
                ) : (
                  busRepairs.map((rep) => (
                    <div key={rep.id} className="rounded-lg border border-[#e6ece8] p-3 text-[12px]">
                      <div className="flex items-center justify-between">
                        <strong className="font-mono">{rep.jobCode} · {rep.priority}</strong>
                        <span className={cn('status-pill', rep.status === 'Cleared' ? 'status-positive' : rep.status === 'Reported' ? 'status-negative' : 'status-warning')}>
                          <i />{rep.status}
                        </span>
                      </div>
                      <div className="mt-1 font-medium text-[#19332e]">{rep.issue}</div>
                      <div className="mt-0.5 text-[11.5px] text-[#76857f]">Workshop: {rep.workshop} · Est: {formatTzs(rep.estimatedCostTzs)}</div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* 7. Expenses */}
        <TabsContent value="expenses" className="mt-3 space-y-4">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-6">
            <Card className="module-summary"><CardContent><span className="summary-label">Today</span><strong className="text-[17px]">{formatTzs(financials.todayTzs)}</strong></CardContent></Card>
            <Card className="module-summary"><CardContent><span className="summary-label">This week</span><strong className="text-[17px]">{formatTzs(financials.weekTzs)}</strong></CardContent></Card>
            <Card className="module-summary"><CardContent><span className="summary-label">This month</span><strong className="text-[17px]">{formatTzs(financials.monthTzs)}</strong></CardContent></Card>
            <Card className="module-summary"><CardContent><span className="summary-label">This year</span><strong className="text-[17px]">{formatTzs(financials.yearTzs)}</strong></CardContent></Card>
            <Card className="module-summary"><CardContent><span className="summary-label">Fuel efficiency</span><strong className="text-[17px]">{financials.kmPerLitre || '—'} km/L</strong><span className="text-[12.5px] text-[#76857f]">{formatTzs(financials.fuelCostPerKmTzs)}/km</span></CardContent></Card>
            <Card className="module-summary"><CardContent><span className="summary-label">Cost / trip</span><strong className="text-[17px]">{formatTzs(financials.costPerTripTzs)}</strong><span className="text-[12.5px] text-[#76857f]">Maint: {formatTzs(financials.maintenanceTzs)}</span></CardContent></Card>
          </div>

          <Card className="records-card">
            <CardHeader className="records-header">
              <div>
                <CardTitle>Bus expense ledger ({busExpenses.length})</CardTitle>
                <p>Fuel, maintenance, spare parts, insurance, licensing, inspection and trip expenses with receipts.</p>
              </div>
              {canCreateExpense && (
                <Button size="sm" className="primary-action h-8 text-[12px]" onClick={() => setExpModalOpen(true)}>
                  <Plus className="mr-1.5 h-3.5 w-3.5" /> Record expense
                </Button>
              )}
            </CardHeader>
            <CardContent className="space-y-2">
              {busExpenses.map((exp) => {
                const expAtt = exp.attachmentId ? attachments.find((a) => a.id === exp.attachmentId) : undefined
                return (
                <div key={exp.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e6ece8] px-3.5 py-2.5 text-[12px]">
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary" className="text-[11px]">{exp.category}</Badge>
                      <strong className="text-[#19332e]">{exp.description}</strong>
                    </div>
                    <div className="mt-0.5 text-[11.5px] text-[#76857f]">
                      {exp.date} · Ref <span className="font-mono">{exp.reference}</span> · By {exp.responsiblePerson}
                      {exp.litres ? ` · ${exp.litres} L @ ${formatTzs(exp.pricePerLitre ?? 0)}/L` : ''}
                      {exp.odometerKm ? ` · Odo ${exp.odometerKm.toLocaleString()} km` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <strong className="text-[14px] text-[#19332e]">{formatTzs(exp.amountTzs)}</strong>
                    <span className={cn('status-pill', exp.approvalStatus === 'Approved' ? 'status-positive' : exp.approvalStatus === 'Rejected' ? 'status-negative' : 'status-warning')}>
                      <i />{exp.approvalStatus}
                    </span>
                    {expAtt && (
                      <Button size="sm" variant="outline" className="h-7 px-2 text-[12.5px]" onClick={() => setPreviewDoc(expAtt)}>
                        <Eye className="mr-1 h-3 w-3" /> Receipt
                      </Button>
                    )}
                    {canApproveFinance && exp.approvalStatus === 'Pending' && (
                      <Button size="sm" variant="outline" className="h-7 px-2 text-[12.5px]" onClick={() => { updateExpenseApproval(exp.id, 'Approved'); toast.success('Expense approved.') }}>
                        Approve
                      </Button>
                    )}
                    {canDeleteExpense && (
                      <Button size="sm" variant="outline" className="h-7 px-2 text-[12.5px] text-[#bd5c4d] hover:text-[#bd5c4d]" onClick={() => setDeleteExpId(exp.id)}>
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    )}
                  </div>
                </div>
                )
              })}
            </CardContent>
          </Card>
        </TabsContent>

        {/* 8. Students */}
        <TabsContent value="students" className="mt-3">
          <Card className="records-card">
            <CardHeader>
              <CardTitle className="text-[14px]">Students assigned to {vehicle.registrationNumber} ({busStudents.length})</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {busStudents.length === 0 ? (
                <p className="text-[12px] text-[#76857f]">No students assigned to this bus.</p>
              ) : (
                busStudents.map((stu) => (
                  <div key={stu.id} className="flex items-center justify-between rounded-xl border border-[#e6ece8] px-3.5 py-2.5 text-[12px]">
                    <div>
                      <strong className="text-[14.5px] text-[#19332e]">{stu.fullName}</strong>
                      <span className="block text-[11.5px] text-[#76857f]">
                        {stu.admissionNumber} · {stu.className} · Stop: <strong>{stu.assignedStop}</strong> · Guardian: {stu.guardianName} ({stu.guardianPhone})
                      </span>
                    </div>
                    <Button size="sm" variant="outline" className="h-7 text-[11.5px]" onClick={() => onOpenStudent(stu.id)}>
                      View Transport Evidence
                    </Button>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* 9. History */}
        <TabsContent value="history" className="mt-3">
          <Card className="records-card">
            <CardHeader><CardTitle className="text-[14px]">Bus audit &amp; activity trail ({busAudit.length})</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {busAudit.length === 0 ? (
                <p className="text-[12px] text-[#76857f]">No audit events recorded for this bus yet.</p>
              ) : (
                busAudit.map((log) => (
                  <div key={log.id} className="flex items-start justify-between gap-3 rounded-lg border border-[#e6ece8] px-3 py-2 text-[12px]">
                    <div>
                      <strong className="text-[#19332e]">{log.action}</strong>
                      <p className="text-[11.5px] text-[#52645e]">{log.details}</p>
                    </div>
                    <div className="text-right shrink-0 text-[11px] text-[#8a9690]">
                      <div>{log.actorName} ({log.actorRole})</div>
                      <div>{log.timestamp}</div>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Add / Update Legal Document Dialog */}
      <Dialog open={docModalOpen} onOpenChange={setDocModalOpen}>
        <DialogContent className="action-dialog">
          <DialogHeader>
            <DialogTitle>Record legal document · {vehicle.registrationNumber}</DialogTitle>
            <DialogDescription>
              Saved documents remain Pending Verification until reviewed by authorised staff.
            </DialogDescription>
          </DialogHeader>
          <div className="dialog-fields">
            <div className="record-form-field record-form-field-wide">
              <label>Document requirement</label>
              <Select value={docReqId} onValueChange={(v) => v && openDocModalForReq(v)}>
                <SelectTrigger><SelectValue>{(val: string | null) => requirements.find((r) => r.id === val)?.name ?? 'Select requirement'}</SelectValue></SelectTrigger>
                <SelectContent>
                  {requirements.map((r) => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="record-form-field">
              <label>Issuing authority <span>*</span></label>
              <Input placeholder="e.g. LATRA / Jubilee Insurance" value={docAuthority} onChange={(e) => setDocAuthority(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Reference / policy number <span>*</span></label>
              <Input placeholder="e.g. POL-2027-0091" value={docRef} onChange={(e) => setDocRef(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Coverage / permit type</label>
              <Input placeholder="e.g. Comprehensive PSV" value={docCoverage} onChange={(e) => setDocCoverage(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Issue date</label>
              <Input type="date" value={docIssue} onChange={(e) => setDocIssue(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Expiry / renewal date</label>
              <Input type="date" value={docExpiry} onChange={(e) => setDocExpiry(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Attach document file (PDF / JPG / PNG)</label>
              <Input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                onChange={async (e) => {
                  const f = e.target.files?.[0]
                  if (!f) {
                    setDocFileMeta(null)
                    return
                  }
                  try {
                    const meta = await readUploadedFile(f)
                    setDocFileMeta(meta)
                    setDocFileName(meta.fileName)
                  } catch {
                    setDocFileName(f.name)
                  }
                }}
              />
              {docFileMeta && (
                <span className="mt-1 block text-[11.5px] text-[#176f5f]">
                  Ready for preview: {docFileMeta.fileName} ({docFileMeta.fileSizeKb} KB)
                </span>
              )}
            </div>
            <div className="record-form-field">
              <label>File name / label</label>
              <Input placeholder="e.g. Insurance_Certificate_2027.pdf" value={docFileName} onChange={(e) => setDocFileName(e.target.value)} />
            </div>
            <div className="record-form-field record-form-field-wide">
              <label>Compliance notes</label>
              <Input placeholder="Optional inspection or verification notes" value={docNotes} onChange={(e) => setDocNotes(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDocModalOpen(false)}>Cancel</Button>
            <Button className="primary-action" onClick={handleSaveLegalDoc}>Save document</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Expense Dialog */}
      <Dialog open={expModalOpen} onOpenChange={setExpModalOpen}>
        <DialogContent className="action-dialog">
          <DialogHeader>
            <DialogTitle>Record bus expense · {vehicle.registrationNumber}</DialogTitle>
            <DialogDescription>Every expense requires a receipt reference, supplier and approval status.</DialogDescription>
          </DialogHeader>
          <form
            id="bus-expense-form"
            onSubmit={(e) => {
              e.preventDefault()
              handleSaveExpense(new FormData(e.currentTarget))
            }}
          >
            <div className="dialog-fields">
              <div className="record-form-field">
                <label>Expense category</label>
                <Select value={expCat} onValueChange={(v) => setExpCat((v ?? 'Fuel') as ExpenseCategory)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {(['Fuel', 'Maintenance', 'Spare parts', 'Insurance', 'Licensing', 'Inspection', 'Trip expenses', 'Other costs'] as ExpenseCategory[]).map((c) => (
                      <SelectItem key={c} value={c}>{c}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="record-form-field">
                <label>Amount (TZS) <span>*</span></label>
                <Input type="number" placeholder="150000" value={expAmount} onChange={(e) => setExpAmount(e.target.value)} />
              </div>
              {expCat === 'Fuel' && (
                <div className="record-form-field">
                  <label>Fuel litres</label>
                  <Input type="number" placeholder="45" value={expLitres} onChange={(e) => setExpLitres(e.target.value)} />
                </div>
              )}
              <div className="record-form-field">
                <label>Odometer (km)</label>
                <Input type="number" value={expOdometer} onChange={(e) => setExpOdometer(e.target.value)} />
              </div>
              <div className="record-form-field">
                <label>Receipt / invoice reference <span>*</span></label>
                <Input placeholder="FUEL-1029" value={expRef} onChange={(e) => setExpRef(e.target.value)} />
              </div>
              <div className="record-form-field">
                <label>Receipt / invoice file</label>
                <Input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  onChange={async (e) => {
                    const f = e.target.files?.[0]
                    if (!f) {
                      setExpFileMeta(null)
                      return
                    }
                    try {
                      const meta = await readUploadedFile(f)
                      setExpFileMeta(meta)
                      setExpReceipt(meta.fileName)
                    } catch {
                      setExpReceipt(f.name)
                    }
                  }}
                />
                {expFileMeta && (
                  <span className="mt-1 block text-[11.5px] text-[#176f5f]">
                    Ready for preview: {expFileMeta.fileName} ({expFileMeta.fileSizeKb} KB)
                  </span>
                )}
              </div>
              <div className="record-form-field">
                <label>Receipt filename label</label>
                <Input placeholder="Receipt_1029.jpg" value={expReceipt} onChange={(e) => setExpReceipt(e.target.value)} />
              </div>
              <SupplierPicker label="Vendor / supplier" defaultCategory="Fuel & lubricants" />
              <div className="record-form-field record-form-field-wide">
                <label>Description</label>
                <Input placeholder="Station, workshop or expense notes" value={expDesc} onChange={(e) => setExpDesc(e.target.value)} />
              </div>
            </div>
          </form>
          <DialogFooter>
            <Button variant="outline" onClick={() => setExpModalOpen(false)}>Cancel</Button>
            <Button className="primary-action" type="submit" form="bus-expense-form">Submit expense</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Assign Driver & Route Dialog */}
      <Dialog open={assignModalOpen} onOpenChange={setAssignModalOpen}>
        <DialogContent className="action-dialog">
          <DialogHeader>
            <DialogTitle>Assign driver &amp; route · {vehicle.registrationNumber}</DialogTitle>
            <DialogDescription>Drivers with expired driving licences and buses with expired mandatory docs or safety defects are blocked by school policy.</DialogDescription>
          </DialogHeader>
          <div className="dialog-fields">
            <div className="record-form-field">
              <label>Driver</label>
              <Select value={pickDriverId} onValueChange={(v) => setPickDriverId(v ?? pickDriverId)}>
                <SelectTrigger><SelectValue>{(val: string | null) => drivers.find((d) => d.id === val)?.fullName ?? 'Select driver'}</SelectValue></SelectTrigger>
                <SelectContent>
                  {drivers.map((d) => {
                    const elig = getDriverEligibility(d.id)
                    return <SelectItem key={d.id} value={d.id}>{d.fullName} ({elig.licenceStatus})</SelectItem>
                  })}
                </SelectContent>
              </Select>
            </div>
            <div className="record-form-field">
              <label>Route</label>
              <Select value={pickRouteCode} onValueChange={(v) => setPickRouteCode(v ?? pickRouteCode)}>
                <SelectTrigger>
                  <SelectValue>
                    {(val: string | null) => {
                      const r = routes.find((x) => x.code === val)
                      return r ? `${r.code} · ${r.name}` : val ?? 'Select route'
                    }}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {routes.map((r) => <SelectItem key={r.code} value={r.code}>{r.code} · {r.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAssignModalOpen(false)}>Cancel</Button>
            <Button className="primary-action" onClick={handleAssignDriver}>Confirm assignment</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Schedule Trip Dialog */}
      <Dialog open={tripModalOpen} onOpenChange={setTripModalOpen}>
        <DialogContent className="action-dialog">
          <DialogHeader>
            <DialogTitle>Schedule trip · {vehicle.registrationNumber}</DialogTitle>
            <DialogDescription>System checks vehicle compliance and assigned driver licence before scheduling.</DialogDescription>
          </DialogHeader>
          <div className="dialog-fields">
            <div className="record-form-field record-form-field-wide">
              <label>Trip name</label>
              <Input value={tripName} onChange={(e) => setTripName(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Direction</label>
              <Select value={tripDirection} onValueChange={(v) => setTripDirection((v ?? 'Morning pickup') as 'Morning pickup' | 'Afternoon return')}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Morning pickup">Morning pickup</SelectItem>
                  <SelectItem value="Afternoon return">Afternoon return</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="record-form-field">
              <label>Service date</label>
              <Input type="date" value={tripDate} onChange={(e) => setTripDate(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Planned departure</label>
              <Input type="time" value={tripTime} onChange={(e) => setTripTime(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Bus attendant</label>
              <Input value={tripAttendant} onChange={(e) => setTripAttendant(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTripModalOpen(false)}>Cancel</Button>
            <Button className="primary-action" onClick={handleCreateTrip}>Schedule trip</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Profile Details Dialog */}
      <Dialog open={editProfileOpen} onOpenChange={setEditProfileOpen}>
        <DialogContent className="action-dialog">
          <DialogHeader>
            <DialogTitle>Edit bus profile · {vehicle.registrationNumber}</DialogTitle>
            <DialogDescription>Update vehicle identity, seating, budget and odometer details.</DialogDescription>
          </DialogHeader>
          <div className="dialog-fields">
            <div className="record-form-field">
              <label>Registration number <span>*</span></label>
              <Input value={epPlate} onChange={(e) => setEpPlate(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Fleet ID <span>*</span></label>
              <Input value={epFleetNo} onChange={(e) => setEpFleetNo(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Make</label>
              <Input value={epMake} onChange={(e) => setEpMake(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Model</label>
              <Input value={epModel} onChange={(e) => setEpModel(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Year</label>
              <Input type="number" value={epYear} onChange={(e) => setEpYear(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Seating capacity</label>
              <Input type="number" value={epCapacity} onChange={(e) => setEpCapacity(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Colour</label>
              <Input value={epColour} onChange={(e) => setEpColour(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Monthly budget (TZS)</label>
              <Input type="number" value={epBudget} onChange={(e) => setEpBudget(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Odometer (km)</label>
              <Input type="number" value={epOdometer} onChange={(e) => setEpOdometer(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Campus / branch</label>
              <Select value={epBranch} onValueChange={(v) => setEpBranch(v ?? (schoolCampuses[0] ?? 'Main Campus'))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {schoolCampuses.map((c) => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="record-form-field record-form-field-wide">
              <label>Owner / leasing company</label>
              <Input value={epOwnerDetails} onChange={(e) => setEpOwnerDetails(e.target.value)} />
            </div>
            <div className="record-form-field record-form-field-wide">
              <VehicleMediaConfigFields
                draft={epMedia}
                onChange={setEpMedia}
                previewVehicle={{
                  id: vehicle.id,
                  fleetNumber: epFleetNo || vehicle.fleetNumber,
                  registrationNumber: epPlate || vehicle.registrationNumber,
                  speedLimitKmh: vehicle.speedLimitKmh,
                }}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditProfileOpen(false)}>Cancel</Button>
            <Button className="primary-action" onClick={handleSaveProfileEdit}>Save changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Bus Profile Confirmation */}
      <Dialog open={deleteProfileOpen} onOpenChange={setDeleteProfileOpen}>
        <DialogContent className="action-dialog">
          <DialogHeader>
            <DialogTitle>Delete vehicle {vehicle.registrationNumber}?</DialogTitle>
            <DialogDescription>
              This permanently removes {vehicle.registrationNumber} ({vehicle.fleetNumber}) from the fleet and clears linked driver/student assignments.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteProfileOpen(false)}>Cancel</Button>
            <Button
              variant="destructive"
              onClick={() => {
                const label = vehicle.registrationNumber
                deleteVehicle(vehicle.id)
                setDeleteProfileOpen(false)
                toast.success(`Removed vehicle ${label}.`)
                onBack()
              }}
            >
              Delete bus
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Expense Confirmation */}
      <Dialog open={Boolean(deleteExpId)} onOpenChange={(o) => !o && setDeleteExpId(null)}>
        <DialogContent className="action-dialog">
          <DialogHeader>
            <DialogTitle>Delete expense record?</DialogTitle>
            <DialogDescription>This removes the selected expense entry from the vehicle ledger.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteExpId(null)}>Cancel</Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (!deleteExpId) return
                deleteExpense(deleteExpId)
                setDeleteExpId(null)
                toast.success('Expense deleted.')
              }}
            >
              Delete expense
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
