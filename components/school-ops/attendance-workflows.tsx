'use client'

import { useMemo, useState } from 'react'
import { Check, ChevronRight, CircleHelp, Clock3, Cloud, CloudOff, QrCode, Radio, Search, ShieldCheck, UserRoundCheck, Wifi, WifiOff } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Progress } from '@/components/ui/progress'
import { Switch } from '@/components/ui/switch'
import { cn } from '@/lib/utils'

const roster = [
  { id: 'GD-0182', name: 'Amani Hassan', className: 'Standard 4A', stop: 'Mbezi Mwisho' },
  { id: 'GD-0091', name: 'Zawadi Mwakalinga', className: 'Standard 5B', stop: 'Kimara Temboni' },
  { id: 'GD-0314', name: 'Baraka Joseph', className: 'Standard 2A', stop: 'Sinza Palestina' },
  { id: 'GD-0047', name: 'Neema Charles', className: 'Standard 7A', stop: 'Tegeta Nyuki' },
  { id: 'GD-0208', name: 'Imani Juma', className: 'Standard 4B', stop: 'Ubungo Riverside' },
  { id: 'GD-0163', name: 'Hassan Ally', className: 'Standard 3A', stop: 'Mbezi Mwisho' },
  { id: 'GD-0227', name: 'Aisha Omari', className: 'Standard 6B', stop: 'Kimara Temboni' },
]

type TripStudent = { state: 'Not boarded' | 'Boarded' | 'Arrived'; time?: string }

export function BusAttendance() {
  const [stage, setStage] = useState<'Boarding' | 'Arrival'>('Boarding')
  const [started, setStarted] = useState(false)
  const [offline, setOffline] = useState(false)
  const [queuedCount, setQueuedCount] = useState(0)
  const [lastSyncTime, setLastSyncTime] = useState('06:49')
  const [students, setStudents] = useState<Record<string, TripStudent>>(() => Object.fromEntries(roster.map((student, index) => [student.id, { state: index < 4 ? 'Boarded' : 'Not boarded', time: index < 4 ? ['06:31', '06:36', '06:42', '06:47'][index] : undefined }])))
  const [search, setSearch] = useState('')
  const [lastScanned, setLastScanned] = useState('Amani Hassan')
  const [lastScannedTime, setLastScannedTime] = useState('06:47')

  const boardedCount = Object.values(students).filter((student) => student.state !== 'Not boarded').length
  const arrivedCount = Object.values(students).filter((student) => student.state === 'Arrived').length
  const eligible = roster.filter((student) => stage === 'Boarding' ? students[student.id].state === 'Not boarded' : students[student.id].state === 'Boarded')
  const visibleRoster = roster.filter((student) => `${student.name} ${student.className} ${student.stop}`.toLowerCase().includes(search.toLowerCase()))

  const simulateScan = () => {
    if (!started) { toast.error('Start the trip after checking the vehicle inspection.'); return }
    const next = eligible[0]
    if (!next) { toast.info(stage === 'Boarding' ? 'All assigned students are already boarded.' : 'All boarded students have arrived.'); return }
    setStudents((current) => ({ ...current, [next.id]: { state: stage === 'Boarding' ? 'Boarded' : 'Arrived', time: stage === 'Boarding' ? '06:52' : '07:46' } }))
    setLastScanned(next.name)
    setLastScannedTime(stage === 'Boarding' ? '06:52' : '07:46')
    if (offline) {
      setQueuedCount((count) => count + 1)
      toast.success(`${next.name} saved on device. It will sync when you’re back online.`)
    } else {
      setLastSyncTime(stage === 'Boarding' ? '06:52' : '07:46')
      toast.success(`${next.name} ${stage === 'Boarding' ? 'boarded' : 'arrived'} successfully.`)
    }
  }

  return <div className="workflow-grid">
    <div className="workflow-main">
      <Card className="trip-command-card"><CardContent className="trip-command-content"><div className="trip-route-icon"><QrCode /></div><div className="trip-command-copy"><div className="trip-command-eyebrow"><span className={started ? 'sync-dot' : 'sync-dot sync-wait'} />{started ? 'TRIP IN PROGRESS' : 'READY TO START'}</div><h2>Morning pickup · Route R-04</h2><p>Mbezi Beach loop · Toyota Coaster · T 892 DKT</p><div className="trip-crew"><span>Driver <strong>Joseph Mushi</strong></span><i /><span>Attendant <strong>Rehema Peter</strong></span></div></div><div className="trip-quick-stats"><span><strong>{boardedCount}<small> / 28</small></strong>Boarded</span><span><strong>{arrivedCount}<small> / {boardedCount}</small></strong>Arrived</span></div></CardContent></Card>
      <Card className="scan-card"><CardHeader className="scan-card-header"><div><div className="title-with-icon"><span className="section-icon teal"><QrCode /></span><CardTitle>Student trip attendance</CardTitle></div><p>Each scan is recorded separately for boarding and arrival.</p></div><div className="offline-control"><span className={offline ? 'offline-label' : 'online-label'}>{offline ? <><WifiOff /> Offline</> : <><Wifi /> Online</>}</span><Switch checked={offline} onCheckedChange={(value) => { setOffline(value); if (!value && queuedCount > 0) { setQueuedCount(0); setLastSyncTime(stage === 'Boarding' ? '06:52' : '07:46'); toast.success('Offline attendance synced.') } }} aria-label="Simulate offline mode" /></div></CardHeader><CardContent className="scan-content"><div className="stage-switch" role="tablist" aria-label="Attendance stage"><button role="tab" aria-selected={stage === 'Boarding'} className={stage === 'Boarding' ? 'stage-active' : ''} onClick={() => setStage('Boarding')}><span className="stage-number">1</span>Boarding <span>{boardedCount}</span></button><span className="stage-connector" /><button role="tab" aria-selected={stage === 'Arrival'} className={stage === 'Arrival' ? 'stage-active' : ''} onClick={() => setStage('Arrival')}><span className="stage-number">2</span>Arrival <span>{arrivedCount}</span></button></div>
        <div className="scan-action-panel"><div className="scan-animation"><span className="scan-corner scan-tl" /><span className="scan-corner scan-tr" /><span className="scan-corner scan-bl" /><span className="scan-corner scan-br" /><QrCode /></div><div className="scan-action-copy"><Badge variant="secondary" className="stage-badge">{stage} scan</Badge><h3>{stage === 'Boarding' ? 'Scan as each student boards' : 'Scan again on arrival'}</h3><p>{stage === 'Boarding' ? 'The student’s trip roster and card are validated before the scan is added.' : 'Arrival is its own event. A boarding scan will never mark a student as arrived.'}</p><div className="scan-last"><span className="scan-success"><Check /></span><span>Last scan · <strong>{lastScanned}</strong></span><time>{lastScannedTime}</time></div></div></div>
        <div className="scan-buttons"><Button className="primary-action scan-button" onClick={simulateScan}><QrCode data-icon="inline-start" />Simulate QR scan</Button><Button variant="outline" className="scan-button" onClick={() => toast.info('Manual lookup is available in the student search below.')}><Search data-icon="inline-start" />Manual lookup</Button></div>
        <div className={cn('sync-banner', offline && 'sync-banner-offline')}><span>{offline ? <CloudOff /> : <Cloud />}</span><div><strong>{offline ? 'Offline mode · scans saved on this device' : 'All trip events are synced'}</strong><small>{offline ? 'Your queue will sync automatically when connectivity returns.' : `Last synced at ${lastSyncTime} EAT · Original scan times are preserved.`}</small></div><Badge variant="secondary">{offline ? `${queuedCount} queued` : 'Up to date'}</Badge></div>
      </CardContent></Card>
      <Card className="roster-card"><CardHeader className="roster-header"><div><CardTitle>Trip roster</CardTitle><p>Assigned students · 7 shown of 28</p></div><div className="roster-search"><Search /><Input aria-label="Search trip roster" placeholder="Find a student…" value={search} onChange={(event) => setSearch(event.target.value)} /></div></CardHeader><CardContent className="roster-content"><div className="roster-table-head"><span>Student</span><span>Boarding point</span><span>Trip status</span><span>Time</span></div>{visibleRoster.map((student) => { const event = students[student.id]; return <div className="roster-row" key={student.id}><span className="roster-person"><span className="student-avatar">{student.name.split(' ').map((name) => name[0]).join('')}</span><span><strong>{student.name}</strong><small>{student.className} · {student.id}</small></span></span><span className="roster-stop">{student.stop}</span><span><span className={cn('status-pill', event.state === 'Arrived' ? 'status-positive' : event.state === 'Boarded' ? 'status-warning' : 'status-neutral')}><i />{event.state}</span></span><time>{event.time ?? '—'}</time></div> })}{visibleRoster.length === 0 && <div className="roster-empty">No students match your search.</div>}</CardContent></Card>
    </div>
    <aside className="workflow-side"><Card className="route-card"><CardHeader><CardTitle>Trip checklist</CardTitle><p>Before the bus gets moving</p></CardHeader><CardContent className="route-checklist"><div className="checklist-item complete"><span><ShieldCheck /></span><div><strong>Vehicle inspection</strong><small>Passed · 05:38</small></div><Check /></div><div className={started ? 'checklist-item complete' : 'checklist-item'}><span><UserRoundCheck /></span><div><strong>Assigned crew</strong><small>Joseph Mushi + Rehema Peter</small></div>{started ? <Check /> : <Clock3 />}</div><div className="checklist-progress"><div><span>Students accounted for</span><strong>{arrivedCount} / 28</strong></div><Progress value={(arrivedCount / 28) * 100} /></div><Button className="primary-action trip-toggle" onClick={() => { if (!started) { setStarted(true); toast.success('Trip started · Route R-04') } else { setStarted(false); setStage('Boarding'); toast.success('Trip ended. Attendance is saved.') } }}>{started ? 'End trip' : 'Start trip'}</Button><p className="checklist-foot">Trips can start only after a valid daily inspection is complete.</p></CardContent></Card>
      <Card className="attention-mini"><CardContent><span className="section-icon coral"><CircleHelp /></span><div><strong>Student not on this trip?</strong><small>Flag an exception for office follow-up. Don’t add them to the roster.</small></div><button aria-label="Learn about trip exceptions" onClick={() => toast.info('An exception alerts the office without changing the assigned trip roster.')}><ChevronRight /></button></CardContent></Card><div className="workflow-fact"><Radio /><span><strong>Audit-safe attendance</strong><small>Raw scans are retained; corrections use a separate review flow.</small></span></div></aside>
  </div>
}

const classRoster = [
  { id: '0182', name: 'Amani Hassan', time: '07:42' },
  { id: '0091', name: 'Zawadi Mwakalinga', time: '07:48' },
  { id: '0314', name: 'Baraka Joseph', time: '—' },
  { id: '0047', name: 'Neema Charles', time: '—' },
  { id: '0208', name: 'Imani Juma', time: '07:55' },
  { id: '0163', name: 'Hassan Ally', time: '07:51' },
  { id: '0227', name: 'Aisha Omari', time: '—' },
  { id: '0156', name: 'Hawa Issa', time: '08:05' },
]
const attendanceStates = ['Present', 'Absent', 'Late', 'Excused', 'Sick'] as const

type RegisterStatus = typeof attendanceStates[number]

export function ClassRegister() {
  const [statuses, setStatuses] = useState<Record<string, RegisterStatus | null>>(() => Object.fromEntries(classRoster.map((student, index) => [student.id, index === 2 ? null : 'Present'])))
  const [submitted, setSubmitted] = useState(false)
  const [filter, setFilter] = useState<'All students' | 'Unmarked' | 'Absent'>('All students')
  const marked = useMemo(() => Object.values(statuses).filter(Boolean).length, [statuses])
  const absent = Object.values(statuses).filter((status) => status === 'Absent' || status === 'Sick').length
  const students = classRoster.filter((student) => filter === 'All students' || (filter === 'Unmarked' ? !statuses[student.id] : statuses[student.id] === 'Absent' || statuses[student.id] === 'Sick'))
  const mark = (id: string, status: RegisterStatus) => {
    if (submitted) { toast.info('This register is closed. Request a correction to make a change.'); return }
    setStatuses((current) => ({ ...current, [id]: status }))
  }

  return <div className="class-register-grid"><div className="register-main"><Card className="register-context"><CardContent><div className="class-symbol">4A</div><div className="class-context-copy"><div className="trip-command-eyebrow"><span className="sync-dot" />MORNING REGISTER · OPEN UNTIL 09:30</div><h2>Standard 4A <span>·</span> 8 students</h2><p>Teacher Rehema Mollel · Friday, 12 December 2026</p></div><div className="register-progress"><strong>{marked}<small> / {classRoster.length}</small></strong><span>marked</span></div></CardContent></Card>
      <Card className="register-card"><CardHeader className="register-card-header"><div><CardTitle>Class register</CardTitle><p>Mark every student before submitting the morning session.</p></div><div className="register-summary"><span><i className="legend-green" />Present <strong>{Object.values(statuses).filter((status) => status === 'Present').length}</strong></span><span><i className="legend-orange" />Absent <strong>{absent}</strong></span></div></CardHeader><CardContent className="register-table-content"><div className="register-filter-row"><div className="register-filters">{(['All students', 'Unmarked', 'Absent'] as const).map((item) => <button key={item} onClick={() => setFilter(item)} className={filter === item ? 'filter-chip filter-chip-active' : 'filter-chip'}>{item}{item === 'Unmarked' && <span>{classRoster.length - marked}</span>}</button>)}</div><Button variant="outline" size="sm" disabled={submitted} onClick={() => setStatuses(Object.fromEntries(classRoster.map((student) => [student.id, 'Present'])))}><Check data-icon="inline-start" />Mark all present</Button></div>
        <div className="register-table-heading"><span>Student</span><span>Bus arrival</span><span>Attendance</span></div>{students.map((student) => <div className={cn('register-student-row', !statuses[student.id] && 'register-unmarked')} key={student.id}><div className="register-student"><span className="student-avatar">{student.name.split(' ').map((name) => name[0]).join('')}</span><span><strong>{student.name}</strong><small>ID GD-{student.id}</small></span></div><span className="arrival-note">{student.time === '—' ? 'Not scanned' : `Arrived ${student.time}`}</span><div className="attendance-options">{attendanceStates.map((status) => <button key={status} disabled={submitted} className={cn('attendance-option', statuses[student.id] === status && 'option-selected', statuses[student.id] === status && `option-${status.toLowerCase()}`)} onClick={() => mark(student.id, status)} aria-pressed={statuses[student.id] === status}>{status}</button>)}</div></div>)}
        {students.length === 0 && <div className="roster-empty">No students in this filter.</div>}
        <div className="register-submit-row"><span>{submitted ? <><Check />Submitted · register is now read-only</> : marked === classRoster.length ? <><ShieldCheck />All students marked. Ready to submit.</> : <><CircleHelp />Mark the remaining {classRoster.length - marked} students to submit.</>}</span>{submitted ? <Button variant="outline" onClick={() => toast.info('A correction request will be routed to the Office Admin.')}>Request correction</Button> : <Button className="primary-action" disabled={marked < classRoster.length} onClick={() => { setSubmitted(true); toast.success('Morning register submitted and closed.') }}><Check data-icon="inline-start" />Submit register</Button>}</div>
      </CardContent></Card></div><aside className="register-side"><Card className="register-tips"><CardHeader><CardTitle>Before you submit</CardTitle></CardHeader><CardContent><div className="tip-row"><Check /><span><strong>Entrance scan is just a reference</strong><small>Bus arrival doesn’t automatically mark classroom attendance.</small></span></div><div className="tip-row"><Clock3 /><span><strong>Register closes at 09:30</strong><small>After closing, changes need Office Admin approval.</small></span></div><div className="tip-row"><ShieldCheck /><span><strong>Every student needs a status</strong><small>Present, absent, late, excused or sick.</small></span></div></CardContent></Card><Card className="absentee-card"><CardContent><div className="absentee-top"><span className="section-icon coral"><UserRoundCheck /></span><Badge variant="secondary">Follow up</Badge></div><strong>{absent} students absent</strong><p>Notify guardians after the register is submitted.</p><Button variant="outline" size="sm" disabled={!submitted || absent === 0} onClick={() => toast.success('Guardian notifications queued for delivery.')}>Notify guardians</Button></CardContent></Card><div className="workflow-fact"><CircleHelp /><span><strong>Need help?</strong><small>Ask the Office Admin or open the teacher’s attendance guide.</small></span></div></aside></div>
}
