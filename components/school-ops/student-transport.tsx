'use client'

import { useMemo, useState } from 'react'
import {
  AlertCircle, ArrowLeft, Bus, CheckCircle2, Clock3, Download,
  FileCheck2, GraduationCap, History, Lock, QrCode, ShieldAlert,
  ShieldCheck, UserCheck,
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
import { daysUntil, useSchoolOps } from '@/lib/school-ops/store'
import type { TransportEventType, TripAttendanceEvent } from '@/lib/school-ops/types'
import { StudentPhotoAvatar, StudentQrCardDialog, getStudentQrToken } from '@/components/school-ops/student-qr-card'
import { cn } from '@/lib/utils'

const STAGES: TransportEventType[] = [
  'Morning boarding',
  'Arrival at school',
  'Afternoon boarding',
  'Arrival at home stop',
]

interface StudentTransportModuleProps {
  selectedStudentId: string | null
  onSelectStudent: (id: string | null) => void
  onOpenBus?: (vehicleId: string) => void
}

export function StudentTransportModule({
  selectedStudentId,
  onSelectStudent,
  onOpenBus,
}: StudentTransportModuleProps) {
  const {
    students,
    vehicles,
    drivers,
    attendanceEvents,
    corrections,
    activeRole,
    activeParentId,
    activeBranch,
    getStudentsForGuardian,
    addAttendanceCorrection,
  } = useSchoolOps()

  const isParent = activeRole === 'Parent'
  const [search, setSearch] = useState('')
  const [period, setPeriod] = useState<'Day' | 'Week' | 'Month' | 'Year'>('Day')
  const [yearMode, setYearMode] = useState<'Academic year' | 'Calendar year'>('Academic year')
  const [viewPermission, setViewPermission] = useState<'School' | 'Parent'>(isParent ? 'Parent' : 'School')

  const effectiveViewPermission: 'School' | 'Parent' = isParent ? 'Parent' : viewPermission

  const accessibleStudents = useMemo(() => {
    if (isParent) {
      return getStudentsForGuardian(activeParentId).map((item) => item.student)
    }
    return students.filter((s) => {
      if (activeBranch !== 'All campuses' && s.branch !== activeBranch) return false
      if (!search.trim()) return true
      const q = search.toLowerCase()
      return `${s.fullName} ${s.admissionNumber} ${s.className} ${s.routeCode} ${s.assignedStop}`.toLowerCase().includes(q)
    })
  }, [students, isParent, activeParentId, getStudentsForGuardian, activeBranch, search])

  const activeStudent =
    accessibleStudents.find((s) => s.id === selectedStudentId) ??
    accessibleStudents[0] ??
    null

  const [corOpen, setCorOpen] = useState(false)
  const [corEvent, setCorEvent] = useState<TripAttendanceEvent | null>(null)
  const [corState, setCorState] = useState('Verified arrival confirmed')
  const [corTime, setCorTime] = useState('07:25')
  const [corReason, setCorReason] = useState('')
  const [qrPassOpen, setQrPassOpen] = useState(false)

  const studentEvents = useMemo(() => {
    if (!activeStudent) return []
    return attendanceEvents.filter((e) => {
      if (e.studentId !== activeStudent.id) return false
      if (period === 'Day') return e.eventDate === TODAY_ISO
      if (period === 'Week') {
        const diff = daysUntil(e.eventDate)
        return diff !== null && diff <= 0 && diff >= -7
      }
      if (period === 'Month') return e.eventDate.startsWith('2026-12')
      return e.eventDate.startsWith('2026')
    })
  }, [attendanceEvents, activeStudent, period])

  const todayEvents = useMemo(
    () => (activeStudent ? attendanceEvents.filter((e) => e.studentId === activeStudent.id && e.eventDate === TODAY_ISO) : []),
    [attendanceEvents, activeStudent],
  )

  const studentCorrections = useMemo(
    () => (activeStudent ? corrections.filter((c) => c.studentId === activeStudent.id) : []),
    [corrections, activeStudent],
  )

  const boardingCount = studentEvents.filter((e) => e.eventType.includes('boarding') && e.evidenceState !== 'Missing evidence').length
  const arrivalCount = studentEvents.filter((e) => e.eventType.includes('Arrival') && e.evidenceState !== 'Missing evidence').length
  const recordedCount = studentEvents.filter((e) => e.evidenceState !== 'Missing evidence').length
  const expectedEvents = period === 'Day' ? 4 : period === 'Week' ? 20 : period === 'Month' ? 80 : 380

  const downloadReportCsv = () => {
    if (!activeStudent) return
    const lines = [
      ['Date', 'Stage', 'Status', 'Method', 'Time', 'Vehicle', 'Recorder', 'Device'].join(','),
      ...studentEvents.map((e) => {
        const v = vehicles.find((veh) => veh.id === e.vehicleId)
        return [
          e.eventDate,
          `"${e.eventType}"`,
          `"${e.evidenceState}"`,
          `"${e.method}"`,
          e.timestamp,
          `"${v?.registrationNumber ?? e.vehicleId}"`,
          `"${e.recorderName}"`,
          effectiveViewPermission === 'Parent' ? 'Protected' : e.deviceId,
        ].join(',')
      }),
    ]
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `go-drop-evidence-${activeStudent.admissionNumber}-${period.toLowerCase()}.csv`
    link.click()
    URL.revokeObjectURL(url)
    toast.success(`Downloaded ${period.toLowerCase()} transport report for ${activeStudent.fullName}.`)
  }

  const handleSaveCorrection = () => {
    if (!corEvent || !corReason.trim()) {
      toast.error('Authorised corrections require a clear reason.')
      return
    }
    addAttendanceCorrection({
      originalEventId: corEvent.id,
      correctedState: corState,
      correctedTime: corTime,
      reason: corReason.trim(),
    })
    setCorOpen(false)
    setCorReason('')
    toast.success('Linked correction recorded. Original evidence preserved for audit.')
  }

  return (
    <div className="space-y-4">
      <div className="welcome-row module-welcome">
        <div>
          <div className="eyebrow">
            <span className="eyebrow-dot" />
            {isParent ? 'PARENT PORTAL · LINKED CHILDREN ONLY' : 'STUDENT TRANSPORT · VERIFIABLE EVIDENCE'}
          </div>
          <h1>{isParent ? 'My child’s transport evidence' : 'Student transport & evidence'}</h1>
          <p className="welcome-subtitle">
            {isParent
              ? 'View verified boarding, arrival and drop-off times for your linked children only.'
              : 'Audit-safe boarding and arrival records, manual fallback tracking, corrections and parent/school reports.'}
          </p>
        </div>

        <div className="welcome-actions">
          <Button variant="outline" onClick={() => setQrPassOpen(true)} disabled={!activeStudent}>
            <QrCode data-icon="inline-start" /> QR Bus Pass
          </Button>
          <Button variant="outline" onClick={downloadReportCsv} disabled={!activeStudent}>
            <Download data-icon="inline-start" /> Download student report
          </Button>
        </div>
      </div>

      {/* Parent isolation notice */}
      {isParent && (
        <div className="flex items-center gap-2.5 rounded-xl border border-[#d6e7dd] bg-[#f2f8f5] px-4 py-2.5 text-[13px] text-[#176f5f]">
          <Lock className="h-4 w-4 shrink-0" />
          <span>
            <strong>Privacy protection active:</strong> Parent accounts can only view their linked children&apos;s transport history, bus/route details and notifications. Other students, driver private documents and school finances are hidden.
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left column: Student roster / linked children selector */}
        <Card className="records-card lg:col-span-4">
          <CardHeader className="pb-2">
            <CardTitle className="text-[14px]">
              {isParent ? `Linked children (${accessibleStudents.length})` : `Student transport roster (${accessibleStudents.length})`}
            </CardTitle>
            {!isParent && (
              <Input
                aria-label="Search students"
                placeholder="Search student, ID, stop…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="mt-2 h-8 text-[12px]"
              />
            )}
          </CardHeader>
          <CardContent className="space-y-1.5">
            {accessibleStudents.map((stu) => {
              const selected = activeStudent?.id === stu.id
              const bus = vehicles.find((v) => v.id === stu.assignedVehicleId)
              const stuToday = attendanceEvents.filter((e) => e.studentId === stu.id && e.eventDate === TODAY_ISO)
              const hasMissing = stuToday.some((e) => e.evidenceState === 'Missing evidence')
              return (
                <button
                  key={stu.id}
                  onClick={() => onSelectStudent(stu.id)}
                  className={cn(
                    'flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition',
                    selected
                      ? 'border-[#176f5f] bg-[#e8f3ee]'
                      : 'border-[#e6ece8] bg-white hover:bg-[#f7faf8]',
                  )}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <StudentPhotoAvatar student={stu} size="xs" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <strong className="truncate text-[14.5px] text-[#19332e]">{stu.fullName}</strong>
                        {hasMissing && <AlertCircle className="h-3.5 w-3.5 shrink-0 text-[#bd5c4d]" />}
                      </div>
                      <span className="block truncate text-[11.5px] text-[#76857f]">
                        {stu.className} · {stu.routeCode} · {stu.assignedStop}
                      </span>
                      <span className="block text-[11px] text-[#8a9690]">
                        Bus {bus?.registrationNumber ?? '—'} · {getStudentQrToken(stu)}
                      </span>
                    </div>
                  </div>
                  <Badge variant="secondary" className="shrink-0 text-[11px]">
                    {stuToday.filter((e) => e.evidenceState !== 'Missing evidence').length}/4 today
                  </Badge>
                </button>
              )
            })}
          </CardContent>
        </Card>

        {/* Right column: Selected Student Transport Profile & History */}
        <div className="space-y-4 lg:col-span-8">
          {activeStudent && (
            <>
              {/* Student Transport Profile Header matching Section 3A */}
              <Card className="records-card">
                <CardContent className="p-4">
                  {(() => {
                    const bus = vehicles.find((v) => v.id === activeStudent.assignedVehicleId)
                    const driver = drivers.find((d) => d.id === bus?.assignedDriverId)
                    return (
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <StudentPhotoAvatar student={activeStudent} size="md" />
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-[11.5px] font-bold uppercase tracking-wider text-[#76857f]">STUDENT TRANSPORT PROFILE</span>
                              <span className="status-pill status-positive"><i />{activeStudent.status}</span>
                            </div>
                            <h2 className="mt-0.5 text-[18px] font-bold text-[#19332e]">{activeStudent.fullName}</h2>
                            <p className="text-[12px] text-[#52645e]">
                              Student ID: <strong>{activeStudent.admissionNumber}</strong> · Class: <strong>{activeStudent.className}</strong> · Route: <strong>{activeStudent.routeCode}</strong> · Stop: <strong>{activeStudent.assignedStop}</strong>
                            </p>
                            <p className="mt-0.5 text-[11.5px] text-[#76857f]">
                              Assigned bus:{' '}
                              {bus && !isParent && onOpenBus ? (
                                <button onClick={() => onOpenBus(bus.id)} className="font-semibold text-[#176f5f] hover:underline">
                                  {bus.registrationNumber}
                                </button>
                              ) : (
                                <strong>{bus?.registrationNumber ?? '—'}</strong>
                              )}{' '}
                              · Driver: <strong>{driver?.fullName ?? 'Assigned driver'}</strong>
                              {effectiveViewPermission === 'School' && ` · Guardian: ${activeStudent.guardianName} (${activeStudent.guardianPhone})`}
                            </p>
                          </div>
                        </div>

                        {!isParent && (
                          <div className="flex items-center gap-1.5 rounded-lg border border-[#e6ece8] bg-[#f7faf8] p-1">
                            <span className="px-2 text-[11.5px] font-semibold text-[#76857f]">View permissions:</span>
                            {(['School', 'Parent'] as const).map((mode) => (
                              <button
                                key={mode}
                                onClick={() => setViewPermission(mode)}
                                className={cn(
                                  'rounded-md px-2.5 py-1 text-[11.5px] font-medium transition',
                                  effectiveViewPermission === mode ? 'bg-white text-[#176f5f] shadow-xs' : 'text-[#76857f]',
                                )}
                              >
                                {mode}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )
                  })()}

                  {/* Today's 4-stage Transport Evidence Timeline (Section 3A) */}
                  <div className="mt-4">
                    <div className="mb-2 text-[11.5px] font-semibold uppercase tracking-wide text-[#76857f]">
                      Today&apos;s transport evidence ({TODAY_ISO})
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {STAGES.map((stage, idx) => {
                        const ev = todayEvents.find((e) => e.eventType === stage)
                        const bus = ev ? vehicles.find((v) => v.id === ev.vehicleId) : undefined
                        const isMissing = ev?.evidenceState === 'Missing evidence'
                        const isManual = ev?.evidenceState === 'Manual entry'
                        const isVerified = ev?.evidenceState === 'Verified'
                        return (
                          <div
                            key={stage}
                            className={cn(
                              'rounded-xl border p-3 text-[12px]',
                              isMissing
                                ? 'border-[#ebc8be] bg-[#fdf4f1]'
                                : isManual
                                  ? 'border-[#e8dec5] bg-[#fcfaf3]'
                                  : isVerified
                                    ? 'border-[#d6e7dd] bg-[#f5faf7]'
                                    : 'border-[#e6ece8] bg-[#fafcfb]',
                            )}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <strong className="text-[#19332e]">{idx + 1}. {stage}</strong>
                              <span
                                className={cn(
                                  'status-pill',
                                  isVerified
                                    ? 'status-positive'
                                    : isMissing
                                      ? 'status-negative'
                                      : isManual
                                        ? 'status-warning'
                                        : 'status-neutral',
                                )}
                              >
                                <i />
                                {ev ? ev.evidenceState : 'Awaiting evidence'}
                              </span>
                            </div>
                            <div className="mt-1 text-[11.5px] text-[#52645e]">
                              {ev ? (
                                <>
                                  {ev.timestamp !== '—' ? `${ev.timestamp} EAT` : 'No timestamp'} · <strong>{ev.method}</strong> · Bus {bus?.registrationNumber ?? '—'}
                                  {ev.manualReason && <span className="mt-0.5 block text-[#8f5e3b]">Note: {ev.manualReason}</span>}
                                  {effectiveViewPermission === 'School' && (
                                    <span className="mt-0.5 block text-[11px] text-[#8a9690]">
                                      Recorded by {ev.recorderName} · Device {ev.deviceId} · {ev.syncStatus}
                                    </span>
                                  )}
                                </>
                              ) : (
                                'Not yet recorded — boarding never implies arrival.'
                              )}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Daily / Weekly / Monthly / Yearly Reports (Section 3C) */}
              <Card className="records-card">
                <CardHeader className="records-header">
                  <div>
                    <CardTitle>Student transport history</CardTitle>
                    <p>Calculated from stored attendance events; boarding and arrival remain separate.</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex rounded-lg border border-[#e6ece8] bg-[#f4f7f5] p-0.5">
                      {(['Day', 'Week', 'Month', 'Year'] as const).map((p) => (
                        <button
                          key={p}
                          onClick={() => setPeriod(p)}
                          className={cn(
                            'rounded-md px-2.5 py-1 text-[12px] font-medium transition',
                            period === p ? 'bg-white text-[#176f5f] shadow-xs' : 'text-[#76857f]',
                          )}
                        >
                          {p}
                        </button>
                      ))}
                    </div>
                    {period === 'Year' && (
                      <Select value={yearMode} onValueChange={(v) => setYearMode((v ?? 'Academic year') as 'Academic year' | 'Calendar year')}>
                        <SelectTrigger className="h-7 w-[145px] text-[11.5px]"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Academic year">Academic year (2026)</SelectItem>
                          <SelectItem value="Calendar year">Calendar year (2026)</SelectItem>
                        </SelectContent>
                      </Select>
                    )}
                  </div>
                </CardHeader>

                <CardContent className="space-y-3">
                  <div className="grid grid-cols-1 gap-2.5 rounded-xl border border-[#e6ece8] bg-[#f8faf8] p-3 sm:grid-cols-3">
                    <div>
                      <span className="text-[11.5px] text-[#76857f]">Recorded transport events ({period})</span>
                      <div className="text-[18px] font-bold text-[#19332e]">
                        {recordedCount} <small className="text-[12.5px] font-normal text-[#76857f]">/ {expectedEvents} expected</small>
                      </div>
                    </div>
                    <div>
                      <span className="text-[11.5px] text-[#76857f]">Breakdown</span>
                      <div className="mt-0.5 text-[13px] font-medium text-[#19332e]">
                        {boardingCount} boarding events · {arrivalCount} arrival events
                      </div>
                    </div>
                    <div>
                      <span className="text-[11.5px] text-[#76857f]">Verification mix</span>
                      <div className="mt-0.5 text-[13px] font-medium text-[#19332e]">
                        {studentEvents.filter((e) => e.evidenceState === 'Verified').length} QR ·{' '}
                        {studentEvents.filter((e) => e.evidenceState === 'Manual entry').length} manual ·{' '}
                        {studentEvents.filter((e) => e.evidenceState === 'Missing evidence').length} missing
                      </div>
                    </div>
                  </div>

                  {/* Evidence Ledger */}
                  <div className="space-y-2">
                    {studentEvents.length === 0 ? (
                      <p className="py-6 text-center text-[13px] text-[#76857f]">No stored transport events for this period.</p>
                    ) : (
                      studentEvents.map((ev) => {
                        const bus = vehicles.find((v) => v.id === ev.vehicleId)
                        const linkedCorrections = studentCorrections.filter((c) => c.originalEventId === ev.id)
                        return (
                          <div key={ev.id} className="rounded-xl border border-[#e6ece8] bg-white p-3 text-[12px]">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <strong className="text-[14.5px] text-[#19332e]">{ev.eventDate} · {ev.eventType}</strong>
                                <span className={cn('status-pill', ev.evidenceState === 'Verified' ? 'status-positive' : ev.evidenceState === 'Manual entry' ? 'status-warning' : 'status-negative')}>
                                  <i />{ev.evidenceState}
                                </span>
                                <Badge variant="outline" className="text-[11px]">{ev.method}</Badge>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-[12px] text-[#52645e]">{ev.timestamp} EAT</span>
                                {effectiveViewPermission === 'School' && !isParent && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="h-7 px-2 text-[12.5px]"
                                    onClick={() => {
                                      setCorEvent(ev)
                                      setCorTime(/^\d{2}:\d{2}$/.test(ev.timestamp) ? ev.timestamp : '07:25')
                                      setCorState(
                                        ev.eventType.includes('boarding')
                                          ? 'Verified boarding confirmed'
                                          : 'Verified arrival confirmed',
                                      )
                                      setCorOpen(true)
                                    }}
                                  >
                                    Add correction
                                  </Button>
                                )}
                              </div>
                            </div>

                            <div className="mt-1 text-[11.5px] text-[#76857f]">
                              Bus {bus?.registrationNumber ?? ev.vehicleId}
                              {effectiveViewPermission === 'School' && (
                                <>
                                  {' '}· Trip <span className="font-mono">{ev.tripId}</span> · Recorder {ev.recorderName} · Device <span className="font-mono">{ev.deviceId}</span>
                                  {ev.gpsCoords && ` · GPS (${ev.gpsCoords})`}
                                </>
                              )}
                            </div>

                            {ev.manualReason && (
                              <div className="mt-1 text-[11.5px] text-[#9b5b3e]">Reason: {ev.manualReason}</div>
                            )}

                            {linkedCorrections.map((cor) => (
                              <div key={cor.id} className="mt-2 rounded-lg border border-[#d6e4dc] bg-[#f4f8f5] px-2.5 py-1.5 text-[11.5px] text-[#31584e]">
                                <strong>Correction ({cor.correctedState} · {cor.correctedTime}):</strong> {cor.reason} — Approved by {cor.approvedBy} ({cor.createdAt}). <em>Original event preserved.</em>
                              </div>
                            ))}
                          </div>
                        )
                      })
                    )}
                  </div>
                </CardContent>
              </Card>
            </>
          )}
        </div>
      </div>

      {/* Authorized Correction Modal */}
      <Dialog open={corOpen} onOpenChange={setCorOpen}>
        <DialogContent className="action-dialog">
          <DialogHeader>
            <DialogTitle>Record authorised attendance correction</DialogTitle>
            <DialogDescription>
              Original attendance evidence is never overwritten. Corrections create a new auditable record linked to the original event.
            </DialogDescription>
          </DialogHeader>
          <div className="dialog-fields">
            <div className="record-form-field">
              <label>Corrected outcome</label>
              <Select value={corState} onValueChange={(v) => setCorState(v ?? corState)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Verified arrival confirmed">Verified arrival confirmed</SelectItem>
                  <SelectItem value="Verified boarding confirmed">Verified boarding confirmed</SelectItem>
                  <SelectItem value="Parent pick-up confirmed">Parent pick-up confirmed</SelectItem>
                  <SelectItem value="Excused absence confirmed">Excused absence confirmed</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="record-form-field">
              <label>Verified time</label>
              <Input type="time" value={corTime} onChange={(e) => setCorTime(e.target.value)} />
            </div>
            <div className="record-form-field record-form-field-wide">
              <label>Authorisation reason <span>*</span></label>
              <Input
                placeholder="e.g. Verified via campus gate CCTV & class teacher confirmation"
                value={corReason}
                onChange={(e) => setCorReason(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCorOpen(false)}>Cancel</Button>
            <Button className="primary-action" onClick={handleSaveCorrection}>Save linked correction</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <StudentQrCardDialog
        studentId={activeStudent?.id ?? null}
        open={qrPassOpen && Boolean(activeStudent)}
        onOpenChange={setQrPassOpen}
      />
    </div>
  )
}
