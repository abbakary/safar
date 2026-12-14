'use client'

import { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle, Bus, CheckCircle2, Edit3, MapPin, Plus, Route as RouteIcon,
  ShieldCheck, Trash2, Users,
} from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { TODAY_ISO } from '@/lib/school-ops/seed-data'
import { useSchoolOps } from '@/lib/school-ops/store'
import type { TransportRoute } from '@/lib/school-ops/types'
import { cn } from '@/lib/utils'

const ALL_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']

export function RouteAssignmentModule() {
  const {
    students,
    routes,
    vehicles,
    drivers,
    assignments,
    studentAssignments,
    getGuardiansForStudent,
    getBusCompliance,
    getDriverEligibility,
    canCreateModule,
    canEditModule,
    canDeleteModule,
    assignStudentTransport,
    addTransportRoute,
    updateTransportRoute,
    deleteTransportRoute,
    toggleRouteStatus,
  } = useSchoolOps()

  const canCreateRoute = canCreateModule('Trips & routes')
  const canEditRoute = canEditModule('Trips & routes')
  const canDeleteRoute = canDeleteModule('Trips & routes')

  const [selectedStudentId, setSelectedStudentId] = useState(students[0]?.id ?? 'stu-001')
  const selectedStudent = students.find((s) => s.id === selectedStudentId) ?? students[0]

  const [routeCode, setRouteCode] = useState(selectedStudent?.routeCode || (routes[0]?.code ?? 'R-04'))
  const [pickupStop, setPickupStop] = useState(selectedStudent?.pickupStop || selectedStudent?.assignedStop || '')
  const [dropoffStop, setDropoffStop] = useState(selectedStudent?.dropoffStop || selectedStudent?.assignedStop || '')
  const [vehicleId, setVehicleId] = useState(selectedStudent?.assignedVehicleId || (vehicles[0]?.id ?? 'veh-001'))
  const [driverId, setDriverId] = useState(vehicles[0]?.assignedDriverId || (drivers[0]?.id ?? 'drv-001'))
  const [attendantName, setAttendantName] = useState('Rehema Peter')
  const [direction, setDirection] = useState<'Morning' | 'Afternoon' | 'Both'>('Both')
  const [scheduleDays, setScheduleDays] = useState<string[]>(ALL_DAYS)
  const [effectiveDate, setEffectiveDate] = useState(TODAY_ISO)

  // New Route modal
  const [routeModalOpen, setRouteModalOpen] = useState(false)
  const [newCode, setNewCode] = useState(`R-0${routes.length + 1}`)
  const [newName, setNewName] = useState('')
  const [newBranch, setNewBranch] = useState('Main Campus')
  const [newDistance, setNewDistance] = useState('16')
  const [newSpeedLimit, setNewSpeedLimit] = useState('50')
  const [newCapacity, setNewCapacity] = useState('28')
  const [newStopsText, setNewStopsText] = useState('Mikocheni B (06:20), Victoria Junction (06:40), Morocco Square (06:55)')

  // Edit / Delete Route state
  const [editRouteTarget, setEditRouteTarget] = useState<TransportRoute | null>(null)
  const [deleteRouteTarget, setDeleteRouteTarget] = useState<TransportRoute | null>(null)
  const [erName, setErName] = useState('')
  const [erBranch, setErBranch] = useState('Main Campus')
  const [erDistance, setErDistance] = useState('16')
  const [erSpeedLimit, setErSpeedLimit] = useState('50')
  const [erCapacity, setErCapacity] = useState('28')
  const [erDirection, setErDirection] = useState<'Morning & Afternoon' | 'Morning only' | 'Afternoon only'>('Morning & Afternoon')
  const [erStopsText, setErStopsText] = useState('')

  const openEditRoute = (r: TransportRoute) => {
    setEditRouteTarget(r)
    setErName(r.name)
    setErBranch(r.branch)
    setErDistance(String(r.distanceKm))
    setErSpeedLimit(String(r.speedLimitKmh))
    setErCapacity(String(r.capacity ?? 28))
    setErDirection(r.direction ?? 'Morning & Afternoon')
    setErStopsText(
      r.stops
        .filter((s) => s.name !== 'Mwangaza Academy')
        .map((s) => `${s.name} (${s.etaMorning})`)
        .join(', '),
    )
  }

  const handleSaveEditRoute = () => {
    if (!editRouteTarget || !erName.trim()) {
      toast.error('Route name is required.')
      return
    }
    const rawStops = erStopsText.split(',').map((s) => s.trim()).filter(Boolean)
    const stops: TransportRoute['stops'] = [
      ...rawStops.map((s, idx) => {
        const cleanName = s.replace(/\([^)]*\)/g, '').trim()
        const etaMatch = s.match(/\(([^)]+)\)/)
        const existingStop = editRouteTarget.stops[idx]
        return {
          order: idx + 1,
          name: cleanName || `Stop ${idx + 1}`,
          zone: existingStop?.zone ?? 'Configured Stop',
          etaMorning: etaMatch?.[1] ?? existingStop?.etaMorning ?? `06:${String(15 + idx * 15).padStart(2, '0')}`,
          etaAfternoon: existingStop?.etaAfternoon ?? `16:${String(15 - idx * 10).padStart(2, '0')}`,
          mapX: existingStop?.mapX ?? 18 + idx * 18,
          mapY: existingStop?.mapY ?? 32 + idx * 8,
          lat: existingStop?.lat,
          lng: existingStop?.lng,
        }
      }),
      {
        order: rawStops.length + 1,
        name: 'Mwangaza Academy',
        zone: 'Campus Gate',
        etaMorning: '07:20',
        etaAfternoon: '15:30',
        mapX: 78,
        mapY: 58,
      },
    ]
    updateTransportRoute(editRouteTarget.code, {
      name: erName.trim(),
      branch: erBranch || editRouteTarget.branch,
      distanceKm: Number(erDistance) || editRouteTarget.distanceKm,
      speedLimitKmh: Number(erSpeedLimit) || editRouteTarget.speedLimitKmh,
      capacity: Number(erCapacity) || editRouteTarget.capacity,
      direction: erDirection,
      stops: rawStops.length > 0 ? stops : editRouteTarget.stops,
    })
    toast.success(`Updated route ${editRouteTarget.code}.`)
    setEditRouteTarget(null)
  }

  useEffect(() => {
    if (!selectedStudent) return
    const nextRoute = selectedStudent.routeCode && selectedStudent.routeCode !== 'NO-BUS' ? selectedStudent.routeCode : (routes[0]?.code ?? 'R-04')
    setRouteCode(nextRoute)
    const r = routes.find((x) => x.code === nextRoute)
    setPickupStop(selectedStudent.pickupStop || selectedStudent.assignedStop || r?.stops[0]?.name || '')
    setDropoffStop(selectedStudent.dropoffStop || selectedStudent.assignedStop || r?.stops[0]?.name || '')
    const matchedVeh = vehicles.find((v) => v.id === selectedStudent.assignedVehicleId) ?? vehicles.find((v) => v.assignedRouteCode === nextRoute) ?? vehicles[0]
    if (matchedVeh) {
      setVehicleId(matchedVeh.id)
      setDriverId(matchedVeh.assignedDriverId ?? drivers[0]?.id ?? 'drv-001')
      const activeCrew = assignments.find((a) => a.vehicleId === matchedVeh.id && a.active)
      if (activeCrew) setAttendantName(activeCrew.attendantName)
    }
    setDirection(selectedStudent.serviceDirection ?? 'Both')
    setScheduleDays(selectedStudent.scheduleDays?.length ? selectedStudent.scheduleDays : ALL_DAYS)
    setEffectiveDate(selectedStudent.transportStartDate ?? TODAY_ISO)
  }, [selectedStudentId])

  const activeRouteObj = routes.find((r) => r.code === routeCode) ?? routes[0]
  const stopOptions = activeRouteObj?.stops.filter((s) => s.name !== 'Mwangaza Academy') ?? []

  const busComp = getBusCompliance(vehicleId)
  const drvElig = getDriverEligibility(driverId)
  const linkedGuardians = selectedStudent ? getGuardiansForStudent(selectedStudent.id) : []

  const readinessChecks = useMemo(() => {
    const stuOk = Boolean(selectedStudent && selectedStudent.status !== 'Draft' && selectedStudent.status !== 'Inactive')
    const guardOk = linkedGuardians.some((g) => g.link.approvalStatus === 'Approved')
    const stopsOk = Boolean(routeCode && pickupStop && dropoffStop)
    const fleetOk = !busComp.tripBlocked && drvElig.eligible
    const schedOk = scheduleDays.length > 0 && Boolean(effectiveDate)
    return [
      { label: 'Student registered & active', ok: stuOk, detail: selectedStudent ? `${selectedStudent.fullName} (${selectedStudent.status})` : 'Select student' },
      { label: 'Parent / guardian linked', ok: guardOk, detail: guardOk ? `${linkedGuardians.length} linked contact(s)` : 'Add a guardian link first' },
      { label: 'Route & stops selected', ok: stopsOk, detail: stopsOk ? `${routeCode} · ${pickupStop} → ${dropoffStop}` : 'Choose route and stops' },
      { label: 'Bus & driver compliant', ok: fleetOk, detail: fleetOk ? 'Vehicle legal & driver licence valid' : [...busComp.blockReasons, ...drvElig.reasons][0] ?? 'Blocked' },
      { label: 'Weekly schedule active', ok: schedOk, detail: `${direction} · ${scheduleDays.join(', ')}` },
    ]
  }, [selectedStudent, linkedGuardians, routeCode, pickupStop, dropoffStop, busComp, drvElig, scheduleDays, effectiveDate, direction])

  const handleSaveAssignment = () => {
    if (!selectedStudent) return
    const res = assignStudentTransport({
      studentId: selectedStudent.id,
      routeCode,
      pickupStop,
      dropoffStop,
      vehicleId,
      driverId,
      attendantName,
      direction,
      scheduleDays,
      effectiveStartDate: effectiveDate,
    })
    if (!res.ok) {
      toast.error(res.message)
      return
    }
    toast.success(res.message)
  }

  const handleCreateRoute = () => {
    if (!newCode.trim() || !newName.trim()) {
      toast.error('Enter route code and route name.')
      return
    }
    const rawStops = newStopsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    const stops: TransportRoute['stops'] = [
      ...rawStops.map((s, idx) => {
        const cleanName = s.replace(/\([^)]*\)/g, '').trim()
        const etaMatch = s.match(/\(([^)]+)\)/)
        return {
          order: idx + 1,
          name: cleanName || `Stop ${idx + 1}`,
          zone: 'Configured Stop',
          etaMorning: etaMatch?.[1] ?? `06:${String(15 + idx * 15).padStart(2, '0')}`,
          etaAfternoon: `16:${String(15 - idx * 10).padStart(2, '0')}`,
          mapX: 18 + idx * 18,
          mapY: 32 + idx * 8,
        }
      }),
      {
        order: rawStops.length + 1,
        name: 'Mwangaza Academy',
        zone: 'Campus Gate',
        etaMorning: '07:20',
        etaAfternoon: '15:30',
        mapX: 78,
        mapY: 58,
      },
    ]

    addTransportRoute({
      code: newCode.trim().toUpperCase(),
      name: newName.trim(),
      branch: newBranch,
      distanceKm: Number(newDistance) || 15,
      speedLimitKmh: Number(newSpeedLimit) || 50,
      direction: 'Morning & Afternoon',
      operatingDays: ALL_DAYS,
      capacity: Number(newCapacity) || 28,
      status: 'Active',
      stops,
    })
    setRouteModalOpen(false)
    toast.success(`Created route ${newCode.trim().toUpperCase()} · ${newName.trim()}`)
  }

  return (
    <div className="space-y-4">
      <div className="welcome-row module-welcome">
        <div>
          <div className="eyebrow"><span className="eyebrow-dot" /> SEPARATE ASSIGNMENT &amp; ROUTE DEFINITION WORKSPACE</div>
          <h1>Routes &amp; student transport assignment</h1>
          <p className="welcome-subtitle">
            Assign students to verified routes, stops, compliant buses, and active schedules separately from student registration.
          </p>
        </div>
        <div className="welcome-actions">
          {canCreateRoute && (
            <Button className="primary-action" onClick={() => setRouteModalOpen(true)}>
              <Plus className="mr-1 h-3.5 w-3.5" /> Create route
            </Button>
          )}
        </div>
      </div>

      <Tabs defaultValue="assign">
        <TabsList>
          <TabsTrigger value="assign">Student Transport Assignment</TabsTrigger>
          <TabsTrigger value="routes">Routes &amp; Stop Definitions <span>{routes.length}</span></TabsTrigger>
        </TabsList>

        <TabsContent value="assign" className="mt-3 space-y-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Assignment Editor */}
            <Card className="records-card lg:col-span-8">
              <CardHeader className="pb-2">
                <CardTitle className="text-[14.5px]">Assign student to route, stops &amp; bus</CardTitle>
                <p className="text-[12px] text-[#76857f]">
                  Changes automatically sync to the bus attendance roster, driver trip manifest, and Parent Portal.
                </p>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="dialog-fields">
                  <div className="record-form-field">
                    <label>Student <span>*</span></label>
                    <Select value={selectedStudentId} onValueChange={(v) => v && setSelectedStudentId(v)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {students.map((s) => (
                          <SelectItem key={s.id} value={s.id}>
                            {s.fullName} ({s.admissionNumber} · {s.className})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="record-form-field">
                    <label>Assigned route <span>*</span></label>
                    <Select
                      value={routeCode}
                      onValueChange={(v) => {
                        if (!v) return
                        setRouteCode(v)
                        const r = routes.find((x) => x.code === v)
                        const first = r?.stops[0]?.name ?? ''
                        setPickupStop(first)
                        setDropoffStop(first)
                        const vMatch = vehicles.find((vh) => vh.assignedRouteCode === v)
                        if (vMatch) {
                          setVehicleId(vMatch.id)
                          if (vMatch.assignedDriverId) setDriverId(vMatch.assignedDriverId)
                        }
                      }}
                    >
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {routes.map((r) => (
                          <SelectItem key={r.code} value={r.code}>
                            {r.code} · {r.name} ({r.status ?? 'Active'})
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
                            {st.name} · Morning {st.etaMorning}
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
                            {st.name} · Afternoon {st.etaAfternoon}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="record-form-field">
                    <label>Assigned bus <span>*</span></label>
                    <Select
                      value={vehicleId}
                      onValueChange={(v) => {
                        if (!v) return
                        setVehicleId(v)
                        const pickedBus = vehicles.find((vh) => vh.id === v)
                        if (pickedBus?.assignedDriverId) setDriverId(pickedBus.assignedDriverId)
                        const activeCrew = assignments.find((a) => a.vehicleId === v && a.active)
                        if (activeCrew?.attendantName) setAttendantName(activeCrew.attendantName)
                      }}
                    >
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
                    <label>Assigned driver <span>*</span></label>
                    <Select value={driverId} onValueChange={(v) => v && setDriverId(v)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {drivers.map((d) => (
                          <SelectItem key={d.id} value={d.id}>
                            {d.fullName} (Licence: {getDriverEligibility(d.id).licenceStatus})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="record-form-field">
                    <label>Bus attendant</label>
                    <Input value={attendantName} onChange={(e) => setAttendantName(e.target.value)} />
                  </div>
                  <div className="record-form-field">
                    <label>Service direction</label>
                    <Select value={direction} onValueChange={(v) => v && setDirection(v as typeof direction)}>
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
                    <Input type="date" value={effectiveDate} onChange={(e) => setEffectiveDate(e.target.value)} />
                  </div>
                  <div className="record-form-field">
                    <label>Schedule days</label>
                    <div className="flex flex-wrap gap-1 pt-1">
                      {ALL_DAYS.map((day) => {
                        const on = scheduleDays.includes(day)
                        return (
                          <button
                            key={day}
                            type="button"
                            onClick={() =>
                              setScheduleDays((prev) => (prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]))
                            }
                            className={cn(
                              'rounded-md border px-2.5 py-1 text-[12px] font-semibold',
                              on ? 'border-[#176f5f] bg-[#e8f3ee] text-[#176f5f]' : 'border-[#e6ece8] bg-white text-[#76857f]',
                            )}
                          >
                            {day}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                </div>

                {canEditRoute && (
                  <div className="flex justify-end pt-2">
                    <Button className="primary-action" onClick={handleSaveAssignment}>
                      <ShieldCheck className="mr-1 h-4 w-4" /> Save &amp; validate transport assignment
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* 5-Point Readiness Checklist */}
            <Card className="records-card lg:col-span-4">
              <CardHeader className="pb-2">
                <CardTitle className="text-[14px]">Transport readiness checklist</CardTitle>
                <p className="text-[12px] text-[#76857f]">Policy gate before dispatch &amp; live tracking</p>
              </CardHeader>
              <CardContent className="space-y-2">
                {readinessChecks.map((chk) => (
                  <div
                    key={chk.label}
                    className={cn(
                      'flex items-start gap-2.5 rounded-xl border p-2.5 text-[12px]',
                      chk.ok ? 'border-[#d6e7dd] bg-[#f4faf6]' : 'border-[#ebc8be] bg-[#fdf4f1]',
                    )}
                  >
                    {chk.ok ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#176f5f]" />
                    ) : (
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#bd5c4d]" />
                    )}
                    <div>
                      <strong className={chk.ok ? 'text-[#19332e]' : 'text-[#964231]'}>{chk.label}</strong>
                      <div className="text-[11.5px] text-[#76857f]">{chk.detail}</div>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          {/* Active Student Assignment Registry */}
          <Card className="records-card">
            <CardHeader className="pb-2">
              <CardTitle className="text-[14px]">Active student transport assignments ({studentAssignments.filter((a) => a.active).length})</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {studentAssignments.filter((a) => a.active).map((asg) => {
                const stu = students.find((s) => s.id === asg.studentId)
                const bus = vehicles.find((v) => v.id === asg.vehicleId)
                const drv = drivers.find((d) => d.id === asg.driverId)
                return (
                  <div key={asg.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e6ece8] bg-white px-3.5 py-2.5 text-[12px]">
                    <div>
                      <strong className="text-[14.5px] text-[#19332e]">{stu?.fullName ?? asg.studentId}</strong>{' '}
                      <span className="text-[#76857f]">({stu?.className})</span>
                      <div className="text-[11.5px] text-[#52645e]">
                        Route <strong>{asg.routeCode}</strong> · Pickup <strong>{asg.pickupStop}</strong> → Drop-off <strong>{asg.dropoffStop}</strong> · {asg.direction} ({asg.scheduleDays.join(', ')})
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-semibold text-[#176f5f]">{bus?.registrationNumber ?? asg.vehicleId} · {drv?.fullName ?? 'Driver'}</div>
                      <div className="text-[11px] text-[#8a9690]">Effective {asg.effectiveStartDate} · Attendant {asg.attendantName}</div>
                    </div>
                  </div>
                )
              })}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="routes" className="mt-3 grid grid-cols-1 gap-4 lg:grid-cols-2">
          {routes.map((route) => {
            const routeBuses = vehicles.filter((v) => v.assignedRouteCode === route.code)
            const ridersCount = students.filter((s) => s.routeCode === route.code && s.requiresTransport !== false).length
            return (
              <Card key={route.code} className="records-card">
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <Badge className="bg-[#e8f3ee] font-mono text-[11.5px] text-[#176f5f]">{route.code}</Badge>
                        <span className={cn('status-pill', route.status === 'Paused' ? 'status-warning' : 'status-positive')}>
                          <i />{route.status ?? 'Active'}
                        </span>
                      </div>
                      <CardTitle className="mt-1 text-[14px]">{route.name}</CardTitle>
                      <p className="text-[12px] text-[#76857f]">
                        {route.branch} · {route.distanceKm} km · Limit {route.speedLimitKmh} km/h · Riders {ridersCount}/{route.capacity ?? 28}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {canEditRoute && (
                        <>
                          <Button size="sm" variant="outline" className="h-7 px-2 text-[11.5px]" onClick={() => openEditRoute(route)}>
                            <Edit3 className="mr-1 h-3 w-3" /> Edit
                          </Button>
                          <Button size="sm" variant="outline" className="h-7 px-2 text-[11.5px]" onClick={() => toggleRouteStatus(route.code)}>
                            {route.status === 'Paused' ? 'Activate' : 'Pause'}
                          </Button>
                        </>
                      )}
                      {canDeleteRoute && (
                        <Button size="sm" variant="outline" className="h-7 px-2 text-[11.5px] text-[#bd5c4d] hover:text-[#bd5c4d]" onClick={() => setDeleteRouteTarget(route)}>
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      )}
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2">
                  <div className="flex flex-wrap gap-1.5 text-[11.5px] text-[#52645e]">
                    <span>Direction: <strong>{route.direction ?? 'Morning & Afternoon'}</strong></span>
                    <span>·</span>
                    <span>Buses: <strong>{routeBuses.map((b) => b.registrationNumber).join(', ') || 'Unassigned'}</strong></span>
                  </div>
                  <div className="space-y-1">
                    {route.stops.map((st) => (
                      <div key={st.order} className="flex items-center justify-between rounded-lg border border-[#eff3f0] bg-[#fafcfb] px-2.5 py-1.5 text-[12px]">
                        <div className="flex items-center gap-2">
                          <span className="grid h-5 w-5 place-items-center rounded-full bg-[#e8f3ee] text-[11.5px] font-bold text-[#176f5f]">
                            {st.order}
                          </span>
                          <div>
                            <strong className="text-[#19332e]">{st.name}</strong>
                            {st.zone && <span className="ml-1.5 text-[12.5px] text-[#76857f]">{st.zone}</span>}
                          </div>
                        </div>
                        <span className="font-mono text-[11.5px] text-[#52645e]">AM {st.etaMorning} · PM {st.etaAfternoon}</span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </TabsContent>
      </Tabs>

      {/* Create Route Modal */}
      <Dialog open={routeModalOpen} onOpenChange={setRouteModalOpen}>
        <DialogContent className="action-dialog">
          <DialogHeader>
            <DialogTitle>Create reusable transport route &amp; stops</DialogTitle>
            <DialogDescription>
              Define ordered stops, AM/PM ETAs, capacity, and corridor speed limits. Daily trips reference this route template.
            </DialogDescription>
          </DialogHeader>
          <div className="dialog-fields">
            <div className="record-form-field">
              <label>Route code <span>*</span></label>
              <Input value={newCode} onChange={(e) => setNewCode(e.target.value)} placeholder="R-06" />
            </div>
            <div className="record-form-field">
              <label>Route name <span>*</span></label>
              <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Mikocheni Coastal Link" />
            </div>
            <div className="record-form-field">
              <label>Campus / branch</label>
              <Select value={newBranch} onValueChange={(v) => v && setNewBranch(v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Main Campus">Main Campus</SelectItem>
                  <SelectItem value="Masaki Annex">Masaki Annex</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="record-form-field">
              <label>Distance (km)</label>
              <Input type="number" value={newDistance} onChange={(e) => setNewDistance(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Speed threshold (km/h)</label>
              <Input type="number" value={newSpeedLimit} onChange={(e) => setNewSpeedLimit(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Route capacity (seats)</label>
              <Input type="number" value={newCapacity} onChange={(e) => setNewCapacity(e.target.value)} />
            </div>
            <div className="record-form-field record-form-field-wide">
              <label>Ordered stops with AM ETA (comma-separated)</label>
              <Input value={newStopsText} onChange={(e) => setNewStopsText(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRouteModalOpen(false)}>Cancel</Button>
            <Button className="primary-action" onClick={handleCreateRoute}>Create route</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Route Modal */}
      <Dialog open={Boolean(editRouteTarget)} onOpenChange={(o) => !o && setEditRouteTarget(null)}>
        <DialogContent className="action-dialog">
          <DialogHeader>
            <DialogTitle>Edit route · {editRouteTarget?.code}</DialogTitle>
            <DialogDescription>Modify corridor distance, speed limit, capacity, direction, or stop sequence.</DialogDescription>
          </DialogHeader>
          <div className="dialog-fields">
            <div className="record-form-field">
              <label>Route name <span>*</span></label>
              <Input value={erName} onChange={(e) => setErName(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Campus / branch</label>
              <Select value={erBranch} onValueChange={(v) => v && setErBranch(v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Main Campus">Main Campus</SelectItem>
                  <SelectItem value="Masaki Annex">Masaki Annex</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="record-form-field">
              <label>Distance (km)</label>
              <Input type="number" value={erDistance} onChange={(e) => setErDistance(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Speed threshold (km/h)</label>
              <Input type="number" value={erSpeedLimit} onChange={(e) => setErSpeedLimit(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Route capacity (seats)</label>
              <Input type="number" value={erCapacity} onChange={(e) => setErCapacity(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Service direction</label>
              <Select value={erDirection} onValueChange={(v) => v && setErDirection(v as typeof erDirection)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Morning & Afternoon">Morning &amp; Afternoon</SelectItem>
                  <SelectItem value="Morning only">Morning only</SelectItem>
                  <SelectItem value="Afternoon only">Afternoon only</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="record-form-field record-form-field-wide">
              <label>Ordered stops with AM ETA (comma-separated)</label>
              <Input value={erStopsText} onChange={(e) => setErStopsText(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditRouteTarget(null)}>Cancel</Button>
            <Button className="primary-action" onClick={handleSaveEditRoute}>Save route changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Route Confirmation */}
      <Dialog open={Boolean(deleteRouteTarget)} onOpenChange={(o) => !o && setDeleteRouteTarget(null)}>
        <DialogContent className="action-dialog">
          <DialogHeader>
            <DialogTitle>Delete route {deleteRouteTarget?.code} · {deleteRouteTarget?.name}?</DialogTitle>
            <DialogDescription>
              This removes the route template and clears route references from assigned buses.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteRouteTarget(null)}>Cancel</Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (!deleteRouteTarget) return
                const code = deleteRouteTarget.code
                deleteTransportRoute(code)
                setDeleteRouteTarget(null)
                toast.success(`Deleted route ${code}.`)
              }}
            >
              Delete route
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
