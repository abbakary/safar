'use client'

import { useEffect, useRef, useState } from 'react'
import {
  AlertTriangle,
  Bus,
  Clock,
  Gauge,
  MapPin,
  Navigation,
  Route,
  User,
  Users,
  WifiOff,
  X,
} from 'lucide-react'
import type {
  Driver,
  GpsDevice,
  RouteDeviation,
  Student,
  TransportRoute,
  Trip,
  TripAttendanceEvent,
  Vehicle,
} from '@/lib/school-ops/types'
import { cn } from '@/lib/utils'

export const DEFAULT_BUS_MARKER_IMAGE = '/assets/aistudio/School_Bus_Map_Pin_252d83ab.png'

export type BusDynamicState = 'Moving' | 'Stopped' | 'Delayed' | 'Offline'
export type MarkerZoomTier = 'compact' | 'normal' | 'detailed'

export interface BusStateTheme {
  label: BusDynamicState
  primary: string
  ring: string
  badgeBg: string
  badgeText: string
  border: string
  halo: string
  tintFilter: string
}

export const BUS_STATE_THEME: Record<BusDynamicState, BusStateTheme> = {
  Moving: {
    label: 'Moving',
    primary: '#2563eb',
    ring: 'rgba(37, 99, 235, 0.16)',
    badgeBg: '#dbeafe',
    badgeText: '#1d4ed8',
    border: '#2563eb',
    halo: 'drop-shadow(0 3px 6px rgba(37, 99, 235, 0.35))',
    tintFilter: 'none',
  },
  Stopped: {
    label: 'Stopped',
    primary: '#16a34a',
    ring: 'rgba(22, 163, 74, 0.16)',
    badgeBg: '#dcfce7',
    badgeText: '#15803d',
    border: '#16a34a',
    halo: 'drop-shadow(0 3px 6px rgba(22, 163, 74, 0.35))',
    tintFilter: 'none',
  },
  Delayed: {
    label: 'Delayed',
    primary: '#ea580c',
    ring: 'rgba(234, 88, 12, 0.18)',
    badgeBg: '#ffedd5',
    badgeText: '#c2410c',
    border: '#ea580c',
    halo: 'drop-shadow(0 3px 6px rgba(234, 88, 12, 0.4))',
    tintFilter: 'none',
  },
  Offline: {
    label: 'Offline',
    primary: '#64748b',
    ring: 'rgba(100, 116, 139, 0.18)',
    badgeBg: '#f1f5f9',
    badgeText: '#475569',
    border: '#64748b',
    halo: 'drop-shadow(0 2px 4px rgba(15, 23, 42, 0.25))',
    tintFilter: 'grayscale(0.92) opacity(0.75)',
  },
}

export function getZoomTierFromGoogleZoom(zoom: number): MarkerZoomTier {
  if (zoom < 12) return 'compact'
  if (zoom >= 14) return 'detailed'
  return 'normal'
}

export function getZoomTierFromVectorScale(scale: number): MarkerZoomTier {
  if (scale < 0.92) return 'compact'
  if (scale >= 1.35) return 'detailed'
  return 'normal'
}

export function resolveBusDynamicState({
  vehicle,
  gps,
  trip,
  deviations,
}: {
  vehicle: Vehicle
  gps?: GpsDevice
  trip?: Trip
  deviations?: RouteDeviation[]
}): BusDynamicState {
  if (
    !gps ||
    gps.connectivity !== 'Connected' ||
    gps.deviceStatus === 'Offline' ||
    gps.deviceStatus === 'Not Installed'
  ) {
    return 'Offline'
  }

  const hasOpenDeviation = Boolean(
    deviations?.some((d) => d.vehicleId === vehicle.id && !d.resolved),
  )

  const isDelayedByTrip = Boolean(
    trip &&
      trip.status === 'In Progress' &&
      trip.actualStart &&
      trip.scheduledDeparture &&
      trip.actualStart > trip.scheduledDeparture &&
      (gps.currentSpeedKmh ?? 0) === 0,
  )

  if (gps.deviceStatus === 'Delayed' || hasOpenDeviation || isDelayedByTrip) {
    return 'Delayed'
  }

  if ((gps.currentSpeedKmh ?? 0) > 0) {
    return 'Moving'
  }

  return 'Stopped'
}

export function countStudentsOnBoard({
  vehicleId,
  attendanceEvents,
  trips,
  students,
}: {
  vehicleId: string
  attendanceEvents: TripAttendanceEvent[]
  trips: Trip[]
  students: Student[]
}): { onBoard: number; assignedTotal: number; hasScanData: boolean } {
  const assignedTotal = students.filter(
    (s) => s.assignedVehicleId === vehicleId && s.status === 'Active',
  ).length

  const vehicleEvents = attendanceEvents.filter(
    (e) => e.vehicleId === vehicleId && e.evidenceState !== 'Missing evidence',
  )
  if (vehicleEvents.length === 0) {
    return { onBoard: 0, assignedTotal, hasScanData: false }
  }

  const latestDate = vehicleEvents.reduce(
    (max, e) => (e.eventDate > max ? e.eventDate : max),
    vehicleEvents[0].eventDate,
  )
  const latestTripId =
    trips.find((t) => t.vehicleId === vehicleId && t.status === 'In Progress')?.id ??
    vehicleEvents.find((e) => e.eventDate === latestDate)?.tripId

  const relevantEvents = vehicleEvents.filter(
    (e) => e.eventDate === latestDate && (!latestTripId || e.tripId === latestTripId),
  )

  const studentStates = new Map<string, { boardedMorning: boolean; arrivedSchool: boolean; boardedAfternoon: boolean; arrivedHome: boolean }>()
  relevantEvents.forEach((evt) => {
    const cur = studentStates.get(evt.studentId) ?? {
      boardedMorning: false,
      arrivedSchool: false,
      boardedAfternoon: false,
      arrivedHome: false,
    }
    if (evt.eventType === 'Morning boarding') cur.boardedMorning = true
    if (evt.eventType === 'Arrival at school') cur.arrivedSchool = true
    if (evt.eventType === 'Afternoon boarding') cur.boardedAfternoon = true
    if (evt.eventType === 'Arrival at home stop') cur.arrivedHome = true
    studentStates.set(evt.studentId, cur)
  })

  let onBoard = 0
  studentStates.forEach((st) => {
    if ((st.boardedMorning && !st.arrivedSchool) || (st.boardedAfternoon && !st.arrivedHome)) {
      onBoard += 1
    }
  })

  return { onBoard, assignedTotal, hasScanData: relevantEvents.length > 0 }
}

export function resolveReliableEta({
  dynamicState,
  gps,
  route,
  trip,
  liveRoadEta,
}: {
  dynamicState: BusDynamicState
  gps?: GpsDevice
  route?: TransportRoute
  trip?: Trip
  liveRoadEta?: { durationText: string; distanceText: string } | null
}): { reliable: boolean; label: string } {
  if (dynamicState === 'Offline' || !gps || gps.connectivity !== 'Connected') {
    return { reliable: false, label: 'Unavailable (GPS offline)' }
  }

  if (liveRoadEta) {
    return {
      reliable: true,
      label: `${liveRoadEta.durationText} (${liveRoadEta.distanceText})`,
    }
  }

  if (!route || route.stops.length === 0) {
    return { reliable: false, label: 'No active route schedule' }
  }

  const isAfternoon = trip?.direction === 'Afternoon return'
  const terminalStop = isAfternoon ? route.stops[0] : route.stops[route.stops.length - 1]
  const scheduledEta = isAfternoon ? terminalStop?.etaAfternoon : terminalStop?.etaMorning

  if (dynamicState === 'Stopped' && gps.currentStopName && gps.currentStopName.includes('Bay')) {
    return {
      reliable: true,
      label: scheduledEta ? `At campus · Next trip ${scheduledEta}` : 'Parked at campus',
    }
  }

  if (scheduledEta) {
    return {
      reliable: true,
      label: `${scheduledEta} EAT (${terminalStop?.name ?? 'Terminal'})`,
    }
  }

  return { reliable: false, label: 'Calculating from live GPS' }
}

function interpolateShortestAngle(fromDeg: number, toDeg: number, t: number): number {
  const from = ((fromDeg % 360) + 360) % 360
  const to = ((toDeg % 360) + 360) % 360
  const diff = ((to - from + 540) % 360) - 180
  return (from + diff * t + 360) % 360
}

export function useSmoothCoordinates(
  targetLat: number,
  targetLng: number,
  targetHeadingDeg: number,
  durationMs = 850,
): { lat: number; lng: number; headingDeg: number } {
  const [coords, setCoords] = useState({
    lat: targetLat,
    lng: targetLng,
    headingDeg: targetHeadingDeg,
  })
  const currentRef = useRef({
    lat: targetLat,
    lng: targetLng,
    headingDeg: targetHeadingDeg,
  })

  useEffect(() => {
    const start = { ...currentRef.current }
    const dist = Math.hypot(targetLat - start.lat, targetLng - start.lng)
    const angleDiff = Math.abs((((targetHeadingDeg - start.headingDeg + 540) % 360) - 180))

    // Snap immediately for huge jumps (> ~2km) or zero delta
    if ((dist < 1e-6 && angleDiff < 0.5) || dist > 0.03) {
      currentRef.current = { lat: targetLat, lng: targetLng, headingDeg: targetHeadingDeg }
      setCoords(currentRef.current)
      return
    }

    let rafId = 0
    const startTime = performance.now()

    const step = (now: number) => {
      const elapsed = now - startTime
      const rawT = Math.min(1, elapsed / durationMs)
      const eased = 1 - Math.pow(1 - rawT, 3)

      const next = {
        lat: start.lat + (targetLat - start.lat) * eased,
        lng: start.lng + (targetLng - start.lng) * eased,
        headingDeg: interpolateShortestAngle(start.headingDeg, targetHeadingDeg, eased),
      }
      currentRef.current = next
      setCoords(next)

      if (rawT < 1) {
        rafId = requestAnimationFrame(step)
      }
    }

    rafId = requestAnimationFrame(step)
    return () => cancelAnimationFrame(rafId)
  }, [targetLat, targetLng, targetHeadingDeg, durationMs])

  return coords
}

export function CustomBusPinVisual({
  vehicle,
  gps,
  dynamicState,
  headingDeg = 0,
  isSelected = false,
  zoomTier = 'normal',
  isOverspeed = false,
}: {
  vehicle: Vehicle
  gps?: GpsDevice
  dynamicState: BusDynamicState
  headingDeg?: number
  isSelected?: boolean
  zoomTier?: MarkerZoomTier
  isOverspeed?: boolean
}) {
  const theme = BUS_STATE_THEME[dynamicState]
  const markerSrc = vehicle.markerImageUrl?.trim() || DEFAULT_BUS_MARKER_IMAGE
  const isDefaultPin = !vehicle.markerImageUrl?.trim()
  const showArrow = vehicle.showDirectionArrow !== false && dynamicState !== 'Offline'
  const arrowSrc = vehicle.directionArrowUrl?.trim()

  const pinSizePx =
    zoomTier === 'compact'
      ? isSelected
        ? 38
        : 32
      : zoomTier === 'detailed'
        ? isSelected
          ? 52
          : 46
        : isSelected
          ? 46
          : 40

  const speedLabel =
    dynamicState === 'Offline'
      ? 'Offline'
      : dynamicState === 'Delayed'
        ? `${gps?.currentSpeedKmh ?? 0} km/h · Delayed`
        : dynamicState === 'Stopped'
          ? 'Stopped'
          : `${gps?.currentSpeedKmh ?? 0} km/h`

  return (
    <div className="group relative flex cursor-pointer flex-col items-center select-none">
      {/* Selected / Moving outer aura */}
      {isSelected && (
        <span
          className="pointer-events-none absolute -top-1 rounded-full"
          style={{
            width: pinSizePx + 14,
            height: pinSizePx + 14,
            backgroundColor: theme.ring,
            border: `2px solid ${theme.primary}`,
          }}
        />
      )}

      {/* Optional Heading Direction Arrow rotating smoothly around pin */}
      {showArrow && (
        <div
          className="pointer-events-none absolute flex items-start justify-center"
          style={{
            width: pinSizePx + 18,
            height: pinSizePx + 18,
            top: -9,
            transform: `rotate(${Math.round(headingDeg)}deg)`,
            transition: 'transform 220ms linear',
          }}
        >
          {arrowSrc ? (
            <img
              src={arrowSrc}
              alt="Heading"
              className="h-4 w-4 -translate-y-1 object-contain drop-shadow"
            />
          ) : (
            <svg
              width="14"
              height="14"
              viewBox="0 0 16 16"
              className="-translate-y-1 drop-shadow-sm"
              aria-hidden="true"
            >
              <path
                d="M8 1 L13 11 L8 8.5 L3 11 Z"
                fill={isOverspeed ? '#dc2626' : theme.primary}
                stroke="#ffffff"
                strokeWidth="1.4"
                strokeLinejoin="round"
              />
            </svg>
          )}
        </div>
      )}

      {/* Custom or Default School Bus Pin Artwork */}
      <div
        className={cn(
          'relative flex items-center justify-center transition-transform duration-150 group-hover:scale-105',
        )}
        style={{
          width: pinSizePx,
          height: pinSizePx,
          filter: theme.halo,
        }}
      >
        {/* State Color Collar Frame around Custom or Default School Bus Artwork */}
        <div
          className="relative flex h-full w-full items-center justify-center rounded-full bg-white/95 p-[3px]"
          style={{
            background: `radial-gradient(circle at 50% 42%, #ffffff 56%, ${theme.ring} 100%)`,
            boxShadow: `0 0 0 ${isSelected ? 3 : 2.5}px ${theme.primary}, 0 4px 10px rgba(15, 23, 42, 0.28)`,
          }}
        >
          <img
            src={markerSrc}
            alt={`${vehicle.registrationNumber} marker`}
            className="h-full w-full rounded-full object-contain"
            style={{
              filter: theme.tintFilter,
            }}
          />
        </div>

        {/* Dynamic State Indicator Dot (Top-Right) */}
        <span
          className="absolute top-0 right-0 flex h-3 w-3 items-center justify-center rounded-full border-[1.5px] border-white shadow-xs"
          style={{ backgroundColor: isOverspeed ? '#dc2626' : theme.primary }}
          title={isOverspeed ? 'Overspeed alert' : theme.label}
        >
          {dynamicState === 'Moving' && !isOverspeed && (
            <span className="h-1.5 w-1.5 animate-ping rounded-full bg-white opacity-80" />
          )}
        </span>

        {/* Overspeed Corner Badge */}
        {isOverspeed && (
          <span
            className="absolute -top-1 -left-1 grid h-4 w-4 place-items-center rounded-full border border-white bg-[#dc2626] text-[9px] font-extrabold text-white shadow"
            title="Speed limit exceeded"
          >
            !
          </span>
        )}
      </div>

      {/* State-colored Map Tip Accent below pin */}
      <div
        className="-mt-1 h-2 w-2 rotate-45 border-r-2 border-b-2 border-white shadow-xs"
        style={{ backgroundColor: theme.primary }}
      />

      {/* Zoom-reactive Compact Label Pill */}
      {(zoomTier !== 'compact' || isSelected) && (
        <div
          className={cn(
            'mt-0.5 flex items-center gap-1 rounded-full border px-2 py-0.5 font-semibold shadow-sm transition-all',
            zoomTier === 'detailed' ? 'text-[11px]' : 'text-[10px]',
          )}
          style={{
            backgroundColor: isSelected ? theme.primary : 'rgba(255, 255, 255, 0.96)',
            borderColor: isOverspeed ? '#dc2626' : theme.border,
            color: isSelected ? '#ffffff' : '#0f172a',
          }}
        >
          <span
            className="h-1.5 w-1.5 shrink-0 rounded-full"
            style={{ backgroundColor: isSelected ? '#ffffff' : isOverspeed ? '#dc2626' : theme.primary }}
          />
          <span className="font-mono tracking-tight">
            {zoomTier === 'detailed' ? vehicle.registrationNumber : vehicle.fleetNumber}
          </span>
          <span
            className="font-mono text-[9.5px] tabular-nums opacity-85"
            style={{ color: isSelected ? '#e2e8f0' : isOverspeed ? '#dc2626' : theme.badgeText }}
          >
            {speedLabel}
          </span>
        </div>
      )}
    </div>
  )
}

export function BusMarkerInfoPopup({
  vehicle,
  gps,
  driver,
  route,
  dynamicState,
  onBoardCount,
  assignedCount,
  etaInfo,
  onClose,
  onOpenProfile,
  onComputeRoadEta,
}: {
  vehicle: Vehicle
  gps?: GpsDevice
  driver?: Driver
  route?: TransportRoute
  dynamicState: BusDynamicState
  onBoardCount: number
  assignedCount: number
  etaInfo: { reliable: boolean; label: string }
  onClose?: () => void
  onOpenProfile?: (vehicleId: string) => void
  onComputeRoadEta?: () => void
}) {
  const theme = BUS_STATE_THEME[dynamicState]
  const isConnected = gps?.connectivity === 'Connected' && dynamicState !== 'Offline'
  const isOverspeed =
    isConnected && (gps?.currentSpeedKmh ?? 0) > (gps?.speedLimitKmh ?? vehicle.speedLimitKmh)

  return (
    <div className="w-[300px] max-w-[calc(100vw-48px)] overflow-hidden rounded-xl border border-[#d5dfe8] bg-white text-[#15375c] shadow-lg">
      {/* Bus Profile Photograph Banner */}
      <div className="relative h-24 w-full overflow-hidden bg-gradient-to-br from-[#15375c] via-[#1e4a7a] to-[#2563eb]">
        {vehicle.photoUrl ? (
          <img
            src={vehicle.photoUrl}
            alt={`${vehicle.registrationNumber} photo`}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-between px-4 text-white/90">
            <div>
              <div className="text-[11px] font-semibold tracking-wider text-white/75 uppercase">
                {vehicle.make} {vehicle.model} · {vehicle.year}
              </div>
              <div className="mt-0.5 text-[16px] font-bold tracking-tight">
                {vehicle.registrationNumber}
              </div>
              <div className="text-[11.5px] text-[#bfdbfe]">{vehicle.fleetNumber} · {vehicle.colour}</div>
            </div>
            <img
              src={vehicle.markerImageUrl || DEFAULT_BUS_MARKER_IMAGE}
              alt="School bus illustration"
              className="h-16 w-20 object-contain drop-shadow-md"
            />
          </div>
        )}

        {/* Dynamic Status Pill Overlay */}
        <span
          className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full border border-white/60 px-2.5 py-0.5 text-[11px] font-bold shadow-sm"
          style={{ backgroundColor: theme.badgeBg, color: theme.badgeText }}
        >
          <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: theme.primary }} />
          {dynamicState}
        </span>

        {isOverspeed && (
          <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full bg-[#dc2626] px-2 py-0.5 text-[11px] font-bold text-white shadow">
            <AlertTriangle className="h-3 w-3" /> Overspeed
          </span>
        )}

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close bus details"
            className="absolute top-1.5 right-1.5 grid h-6 w-6 place-items-center rounded-full bg-black/45 text-white hover:bg-black/65 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Structured Telemetry Body */}
      <div className="space-y-2.5 p-3 text-[12.5px]">
        <div className="flex items-start justify-between gap-2 border-b border-[#edf2f7] pb-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <strong className="truncate font-mono text-[14px] font-bold text-[#15375c]">
                {vehicle.registrationNumber}
              </strong>
              <span className="rounded bg-[#eef4fa] px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#1e4a7a]">
                {vehicle.fleetNumber}
              </span>
            </div>
            <div className="truncate text-[11.5px] text-[#64748b]">{vehicle.status}</div>
          </div>

          <div className="shrink-0 text-right">
            <div
              className={cn(
                'flex items-center justify-end gap-1 font-mono text-[13.5px] font-bold tabular-nums',
                !isConnected
                  ? 'text-[#64748b]'
                  : isOverspeed
                    ? 'text-[#dc2626]'
                    : 'text-[#15375c]',
              )}
            >
              <Gauge className="h-3.5 w-3.5" />
              {isConnected ? `${gps?.currentSpeedKmh ?? 0} km/h` : 'Unavailable'}
            </div>
            <div className="text-[11px] text-[#64748b]">Limit {vehicle.speedLimitKmh} km/h</div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-1.5 text-[12px]">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1 text-[#64748b]">
              <User className="h-3.5 w-3.5 shrink-0" /> Driver
            </span>
            <span className="truncate font-semibold text-[#1e293b]">
              {driver ? driver.fullName : 'Unassigned'}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1 text-[#64748b]">
              <Route className="h-3.5 w-3.5 shrink-0" /> Route
            </span>
            <span className="truncate font-semibold text-[#1e293b]">
              {route ? `${route.code} · ${route.name}` : vehicle.assignedRouteCode ?? 'Unassigned'}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1 text-[#64748b]">
              <Users className="h-3.5 w-3.5 shrink-0" /> On board
            </span>
            <span className="font-mono font-bold text-[#15375c] tabular-nums">
              {onBoardCount} {onBoardCount === 1 ? 'student' : 'students'}
              <span className="font-normal text-[#64748b]"> / {assignedCount} assigned</span>
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1 text-[#64748b]">
              <Clock className="h-3.5 w-3.5 shrink-0" /> Last GPS
            </span>
            <span className="truncate font-mono text-[11.5px] text-[#334155]">
              {gps?.lastUpdateAt ?? gps?.gpsTimestamp ?? 'No GPS signal'}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1 text-[#64748b]">
              {etaInfo.reliable ? (
                <Navigation className="h-3.5 w-3.5 shrink-0 text-[#2563eb]" />
              ) : (
                <WifiOff className="h-3.5 w-3.5 shrink-0 text-[#64748b]" />
              )}
              Est. arrival
            </span>
            <span
              className={cn(
                'truncate font-semibold',
                etaInfo.reliable ? 'text-[#1d4ed8]' : 'text-[#64748b]',
              )}
            >
              {etaInfo.label}
            </span>
          </div>

          {gps?.currentStopName && (
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1 text-[#64748b]">
                <MapPin className="h-3.5 w-3.5 shrink-0" /> Location
              </span>
              <span className="truncate text-[#334155]">{gps.currentStopName}</span>
            </div>
          )}
        </div>

        {(onOpenProfile || (onComputeRoadEta && isConnected)) && (
          <div className="flex items-center gap-1.5 border-t border-[#edf2f7] pt-2">
            {onComputeRoadEta && isConnected && (
              <button
                type="button"
                onClick={onComputeRoadEta}
                className="inline-flex h-8 flex-1 items-center justify-center gap-1 rounded-md border border-[#d5dfe8] bg-[#f8fafc] px-2 text-[12px] font-semibold text-[#15375c] hover:bg-[#eff6ff] cursor-pointer whitespace-nowrap"
              >
                <Navigation className="h-3.5 w-3.5 text-[#2563eb]" /> Road ETA
              </button>
            )}
            {onOpenProfile && (
              <button
                type="button"
                onClick={() => onOpenProfile(vehicle.id)}
                className="inline-flex h-8 flex-1 items-center justify-center gap-1 rounded-md bg-[#15375c] px-2 text-[12px] font-semibold text-white hover:bg-[#1e4a7a] cursor-pointer whitespace-nowrap"
              >
                <Bus className="h-3.5 w-3.5" /> Bus Profile
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export async function resizeImageFileToDataUrl(
  file: File,
  { maxDim = 560, preserveAlpha = false }: { maxDim?: number; preserveAlpha?: boolean } = {},
): Promise<string> {
  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result)
      else reject(new Error('Unable to read image file'))
    }
    reader.onerror = () => reject(new Error('Failed to read image file'))
    reader.readAsDataURL(file)
  })

  if (typeof document === 'undefined' || file.type === 'image/svg+xml') {
    return rawDataUrl
  }

  return new Promise<string>((resolve) => {
    const img = new Image()
    img.onload = () => {
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height))
      const width = Math.max(1, Math.round(img.width * scale))
      const height = Math.max(1, Math.round(img.height * scale))
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        resolve(rawDataUrl)
        return
      }
      ctx.drawImage(img, 0, 0, width, height)
      const output = preserveAlpha
        ? canvas.toDataURL('image/png')
        : canvas.toDataURL('image/jpeg', 0.84)
      resolve(output)
    }
    img.onerror = () => resolve(rawDataUrl)
    img.src = rawDataUrl
  })
}
