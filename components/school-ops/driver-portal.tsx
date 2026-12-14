'use client'

import { useEffect, useState } from 'react'
import {
  AlertTriangle, Bell, Bus, CheckCircle2, ClipboardCheck, Navigation,
  Play, Radio, ShieldAlert, Smartphone, Square, Wrench,
} from 'lucide-react'
import { toast } from 'sonner'
import { FleetGpsMap } from '@/components/school-ops/fleet-gps-map'
import { GreenAlertsCard } from '@/components/school-ops/green-alerts-card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { TODAY_ISO } from '@/lib/school-ops/seed-data'
import { useSchoolOps } from '@/lib/school-ops/store'
import { cn } from '@/lib/utils'

export function DriverPortal({ onOpenBusAttendance }: { onOpenBusAttendance?: () => void }) {
  const {
    drivers,
    activeDriverId,
    setActiveDriverId,
    vehicles,
    routes,
    trips,
    gpsDevices,
    inspections,
    students,
    notificationLogs,
    getBusCompliance,
    getDriverEligibility,
    updateTripStatus,
    addInspection,
    toggleDriverAppGps,
    sendDriverGpsPing,
    reportDriverSafetyIncident,
    acknowledgeNotification,
    retryNotification,
  } = useSchoolOps()

  const driver = drivers.find((d) => d.id === activeDriverId) ?? drivers[0]
  const bus = vehicles.find((v) => v.id === driver?.assignedVehicleId)
  const route = routes.find((r) => r.code === (bus?.assignedRouteCode ?? driver?.assignedRouteCode))
  const gps = bus ? gpsDevices.find((g) => g.vehicleId === bus.id) : undefined
  const busComp = bus ? getBusCompliance(bus.id) : null
  const drvElig = driver ? getDriverEligibility(driver.id) : null
  const myTrips = trips.filter((t) => t.driverId === driver?.id || (bus && t.vehicleId === bus.id))
  const myRiders = bus ? students.filter((s) => s.assignedVehicleId === bus.id && s.requiresTransport !== false) : []
  const todayInspection = bus ? inspections.find((i) => i.vehicleId === bus.id && i.date === TODAY_ISO) : undefined

  const [pingStop, setPingStop] = useState(route?.stops[1]?.name ?? route?.stops[0]?.name ?? 'Kawe Roundabout')
  const [pingSpeed, setPingSpeed] = useState('42')

  const [inspResult, setInspResult] = useState<'Good' | 'Defect'>('Good')
  const [inspOdometer, setInspOdometer] = useState(String(bus?.odometerKm ?? 48220))
  const [inspNotes, setInspNotes] = useState('')

  const [incSummary, setIncSummary] = useState('')
  const [incSeverity, setIncSeverity] = useState<'Low' | 'Medium' | 'High'>('Medium')
  const [restrictBus, setRestrictBus] = useState(false)

  useEffect(() => {
    setPingStop(route?.stops[1]?.name ?? route?.stops[0]?.name ?? 'School Yard')
    setInspOdometer(String(bus?.odometerKm ?? 48220))
  }, [driver?.id, bus?.id])

  const handleStartOrCompleteTrip = (tripId: string, nextStatus: 'In Progress' | 'Completed') => {
    if (nextStatus === 'In Progress') {
      if (busComp?.tripBlocked) {
        toast.error(`Trip blocked: ${busComp.blockReasons[0]}`)
        return
      }
      if (drvElig && !drvElig.eligible) {
        toast.error(`Licence restriction: ${drvElig.reasons[0]}`)
        return
      }
      if (!todayInspection || todayInspection.result !== 'Good') {
        toast.error('Complete a passing Pre-Trip Inspection today before starting the trip.')
        return
      }
    }
    updateTripStatus(tripId, nextStatus)
    toast.success(nextStatus === 'In Progress' ? 'Trip started! Live GPS feed active.' : 'Trip marked completed.')
  }

  return (
    <div className="space-y-4">
      {/* Driver Duty Header */}
      <div className="welcome-row module-welcome">
        <div>
          <div className="eyebrow"><span className="eyebrow-dot" /> DRIVER MOBILE &amp; DUTY WORKSPACE</div>
          <h1>Driver Operations · {driver?.fullName}</h1>
          <p className="welcome-subtitle">
            {driver?.staffNumber} · Assigned Bus: <strong>{bus?.registrationNumber ?? 'None'}</strong> · Route: <strong>{route ? `${route.code} (${route.name})` : 'Unassigned'}</strong>
          </p>
        </div>
        <div className="welcome-actions">
          <Select value={driver?.id ?? 'drv-001'} onValueChange={(v) => v && setActiveDriverId(v)}>
            <SelectTrigger className="h-9 w-[220px] bg-white text-[13px]" aria-label="Switch preview driver">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {drivers.map((d) => (
                <SelectItem key={d.id} value={d.id}>
                  {d.fullName} ({d.staffNumber})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {onOpenBusAttendance && (
            <Button className="primary-action" onClick={onOpenBusAttendance}>
              Open QR Attendance Roster
            </Button>
          )}
        </div>
      </div>

      {/* Policy Restriction Banner */}
      {(busComp?.tripBlocked || (drvElig && !drvElig.eligible)) && (
        <div className="flex items-start gap-2.5 rounded-xl border border-[#ebc8be] bg-[#fdf3f0] p-3.5 text-[13px] text-[#964231]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <strong>Dispatch &amp; Trip Start Blocked:</strong>{' '}
            {[...(busComp?.blockReasons ?? []), ...(drvElig?.reasons ?? [])].join(' · ')}
          </div>
        </div>
      )}

      <Tabs defaultValue="trips">
        <TabsList>
          <TabsTrigger value="trips">My Routes &amp; Trips <span>{myTrips.length}</span></TabsTrigger>
          <TabsTrigger value="bus">My Bus</TabsTrigger>
          <TabsTrigger value="inspection">Pre-Trip Inspection</TabsTrigger>
          <TabsTrigger value="gps">Driver GPS Sharing</TabsTrigger>
          <TabsTrigger value="incident">Report Incident</TabsTrigger>
          <TabsTrigger value="notices">Notifications</TabsTrigger>
        </TabsList>

        {/* TAB 1: MY ROUTES & TRIPS */}
        <TabsContent value="trips" className="mt-3 space-y-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-7">
              {myTrips.map((trp) => (
                <Card key={trp.id} className="records-card">
                  <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="font-mono text-[11.5px]">{trp.routeCode}</Badge>
                        <span
                          className={cn(
                            'status-pill',
                            trp.status === 'In Progress'
                              ? 'status-positive'
                              : trp.status === 'Completed'
                                ? 'status-neutral'
                                : 'status-warning',
                          )}
                        >
                          <i />{trp.status}
                        </span>
                      </div>
                      <strong className="mt-1 block text-[14.5px] text-[#19332e]">{trp.name}</strong>
                      <div className="text-[12px] text-[#52645e]">
                        Departure {trp.scheduledDeparture} EAT · {myRiders.length} assigned students · Attendant: {trp.attendantName}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {trp.status === 'Scheduled' && (
                        <Button
                          size="sm"
                          className="primary-action"
                          onClick={() => handleStartOrCompleteTrip(trp.id, 'In Progress')}
                        >
                          <Play className="mr-1 h-3.5 w-3.5" /> Start trip
                        </Button>
                      )}
                      {trp.status === 'In Progress' && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleStartOrCompleteTrip(trp.id, 'Completed')}
                        >
                          <Square className="mr-1 h-3.5 w-3.5" /> Complete trip
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            <Card className="records-card lg:col-span-5">
              <CardHeader className="pb-2">
                <CardTitle className="text-[14px]">Ordered route stops ({route?.code ?? '—'})</CardTitle>
              </CardHeader>
              <CardContent className="space-y-1.5">
                {route ? (
                  route.stops.map((st) => (
                    <div key={st.order} className="flex items-center justify-between rounded-lg border border-[#eff3f0] bg-[#fafcfb] px-3 py-2 text-[12px]">
                      <div>
                        <strong>{st.order}. {st.name}</strong>
                        {st.zone && <div className="text-[13px] text-[#76857f]">{st.zone}</div>}
                      </div>
                      <span className="font-mono text-[11.5px] text-[#176f5f]">AM {st.etaMorning} · PM {st.etaAfternoon}</span>
                    </div>
                  ))
                ) : (
                  <p className="text-[12px] text-[#76857f]">No route currently assigned.</p>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* TAB 2: MY BUS */}
        <TabsContent value="bus" className="mt-3">
          {bus ? (
            <Card className="records-card">
              <CardContent className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-3">
                <div>
                  <span className="text-[11.5px] font-bold uppercase tracking-wider text-[#76857f]">Assigned Vehicle</span>
                  <div className="mt-1 text-[16px] font-bold text-[#19332e]">{bus.registrationNumber}</div>
                  <div className="text-[12px] text-[#52645e]">{bus.fleetNumber} · {bus.make} {bus.model} ({bus.year})</div>
                  <div className="mt-1 text-[12px] text-[#76857f]">Seats: {bus.seatingCapacity} · Speed limit: {bus.speedLimitKmh} km/h</div>
                </div>
                <div>
                  <span className="text-[11.5px] font-bold uppercase tracking-wider text-[#76857f]">Legal &amp; Safety Clearance</span>
                  <div className="mt-1 text-[13px] font-bold text-[#176f5f]">{busComp?.overallStatus}</div>
                  <div className="text-[12px] text-[#52645e]">
                    {busComp?.verifiedValidCount}/{busComp?.requiredCount} mandatory docs verified
                  </div>
                  <div className="text-[12px] text-[#76857f]">Operational status: {bus.status}</div>
                </div>
                <div>
                  <span className="text-[11.5px] font-bold uppercase tracking-wider text-[#76857f]">Driver Licence Status</span>
                  <div className="mt-1 text-[13px] font-bold text-[#19332e]">{drvElig?.licenceStatus}</div>
                  <div className="text-[12px] text-[#52645e]">Safety score: {driver?.safetyScore}/100 · Punctuality {driver?.punctualityPct}%</div>
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card className="records-card"><CardContent className="p-4 text-[12.5px] text-[#76857f]">No bus assigned to this driver.</CardContent></Card>
          )}
        </TabsContent>

        {/* TAB 3: PRE-TRIP INSPECTION */}
        <TabsContent value="inspection" className="mt-3">
          <Card className="records-card">
            <CardHeader className="pb-2">
              <CardTitle className="text-[14.5px]">Daily pre-trip safety sign-off</CardTitle>
              <p className="text-[12px] text-[#76857f]">
                Must pass before starting today&apos;s morning or afternoon trip. Reporting a defect locks dispatch until cleared by Maintenance.
              </p>
            </CardHeader>
            <CardContent className="space-y-3">
              {todayInspection && (
                <div className="rounded-xl border border-[#d6e7dd] bg-[#f4faf6] px-3.5 py-2.5 text-[12px] text-[#176f5f]">
                  <CheckCircle2 className="mr-1.5 inline h-4 w-4" />
                  Latest inspection today ({todayInspection.time}): <strong>{todayInspection.result}</strong> ({todayInspection.passedItems}/{todayInspection.totalItems} checks passed)
                </div>
              )}
              <div className="dialog-fields">
                <div className="record-form-field">
                  <label>Pre-trip checklist result</label>
                  <Select value={inspResult} onValueChange={(v) => v && setInspResult(v as 'Good' | 'Defect')}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Good">All 10 items passed (Safe for trip)</SelectItem>
                      <SelectItem value="Defect">Safety defect found (Hold bus)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="record-form-field">
                  <label>Odometer reading (km)</label>
                  <Input type="number" value={inspOdometer} onChange={(e) => setInspOdometer(e.target.value)} />
                </div>
                <div className="record-form-field record-form-field-wide">
                  <label>Driver notes (brakes, tyres, first aid, fire extinguisher)</label>
                  <Input value={inspNotes} onChange={(e) => setInspNotes(e.target.value)} placeholder="Optional defect or readiness notes" />
                </div>
              </div>
              <Button
                className="primary-action"
                disabled={!bus}
                onClick={() => {
                  if (!bus || !driver) return
                  addInspection({
                    vehicleId: bus.id,
                    driverId: driver.id,
                    inspectorName: driver.fullName,
                    date: TODAY_ISO,
                    time: '06:05',
                    odometerKm: Number(inspOdometer) || bus.odometerKm,
                    passedItems: inspResult === 'Good' ? 10 : 8,
                    totalItems: 10,
                    result: inspResult,
                    defectNotes: inspNotes.trim() || undefined,
                  })
                  setInspNotes('')
                  toast.success(inspResult === 'Good' ? 'Pre-trip check cleared!' : 'Safety defect logged and bus restricted.')
                }}
              >
                <ClipboardCheck className="mr-1.5 h-4 w-4" /> Submit pre-trip inspection
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 4: DRIVER GPS SHARING (Option B) */}
        <TabsContent value="gps" className="mt-3 space-y-4">
          {bus && (
            <>
              <Card className="records-card">
                <CardContent className="space-y-3 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#e8f3ee] text-[#176f5f]">
                        <Smartphone className="h-5 w-5" />
                      </div>
                      <div>
                        <strong className="text-[14px] text-[#19332e]">
                          Driver Mobile App GPS Fallback / Broadcast ({gps?.source ?? 'Driver mobile app'})
                        </strong>
                        <p className="text-[12px] text-[#76857f]">
                          Broadcasts authenticated driver device coordinates + speed during active trips when a dedicated GPS tracker is offline or uninstalled.
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[12px] font-semibold text-[#176f5f]">
                        {gps?.driverGpsActive ? 'Broadcasting live' : 'Paused'}
                      </span>
                      <Switch
                        checked={Boolean(gps?.driverGpsActive || gps?.connectivity === 'Connected')}
                        onCheckedChange={(val) => {
                          if (!driver) return
                          toggleDriverAppGps(bus.id, driver.id, val)
                          toast.success(val ? 'Driver mobile app GPS activated.' : 'Driver mobile app GPS paused.')
                        }}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#e6ece8] bg-[#f8faf8] p-3 sm:grid-cols-3">
                    <div className="record-form-field">
                      <label>Current route stop</label>
                      <Select value={pingStop} onValueChange={(v) => v && setPingStop(v)}>
                        <SelectTrigger className="bg-white"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {(route?.stops ?? [{ name: 'School Yard' }]).map((st) => (
                            <SelectItem key={st.name} value={st.name}>{st.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="record-form-field">
                      <label>Current speed (km/h · limit {bus.speedLimitKmh})</label>
                      <Input type="number" className="bg-white" value={pingSpeed} onChange={(e) => setPingSpeed(e.target.value)} />
                    </div>
                    <div className="flex items-end">
                      <Button
                        className="primary-action w-full"
                        onClick={() => {
                          if (!driver) return
                          const spd = Number(pingSpeed) || 35
                          sendDriverGpsPing(bus.id, driver.id, { speedKmh: spd, stopName: pingStop })
                          toast.success(`Broadcasted Driver App GPS ping: ${pingStop} at ${spd} km/h.`)
                        }}
                      >
                        <Navigation className="mr-1.5 h-3.5 w-3.5" /> Send GPS telemetry ping
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
              <FleetGpsMap vehicleId={bus.id} />
            </>
          )}
        </TabsContent>

        {/* TAB 5: REPORT INCIDENT / BREAKDOWN */}
        <TabsContent value="incident" className="mt-3">
          <Card className="records-card">
            <CardHeader className="pb-2">
              <CardTitle className="text-[14.5px]">Report road breakdown, delay or safety incident</CardTitle>
              <p className="text-[12px] text-[#76857f]">
                Immediately notifies Transport Manager and Maintenance Officer with bus plate, location and optional safety hold.
              </p>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="dialog-fields">
                <div className="record-form-field">
                  <label>Severity</label>
                  <Select value={incSeverity} onValueChange={(v) => v && setIncSeverity(v as 'Low' | 'Medium' | 'High')}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Low">Low (Minor delay / traffic)</SelectItem>
                      <SelectItem value="Medium">Medium (Needs workshop check)</SelectItem>
                      <SelectItem value="High">High (Unsafe to continue trip)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="record-form-field">
                  <label>Place bus on immediate safety restriction?</label>
                  <div className="flex items-center gap-2 pt-2 text-[12px]">
                    <Switch checked={restrictBus} onCheckedChange={setRestrictBus} />
                    <span>{restrictBus ? 'Yes — hold bus immediately' : 'No — advisory log only'}</span>
                  </div>
                </div>
                <div className="record-form-field record-form-field-wide">
                  <label>Incident or breakdown summary <span>*</span></label>
                  <Input
                    value={incSummary}
                    onChange={(e) => setIncSummary(e.target.value)}
                    placeholder="e.g. Heavy traffic delay at Kawe roundabout or brake warning indicator"
                  />
                </div>
              </div>
              <Button
                className="primary-action"
                disabled={!bus || !driver}
                onClick={() => {
                  if (!bus || !driver || !incSummary.trim()) {
                    toast.error('Describe the incident or delay first.')
                    return
                  }
                  reportDriverSafetyIncident({
                    driverId: driver.id,
                    vehicleId: bus.id,
                    summary: incSummary.trim(),
                    severity: incSeverity,
                    restrictVehicle: restrictBus,
                  })
                  setIncSummary('')
                  toast.success('Incident submitted and Transport Manager alerted.')
                }}
              >
                <ShieldAlert className="mr-1.5 h-4 w-4" /> Submit incident alert
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 6: NOTIFICATIONS */}
        <TabsContent value="notices" className="mt-3">
          <GreenAlertsCard
            compact
            title="Driver dispatch & safety notices"
            subtitle="Live operational messages and delivery alerts for your assigned bus"
            notifications={notificationLogs}
            onAcknowledgeNotification={acknowledgeNotification}
            onRetryNotification={retryNotification}
            maxItems={6}
            layoutIdPrefix="driver-alerts"
            emptyMessage="No driver dispatch notices are active right now."
          />
        </TabsContent>
      </Tabs>
    </div>
  )
}
