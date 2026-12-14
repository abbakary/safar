'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle, Bell, Camera, Check, ChevronRight, CircleHelp, Clock3, Cloud, CloudOff,
  Edit3, Plus, QrCode, Radio, RotateCcw, Search, ShieldCheck, Trash2, UserPlus, UserRoundCheck, Wifi, WifiOff, X,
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
import {
  StudentPhotoAvatar,
  StudentQrCardDialog,
  getStudentQrToken,
  resolveStudentByQr,
} from '@/components/school-ops/student-qr-card'
import { TODAY_ISO } from '@/lib/school-ops/seed-data'
import { useSchoolOps } from '@/lib/school-ops/store'
import type { ClassAttendanceStatus, NotificationChannel, Student, TransportEventType } from '@/lib/school-ops/types'
import { cn } from '@/lib/utils'

const STAGES: TransportEventType[] = [
  'Morning boarding',
  'Arrival at school',
  'Afternoon boarding',
  'Arrival at home stop',
]

export function BusAttendance({ onOpenStudent }: { onOpenStudent?: (studentId: string) => void }) {
  const {
    trips,
    vehicles,
    drivers,
    students,
    attendanceEvents,
    inspections,
    getBusCompliance,
    getDriverEligibility,
    canCreateModule,
    canEditModule,
    recordBusAttendanceEvent,
    syncOfflineEvents,
    updateTripStatus,
  } = useSchoolOps()

  const canRecordBusAttendance = canCreateModule('Attendance') || canEditModule('Attendance')
  const canToggleTrip = canEditModule('Trips & routes') || canCreateModule('Attendance')

  const [selectedTripId, setSelectedTripId] = useState(trips[0]?.id ?? 'trp-001')
  const [stage, setStage] = useState<TransportEventType>('Morning boarding')
  const [offline, setOffline] = useState(false)
  const [search, setSearch] = useState('')
  const [manualOpen, setManualOpen] = useState(false)
  const [manualStudentId, setManualStudentId] = useState('')
  const [manualReason, setManualReason] = useState('')
  const [qrInput, setQrInput] = useState('')
  const [lastScanned, setLastScanned] = useState<{
    student: Student
    routeMismatch: boolean
    recorded: boolean
    statusNote: string
  } | null>(null)
  const [qrCardStudentId, setQrCardStudentId] = useState<string | null>(null)
  const [cameraOpen, setCameraOpen] = useState(false)
  const [cameraError, setCameraError] = useState<string | null>(null)
  const videoRef = useRef<HTMLVideoElement | null>(null)

  const activeTrip = trips.find((t) => t.id === selectedTripId) ?? trips[0]
  const activeBus = vehicles.find((v) => v.id === activeTrip?.vehicleId)
  const activeDriver = drivers.find((d) => d.id === activeTrip?.driverId)
  const busComp = activeBus ? getBusCompliance(activeBus.id) : null
  const drvElig = activeDriver ? getDriverEligibility(activeDriver.id) : null
  const todayInspection = inspections.find((i) => i.vehicleId === activeBus?.id && i.date === TODAY_ISO)

  const tripRoster = useMemo(() => {
    if (!activeTrip) return []
    return students.filter((s) => s.routeCode === activeTrip.routeCode || s.assignedVehicleId === activeTrip.vehicleId)
  }, [students, activeTrip])

  const visibleRoster = tripRoster.filter((s) =>
    `${s.fullName} ${s.className} ${s.assignedStop} ${s.admissionNumber} ${s.qrCodeToken ?? ''}`.toLowerCase().includes(search.toLowerCase()),
  )

  const todayEvents = useMemo(
    () => attendanceEvents.filter((e) => e.eventDate === TODAY_ISO && e.eventType === stage),
    [attendanceEvents, stage],
  )

  const queuedCount = attendanceEvents.filter((e) => e.syncStatus === 'Queued offline').length
  const recordedForStage = tripRoster.filter((s) =>
    todayEvents.some((e) => e.studentId === s.id && e.evidenceState !== 'Missing evidence'),
  ).length

  const nextUnscanned = tripRoster.find(
    (s) => !todayEvents.some((e) => e.studentId === s.id && e.evidenceState !== 'Missing evidence'),
  )

  const processStudentQrScan = (studentToScan: Student, recordAttendance = true) => {
    if (!activeTrip) return
    const onThisTrip =
      studentToScan.requiresTransport !== false &&
      (studentToScan.routeCode === activeTrip.routeCode || studentToScan.assignedVehicleId === activeTrip.vehicleId)

    if (!recordAttendance) {
      setLastScanned({
        student: studentToScan,
        routeMismatch: !onThisTrip,
        recorded: false,
        statusNote: 'Card info loaded without recording attendance.',
      })
      return
    }

    if (activeTrip.status === 'Scheduled') {
      setLastScanned({
        student: studentToScan,
        routeMismatch: !onThisTrip,
        recorded: false,
        statusNote: 'Start the trip first to capture boarding/arrival timestamps.',
      })
      toast.error('Start the trip first after confirming the pre-trip inspection.')
      return
    }

    const res = recordBusAttendanceEvent({
      studentId: studentToScan.id,
      tripId: activeTrip.id,
      eventType: stage,
      method: 'QR scan',
      offline,
      recorderName: activeTrip.attendantName,
      deviceId: 'TAB-BUS01-A',
    })
    setLastScanned({
      student: studentToScan,
      routeMismatch: !onThisTrip,
      recorded: res.ok,
      statusNote: res.message,
    })
    if (res.ok) {
      toast.success(offline ? `${res.message} Saved offline.` : res.message)
    } else {
      toast.info(res.message)
    }
  }

  const handleQrTokenSubmit = (rawOverride?: string) => {
    const raw = (rawOverride ?? qrInput).trim()
    if (!raw) {
      toast.error('Scan or enter a student QR Pass ID or Admission Number.')
      return
    }
    const matched = resolveStudentByQr(students, raw)
    if (!matched) {
      toast.error(`No student matched QR token "${raw}".`)
      return
    }
    setQrInput('')
    processStudentQrScan(matched, canRecordBusAttendance)
  }

  const qrSubmitRef = useRef(handleQrTokenSubmit)
  qrSubmitRef.current = handleQrTokenSubmit

  useEffect(() => {
    if (!cameraOpen) return
    let stopped = false
    let stream: MediaStream | null = null
    let timer: ReturnType<typeof setInterval> | null = null

    const startCamera = async () => {
      setCameraError(null)
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError('Camera access is unavailable in this browser context. Use a QR scanner gun or paste Pass ID below.')
        return
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
        if (stopped) {
          stream.getTracks().forEach((t) => t.stop())
          return
        }
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          await videoRef.current.play().catch(() => {})
        }
        const Detector = (window as unknown as { BarcodeDetector?: new (opts?: { formats?: string[] }) => { detect: (src: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>> } }).BarcodeDetector
        if (!Detector) {
          setCameraError('Camera preview active, but live QR auto-decode requires Chrome/Edge BarcodeDetector. Type or paste Pass ID below.')
          return
        }
        const detector = new Detector({ formats: ['qr_code'] })
        timer = setInterval(async () => {
          if (stopped || !videoRef.current || videoRef.current.readyState < 2) return
          try {
            const codes = await detector.detect(videoRef.current)
            const rawVal = codes.find((c) => c.rawValue)?.rawValue
            if (rawVal) {
              setCameraOpen(false)
              qrSubmitRef.current(rawVal)
            }
          } catch {
            // Ignore transient frame decode errors
          }
        }, 450)
      } catch {
        setCameraError('Camera permission denied or no camera found. Use Pass ID / USB scanner input below.')
      }
    }

    void startCamera()

    return () => {
      stopped = true
      if (timer) clearInterval(timer)
      if (stream) stream.getTracks().forEach((t) => t.stop())
    }
  }, [cameraOpen])

  const handleQrScan = () => {
    if (!activeTrip) return
    if (activeTrip.status === 'Scheduled') {
      toast.error('Start the trip first after confirming the pre-trip inspection.')
      return
    }
    if (!nextUnscanned) {
      toast.info(`All ${tripRoster.length} roster students already have ${stage} recorded.`)
      return
    }
    processStudentQrScan(nextUnscanned, true)
  }

  const handleManualSubmit = () => {
    if (!activeTrip || !manualStudentId) return
    const res = recordBusAttendanceEvent({
      studentId: manualStudentId,
      tripId: activeTrip.id,
      eventType: stage,
      method: 'Manual list',
      manualReason,
      offline,
      recorderName: activeTrip.attendantName,
      deviceId: 'TAB-BUS01-A',
    })
    if (!res.ok) {
      toast.error(res.message)
      return
    }
    setManualOpen(false)
    setManualReason('')
    toast.success(`${res.message} Tagged as Manual entry for review.`)
  }

  const handleTripToggle = () => {
    if (!activeTrip) return
    if (activeTrip.status !== 'In Progress') {
      if (busComp?.tripBlocked) {
        toast.error(`Cannot start trip: ${busComp.blockReasons[0]}`)
        return
      }
      if (drvElig && !drvElig.eligible) {
        toast.error(`Cannot start trip: ${drvElig.reasons[0]}`)
        return
      }
      updateTripStatus(activeTrip.id, 'In Progress')
      toast.success(`Trip started · ${activeTrip.name}`)
    } else {
      updateTripStatus(activeTrip.id, 'Completed')
      toast.success('Trip completed. Attendance evidence locked.')
    }
  }

  return (
    <div className="workflow-grid">
      <div className="workflow-main">
        {/* Trip Selector + Command Card */}
        <Card className="trip-command-card">
          <CardContent className="trip-command-content flex-wrap">
            <div className="trip-route-icon"><QrCode /></div>
            <div className="trip-command-copy">
              <div className="trip-command-eyebrow">
                <span className={activeTrip?.status === 'In Progress' ? 'sync-dot' : 'sync-dot sync-wait'} />
                {activeTrip?.status.toUpperCase() ?? 'TRIP'}
              </div>
              <h2>{activeTrip?.name ?? 'Select a trip'}</h2>
              <p>
                {activeBus?.registrationNumber ?? '—'} ({activeBus?.make} {activeBus?.model}) · Route {activeTrip?.routeCode}
              </p>
              <div className="trip-crew">
                <span>Driver <strong>{activeDriver?.fullName ?? '—'}</strong></span>
                <i />
                <span>Attendant <strong>{activeTrip?.attendantName ?? '—'}</strong></span>
              </div>
            </div>
            <div className="flex flex-col items-end gap-2">
              <Select value={selectedTripId} onValueChange={(v) => v && setSelectedTripId(v)}>
                <SelectTrigger className="h-8 w-[205px] text-[12px]" aria-label="Choose trip">
                  <SelectValue>
                    {(val: string | null) => {
                      const t = trips.find((x) => x.id === val)
                      return t ? `${t.name} (${t.status})` : 'Choose trip'
                    }}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {trips.map((t) => (
                    <SelectItem key={t.id} value={t.id}>{t.name} ({t.status})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <div className="trip-quick-stats border-0 pl-0">
                <span><strong>{recordedForStage}<small> / {tripRoster.length}</small></strong>{stage}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Policy Block Warning if Bus/Driver Restricted */}
        {(busComp?.tripBlocked || (drvElig && !drvElig.eligible)) && (
          <div className="flex items-start gap-2.5 rounded-xl border border-[#ebc8be] bg-[#fdf3f0] p-3 text-[13px] text-[#964231]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <strong>Dispatch restriction active:</strong>{' '}
              {[...(busComp?.blockReasons ?? []), ...(drvElig?.reasons ?? [])].join(' · ')}
            </div>
          </div>
        )}

        {/* Scan Card */}
        <Card className="scan-card">
          <CardHeader className="scan-card-header">
            <div>
              <div className="title-with-icon">
                <span className="section-icon teal"><QrCode /></span>
                <CardTitle>Student transport evidence capture</CardTitle>
              </div>
              <p>Boarding and arrival are strictly separate events. QR scan is default; digital list fallback requires a reason.</p>
            </div>
            <div className="offline-control">
              <span className={offline ? 'offline-label' : 'online-label'}>
                {offline ? <><WifiOff /> Offline</> : <><Wifi /> Online</>}
              </span>
              <Switch
                checked={offline}
                onCheckedChange={(val) => {
                  setOffline(val)
                  if (!val && queuedCount > 0) {
                    const synced = syncOfflineEvents()
                    toast.success(`Synced ${synced} offline attendance record(s) with original timestamps preserved.`)
                  }
                }}
                aria-label="Toggle offline capture mode"
              />
            </div>
          </CardHeader>

          <CardContent className="scan-content">
            {/* 4-Stage Switch */}
            <div className="stage-switch flex-wrap gap-1" role="tablist" aria-label="Transport evidence stage">
              {STAGES.map((st, idx) => {
                const cnt = tripRoster.filter((s) =>
                  attendanceEvents.some((e) => e.studentId === s.id && e.eventDate === TODAY_ISO && e.eventType === st && e.evidenceState !== 'Missing evidence'),
                ).length
                return (
                  <button
                    key={st}
                    role="tab"
                    aria-selected={stage === st}
                    className={stage === st ? 'stage-active' : ''}
                    onClick={() => setStage(st)}
                  >
                    <span className="stage-number">{idx + 1}</span>
                    {st}
                    <span>{cnt}</span>
                  </button>
                )
              })}
            </div>

            <div className="scan-action-panel">
              {lastScanned ? (
                <StudentPhotoAvatar student={lastScanned.student} size="lg" className="border-2 border-[#176f5f]" />
              ) : nextUnscanned ? (
                <StudentPhotoAvatar student={nextUnscanned} size="lg" />
              ) : (
                <div className="scan-animation">
                  <span className="scan-corner scan-tl" />
                  <span className="scan-corner scan-tr" />
                  <span className="scan-corner scan-bl" />
                  <span className="scan-corner scan-br" />
                  <QrCode />
                </div>
              )}
              <div className="scan-action-copy min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant="secondary" className="stage-badge">{stage}</Badge>
                  {lastScanned && (
                    <Badge
                      variant="outline"
                      className={cn(
                        'text-[11.5px]',
                        lastScanned.routeMismatch
                          ? 'border-[#e8dec5] bg-[#fcfaf3] text-[#8f5e3b]'
                          : 'border-[#c8dfd3] bg-[#edf6f1] text-[#176f5f]',
                      )}
                    >
                      {lastScanned.routeMismatch ? 'Route change alert' : 'Live QR verified'}
                    </Badge>
                  )}
                </div>
                {lastScanned ? (
                  <>
                    <h3>{lastScanned.student.fullName} · {lastScanned.student.className}</h3>
                    <p>
                      Pass <span className="font-mono font-semibold text-[#176f5f]">{getStudentQrToken(lastScanned.student)}</span> ·{' '}
                      {lastScanned.student.requiresTransport === false
                        ? 'Day scholar (No bus)'
                        : `${lastScanned.student.routeCode} · Stop: ${lastScanned.student.pickupStop || lastScanned.student.assignedStop}`}{' '}
                      · Guardian: {lastScanned.student.guardianName} ({lastScanned.student.guardianPhone})
                    </p>
                    <div className="scan-last">
                      <span className={cn('scan-success', lastScanned.routeMismatch && 'bg-[#f8eee8] text-[#a85e3d]')}>
                        {lastScanned.routeMismatch ? <AlertTriangle /> : <Check />}
                      </span>
                      <span>
                        {lastScanned.statusNote}
                        {lastScanned.routeMismatch && (
                          <strong className="ml-1 text-[#a85e3d]">
                            (Assigned to {lastScanned.student.routeCode}, not {activeTrip?.routeCode})
                          </strong>
                        )}
                      </span>
                    </div>
                  </>
                ) : (
                  <>
                    <h3>{nextUnscanned ? `Ready to scan: ${nextUnscanned.fullName}` : `All ${tripRoster.length} roster students recorded`}</h3>
                    <p>
                      {stage.includes('Arrival')
                        ? 'Arrival is verified independently. Boarding scans never mark a student as arrived.'
                        : 'Scan student QR card by camera, handheld QR gun, or Pass ID to verify photo, live route & attendance.'}
                    </p>
                    <div className="scan-last">
                      <span className="scan-success"><Check /></span>
                      <span>Next stop: <strong>{nextUnscanned?.assignedStop ?? 'Route complete'}</strong></span>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Live QR Token / Scanner Gun + Camera Scan Bar */}
            <form
              className="flex flex-wrap items-center gap-2 rounded-xl border border-[#dce6e0] bg-[#f8fbf9] p-2.5"
              onSubmit={(e) => {
                e.preventDefault()
                handleQrTokenSubmit()
              }}
            >
              <div className="relative min-w-[210px] flex-1">
                <QrCode className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#176f5f]" />
                <Input
                  value={qrInput}
                  onChange={(e) => setQrInput(e.target.value)}
                  placeholder="Scan QR card / paste Pass ID (e.g. GD-PASS-...) or Admission No…"
                  className="h-8 bg-white pl-8 font-mono text-[12px]"
                  aria-label="Scan QR token or student admission number"
                />
              </div>
              <Button type="submit" size="sm" className="primary-action h-8 text-[12px]">
                <Check className="mr-1 h-3.5 w-3.5" /> Verify &amp; Scan
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-8 bg-white text-[12px]"
                onClick={() => setCameraOpen((v) => !v)}
              >
                <Camera className="mr-1 h-3.5 w-3.5" /> {cameraOpen ? 'Stop Camera' : 'Camera Scan'}
              </Button>
            </form>

            {cameraOpen && (
              <div className="space-y-2 rounded-xl border border-[#cde0d5] bg-[#10241f] p-3 text-white">
                <div className="flex items-center justify-between text-[12px]">
                  <span className="font-semibold">Point camera at a student&apos;s QR Pass Card</span>
                  <button type="button" onClick={() => setCameraOpen(false)} className="rounded p-1 hover:bg-white/10">
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <video ref={videoRef} muted playsInline className="max-h-56 w-full rounded-lg bg-black object-cover" />
                {cameraError && <p className="text-[12px] text-[#f5cbb8]">{cameraError}</p>}
              </div>
            )}

            {canRecordBusAttendance && (
              <div className="scan-buttons">
                <Button className="primary-action scan-button" onClick={handleQrScan}>
                  <QrCode data-icon="inline-start" /> Scan next student ({nextUnscanned?.fullName.split(' ')[0] ?? 'Done'})
                </Button>
                <Button
                  variant="outline"
                  className="scan-button"
                  onClick={() => {
                    setManualStudentId(nextUnscanned?.id ?? tripRoster[0]?.id ?? '')
                    setManualOpen(true)
                  }}
                >
                  <Search data-icon="inline-start" /> Manual digital list fallback
                </Button>
              </div>
            )}

            <div className={cn('sync-banner', offline && 'sync-banner-offline')}>
              <span>{offline ? <CloudOff /> : <Cloud />}</span>
              <div>
                <strong>
                  {offline
                    ? 'Offline mode · scans queued safely on device'
                    : 'All attendance evidence synced to school ledger'}
                </strong>
                <small>
                  {offline
                    ? 'Duplicate scans are blocked; original timestamps are preserved on sync.'
                    : 'Manual entries are visibly tagged and routed for supervisor review.'}
                </small>
              </div>
              <Badge variant="secondary">{offline ? `${queuedCount} queued` : 'Synced'}</Badge>
            </div>
          </CardContent>
        </Card>

        {/* Trip Roster with QR vs Manual badge */}
        <Card className="roster-card">
          <CardHeader className="roster-header">
            <div>
              <CardTitle>Assigned trip roster · {stage}</CardTitle>
              <p>{tripRoster.length} students on {activeTrip?.routeCode}</p>
            </div>
            <div className="roster-search">
              <Search />
              <Input
                aria-label="Search trip roster"
                placeholder="Find a student…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </CardHeader>

          <CardContent className="roster-content">
            <div className="roster-table-head">
              <span>Student</span>
              <span>Assigned stop</span>
              <span>Evidence status</span>
              <span>Time</span>
            </div>
            {visibleRoster.map((student) => {
              const ev = todayEvents.find((e) => e.studentId === student.id)
              return (
                <div className="roster-row" key={student.id}>
                  <button
                    onClick={() => onOpenStudent?.(student.id)}
                    className="roster-person text-left hover:underline"
                  >
                    <StudentPhotoAvatar student={student} size="xs" />
                    <span>
                      <strong>{student.fullName}</strong>
                      <small>{student.className} · {getStudentQrToken(student)}</small>
                    </span>
                  </button>
                  <span className="roster-stop">{student.assignedStop}</span>
                  <span className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={cn(
                        'status-pill',
                        ev?.evidenceState === 'Verified'
                          ? 'status-positive'
                          : ev?.evidenceState === 'Manual entry'
                            ? 'status-warning'
                            : ev?.evidenceState === 'Missing evidence'
                              ? 'status-negative'
                              : 'status-neutral',
                      )}
                    >
                      <i />
                      {ev ? `${ev.evidenceState} (${ev.method})` : 'Not recorded'}
                    </span>
                    <button
                      type="button"
                      title="Show QR Pass Card"
                      onClick={() => setQrCardStudentId(student.id)}
                      className="rounded-md border border-[#d6e4dc] bg-white px-1.5 py-0.5 text-[11.5px] font-semibold text-[#176f5f] hover:bg-[#e8f3ee]"
                    >
                      Card
                    </button>
                    {canRecordBusAttendance && !ev && (
                      <button
                        type="button"
                        onClick={() => processStudentQrScan(student, true)}
                        className="rounded-md bg-[#176f5f] px-2 py-0.5 text-[11.5px] font-semibold text-white hover:bg-[#124c42]"
                      >
                        Scan
                      </button>
                    )}
                  </span>
                  <time>{ev?.timestamp ?? '—'}</time>
                </div>
              )
            })}
            {visibleRoster.length === 0 && <div className="roster-empty">No students match your search.</div>}

            <StudentQrCardDialog
              studentId={qrCardStudentId}
              open={Boolean(qrCardStudentId)}
              onOpenChange={(o) => !o && setQrCardStudentId(null)}
              onOpenStudentEvidence={onOpenStudent}
            />
          </CardContent>
        </Card>
      </div>

      {/* Checklist Sidebar */}
      <aside className="workflow-side">
        <Card className="route-card">
          <CardHeader>
            <CardTitle>Trip readiness checklist</CardTitle>
            <p>Policy enforcement before trip start</p>
          </CardHeader>
          <CardContent className="route-checklist">
            <div className={cn('checklist-item', todayInspection?.result === 'Good' && 'complete')}>
              <span><ShieldCheck /></span>
              <div>
                <strong>Daily vehicle inspection</strong>
                <small>{todayInspection ? `${todayInspection.result} · ${todayInspection.time}` : 'Not submitted today'}</small>
              </div>
              <Check />
            </div>
            <div className={cn('checklist-item', !busComp?.tripBlocked && drvElig?.eligible && 'complete')}>
              <span><UserRoundCheck /></span>
              <div>
                <strong>Compliance &amp; driver licence</strong>
                <small>{busComp?.tripBlocked || !drvElig?.eligible ? 'Blocked by policy' : 'Verified & cleared'}</small>
              </div>
              {busComp?.tripBlocked || !drvElig?.eligible ? <Clock3 /> : <Check />}
            </div>
            <div className="checklist-progress">
              <div>
                <span>{stage} recorded</span>
                <strong>{recordedForStage} / {tripRoster.length}</strong>
              </div>
              <Progress value={tripRoster.length ? (recordedForStage / tripRoster.length) * 100 : 0} />
            </div>
            {canToggleTrip && (
              <Button className="primary-action trip-toggle" onClick={handleTripToggle}>
                {activeTrip?.status === 'In Progress' ? 'Complete trip' : 'Start trip'}
              </Button>
            )}
            <p className="checklist-foot">
              Expired legal documents, safety defects or expired driver licences automatically block trip start.
            </p>
          </CardContent>
        </Card>

        <Card className="attention-mini">
          <CardContent>
            <span className="section-icon coral"><CircleHelp /></span>
            <div>
              <strong>Student missing from scan?</strong>
              <small>Missing scans are flagged as missing evidence — never assumed absent.</small>
            </div>
            <button aria-label="About missing evidence" onClick={() => toast.info('Parents receive an honest missing-evidence alert instead of a false confirmation.')}>
              <ChevronRight />
            </button>
          </CardContent>
        </Card>

        <div className="workflow-fact">
          <Radio />
          <span>
            <strong>Immutable evidence log</strong>
            <small>Original QR and manual entries are retained permanently; corrections create linked audit records.</small>
          </span>
        </div>
      </aside>

      {/* Manual Digital List Fallback Dialog */}
      <Dialog open={manualOpen} onOpenChange={setManualOpen}>
        <DialogContent className="action-dialog">
          <DialogHeader>
            <DialogTitle>Manual attendance entry · {stage}</DialogTitle>
            <DialogDescription>
              Use only when QR scanning is unavailable. Manual entries require a reason and are visibly marked for supervisor review.
            </DialogDescription>
          </DialogHeader>
          <div className="dialog-fields">
            <div className="record-form-field record-form-field-wide">
              <label>Select student from assigned trip roster <span>*</span></label>
              <Select value={manualStudentId} onValueChange={(v) => setManualStudentId(v ?? manualStudentId)}>
                <SelectTrigger>
                  <SelectValue>
                    {(val: string | null) => {
                      const s = tripRoster.find((x) => x.id === val)
                      return s ? `${s.fullName} (${s.className})` : 'Select student'
                    }}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {tripRoster.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.fullName} ({s.className} · {s.assignedStop})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="record-form-field record-form-field-wide">
              <label>Reason for manual entry <span>*</span></label>
              <Input
                placeholder="e.g. QR badge forgotten at home / Scanner camera smudge"
                value={manualReason}
                onChange={(e) => setManualReason(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setManualOpen(false)}>Cancel</Button>
            <Button className="primary-action" onClick={handleManualSubmit}>Record manual entry</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

const attendanceStates: ClassAttendanceStatus[] = ['Present', 'Absent', 'Late', 'Excused', 'Sick']

export function ClassRegister({
  onAddStudent,
  createModalExternalOpen,
  onCreateModalExternalOpenChange,
}: {
  onAddStudent?: () => void
  createModalExternalOpen?: boolean
  onCreateModalExternalOpenChange?: (open: boolean) => void
}) {
  const {
    activeRole,
    activeBranch,
    students,
    attendanceEvents,
    staffMembers,
    classRegisters,
    classCorrections,
    canCreateModule,
    canEditModule,
    canDeleteModule,
    createClassRegister,
    updateClassRegisterMeta,
    deleteClassRegister,
    addStudentToClassRegister,
    markClassStudent,
    markAllClassPresent,
    submitClassRegister,
    reopenClassRegister,
    requestClassCorrection,
    resolveClassCorrection,
    notifyAbsentClassGuardians,
  } = useSchoolOps()

  const canCreateRegister = canCreateModule('Class registers')
  const canEditRegister = canEditModule('Class registers')
  const canDeleteRegister = canDeleteModule('Class registers')

  const [selectedSessionId, setSelectedSessionId] = useState(classRegisters[0]?.id ?? 'reg-4a')
  const [filter, setFilter] = useState<'All students' | 'Unmarked' | 'Absent'>('All students')

  // Internal modal states (New Register can also be opened from parent header button)
  const [internalCreateOpen, setInternalCreateOpen] = useState(false)
  const createOpen = createModalExternalOpen !== undefined ? createModalExternalOpen : internalCreateOpen
  const setCreateOpen = (next: boolean) => {
    setInternalCreateOpen(next)
    onCreateModalExternalOpenChange?.(next)
  }

  const [editOpen, setEditOpen] = useState(false)
  const [addExistingOpen, setAddExistingOpen] = useState(false)
  const [correctionOpen, setCorrectionOpen] = useState(false)
  const [reopenOpen, setReopenOpen] = useState(false)
  const [notifyOpen, setNotifyOpen] = useState(false)
  const [deleteRegOpen, setDeleteRegOpen] = useState(false)

  // New register form state
  const [newClassName, setNewClassName] = useState('Standard 6A')
  const [newClassCode, setNewClassCode] = useState('6A')
  const [newTeacher, setNewTeacher] = useState('Rehema Mollel')
  const [newBranch, setNewBranch] = useState(activeBranch === 'All campuses' ? 'Main Campus' : activeBranch)
  const [newDate, setNewDate] = useState(TODAY_ISO)
  const [newSessionLabel, setNewSessionLabel] = useState('Morning register')
  const [newCloseTime, setNewCloseTime] = useState('09:30')
  const [newSelectedStudentIds, setNewSelectedStudentIds] = useState<string[]>(() => students.slice(0, 4).map((s) => s.id))

  // Edit session form state
  const [editClassName, setEditClassName] = useState('')
  const [editClassCode, setEditClassCode] = useState('')
  const [editTeacher, setEditTeacher] = useState('')
  const [editSessionLabel, setEditSessionLabel] = useState('')
  const [editCloseTime, setEditCloseTime] = useState('')

  // Add existing student to register
  const [pickStudentId, setPickStudentId] = useState('')

  // Request correction form
  const [corStudentId, setCorStudentId] = useState('')
  const [corStatus, setCorStatus] = useState<ClassAttendanceStatus>('Present')
  const [corReason, setCorReason] = useState('')

  // Reopen reason
  const [reopenReason, setReopenReason] = useState('')

  // Guardian notify form
  const [notifyChannel, setNotifyChannel] = useState<NotificationChannel>('SMS')
  const [notifyNote, setNotifyNote] = useState('')

  const activeSession = classRegisters.find((r) => r.id === selectedSessionId) ?? classRegisters[0]

  const sessionStudents = useMemo(() => {
    if (!activeSession) return []
    return activeSession.studentIds
      .map((id) => students.find((s) => s.id === id))
      .filter((s): s is NonNullable<typeof s> => Boolean(s))
  }, [activeSession, students])

  const statuses = activeSession?.entries ?? {}
  const submitted = activeSession?.submitted ?? false

  const marked = useMemo(
    () => sessionStudents.filter((s) => Boolean(statuses[s.id])).length,
    [sessionStudents, statuses],
  )
  const presentCount = useMemo(
    () => sessionStudents.filter((s) => statuses[s.id] === 'Present').length,
    [sessionStudents, statuses],
  )
  const absentStudents = useMemo(
    () => sessionStudents.filter((s) => statuses[s.id] === 'Absent' || statuses[s.id] === 'Sick'),
    [sessionStudents, statuses],
  )
  const absentCount = absentStudents.length

  const visibleStudents = sessionStudents.filter(
    (student) =>
      filter === 'All students' ||
      (filter === 'Unmarked'
        ? !statuses[student.id]
        : statuses[student.id] === 'Absent' || statuses[student.id] === 'Sick'),
  )

  const unassignedStudents = useMemo(() => {
    if (!activeSession) return []
    return students.filter((s) => !activeSession.studentIds.includes(s.id))
  }, [students, activeSession])

  const sessionCorrections = useMemo(
    () => classCorrections.filter((c) => c.sessionId === activeSession?.id),
    [classCorrections, activeSession?.id],
  )

  const teacherOptions = useMemo(() => {
    const names = staffMembers
      .filter((m) => m.role === 'Teacher' || m.role === 'School director' || m.role === 'Transport manager')
      .map((m) => m.fullName)
    return Array.from(new Set([...names, 'Rehema Mollel', 'Anna Mwakalinga']))
  }, [staffMembers])

  const canManageAdmin = ['School director', 'Transport manager', 'HR manager', 'Teacher'].includes(activeRole)

  const getBusArrivalLabel = (studentId: string) => {
    const arrival = attendanceEvents.find(
      (e) =>
        e.studentId === studentId &&
        e.eventDate === (activeSession?.date ?? TODAY_ISO) &&
        e.eventType === 'Arrival at school' &&
        e.evidenceState !== 'Missing evidence',
    )
    if (arrival) return `Arrived ${arrival.timestamp}`
    const boarded = attendanceEvents.find(
      (e) =>
        e.studentId === studentId &&
        e.eventDate === (activeSession?.date ?? TODAY_ISO) &&
        e.eventType === 'Morning boarding' &&
        e.evidenceState !== 'Missing evidence',
    )
    if (boarded) return `Boarded ${boarded.timestamp}`
    return 'Missing scan'
  }

  const mark = (studentId: string, status: ClassAttendanceStatus) => {
    if (!activeSession) return
    if (submitted) {
      toast.info('This register is closed. Request a correction or reopen the register to make a change.')
      return
    }
    markClassStudent(activeSession.id, studentId, status)
  }

  const openEditSession = () => {
    if (!activeSession) return
    setEditClassName(activeSession.className)
    setEditClassCode(activeSession.classCode)
    setEditTeacher(activeSession.teacherName)
    setEditSessionLabel(activeSession.sessionLabel)
    setEditCloseTime(activeSession.closeTime)
    setEditOpen(true)
  }

  const handleCreateRegister = () => {
    if (!newClassName.trim() || !newClassCode.trim()) {
      toast.error('Enter class name and short code.')
      return
    }
    if (newSelectedStudentIds.length === 0) {
      toast.error('Select at least one student for this class register.')
      return
    }
    const created = createClassRegister({
      className: newClassName.trim(),
      classCode: newClassCode.trim().toUpperCase(),
      branch: newBranch,
      teacherName: newTeacher.trim() || 'Rehema Mollel',
      date: newDate || TODAY_ISO,
      sessionLabel: newSessionLabel,
      closeTime: newCloseTime || '09:30',
      studentIds: newSelectedStudentIds,
    })
    setSelectedSessionId(created.id)
    setCreateOpen(false)
    toast.success(`Created ${created.className} (${created.sessionLabel}) with ${created.studentIds.length} students.`)
  }

  const handleSaveEdit = () => {
    if (!activeSession) return
    updateClassRegisterMeta(activeSession.id, {
      className: editClassName.trim() || activeSession.className,
      classCode: (editClassCode.trim() || activeSession.classCode).toUpperCase(),
      teacherName: editTeacher.trim() || activeSession.teacherName,
      sessionLabel: editSessionLabel.trim() || activeSession.sessionLabel,
      closeTime: editCloseTime || activeSession.closeTime,
    })
    setEditOpen(false)
    toast.success('Class register session details updated.')
  }

  const handleAddExistingStudent = () => {
    if (!activeSession || !pickStudentId) return
    addStudentToClassRegister(activeSession.id, pickStudentId)
    setAddExistingOpen(false)
    setPickStudentId('')
    toast.success('Student added to class register.')
  }

  const handleRequestCorrection = () => {
    if (!activeSession || !corStudentId || !corReason.trim()) {
      toast.error('Select a student and enter a reason for the correction.')
      return
    }
    requestClassCorrection({
      sessionId: activeSession.id,
      studentId: corStudentId,
      requestedStatus: corStatus,
      reason: corReason.trim(),
    })
    setCorrectionOpen(false)
    setCorReason('')
    toast.success('Correction request submitted for Office Admin / Director approval.')
  }

  const handleReopenRegister = () => {
    if (!activeSession || !reopenReason.trim()) {
      toast.error('Provide a reason to reopen a submitted register.')
      return
    }
    reopenClassRegister(activeSession.id, reopenReason.trim())
    setReopenOpen(false)
    setReopenReason('')
    toast.success('Class register reopened for editing.')
  }

  const handleNotifyGuardians = () => {
    if (!activeSession) return
    const count = notifyAbsentClassGuardians(activeSession.id, notifyChannel, notifyNote)
    setNotifyOpen(false)
    setNotifyNote('')
    if (count > 0) {
      toast.success(`Queued ${count} guardian follow-up notification(s) via ${notifyChannel}.`)
    } else {
      toast.info('No absent or sick students in this class register.')
    }
  }

  return (
    <div className="space-y-3">
      {/* Class Register Management Bar */}
      <Card className="records-card">
        <CardContent className="flex flex-wrap items-center justify-between gap-3 p-3.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-[11.5px] font-bold uppercase tracking-wider text-[#6c7b73]">ACTIVE CLASS SESSION</span>
            <Select value={activeSession?.id ?? ''} onValueChange={(v) => v && setSelectedSessionId(v)}>
              <SelectTrigger className="h-8 w-[265px] text-[12px]" aria-label="Select class register">
                <SelectValue>
                  {(val: string | null) => {
                    const r = classRegisters.find((x) => x.id === val)
                    return r ? `${r.className} · ${r.sessionLabel} (${r.studentIds.length})` : 'Choose class register'
                  }}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {classRegisters.map((r) => (
                  <SelectItem key={r.id} value={r.id}>
                    {r.className} · {r.sessionLabel} ({r.submitted ? 'Submitted' : 'Open'})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canEditRegister && (
              <Button variant="outline" size="sm" className="h-8 text-[12px]" onClick={openEditSession} disabled={!activeSession}>
                <Edit3 className="mr-1.5 h-3.5 w-3.5" /> Edit session
              </Button>
            )}
            {canEditRegister && unassignedStudents.length > 0 && !submitted && (
              <Button
                variant="outline"
                size="sm"
                className="h-8 text-[12px]"
                onClick={() => {
                  setPickStudentId(unassignedStudents[0]?.id ?? '')
                  setAddExistingOpen(true)
                }}
              >
                <UserPlus className="mr-1.5 h-3.5 w-3.5" /> Add existing student
              </Button>
            )}
            {canCreateModule('Students') && onAddStudent && (
              <Button variant="outline" size="sm" className="h-8 text-[12px]" onClick={onAddStudent}>
                <Plus className="mr-1.5 h-3.5 w-3.5" /> Register new student
              </Button>
            )}
            {canCreateRegister && (
              <Button
                size="sm"
                className="primary-action h-8 text-[12px]"
                onClick={() => {
                  setNewSelectedStudentIds(students.slice(0, 5).map((s) => s.id))
                  setCreateOpen(true)
                }}
              >
                <Plus className="mr-1.5 h-3.5 w-3.5" /> New class register
              </Button>
            )}
            {canDeleteRegister && activeSession && classRegisters.length > 1 && (
              <Button
                variant="outline"
                size="sm"
                className="h-8 text-[12px] text-[#bd5c4d] hover:text-[#bd5c4d]"
                onClick={() => setDeleteRegOpen(true)}
              >
                <Trash2 className="mr-1.5 h-3.5 w-3.5" /> Delete session
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      <div className="class-register-grid">
        <div className="register-main">
          <Card className="register-context">
            <CardContent>
              <div className="class-symbol">{activeSession?.classCode ?? '4A'}</div>
              <div className="class-context-copy">
                <div className="trip-command-eyebrow">
                  <span className={submitted ? 'sync-dot sync-wait' : 'sync-dot'} />
                  {activeSession?.sessionLabel.toUpperCase() ?? 'MORNING REGISTER'} · {submitted ? 'SUBMITTED & CLOSED' : `OPEN UNTIL ${activeSession?.closeTime ?? '09:30'}`}
                </div>
                <h2>{activeSession?.className ?? 'Standard 4A'} <span>·</span> {sessionStudents.length} students</h2>
                <p>Teacher {activeSession?.teacherName ?? 'Rehema Mollel'} · {activeSession?.branch ?? 'Main Campus'} · {activeSession?.date ?? TODAY_ISO}</p>
              </div>
              <div className="register-progress">
                <strong>{marked}<small> / {sessionStudents.length}</small></strong>
                <span>marked</span>
              </div>
            </CardContent>
          </Card>

          <Card className="register-card">
            <CardHeader className="register-card-header">
              <div>
                <CardTitle>Class register</CardTitle>
                <p>Mark every student before submitting the session. Bus scan arrival is displayed for reference.</p>
              </div>
              <div className="register-summary">
                <span><i className="legend-green" />Present <strong>{presentCount}</strong></span>
                <span><i className="legend-orange" />Absent <strong>{absentCount}</strong></span>
              </div>
            </CardHeader>
            <CardContent className="register-table-content">
              <div className="register-filter-row">
                <div className="register-filters">
                  {(['All students', 'Unmarked', 'Absent'] as const).map((item) => (
                    <button
                      key={item}
                      onClick={() => setFilter(item)}
                      className={filter === item ? 'filter-chip filter-chip-active' : 'filter-chip'}
                    >
                      {item}
                      {item === 'Unmarked' && <span>{sessionStudents.length - marked}</span>}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1.5">
                  {submitted && canManageAdmin && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setReopenOpen(true)}
                    >
                      <RotateCcw data-icon="inline-start" />Reopen
                    </Button>
                  )}
                  {canEditRegister && (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={submitted || !activeSession || sessionStudents.length === 0}
                      onClick={() => activeSession && markAllClassPresent(activeSession.id)}
                    >
                      <Check data-icon="inline-start" />Mark all present
                    </Button>
                  )}
                </div>
              </div>
              <div className="register-table-heading">
                <span>Student</span>
                <span>Bus arrival</span>
                <span>Attendance</span>
              </div>
              {visibleStudents.map((student) => {
                const arrivalText = getBusArrivalLabel(student.id)
                return (
                  <div className={cn('register-student-row', !statuses[student.id] && 'register-unmarked')} key={student.id}>
                    <div className="register-student">
                      <span className="student-avatar">{student.fullName.split(' ').map((name) => name[0]).join('').slice(0, 2)}</span>
                      <span>
                        <strong>{student.fullName}</strong>
                        <small>{student.admissionNumber} · {student.routeCode}</small>
                      </span>
                    </div>
                    <span className={cn('arrival-note', arrivalText === 'Missing scan' && 'text-[#a85e3d] font-medium')}>
                      {arrivalText}
                    </span>
                    <div className="attendance-options">
                      {attendanceStates.map((status) => (
                        <button
                          key={status}
                          disabled={submitted || !canEditRegister}
                          className={cn(
                            'attendance-option',
                            statuses[student.id] === status && 'option-selected',
                            statuses[student.id] === status && `option-${status.toLowerCase()}`,
                          )}
                          onClick={() => mark(student.id, status)}
                          aria-pressed={statuses[student.id] === status}
                        >
                          {status}
                        </button>
                      ))}
                    </div>
                  </div>
                )
              })}
              {visibleStudents.length === 0 && <div className="roster-empty">No students in this filter.</div>}
              <div className="register-submit-row">
                <span>
                  {submitted ? (
                    <><Check />Submitted {activeSession?.submittedAt ? `(${activeSession.submittedAt})` : ''} · register is read-only</>
                  ) : marked === sessionStudents.length && sessionStudents.length > 0 ? (
                    <><ShieldCheck />All students marked. Ready to submit.</>
                  ) : (
                    <><CircleHelp />Mark the remaining {Math.max(0, sessionStudents.length - marked)} student(s) to submit.</>
                  )}
                </span>
                {submitted ? (
                  canEditRegister ? (
                    <Button
                      variant="outline"
                      onClick={() => {
                        setCorStudentId(sessionStudents[0]?.id ?? '')
                        setCorStatus('Present')
                        setCorReason('')
                        setCorrectionOpen(true)
                      }}
                    >
                      Request correction
                    </Button>
                  ) : null
                ) : canEditRegister ? (
                  <Button
                    className="primary-action"
                    disabled={!activeSession || sessionStudents.length === 0 || marked < sessionStudents.length}
                    onClick={() => {
                      if (!activeSession) return
                      submitClassRegister(activeSession.id)
                      toast.success(`${activeSession.className} register submitted and locked.`)
                    }}
                  >
                    <Check data-icon="inline-start" />Submit register
                  </Button>
                ) : null}
              </div>
            </CardContent>
          </Card>

          {/* Correction Requests & Management Approvals */}
          {sessionCorrections.length > 0 && (
            <Card className="records-card">
              <CardHeader className="records-header">
                <div>
                  <CardTitle className="text-[14px]">Register correction requests ({sessionCorrections.length})</CardTitle>
                  <p>Post-submission changes require Office Admin or Director approval and stay in the audit trail.</p>
                </div>
              </CardHeader>
              <CardContent className="space-y-2">
                {sessionCorrections.map((cor) => (
                  <div key={cor.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e6ece8] p-3 text-[12px]">
                    <div>
                      <strong className="text-[#19332e]">
                        {cor.studentName}: {cor.previousStatus} → {cor.requestedStatus}
                      </strong>
                      <div className="text-[11.5px] text-[#52645e]">Reason: {cor.reason}</div>
                      <div className="text-[11px] text-[#8a9690]">Requested by {cor.requestedBy} · {cor.createdAt}</div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {cor.status === 'Pending approval' && canManageAdmin ? (
                        <>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-[11.5px] text-[#bd5c4d]"
                            onClick={() => {
                              resolveClassCorrection(cor.id, false)
                              toast.info('Correction request rejected.')
                            }}
                          >
                            Reject
                          </Button>
                          <Button
                            size="sm"
                            className="primary-action h-7 text-[11.5px]"
                            onClick={() => {
                              resolveClassCorrection(cor.id, true)
                              toast.success(`Approved correction for ${cor.studentName}.`)
                            }}
                          >
                            Approve &amp; apply
                          </Button>
                        </>
                      ) : (
                        <Badge variant="secondary" className="text-[11px]">{cor.status}</Badge>
                      )}
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>

        <aside className="register-side">
          <Card className="register-tips">
            <CardHeader><CardTitle>Before you submit</CardTitle></CardHeader>
            <CardContent>
              <div className="tip-row"><Check /><span><strong>Bus scan is separate reference</strong><small>Bus boarding or arrival never replaces classroom register.</small></span></div>
              <div className="tip-row"><Clock3 /><span><strong>Register closes at {activeSession?.closeTime ?? '09:30'}</strong><small>After closing, changes need Office Admin approval.</small></span></div>
              <div className="tip-row"><ShieldCheck /><span><strong>Every student needs a status</strong><small>Present, absent, late, excused or sick.</small></span></div>
            </CardContent>
          </Card>
          <Card className="absentee-card">
            <CardContent>
              <div className="absentee-top"><span className="section-icon coral"><UserRoundCheck /></span><Badge variant="secondary">Follow up</Badge></div>
              <strong>{absentCount} student{absentCount === 1 ? '' : 's'} absent / sick</strong>
              <p>Notify guardians via SMS, WhatsApp or Email directly from the register.</p>
              <Button
                variant="outline"
                size="sm"
                disabled={absentCount === 0}
                onClick={() => setNotifyOpen(true)}
              >
                <Bell className="mr-1.5 h-3 w-3" /> Notify guardians
              </Button>
            </CardContent>
          </Card>
        </aside>
      </div>

      {/* Create New Class Register Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="action-dialog">
          <DialogHeader>
            <DialogTitle>Create class register session</DialogTitle>
            <DialogDescription>
              Start a new morning or afternoon register linked to enrolled students and campus teachers.
            </DialogDescription>
          </DialogHeader>
          <div className="dialog-fields">
            <div className="record-form-field">
              <label>Class name <span>*</span></label>
              <Input placeholder="e.g. Standard 6A" value={newClassName} onChange={(e) => setNewClassName(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Short class code <span>*</span></label>
              <Input placeholder="e.g. 6A" value={newClassCode} onChange={(e) => setNewClassCode(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Class teacher <span>*</span></label>
              <select value={newTeacher} onChange={(e) => setNewTeacher(e.target.value)}>
                {teacherOptions.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
            <div className="record-form-field">
              <label>Campus / branch</label>
              <select value={newBranch} onChange={(e) => setNewBranch(e.target.value)}>
                <option value="Main Campus">Main Campus</option>
                <option value="Masaki Annex">Masaki Annex</option>
              </select>
            </div>
            <div className="record-form-field">
              <label>Session date</label>
              <Input type="date" value={newDate} onChange={(e) => setNewDate(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Session type &amp; closing time</label>
              <div className="grid grid-cols-2 gap-2">
                <select value={newSessionLabel} onChange={(e) => setNewSessionLabel(e.target.value)}>
                  <option value="Morning register">Morning register</option>
                  <option value="Afternoon register">Afternoon register</option>
                </select>
                <Input type="time" value={newCloseTime} onChange={(e) => setNewCloseTime(e.target.value)} />
              </div>
            </div>
            <div className="record-form-field record-form-field-wide">
              <div className="mb-1 flex items-center justify-between">
                <label>Include students ({newSelectedStudentIds.length} selected) <span>*</span></label>
                <button
                  type="button"
                  onClick={() =>
                    setNewSelectedStudentIds(
                      newSelectedStudentIds.length === students.length ? [] : students.map((s) => s.id),
                    )
                  }
                  className="text-[12px] font-semibold text-[#176f5f] hover:underline"
                >
                  {newSelectedStudentIds.length === students.length ? 'Clear all' : 'Select all students'}
                </button>
              </div>
              <div className="grid max-h-[180px] grid-cols-1 gap-1.5 overflow-y-auto rounded-lg border border-[#e6ece8] bg-[#fafcfb] p-2.5 sm:grid-cols-2">
                {students.map((stu) => {
                  const checked = newSelectedStudentIds.includes(stu.id)
                  return (
                    <label
                      key={stu.id}
                      className="flex cursor-pointer items-center gap-2 rounded-md border border-[#e6ece8] bg-white px-2.5 py-1.5 text-[12px] text-[#19332e]"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          setNewSelectedStudentIds((prev) =>
                            e.target.checked ? [...prev, stu.id] : prev.filter((id) => id !== stu.id),
                          )
                        }}
                        className="h-3.5 w-3.5 accent-[#176f5f]"
                      />
                      <span className="truncate">
                        <strong>{stu.fullName}</strong> · {stu.className}
                      </span>
                    </label>
                  )
                })}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button className="primary-action" onClick={handleCreateRegister}>Create class register</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Class Register Session Dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="action-dialog">
          <DialogHeader>
            <DialogTitle>Edit class register details</DialogTitle>
            <DialogDescription>Update class title, assigned teacher or register closing deadline.</DialogDescription>
          </DialogHeader>
          <div className="dialog-fields">
            <div className="record-form-field">
              <label>Class name</label>
              <Input value={editClassName} onChange={(e) => setEditClassName(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Class code</label>
              <Input value={editClassCode} onChange={(e) => setEditClassCode(e.target.value)} />
            </div>
            <div className="record-form-field">
              <label>Assigned teacher</label>
              <select value={editTeacher} onChange={(e) => setEditTeacher(e.target.value)}>
                {teacherOptions.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
            <div className="record-form-field">
              <label>Session label</label>
              <select value={editSessionLabel} onChange={(e) => setEditSessionLabel(e.target.value)}>
                <option value="Morning register">Morning register</option>
                <option value="Afternoon register">Afternoon register</option>
              </select>
            </div>
            <div className="record-form-field">
              <label>Closing time</label>
              <Input type="time" value={editCloseTime} onChange={(e) => setEditCloseTime(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditOpen(false)}>Cancel</Button>
            <Button className="primary-action" onClick={handleSaveEdit}>Save changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Existing Enrolled Student to Register Dialog */}
      <Dialog open={addExistingOpen} onOpenChange={setAddExistingOpen}>
        <DialogContent className="action-dialog">
          <DialogHeader>
            <DialogTitle>Add enrolled student to {activeSession?.className}</DialogTitle>
            <DialogDescription>Link an existing Go Drop student to this class register session.</DialogDescription>
          </DialogHeader>
          <div className="dialog-fields">
            <div className="record-form-field record-form-field-wide">
              <label>Select student <span>*</span></label>
              <select value={pickStudentId} onChange={(e) => setPickStudentId(e.target.value)}>
                {unassignedStudents.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.fullName} ({s.admissionNumber} · {s.className} · {s.routeCode})
                  </option>
                ))}
              </select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddExistingOpen(false)}>Cancel</Button>
            <Button className="primary-action" onClick={handleAddExistingStudent}>Add to register</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Request Correction Form Dialog */}
      <Dialog open={correctionOpen} onOpenChange={setCorrectionOpen}>
        <DialogContent className="action-dialog">
          <DialogHeader>
            <DialogTitle>Request register correction · {activeSession?.className}</DialogTitle>
            <DialogDescription>
              Submitted registers are locked. Corrections create an approval request for Office Admin / School Director.
            </DialogDescription>
          </DialogHeader>
          <div className="dialog-fields">
            <div className="record-form-field">
              <label>Student <span>*</span></label>
              <select value={corStudentId} onChange={(e) => setCorStudentId(e.target.value)}>
                {sessionStudents.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.fullName} (Current: {statuses[s.id] ?? 'Unmarked'})
                  </option>
                ))}
              </select>
            </div>
            <div className="record-form-field">
              <label>Requested status <span>*</span></label>
              <select value={corStatus} onChange={(e) => setCorStatus(e.target.value as ClassAttendanceStatus)}>
                {attendanceStates.map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            </div>
            <div className="record-form-field record-form-field-wide">
              <label>Reason for correction <span>*</span></label>
              <textarea
                rows={3}
                placeholder="e.g. Student arrived late with parent note after morning assembly."
                value={corReason}
                onChange={(e) => setCorReason(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCorrectionOpen(false)}>Cancel</Button>
            <Button className="primary-action" onClick={handleRequestCorrection}>Submit correction request</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reopen Register Dialog */}
      <Dialog open={reopenOpen} onOpenChange={setReopenOpen}>
        <DialogContent className="action-dialog">
          <DialogHeader>
            <DialogTitle>Reopen {activeSession?.className} register</DialogTitle>
            <DialogDescription>Reopening a submitted register is logged in the governance audit trail.</DialogDescription>
          </DialogHeader>
          <div className="dialog-fields">
            <div className="record-form-field record-form-field-wide">
              <label>Authorisation reason <span>*</span></label>
              <textarea
                rows={3}
                placeholder="e.g. Late bus arrival batch update authorised by Office Admin"
                value={reopenReason}
                onChange={(e) => setReopenReason(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReopenOpen(false)}>Cancel</Button>
            <Button className="primary-action" onClick={handleReopenRegister}>Reopen register</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Notify Guardians Form Dialog */}
      <Dialog open={notifyOpen} onOpenChange={setNotifyOpen}>
        <DialogContent className="action-dialog">
          <DialogHeader>
            <DialogTitle>Notify absent guardians · {activeSession?.className}</DialogTitle>
            <DialogDescription>
              Send follow-up alerts to guardians of students marked Absent or Sick in this register.
            </DialogDescription>
          </DialogHeader>
          <div className="dialog-fields">
            <div className="record-form-field record-form-field-wide">
              <label>Recipients ({absentStudents.length})</label>
              <div className="space-y-1 rounded-lg border border-[#e6ece8] bg-[#fafcfb] p-2.5 text-[12px]">
                {absentStudents.map((s) => (
                  <div key={s.id} className="flex items-center justify-between gap-2">
                    <span><strong>{s.fullName}</strong> ({statuses[s.id]}) → {s.guardianName}</span>
                    <span className="text-[#76857f]">{s.guardianPhone}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="record-form-field">
              <label>Notification channel</label>
              <select value={notifyChannel} onChange={(e) => setNotifyChannel(e.target.value as NotificationChannel)}>
                <option value="SMS">SMS</option>
                <option value="WhatsApp">WhatsApp</option>
                <option value="Email">Email</option>
                <option value="Push">Push</option>
              </select>
            </div>
            <div className="record-form-field record-form-field-wide">
              <label>Custom guardian message (optional)</label>
              <textarea
                rows={3}
                placeholder="Leave blank to send standard absence confirmation message, or type a custom note."
                value={notifyNote}
                onChange={(e) => setNotifyNote(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setNotifyOpen(false)}>Cancel</Button>
            <Button className="primary-action" onClick={handleNotifyGuardians}>Send {absentStudents.length} alert(s)</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Class Register Confirmation */}
      <Dialog open={deleteRegOpen} onOpenChange={setDeleteRegOpen}>
        <DialogContent className="action-dialog">
          <DialogHeader>
            <DialogTitle>Delete {activeSession?.className} ({activeSession?.sessionLabel})?</DialogTitle>
            <DialogDescription>
              This removes the selected class register session and its pending correction requests from the ledger.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteRegOpen(false)}>Cancel</Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (!activeSession) return
                const label = `${activeSession.className} · ${activeSession.sessionLabel}`
                const remaining = classRegisters.filter((r) => r.id !== activeSession.id)
                deleteClassRegister(activeSession.id)
                setSelectedSessionId(remaining[0]?.id ?? '')
                setDeleteRegOpen(false)
                toast.success(`Deleted ${label}.`)
              }}
            >
              Delete session
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
