'use client'

import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps'
import {
  AlertTriangle,
  Bus,
  Check,
  ChevronDown,
  Crosshair,
  History,
  MapPin,
  Maximize2,
  Minus,
  Navigation,
  Pause,
  Play,
  Plus,
  Radio,
  RefreshCw,
  RotateCcw,
  Route,
  School,
  Search,
  SlidersHorizontal,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { useGoogleMapsConfig } from '@/components/school-ops/google-maps-provider'
import {
  BUS_STATE_THEME,
  BusMarkerInfoPopup,
  CustomBusPinVisual,
  countStudentsOnBoard,
  getZoomTierFromGoogleZoom,
  getZoomTierFromVectorScale,
  resolveBusDynamicState,
  resolveReliableEta,
  useSmoothCoordinates,
  type BusDynamicState,
  type MarkerZoomTier,
} from '@/components/school-ops/school-bus-marker'
import {
  getCampusCenterFromRoutes,
  getFallbackStopPath,
  getRouteColor,
  useRoadSnappedPaths,
} from '@/lib/school-ops/route-map-helpers'
import { useSchoolOps } from '@/lib/school-ops/store'
import type { Driver, GpsDevice, LocationPoint, TransportRoute, Vehicle } from '@/lib/school-ops/types'
import { cn } from '@/lib/utils'

interface FleetGpsMapProps {
  vehicleId?: string
  highlightStopName?: string
  onSelectVehicle?: (vehicleId: string) => void
  onOpenLiveTracking?: () => void
  compact?: boolean
}

type MapTypeChoice = 'roadmap' | 'satellite' | 'hybrid'
type StatusFilterChoice = 'All' | 'Moving' | 'Stopped' | 'Delayed' | 'Offline' | 'Overspeed' | 'Restricted'
type SourceFilterChoice = 'All' | 'Dedicated GPS tracker' | 'Driver mobile app'
type ComputeRoutesPromise = ReturnType<typeof google.maps.routes.Route.computeRoutes>

interface LiveRouteInfo {
  vehicleId: string
  distanceText: string
  durationText: string
}

interface PolylineGroupProps {
  routes: TransportRoute[]
  roadPaths: Record<string, google.maps.LatLngLiteral[]>
  showRoutes: boolean
  focusedRouteCodes: string[]
  playbackPoints: LocationPoint[]
  fitPoints: google.maps.LatLngLiteral[]
  fitTrigger: number
  panTarget: google.maps.LatLngLiteral | null
  panTrigger: number
  zoomDeltaSignal: { seq: number; delta: number }
  etaTarget: { vehicleId: string; originLat: number; originLng: number; destLat: number; destLng: number; seq: number } | null
  onEtaResult: (info: LiveRouteInfo) => void
  onEtaClear: () => void
  onZoomChange: (zoom: number) => void
}

function FleetMapLayers({
  routes,
  roadPaths,
  showRoutes,
  focusedRouteCodes,
  playbackPoints,
  fitPoints,
  fitTrigger,
  panTarget,
  panTrigger,
  zoomDeltaSignal,
  etaTarget,
  onEtaResult,
  onEtaClear,
  onZoomChange,
}: PolylineGroupProps) {
  const map = useMap()
  const routesLib = useMapsLibrary('routes')
  const polylinesRef = useRef<google.maps.Polyline[]>([])
  const etaLinesRef = useRef<google.maps.Polyline[]>([])
  const lastFetchedKeyRef = useRef<string | null>(null)
  const inFlightRef = useRef<{ key: string; promise: ComputeRoutesPromise } | null>(null)
  const fitPointsRef = useRef<google.maps.LatLngLiteral[]>(fitPoints)
  const onEtaResultRef = useRef(onEtaResult)
  const onEtaClearRef = useRef(onEtaClear)

  fitPointsRef.current = fitPoints
  onEtaResultRef.current = onEtaResult
  onEtaClearRef.current = onEtaClear

  useEffect(() => {
    if (!map) return
    const syncZoom = () => {
      const z = map.getZoom()
      if (typeof z === 'number') onZoomChange(z)
    }
    syncZoom()
    const listener = map.addListener('zoom_changed', syncZoom)
    return () => listener.remove()
  }, [map, onZoomChange])

  useEffect(() => {
    polylinesRef.current.forEach((p) => p.setMap(null))
    polylinesRef.current = []

    if (!map || typeof google === 'undefined' || !google.maps?.Polyline) return

    const created: google.maps.Polyline[] = []

    if (showRoutes) {
      const arrowSymbol = google.maps.SymbolPath?.FORWARD_CLOSED_ARROW

      routes.forEach((route, idx) => {
        const path = roadPaths[route.code] ?? getFallbackStopPath(route)
        if (path.length < 2) return

        const hasExplicitFocus = focusedRouteCodes.length > 0
        const isFocused = !hasExplicitFocus || focusedRouteCodes.includes(route.code)
        const routeColor = getRouteColor(route.code, idx)

        const casingLine = new google.maps.Polyline({
          path,
          geodesic: true,
          strokeColor: '#ffffff',
          strokeOpacity: isFocused ? 0.96 : 0.65,
          strokeWeight: isFocused ? 8 : 5,
          zIndex: isFocused ? 14 : 4,
        })
        casingLine.setMap(map)
        created.push(casingLine)

        const line = new google.maps.Polyline({
          path,
          geodesic: true,
          strokeColor: routeColor,
          strokeOpacity: isFocused ? 0.98 : 0.72,
          strokeWeight: isFocused ? 4.5 : 3,
          zIndex: isFocused ? 15 : 5,
          icons: arrowSymbol
            ? [
                {
                  icon: {
                    path: arrowSymbol,
                    scale: isFocused ? 2.4 : 1.9,
                    strokeColor: '#ffffff',
                    strokeWeight: 1,
                    fillColor: routeColor,
                    fillOpacity: 1,
                  },
                  offset: '26px',
                  repeat: '115px',
                },
              ]
            : undefined,
        })
        line.setMap(map)
        created.push(line)
      })
    }

    if (playbackPoints.length >= 2) {
      const pbCasing = new google.maps.Polyline({
        path: playbackPoints.map((p) => ({ lat: p.lat, lng: p.lng })),
        geodesic: true,
        strokeColor: '#ffffff',
        strokeOpacity: 0.95,
        strokeWeight: 7.5,
        zIndex: 20,
      })
      pbCasing.setMap(map)
      created.push(pbCasing)

      const pbLine = new google.maps.Polyline({
        path: playbackPoints.map((p) => ({ lat: p.lat, lng: p.lng })),
        geodesic: true,
        strokeColor: '#ea580c',
        strokeOpacity: 0.96,
        strokeWeight: 4,
        zIndex: 21,
      })
      pbLine.setMap(map)
      created.push(pbLine)
    }

    polylinesRef.current = created

    return () => {
      created.forEach((p) => p.setMap(null))
      polylinesRef.current = []
    }
  }, [map, routes, roadPaths, showRoutes, focusedRouteCodes, playbackPoints])

  useEffect(() => {
    if (!map || typeof google === 'undefined' || !google.maps?.LatLngBounds) return
    const pts = fitPointsRef.current
    if (pts.length === 0) return

    if (pts.length === 1) {
      map.panTo(pts[0])
      map.setZoom(14)
      return
    }

    const bounds = new google.maps.LatLngBounds()
    pts.forEach((pt) => bounds.extend(pt))
    map.fitBounds(bounds, { top: 44, right: 44, bottom: 48, left: 52 })
  }, [map, fitTrigger])

  useEffect(() => {
    if (!map || !panTarget || panTrigger === 0) return
    map.panTo(panTarget)
    const currentZoom = map.getZoom() ?? 12
    if (currentZoom < 14) map.setZoom(14)
  }, [map, panTarget, panTrigger])

  useEffect(() => {
    if (!map || zoomDeltaSignal.seq === 0) return
    const currentZoom = map.getZoom() ?? 12
    map.setZoom(Math.max(4, Math.min(19, currentZoom + zoomDeltaSignal.delta)))
  }, [map, zoomDeltaSignal])

  const originLat = etaTarget?.originLat ?? null
  const originLng = etaTarget?.originLng ?? null
  const destLat = etaTarget?.destLat ?? null
  const destLng = etaTarget?.destLng ?? null
  const etaVehicleId = etaTarget?.vehicleId ?? null
  const seq = etaTarget?.seq ?? 0

  useEffect(() => {
    if (!etaVehicleId || originLat === null || originLng === null || destLat === null || destLng === null) {
      etaLinesRef.current.forEach((p) => p.setMap(null))
      etaLinesRef.current = []
      lastFetchedKeyRef.current = null
      onEtaClearRef.current()
      return
    }
    if (!routesLib || !map) return

    const requestKey = `${etaVehicleId}:${originLat.toFixed(4)},${originLng.toFixed(4)}->${destLat.toFixed(4)},${destLng.toFixed(4)}:${seq}`
    if (lastFetchedKeyRef.current === requestKey) {
      etaLinesRef.current.forEach((p) => {
        if (p.getMap() !== map) p.setMap(map)
      })
      return
    }

    let cancelled = false
    const reusesInFlight = inFlightRef.current?.key === requestKey
    let activePromise: ComputeRoutesPromise

    if (reusesInFlight && inFlightRef.current) {
      activePromise = inFlightRef.current.promise
    } else {
      etaLinesRef.current.forEach((p) => p.setMap(null))
      etaLinesRef.current = []
      lastFetchedKeyRef.current = null

      activePromise = routesLib.Route.computeRoutes({
        origin: { lat: originLat, lng: originLng },
        destination: { lat: destLat, lng: destLng },
        travelMode: 'DRIVING',
        fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
      })
      inFlightRef.current = { key: requestKey, promise: activePromise }
    }

    activePromise
      .then(({ routes: computed }) => {
        if (cancelled) return
        if (inFlightRef.current?.key === requestKey) inFlightRef.current = null
        lastFetchedKeyRef.current = requestKey

        if (!computed || computed.length === 0) {
          toast.info('No driving route returned for this vehicle.')
          return
        }

        const route = computed[0]
        const lines = route.createPolylines()
        lines.forEach((line: google.maps.Polyline) => {
          line.setOptions({
            strokeColor: '#1d4ed8',
            strokeOpacity: 0.96,
            strokeWeight: 5.5,
            zIndex: 25,
          })
          line.setMap(map)
        })
        etaLinesRef.current = lines

        if (route.viewport) {
          map.fitBounds(route.viewport, { top: 48, right: 48, bottom: 48, left: 52 })
        }

        const distKm = typeof route.distanceMeters === 'number' ? `${(route.distanceMeters / 1000).toFixed(1)} km` : 'Route ready'
        const durMin = typeof route.durationMillis === 'number' ? `${Math.max(1, Math.round(route.durationMillis / 60000))} min` : 'ETA ready'
        onEtaResultRef.current({ vehicleId: etaVehicleId, distanceText: distKm, durationText: durMin })
      })
      .catch(() => {
        if (cancelled) return
        if (inFlightRef.current?.key === requestKey) inFlightRef.current = null
        lastFetchedKeyRef.current = requestKey
        toast.error('Could not compute live road ETA right now.')
      })

    return () => {
      cancelled = true
    }
  }, [routesLib, map, originLat, originLng, destLat, destLng, etaVehicleId, seq])

  useEffect(() => {
    return () => {
      etaLinesRef.current.forEach((p) => p.setMap(null))
      etaLinesRef.current = []
    }
  }, [])

  return null
}

const LiveBusMarker = memo(function LiveBusMarker({
  vehicle,
  gps,
  driver,
  route,
  dynamicState,
  position,
  isSelected,
  popupOpen,
  zoomTier,
  onBoardCount,
  assignedCount,
  etaInfo,
  onSelect,
  onClosePopup,
  onComputeRoadEta,
}: {
  vehicle: Vehicle
  gps: GpsDevice
  driver: Driver | undefined
  route: TransportRoute | undefined
  dynamicState: BusDynamicState
  position: google.maps.LatLngLiteral
  isSelected: boolean
  popupOpen: boolean
  zoomTier: MarkerZoomTier
  onBoardCount: number
  assignedCount: number
  etaInfo: { reliable: boolean; label: string }
  onSelect?: (vehicleId: string) => void
  onClosePopup: () => void
  onComputeRoadEta?: () => void
}) {
  const [markerRef, marker] = useAdvancedMarkerRef()
  const smooth = useSmoothCoordinates(position.lat, position.lng, gps.headingDeg ?? 0)
  const overspeed =
    dynamicState !== 'Offline' &&
    gps.connectivity === 'Connected' &&
    (gps.currentSpeedKmh ?? 0) > (gps.speedLimitKmh ?? vehicle.speedLimitKmh)

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: smooth.lat, lng: smooth.lng }}
        title={`${vehicle.registrationNumber} · ${dynamicState}${gps.connectivity === 'Connected' ? ` · ${gps.currentSpeedKmh ?? 0} km/h` : ''}`}
        zIndex={isSelected || popupOpen ? 58 : overspeed ? 48 : dynamicState === 'Delayed' ? 42 : 32}
        onClick={() => onSelect?.(vehicle.id)}
      >
        <CustomBusPinVisual
          vehicle={vehicle}
          gps={gps}
          dynamicState={dynamicState}
          headingDeg={smooth.headingDeg}
          isSelected={isSelected}
          zoomTier={zoomTier}
          isOverspeed={overspeed}
        />
      </AdvancedMarker>

      {popupOpen && marker && (
        <InfoWindow anchor={marker} maxWidth={300} headerDisabled onCloseClick={onClosePopup}>
          <BusMarkerInfoPopup
            vehicle={vehicle}
            gps={gps}
            driver={driver}
            route={route}
            dynamicState={dynamicState}
            onBoardCount={onBoardCount}
            assignedCount={assignedCount}
            etaInfo={etaInfo}
            onClose={onClosePopup}
            onComputeRoadEta={onComputeRoadEta}
          />
        </InfoWindow>
      )}
    </>
  )
})

function FleetVectorFallback({
  schoolName,
  campusCenter,
  routes,
  showRoutes,
  showStops,
  focusedRouteCodes,
  highlightStopName,
  vehicles,
  gpsDevices,
  getBusCoords,
  getDynamicState,
  selectedVehicleId,
  onSelectVehicle,
  zoomScale,
  panOffset,
  onPanOffsetChange,
  mapTypeId,
  playbackPoints,
  activePlaybackPoint,
}: {
  schoolName: string
  campusCenter: google.maps.LatLngLiteral
  routes: TransportRoute[]
  showRoutes: boolean
  showStops: boolean
  focusedRouteCodes: string[]
  highlightStopName?: string
  vehicles: Vehicle[]
  gpsDevices: GpsDevice[]
  getBusCoords: (vId: string) => google.maps.LatLngLiteral | null
  getDynamicState: (v: Vehicle) => BusDynamicState
  selectedVehicleId?: string
  onSelectVehicle?: (vehicleId: string) => void
  zoomScale: number
  panOffset: { x: number; y: number }
  onPanOffsetChange: (next: { x: number; y: number }) => void
  mapTypeId: MapTypeChoice
  playbackPoints: LocationPoint[]
  activePlaybackPoint: LocationPoint | undefined
}) {
  const dragRef = useRef<{ dragging: boolean; startX: number; startY: number; origX: number; origY: number }>({
    dragging: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  })
  const zoomTier = getZoomTierFromVectorScale(zoomScale)

  const bounds = useMemo(() => {
    const lats: number[] = [campusCenter.lat]
    const lngs: number[] = [campusCenter.lng]
    routes.forEach((r) => {
      r.stops.forEach((s) => {
        if (typeof s.lat === 'number' && typeof s.lng === 'number') {
          lats.push(s.lat)
          lngs.push(s.lng)
        }
      })
    })
    vehicles.forEach((v) => {
      const pos = getBusCoords(v.id)
      if (pos) {
        lats.push(pos.lat)
        lngs.push(pos.lng)
      }
    })
    playbackPoints.forEach((p) => {
      lats.push(p.lat)
      lngs.push(p.lng)
    })
    const minLat = Math.min(...lats)
    const maxLat = Math.max(...lats)
    const minLng = Math.min(...lngs)
    const maxLng = Math.max(...lngs)
    const latSpan = Math.max(0.035, maxLat - minLat)
    const lngSpan = Math.max(0.045, maxLng - minLng)
    return {
      minLat: minLat - latSpan * 0.2,
      maxLat: maxLat + latSpan * 0.22,
      minLng: minLng - lngSpan * 0.2,
      maxLng: maxLng + lngSpan * 0.2,
    }
  }, [campusCenter, routes, vehicles, getBusCoords, playbackPoints])

  const project = (lat: number, lng: number) => {
    const w = 800
    const h = 360
    const x = ((lng - bounds.minLng) / Math.max(0.0001, bounds.maxLng - bounds.minLng)) * (w - 80) + 40
    const y = ((bounds.maxLat - lat) / Math.max(0.0001, bounds.maxLat - bounds.minLat)) * (h - 70) + 35
    return { x, y }
  }

  const campusPt = project(campusCenter.lat, campusCenter.lng)
  const isSatellite = mapTypeId !== 'roadmap'

  return (
    <svg
      viewBox="0 0 800 360"
      preserveAspectRatio="xMidYMid slice"
      className={cn(
        'h-full w-full select-none touch-none',
        dragRef.current.dragging ? 'cursor-grabbing' : 'cursor-grab',
        isSatellite ? 'bg-[#1f303e]' : 'bg-[#edf2ee]',
      )}
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest('[data-bus-pin="true"]')) return
        dragRef.current = {
          dragging: true,
          startX: e.clientX,
          startY: e.clientY,
          origX: panOffset.x,
          origY: panOffset.y,
        }
        e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerMove={(e) => {
        if (!dragRef.current.dragging) return
        onPanOffsetChange({
          x: dragRef.current.origX + (e.clientX - dragRef.current.startX),
          y: dragRef.current.origY + (e.clientY - dragRef.current.startY),
        })
      }}
      onPointerUp={() => {
        dragRef.current.dragging = false
      }}
      onPointerCancel={() => {
        dragRef.current.dragging = false
      }}
    >
      <defs>
        <pattern id="fleetOverviewGrid" width="56" height="56" patternUnits="userSpaceOnUse">
          <path d="M 56 0 L 0 0 0 56" fill="none" stroke={isSatellite ? '#2e4456' : '#dfe6e2'} strokeWidth="1" />
        </pattern>
      </defs>
      <g transform={`translate(${400 + panOffset.x}, ${180 + panOffset.y}) scale(${zoomScale}) translate(-400, -180)`}>
        <rect x="-400" y="-200" width="1600" height="800" fill={isSatellite ? '#1f303e' : '#edf2ee'} />
        <rect x="-400" y="-200" width="1600" height="800" fill="url(#fleetOverviewGrid)" />
        {!isSatellite && (
          <path d="M 650 -20 C 690 90, 720 200, 760 390 L 840 390 L 840 -20 Z" fill="#d4e7f7" opacity="0.7" />
        )}

        {showRoutes &&
          routes.map((route, idx) => {
            const pts = route.stops
              .filter((s) => typeof s.lat === 'number' && typeof s.lng === 'number')
              .map((s) => project(s.lat as number, s.lng as number))
            if (pts.length < 2) return null
            const color = getRouteColor(route.code, idx)
            const hasFocus = focusedRouteCodes.length > 0
            const isFocused = !hasFocus || focusedRouteCodes.includes(route.code)
            const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')
            return (
              <g key={route.code} opacity={isFocused ? 1 : 0.45}>
                <path d={d} fill="none" stroke="#ffffff" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
                <path d={d} fill="none" stroke={color} strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
              </g>
            )
          })}

        {playbackPoints.length >= 2 && (
          <path
            d={playbackPoints
              .map((pt, idx) => {
                const p = project(pt.lat, pt.lng)
                return `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`
              })
              .join(' ')}
            fill="none"
            stroke="#ea580c"
            strokeWidth="4"
            strokeDasharray="6 4"
            strokeLinecap="round"
          />
        )}

        {showStops &&
          routes.flatMap((route, idx) => {
            const color = getRouteColor(route.code, idx)
            return route.stops
              .filter((s) => typeof s.lat === 'number' && typeof s.lng === 'number' && s.name !== schoolName)
              .map((s) => {
                const p = project(s.lat as number, s.lng as number)
                const isHi = Boolean(highlightStopName && s.name.toLowerCase() === highlightStopName.toLowerCase())
                return (
                  <g key={`${route.code}-${s.order}-${s.name}`} transform={`translate(${p.x}, ${p.y})`}>
                    <circle r={isHi ? 10 : 8} fill={isHi ? '#bb7250' : color} stroke="#ffffff" strokeWidth="2" />
                    <text y="3" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#ffffff">
                      {s.order}
                    </text>
                  </g>
                )
              })
          })}

        <g transform={`translate(${campusPt.x}, ${campusPt.y})`}>
          <circle r="13" fill="#15375c" stroke="#ffffff" strokeWidth="2" />
          <text y="3.5" textAnchor="middle" fontSize="9" fontWeight="700" fill="#facc15">
            S
          </text>
        </g>

        {activePlaybackPoint && (() => {
          const p = project(activePlaybackPoint.lat, activePlaybackPoint.lng)
          return (
            <g transform={`translate(${p.x}, ${p.y})`}>
              <circle r="10" fill="#ea580c" stroke="#ffffff" strokeWidth="2" />
              <text y="-13" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#9a3412">
                {activePlaybackPoint.time} · {activePlaybackPoint.speedKmh} km/h
              </text>
            </g>
          )
        })()}

        {!activePlaybackPoint &&
          vehicles.map((v) => {
            const pos = getBusCoords(v.id)
            const gps = gpsDevices.find((g) => g.vehicleId === v.id)
            if (!pos || !gps) return null
            const p = project(pos.lat, pos.lng)
            const selected = selectedVehicleId === v.id
            const dynState = getDynamicState(v)
            const overspeed =
              dynState !== 'Offline' &&
              gps.connectivity === 'Connected' &&
              (gps.currentSpeedKmh ?? 0) > (gps.speedLimitKmh ?? v.speedLimitKmh)
            return (
              <g
                key={v.id}
                data-bus-pin="true"
                transform={`translate(${p.x}, ${p.y})`}
                className="cursor-pointer"
                onClick={() => onSelectVehicle?.(v.id)}
              >
                <foreignObject x="-74" y="-44" width="148" height="100" className="overflow-visible">
                  <div className="flex justify-center">
                    <CustomBusPinVisual
                      vehicle={v}
                      gps={gps}
                      dynamicState={dynState}
                      headingDeg={gps.headingDeg ?? 0}
                      isSelected={selected}
                      zoomTier={zoomTier}
                      isOverspeed={overspeed}
                    />
                  </div>
                </foreignObject>
              </g>
            )
          })}
      </g>
    </svg>
  )
}

export function FleetGpsMap({
  vehicleId,
  highlightStopName,
  onSelectVehicle,
  onOpenLiveTracking,
  compact = false,
}: FleetGpsMapProps) {
  const {
    schoolName,
    schoolCity,
    schoolCampuses,
    activeRole,
    activeParentId,
    activeBranch,
    setActiveBranch,
    vehicles,
    drivers,
    gpsDevices,
    routes,
    students,
    attendanceEvents,
    deviations,
    locationEvents,
    trips,
    getStudentsForGuardian,
    canParentTrackBusLive,
  } = useSchoolOps()
  const { hasApiKey, quotaExceeded } = useGoogleMapsConfig()

  // Full Live-Tracking Filter State
  const [selectedRouteCodes, setSelectedRouteCodes] = useState<string[]>([])
  const [statusFilter, setStatusFilter] = useState<StatusFilterChoice>('All')
  const [sourceFilter, setSourceFilter] = useState<SourceFilterChoice>('All')
  const [searchQuery, setSearchQuery] = useState('')
  const [routeMenuOpen, setRouteMenuOpen] = useState(false)
  const [showOptionsPanel, setShowOptionsPanel] = useState(false)

  // Map Layer & Telemetry Controls
  const [mapTypeId, setMapTypeId] = useState<MapTypeChoice>('roadmap')
  const [showRoutes, setShowRoutes] = useState(true)
  const [manualShowStops, setManualShowStops] = useState<boolean | null>(null)
  const [followSelected, setFollowSelected] = useState(false)
  const [autoLive, setAutoLive] = useState(true)
  const [mapZoom, setMapZoom] = useState<number>(vehicleId ? 13 : 12)
  const [openPopupVehicleId, setOpenPopupVehicleId] = useState<string | null>(null)

  // Playback & ETA State
  const [selectedTripId, setSelectedTripId] = useState<string>('live')
  const [activeVehicleForControls, setActiveVehicleForControls] = useState<string>(vehicleId ?? '')
  const [playbackIndex, setPlaybackIndex] = useState<number>(0)
  const [liveStopIndex, setLiveStopIndex] = useState<number>(0)
  const [playing, setPlaying] = useState(false)
  const [fitTrigger, setFitTrigger] = useState(0)
  const [panTrigger, setPanTrigger] = useState(0)
  const [zoomDeltaSignal, setZoomDeltaSignal] = useState({ seq: 0, delta: 0 })
  const [vectorZoom, setVectorZoom] = useState(1)
  const [vectorPan, setVectorPan] = useState({ x: 0, y: 0 })
  const [etaTarget, setEtaTarget] = useState<{
    vehicleId: string
    originLat: number
    originLng: number
    destLat: number
    destLng: number
    seq: number
  } | null>(null)
  const [etaResult, setEtaResult] = useState<LiveRouteInfo | null>(null)

  const routeMenuRef = useRef<HTMLDivElement>(null)

  const parentAllowedVehicleIds = useMemo(() => {
    if (activeRole !== 'Parent') return null
    const linked = getStudentsForGuardian(activeParentId)
    const ids = new Set<string>()
    linked.forEach(({ student }) => {
      const check = canParentTrackBusLive(activeParentId, student.id)
      if (check.allowed && check.vehicle) ids.add(check.vehicle.id)
    })
    return ids
  }, [activeRole, activeParentId, getStudentsForGuardian, canParentTrackBusLive])

  useEffect(() => {
    if (vehicleId) setActiveVehicleForControls(vehicleId)
  }, [vehicleId])

  useEffect(() => {
    if (!routeMenuOpen) return
    const handleOutside = (e: MouseEvent) => {
      if (routeMenuRef.current && !routeMenuRef.current.contains(e.target as Node)) {
        setRouteMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [routeMenuOpen])

  const effectiveVehicleId = vehicleId ?? activeVehicleForControls
  const targetVehicle = effectiveVehicleId ? vehicles.find((v) => v.id === effectiveVehicleId) : undefined
  const targetGps = effectiveVehicleId ? gpsDevices.find((g) => g.vehicleId === effectiveVehicleId) : undefined
  const targetRoute = targetVehicle?.assignedRouteCode
    ? routes.find((r) => r.code === targetVehicle.assignedRouteCode)
    : undefined

  const campusCenter = useMemo(
    () => getCampusCenterFromRoutes(routes, schoolName),
    [routes, schoolName],
  )

  const getDynamicState = useCallback(
    (vehicle: Vehicle): BusDynamicState => {
      const gps = gpsDevices.find((g) => g.vehicleId === vehicle.id)
      const trip =
        trips.find((t) => t.vehicleId === vehicle.id && t.status === 'In Progress') ??
        trips.find((t) => t.vehicleId === vehicle.id && t.status === 'Scheduled') ??
        trips.find((t) => t.vehicleId === vehicle.id)
      return resolveBusDynamicState({ vehicle, gps, trip, deviations })
    },
    [gpsDevices, trips, deviations],
  )

  const availableRoutes = useMemo(() => {
    if (vehicleId && targetRoute) return [targetRoute]
    if (parentAllowedVehicleIds) {
      const allowedCodes = new Set(
        vehicles.filter((v) => parentAllowedVehicleIds.has(v.id)).map((v) => v.assignedRouteCode).filter(Boolean),
      )
      return routes.filter((r) => allowedCodes.has(r.code))
    }
    return routes.filter((r) => activeBranch === 'All campuses' || r.branch === activeBranch)
  }, [vehicleId, targetRoute, parentAllowedVehicleIds, vehicles, routes, activeBranch])

  const filteredVehicles = useMemo(() => {
    const base = vehicleId ? vehicles.filter((v) => v.id === vehicleId) : vehicles
    return base.filter((v) => {
      if (parentAllowedVehicleIds && !parentAllowedVehicleIds.has(v.id)) return false
      if (!vehicleId && activeBranch !== 'All campuses' && v.branch !== activeBranch) return false
      if (!vehicleId && selectedRouteCodes.length > 0 && (!v.assignedRouteCode || !selectedRouteCodes.includes(v.assignedRouteCode))) {
        return false
      }

      const gps = gpsDevices.find((g) => g.vehicleId === v.id)
      const dynState = getDynamicState(v)
      const isConnected = gps?.connectivity === 'Connected'
      const isOverspeed = isConnected && (gps?.currentSpeedKmh ?? 0) > (gps?.speedLimitKmh ?? v.speedLimitKmh)
      const isRestricted = v.status.startsWith('Restricted')

      if (statusFilter === 'Moving' && dynState !== 'Moving') return false
      if (statusFilter === 'Stopped' && dynState !== 'Stopped') return false
      if (statusFilter === 'Delayed' && dynState !== 'Delayed') return false
      if (statusFilter === 'Offline' && dynState !== 'Offline') return false
      if (statusFilter === 'Overspeed' && !isOverspeed) return false
      if (statusFilter === 'Restricted' && !isRestricted) return false
      if (sourceFilter !== 'All' && gps?.source !== sourceFilter) return false

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase()
        const drv = drivers.find((d) => d.id === v.assignedDriverId)
        const r = routes.find((rt) => rt.code === v.assignedRouteCode)
        const text = `${v.registrationNumber} ${v.fleetNumber} ${v.assignedRouteCode ?? ''} ${r?.name ?? ''} ${drv?.fullName ?? ''} ${gps?.currentStopName ?? ''} ${dynState}`.toLowerCase()
        if (!text.includes(q)) return false
      }
      return true
    })
  }, [vehicleId, vehicles, parentAllowedVehicleIds, activeBranch, selectedRouteCodes, statusFilter, sourceFilter, searchQuery, gpsDevices, getDynamicState, drivers, routes])

  const visibleRoutes = useMemo(() => {
    if (vehicleId && targetRoute) return [targetRoute]
    if (selectedRouteCodes.length > 0) {
      return routes.filter((r) => selectedRouteCodes.includes(r.code))
    }
    return availableRoutes
  }, [vehicleId, targetRoute, routes, selectedRouteCodes, availableRoutes])

  const roadPaths = useRoadSnappedPaths(visibleRoutes)

  const focusedRouteCodes = useMemo(() => {
    if (selectedRouteCodes.length > 0) return selectedRouteCodes
    if (targetRoute?.code) return [targetRoute.code]
    return []
  }, [selectedRouteCodes, targetRoute])

  const focusedRoute = useMemo(() => {
    if (targetRoute) return targetRoute
    if (selectedRouteCodes.length > 0) {
      return routes.find((r) => r.code === selectedRouteCodes[0]) ?? visibleRoutes[0] ?? null
    }
    return visibleRoutes[0] ?? null
  }, [targetRoute, selectedRouteCodes, routes, visibleRoutes])

  const vehicleTrips = useMemo(
    () => (effectiveVehicleId ? trips.filter((t) => t.vehicleId === effectiveVehicleId) : []),
    [trips, effectiveVehicleId],
  )

  const playbackPoints = useMemo(() => {
    if (!effectiveVehicleId || selectedTripId === 'live') return []
    return locationEvents.filter((lp) => lp.vehicleId === effectiveVehicleId && lp.tripId === selectedTripId)
  }, [locationEvents, effectiveVehicleId, selectedTripId])

  useEffect(() => {
    setPlaybackIndex(0)
    setPlaying(false)
  }, [selectedTripId, effectiveVehicleId])

  useEffect(() => {
    setLiveStopIndex(0)
  }, [focusedRoute?.code])

  useEffect(() => {
    if (!playing || playbackPoints.length === 0) return
    const timer = window.setInterval(() => {
      setPlaybackIndex((idx) => Math.min(playbackPoints.length - 1, idx + 1))
    }, 1200)
    return () => window.clearInterval(timer)
  }, [playing, playbackPoints.length])

  useEffect(() => {
    if (playing && playbackPoints.length > 0 && playbackIndex >= playbackPoints.length - 1) {
      setPlaying(false)
    }
  }, [playing, playbackIndex, playbackPoints.length])

  const activePlaybackPoint = playbackPoints[playbackIndex]

  const getBusCoords = useCallback(
    (vId: string): google.maps.LatLngLiteral | null => {
      const gps = gpsDevices.find((g) => g.vehicleId === vId)
      if (!gps || gps.connectivity === 'Not Installed') return null
      if (typeof gps.currentLat === 'number' && typeof gps.currentLng === 'number') {
        return { lat: gps.currentLat, lng: gps.currentLng }
      }
      return null
    },
    [gpsDevices],
  )

  const fitPoints = useMemo<google.maps.LatLngLiteral[]>(() => {
    const pts: google.maps.LatLngLiteral[] = [campusCenter]
    if (selectedTripId !== 'live' && playbackPoints.length > 0) {
      playbackPoints.forEach((p) => pts.push({ lat: p.lat, lng: p.lng }))
      return pts
    }
    const fitRoutes =
      focusedRouteCodes.length > 0
        ? visibleRoutes.filter((r) => focusedRouteCodes.includes(r.code))
        : visibleRoutes
    fitRoutes.forEach((r) => {
      const pathPts = roadPaths[r.code] ?? getFallbackStopPath(r)
      pathPts.forEach((pt) => pts.push(pt))
    })
    filteredVehicles.forEach((v) => {
      const pos = getBusCoords(v.id)
      if (pos) pts.push(pos)
    })
    return pts
  }, [campusCenter, selectedTripId, playbackPoints, focusedRouteCodes, visibleRoutes, roadPaths, filteredVehicles, getBusCoords])

  const defaultCenter = useMemo(() => {
    if (targetVehicle) {
      const pos = getBusCoords(targetVehicle.id)
      if (pos) return pos
    }
    return campusCenter
  }, [targetVehicle, getBusCoords, campusCenter])

  const showStops = manualShowStops !== null ? manualShowStops : true
  const focusedStops = focusedRoute?.stops ?? []
  const clampedLiveStopIndex = Math.min(Math.max(0, liveStopIndex), Math.max(0, focusedStops.length - 1))
  const scrubbedStop = selectedTripId === 'live' ? focusedStops[clampedLiveStopIndex] : undefined
  const activeHighlightStopName = highlightStopName ?? scrubbedStop?.name

  const visibleStops = useMemo(() => {
    if (!showStops) return []
    const list: { routeCode: string; color: string; order: number; name: string; etaMorning: string; lat: number; lng: number; isHighlight: boolean; showLabel: boolean }[] = []
    visibleRoutes.forEach((route, idx) => {
      const color = getRouteColor(route.code, idx)
      const isFocused = focusedRouteCodes.length > 0 && focusedRouteCodes.includes(route.code)
      route.stops.forEach((stop) => {
        if (typeof stop.lat !== 'number' || typeof stop.lng !== 'number') return
        if (stop.name === schoolName) return
        const isHighlight = Boolean(
          activeHighlightStopName && stop.name.toLowerCase() === activeHighlightStopName.toLowerCase(),
        )
        list.push({
          routeCode: route.code,
          color,
          order: stop.order,
          name: stop.name,
          etaMorning: stop.etaMorning,
          lat: stop.lat,
          lng: stop.lng,
          isHighlight,
          showLabel: isFocused || isHighlight,
        })
      })
    })
    return list
  }, [showStops, visibleRoutes, focusedRouteCodes, schoolName, activeHighlightStopName])

  const selectedBusPos = targetVehicle ? getBusCoords(targetVehicle.id) : null
  const panTarget = useMemo(() => {
    if (!followSelected && panTrigger === 0) return null
    if (selectedTripId !== 'live' && activePlaybackPoint) {
      return { lat: activePlaybackPoint.lat, lng: activePlaybackPoint.lng }
    }
    if (scrubbedStop && typeof scrubbedStop.lat === 'number' && typeof scrubbedStop.lng === 'number' && !selectedBusPos) {
      return { lat: scrubbedStop.lat, lng: scrubbedStop.lng }
    }
    return selectedBusPos
  }, [followSelected, panTrigger, selectedTripId, activePlaybackPoint, scrubbedStop, selectedBusPos])

  const overspeedCount = filteredVehicles.filter((v) => {
    const g = gpsDevices.find((d) => d.vehicleId === v.id)
    return g?.connectivity === 'Connected' && (g.currentSpeedKmh ?? 0) > (g.speedLimitKmh ?? v.speedLimitKmh)
  }).length

  const hasFiltersActive =
    selectedRouteCodes.length > 0 ||
    statusFilter !== 'All' ||
    sourceFilter !== 'All' ||
    Boolean(searchQuery) ||
    (!vehicleId && activeBranch !== 'All campuses') ||
    manualShowStops !== null ||
    (!vehicleId && Boolean(activeVehicleForControls))

  const routeButtonLabel = useMemo(() => {
    if (selectedRouteCodes.length === 0) return `All routes (${availableRoutes.length})`
    if (selectedRouteCodes.length === 1) {
      const r = routes.find((item) => item.code === selectedRouteCodes[0])
      return r ? `${r.code} · ${r.name}` : selectedRouteCodes[0]
    }
    return `${selectedRouteCodes.length} routes (${selectedRouteCodes.join(', ')})`
  }, [selectedRouteCodes, availableRoutes.length, routes])

  const toggleRouteCode = (code: string) => {
    setSelectedRouteCodes((prev) => (prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]))
    setEtaTarget(null)
    setEtaResult(null)
    setFitTrigger((c) => c + 1)
  }

  const focusSingleRoute = (code: string) => {
    setSelectedRouteCodes((prev) => (prev.length === 1 && prev[0] === code ? [] : [code]))
    setEtaTarget(null)
    setEtaResult(null)
    setFitTrigger((c) => c + 1)
  }

  const resetAllFilters = () => {
    setSelectedRouteCodes([])
    setStatusFilter('All')
    setSourceFilter('All')
    setSearchQuery('')
    setManualShowStops(null)
    if (!vehicleId) {
      setActiveBranch('All campuses')
      setActiveVehicleForControls('')
    }
    setSelectedTripId('live')
    setEtaTarget(null)
    setEtaResult(null)
    setRouteMenuOpen(false)
    setShowOptionsPanel(false)
    setVectorZoom(1)
    setVectorPan({ x: 0, y: 0 })
    setFitTrigger((c) => c + 1)
  }

  const handleComputeRoadEtaForVehicle = useCallback(
    (veh: Vehicle) => {
      const gps = gpsDevices.find((g) => g.vehicleId === veh.id)
      const pos = getBusCoords(veh.id)
      if (!gps || gps.connectivity !== 'Connected' || !pos) {
        toast.error('Road ETA is only available when the bus has live connected GPS telemetry.')
        return
      }
      const route = routes.find((r) => r.code === veh.assignedRouteCode)
      if (!hasApiKey || quotaExceeded) {
        const dist = route?.distanceKm ?? 12.4
        const speed = Math.max(20, gps.currentSpeedKmh ?? 36)
        const estMin = Math.max(4, Math.round((dist * 0.45 / speed) * 60))
        setEtaResult({
          vehicleId: veh.id,
          distanceText: `${(dist * 0.45).toFixed(1)} km`,
          durationText: `${estMin} min`,
        })
        toast.success(`Estimated ${estMin} min to ${schoolName}.`)
        return
      }
      setEtaTarget({
        vehicleId: veh.id,
        originLat: pos.lat,
        originLng: pos.lng,
        destLat: campusCenter.lat,
        destLng: campusCenter.lng,
        seq: Date.now(),
      })
    },
    [gpsDevices, getBusCoords, routes, hasApiKey, quotaExceeded, schoolName, campusCenter],
  )

  const handleComputeRoadEta = () => {
    if (!targetVehicle) {
      toast.error('Select a connected vehicle to calculate road ETA to campus.')
      return
    }
    handleComputeRoadEtaForVehicle(targetVehicle)
  }

  const clearEta = useCallback(() => setEtaResult(null), [])

  const handleZoomIn = () => {
    if (hasApiKey && !quotaExceeded) {
      setZoomDeltaSignal((prev) => ({ seq: prev.seq + 1, delta: 1 }))
    } else {
      setVectorZoom((z) => Math.min(2.6, Number((z + 0.25).toFixed(2))))
    }
  }

  const handleZoomOut = () => {
    if (hasApiKey && !quotaExceeded) {
      setZoomDeltaSignal((prev) => ({ seq: prev.seq + 1, delta: -1 }))
    } else {
      setVectorZoom((z) => Math.max(0.75, Number((z - 0.25).toFixed(2))))
    }
  }

  const handleFitMap = () => {
    setVectorZoom(1)
    setVectorPan({ x: 0, y: 0 })
    setFitTrigger((c) => c + 1)
  }

  const sliderMax =
    selectedTripId !== 'live'
      ? Math.max(0, playbackPoints.length - 1)
      : Math.max(0, focusedStops.length - 1)
  const sliderValue = selectedTripId !== 'live' ? playbackIndex : clampedLiveStopIndex
  const sliderPct = sliderMax > 0 ? Math.round((sliderValue / sliderMax) * 100) : 0

  return (
    <Card className="chart-card overflow-hidden">
      <CardHeader className="chart-header">
        <div>
          <div className="title-with-icon">
            <span className="section-icon blue"><Radio /></span>
            <CardTitle>
              {targetVehicle
                ? `GPS Route Map · ${targetVehicle.registrationNumber}`
                : `Live Fleet Route Map · ${schoolCity}`}
            </CardTitle>
          </div>
          <p>
            {targetGps
              ? targetGps.connectivity === 'Connected'
                ? `${targetGps.source ?? 'Dedicated GPS tracker'} (${targetGps.imei}) · Last GPS update ${targetGps.lastUpdateAt}${targetGps.accuracyMeters ? ` · ±${targetGps.accuracyMeters}m` : ''}`
                : targetGps.connectivity === 'Offline'
                  ? `Tracker offline · Last known update ${targetGps.lastUpdateAt ?? 'unknown'} · Live position unavailable`
                  : 'No GPS tracker installed on this vehicle · Live speed and location unavailable'
              : `Road-following school routes, numbered stops, and live GPS vehicles across ${schoolName}.`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setAutoLive((prev) => !prev)}
            className={cn(
              'inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[12px] font-semibold whitespace-nowrap transition cursor-pointer',
              autoLive
                ? 'border-[#b7d9ca] bg-[#eef7f2] text-[#176f5f]'
                : 'border-[#dce4ec] bg-[#f8fafc] text-[#64748b]',
            )}
            title="Live GPS telemetry feed (real updates only)"
          >
            <span className={cn('h-1.5 w-1.5 rounded-full', autoLive ? 'bg-[#176f5f]' : 'bg-[#94a3b8]')} />
            {autoLive ? 'Live Feed' : 'Paused'}
          </button>

          {!vehicleId && overspeedCount > 0 && (
            <button
              type="button"
              onClick={() => {
                setStatusFilter((prev) => (prev === 'Overspeed' ? 'All' : 'Overspeed'))
                setFitTrigger((c) => c + 1)
              }}
              className={cn(
                'inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-[12px] font-semibold whitespace-nowrap transition cursor-pointer',
                statusFilter === 'Overspeed'
                  ? 'border-[#dc2626] bg-[#dc2626] text-white'
                  : 'border-[#fca5a5] bg-[#fef2f2] text-[#b91c1c] hover:bg-[#fee2e2]',
              )}
            >
              <AlertTriangle className="h-3 w-3" /> {overspeedCount} Overspeed
            </button>
          )}

          {effectiveVehicleId && (
            <Select value={selectedTripId} onValueChange={(v) => setSelectedTripId(v ?? 'live')}>
              <SelectTrigger className="h-8 w-[165px] text-[12px]" aria-label="Select live or historical trip playback">
                <SelectValue>
                  {(val: string | null) =>
                    val === 'live'
                      ? 'Live tracker feed'
                      : (() => {
                          const t = vehicleTrips.find((x) => x.id === val)
                          return t ? `Playback: ${t.name}` : val ?? 'Live tracker feed'
                        })()
                  }
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="live">Live tracker feed</SelectItem>
                {vehicleTrips.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    Playback: {t.name} ({t.date})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          {onOpenLiveTracking && (
            <Button size="sm" variant="outline" className="h-8 text-[12px]" onClick={onOpenLiveTracking}>
              <Maximize2 className="mr-1 h-3 w-3" /> Full Portal
            </Button>
          )}
        </div>
      </CardHeader>

      {/* Full Live-Tracking Filter Bar across ALL Maps */}
      {!vehicleId && (
        <div className="mx-4 mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-2.5">
          {/* Campus / Region Select */}
          {activeRole !== 'Parent' && (
            <Select value={activeBranch} onValueChange={(v) => setActiveBranch(v ?? 'All campuses')}>
              <SelectTrigger className="h-8 w-[145px] border-[#d5dfe8] bg-white text-[12px] font-medium text-[#15375c]" aria-label="Filter by campus">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="All campuses">All campuses</SelectItem>
                {schoolCampuses.map((campus) => (
                  <SelectItem key={campus} value={campus}>
                    {campus}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          {/* Multi-Route Picker */}
          <div className="relative" ref={routeMenuRef}>
            <button
              type="button"
              onClick={() => {
                setRouteMenuOpen((o) => !o)
                setShowOptionsPanel(false)
              }}
              aria-label="Filter by route or routes"
              className={cn(
                'flex h-8 w-[175px] items-center justify-between gap-1.5 rounded-lg border px-2.5 text-[12px] font-semibold transition cursor-pointer',
                selectedRouteCodes.length > 0
                  ? 'border-[#2563eb] bg-[#eff6ff] text-[#1e40af]'
                  : 'border-[#d5dfe8] bg-white text-[#15375c] hover:border-[#93c5fd]',
              )}
            >
              <span className="flex min-w-0 items-center gap-1.5">
                <Route className="h-3.5 w-3.5 shrink-0 text-[#2563eb]" />
                <span className="truncate">{routeButtonLabel}</span>
              </span>
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#64748b]" />
            </button>

            {routeMenuOpen && (
              <div className="absolute top-9 left-0 z-30 w-[260px] rounded-xl border border-[#d5dfe8] bg-white p-2 shadow-xl">
                <div className="mb-1.5 flex items-center justify-between px-1">
                  <span className="text-[12px] font-bold text-[#15375c]">Select route(s)</span>
                  {selectedRouteCodes.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedRouteCodes([])
                        setFitTrigger((c) => c + 1)
                      }}
                      className="text-[11.5px] font-semibold text-[#2563eb] hover:underline cursor-pointer"
                    >
                      Show all
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedRouteCodes([])
                    setFitTrigger((c) => c + 1)
                    setRouteMenuOpen(false)
                  }}
                  className={cn(
                    'mb-1 flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-[12px] transition cursor-pointer',
                    selectedRouteCodes.length === 0 ? 'bg-[#eff6ff] font-semibold text-[#1e40af]' : 'text-[#475569] hover:bg-[#f8fafc]',
                  )}
                >
                  <span>All routes ({availableRoutes.length})</span>
                  {selectedRouteCodes.length === 0 && <Check className="h-3.5 w-3.5 text-[#2563eb]" />}
                </button>

                <div className="max-h-[200px] space-y-0.5 overflow-y-auto border-t border-[#eef2f6] pt-1">
                  {availableRoutes.map((r, idx) => {
                    const checked = selectedRouteCodes.includes(r.code)
                    const color = getRouteColor(r.code, idx)
                    const busCount = vehicles.filter((v) => v.assignedRouteCode === r.code).length
                    return (
                      <button
                        key={r.code}
                        type="button"
                        onClick={() => toggleRouteCode(r.code)}
                        className={cn(
                          'flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-[12px] transition cursor-pointer',
                          checked ? 'bg-[#eff6ff] font-semibold text-[#1e40af]' : 'text-[#334155] hover:bg-[#f8fafc]',
                        )}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <span
                            className={cn(
                              'grid h-3.5 w-3.5 shrink-0 place-items-center rounded border',
                              checked ? 'border-[#2563eb] bg-[#2563eb] text-white' : 'border-[#cbd5e1] bg-white',
                            )}
                          >
                            {checked && <Check className="h-2.5 w-2.5" />}
                          </span>
                          <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} />
                          <span className="truncate">
                            <strong>{r.code}</strong> · {r.name}
                          </span>
                        </span>
                        <span className="shrink-0 font-mono text-[11.5px] text-[#64748b] tabular-nums">{busCount}</span>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Status Filter */}
          <Select value={statusFilter} onValueChange={(v) => setStatusFilter((v ?? 'All') as StatusFilterChoice)}>
            <SelectTrigger className="h-8 w-[140px] border-[#d5dfe8] bg-white text-[12px] font-medium text-[#15375c]" aria-label="Filter by status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="All">All statuses</SelectItem>
              <SelectItem value="Moving">Moving (Blue)</SelectItem>
              <SelectItem value="Stopped">Stopped (Green)</SelectItem>
              <SelectItem value="Delayed">Delayed (Orange)</SelectItem>
              <SelectItem value="Offline">Offline (Grey)</SelectItem>
              <SelectItem value="Overspeed">Overspeed Alerts</SelectItem>
              <SelectItem value="Restricted">Restricted</SelectItem>
            </SelectContent>
          </Select>

          {/* GPS Source Filter */}
          <Select value={sourceFilter} onValueChange={(v) => setSourceFilter((v ?? 'All') as SourceFilterChoice)}>
            <SelectTrigger className="h-8 w-[155px] border-[#d5dfe8] bg-white text-[12px] font-medium text-[#15375c]" aria-label="Filter by GPS source">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="All">All GPS sources</SelectItem>
              <SelectItem value="Dedicated GPS tracker">Dedicated GPS Tracker</SelectItem>
              <SelectItem value="Driver mobile app">Driver Mobile App</SelectItem>
            </SelectContent>
          </Select>

          {/* Search Input */}
          <div className="relative min-w-[175px] flex-1">
            <Search className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-[#64748b]" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search bus, plate, driver, route or stop..."
              className="h-8 border-[#d5dfe8] bg-white pl-8 text-[12.5px] text-[#15375c] placeholder:text-[#94a3b8]"
            />
          </div>

          {hasFiltersActive && (
            <Button size="sm" variant="outline" className="h-8 border-[#d5dfe8] bg-white px-2.5 text-[12px]" onClick={resetAllFilters}>
              <X className="mr-1 h-3 w-3" /> Reset
            </Button>
          )}
        </div>
      )}

      <CardContent className="pt-3">
        {vehicleId && selectedTripId === 'live' && targetGps && targetGps.connectivity !== 'Connected' && (
          <div className="mb-3 flex items-center justify-between gap-3 rounded-lg border border-[#e8d5c9] bg-[#fcf6f2] px-3 py-2.5 text-[13px] text-[#8c5238]">
            <div className="flex items-center gap-2">
              <WifiOff className="h-4 w-4 shrink-0 text-[#bb7250]" />
              <div>
                <strong className="font-semibold">
                  {targetGps.connectivity === 'Not Installed' ? 'GPS unavailable — no tracker fitted' : 'GPS tracker offline'}
                </strong>
                <div className="text-[12px] text-[#9b6c57]">
                  {targetGps.lastUpdateAt
                    ? `Last known ping: ${targetGps.lastUpdateAt} near ${targetGps.currentStopName}. Live position is not fabricated.`
                    : 'Assign a compatible GPS tracker or start Driver App GPS sharing to view live location.'}
                </div>
              </div>
            </div>
            <Badge variant="outline" className="border-[#e2c2b0] bg-white text-[11.5px] text-[#9d5738]">
              {targetGps.connectivity}
            </Badge>
          </div>
        )}

        <div className={cn('relative overflow-hidden rounded-xl border border-[#d5dfe8] bg-[#eef3f0]', compact ? 'h-[310px]' : 'h-[400px]')}>
          {!hasApiKey || quotaExceeded ? (
            <>
              <FleetVectorFallback
                schoolName={schoolName}
                campusCenter={campusCenter}
                routes={visibleRoutes}
                showRoutes={showRoutes}
                showStops={showStops}
                focusedRouteCodes={focusedRouteCodes}
                highlightStopName={activeHighlightStopName}
                vehicles={filteredVehicles}
                gpsDevices={gpsDevices}
                getBusCoords={getBusCoords}
                getDynamicState={getDynamicState}
                selectedVehicleId={effectiveVehicleId}
                onSelectVehicle={(id) => {
                  if (!vehicleId) setActiveVehicleForControls(id)
                  setOpenPopupVehicleId((prev) => (prev === id ? null : id))
                  onSelectVehicle?.(id)
                }}
                zoomScale={vectorZoom}
                panOffset={vectorPan}
                onPanOffsetChange={setVectorPan}
                mapTypeId={mapTypeId}
                playbackPoints={playbackPoints}
                activePlaybackPoint={activePlaybackPoint}
              />
              {selectedTripId === 'live' && openPopupVehicleId && (() => {
                const v = filteredVehicles.find((item) => item.id === openPopupVehicleId)
                if (!v) return null
                const gps = gpsDevices.find((g) => g.vehicleId === v.id)
                const drv = drivers.find((d) => d.id === v.assignedDriverId)
                const route = routes.find((r) => r.code === v.assignedRouteCode)
                const trip =
                  trips.find((t) => t.vehicleId === v.id && t.status === 'In Progress') ??
                  trips.find((t) => t.vehicleId === v.id && t.status === 'Scheduled') ??
                  trips.find((t) => t.vehicleId === v.id)
                const dynState = getDynamicState(v)
                const onboard = countStudentsOnBoard({
                  vehicleId: v.id,
                  attendanceEvents,
                  trips,
                  students,
                })
                const liveRoadEta = etaResult && etaResult.vehicleId === v.id ? etaResult : null
                const etaInfo = resolveReliableEta({
                  dynamicState: dynState,
                  gps,
                  route,
                  trip,
                  liveRoadEta,
                })
                return (
                  <div className="absolute right-2.5 bottom-12 z-25">
                    <BusMarkerInfoPopup
                      vehicle={v}
                      gps={gps}
                      driver={drv}
                      route={route}
                      dynamicState={dynState}
                      onBoardCount={onboard.onBoard}
                      assignedCount={onboard.assignedTotal}
                      etaInfo={etaInfo}
                      onClose={() => setOpenPopupVehicleId(null)}
                      onComputeRoadEta={() => handleComputeRoadEtaForVehicle(v)}
                    />
                  </div>
                )
              })()}
            </>
          ) : (
            <GoogleMap
              mapId="DEMO_MAP_ID"
              defaultCenter={defaultCenter}
              defaultZoom={targetVehicle ? 13 : 12}
              gestureHandling="greedy"
              mapTypeId={mapTypeId}
              disableDefaultUI
              zoomControl={false}
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              style={{ width: '100%', height: '100%' }}
            >
              <FleetMapLayers
                routes={visibleRoutes}
                roadPaths={roadPaths}
                showRoutes={showRoutes}
                focusedRouteCodes={focusedRouteCodes}
                playbackPoints={playbackPoints}
                fitPoints={fitPoints}
                fitTrigger={fitTrigger}
                panTarget={panTarget}
                panTrigger={panTrigger}
                zoomDeltaSignal={zoomDeltaSignal}
                etaTarget={etaTarget}
                onEtaResult={setEtaResult}
                onEtaClear={clearEta}
                onZoomChange={setMapZoom}
              />

              {/* School Campus Marker */}
              <AdvancedMarker position={campusCenter} title={`${schoolName} Campus`}>
                <div className="flex items-center gap-1 rounded-full border-2 border-white bg-[#15375c] px-2 py-0.5 text-[11.5px] font-bold text-white shadow">
                  <School className="h-3 w-3 text-[#facc15]" /> {schoolName}
                </div>
              </AdvancedMarker>

              {/* Route Stops */}
              {visibleStops.map((stop) => (
                <AdvancedMarker
                  key={`${stop.routeCode}-${stop.order}-${stop.name}`}
                  position={{ lat: stop.lat, lng: stop.lng }}
                  title={`${stop.routeCode} · Stop ${stop.order}: ${stop.name} (${stop.etaMorning})`}
                  zIndex={stop.isHighlight ? 45 : stop.showLabel ? 26 : 16}
                  onClick={() => !vehicleId && focusSingleRoute(stop.routeCode)}
                >
                  {stop.isHighlight ? (
                    <Pin background="#bb7250" borderColor="#8a4d30" glyphColor="#ffffff" scale={0.95} />
                  ) : stop.showLabel ? (
                    <div
                      style={{ borderColor: stop.color }}
                      className="flex items-center gap-1 rounded-full border bg-white/95 px-2 py-0.5 text-[11.5px] font-semibold text-[#15375c] shadow-sm"
                    >
                      <span
                        style={{ backgroundColor: stop.color }}
                        className="grid h-3.5 w-3.5 place-items-center rounded-full text-[11px] font-bold text-white"
                      >
                        {stop.order}
                      </span>
                      <span>{stop.name}</span>
                    </div>
                  ) : (
                    <div
                      style={{ backgroundColor: stop.color }}
                      className="grid h-5 w-5 cursor-pointer place-items-center rounded-full border-2 border-white text-[11.5px] font-bold text-white shadow-sm transition-transform hover:scale-125"
                    >
                      {stop.order}
                    </div>
                  )}
                </AdvancedMarker>
              ))}

              {/* Historical Playback Markers */}
              {effectiveVehicleId && selectedTripId !== 'live' && activePlaybackPoint && (
                <AdvancedMarker
                  position={{ lat: activePlaybackPoint.lat, lng: activePlaybackPoint.lng }}
                  title={`${activePlaybackPoint.time} · ${activePlaybackPoint.speedKmh} km/h`}
                  zIndex={50}
                >
                  <div className="flex items-center gap-1 rounded-full border-2 border-white bg-[#ea580c] px-2 py-0.5 text-[12px] font-bold text-white shadow-md">
                    <Bus className="h-3 w-3" /> {activePlaybackPoint.speedKmh} km/h
                  </div>
                </AdvancedMarker>
              )}

              {/* Live & Last-Known Vehicles */}
              {selectedTripId === 'live' &&
                filteredVehicles.map((v) => {
                  const pos = getBusCoords(v.id)
                  const gps = gpsDevices.find((g) => g.vehicleId === v.id)
                  if (!pos || !gps) return null
                  const drv = drivers.find((d) => d.id === v.assignedDriverId)
                  const route = routes.find((r) => r.code === v.assignedRouteCode)
                  const trip =
                    trips.find((t) => t.vehicleId === v.id && t.status === 'In Progress') ??
                    trips.find((t) => t.vehicleId === v.id && t.status === 'Scheduled') ??
                    trips.find((t) => t.vehicleId === v.id)
                  const dynState = getDynamicState(v)
                  const onboard = countStudentsOnBoard({
                    vehicleId: v.id,
                    attendanceEvents,
                    trips,
                    students,
                  })
                  const liveRoadEta = etaResult && etaResult.vehicleId === v.id ? etaResult : null
                  const etaInfo = resolveReliableEta({
                    dynamicState: dynState,
                    gps,
                    route,
                    trip,
                    liveRoadEta,
                  })
                  return (
                    <LiveBusMarker
                      key={v.id}
                      vehicle={v}
                      gps={gps}
                      driver={drv}
                      route={route}
                      dynamicState={dynState}
                      position={pos}
                      isSelected={effectiveVehicleId === v.id}
                      popupOpen={openPopupVehicleId === v.id}
                      zoomTier={getZoomTierFromGoogleZoom(mapZoom)}
                      onBoardCount={onboard.onBoard}
                      assignedCount={onboard.assignedTotal}
                      etaInfo={etaInfo}
                      onSelect={(id) => {
                        if (!vehicleId) {
                          setActiveVehicleForControls(id)
                          setPanTrigger((c) => c + 1)
                        }
                        setOpenPopupVehicleId((prev) => (prev === id ? null : id))
                        onSelectVehicle?.(id)
                      }}
                      onClosePopup={() => setOpenPopupVehicleId(null)}
                      onComputeRoadEta={() => handleComputeRoadEtaForVehicle(v)}
                    />
                  )
                })}
            </GoogleMap>
          )}

          {/* Left Vertical Floating Map Controls (+, -, Fit, Options) */}
          <div className="absolute top-2.5 left-2.5 z-10 flex flex-col overflow-hidden rounded-lg border border-[#d5dfe8] bg-white/95 shadow-md backdrop-blur-sm">
            <button
              type="button"
              onClick={handleZoomIn}
              className="grid h-7.5 w-8 place-items-center border-b border-[#e5ecf2] text-[#15375c] hover:bg-[#f1f5f9] cursor-pointer"
              aria-label="Zoom in"
              title="Zoom in"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleZoomOut}
              className="grid h-7.5 w-8 place-items-center border-b border-[#e5ecf2] text-[#15375c] hover:bg-[#f1f5f9] cursor-pointer"
              aria-label="Zoom out"
              title="Zoom out"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleFitMap}
              className="grid h-7.5 w-8 place-items-center border-b border-[#e5ecf2] text-[#15375c] hover:bg-[#f1f5f9] cursor-pointer"
              aria-label="Fit routes and buses"
              title="Fit routes & buses"
            >
              <Crosshair className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setShowOptionsPanel((p) => !p)
                setRouteMenuOpen(false)
              }}
              className={cn(
                'grid h-7.5 w-8 place-items-center transition cursor-pointer',
                showOptionsPanel ? 'bg-[#2563eb] text-white' : 'text-[#15375c] hover:bg-[#f1f5f9]',
              )}
              aria-label="Map layers and tracking controls"
              title="Map layers & settings"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Top-Right Refresh & ETA Controls */}
          <div className="absolute top-2.5 right-2.5 z-10 flex items-center gap-1.5">
            {targetVehicle && selectedBusPos && (
              <button
                type="button"
                onClick={handleComputeRoadEta}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#d5dfe8] bg-white/95 px-2.5 text-[12px] font-semibold text-[#15375c] shadow-md hover:bg-[#eff6ff] cursor-pointer"
                title="Compute live driving ETA to school campus"
              >
                <Navigation className="h-3 w-3 text-[#2563eb]" />
                {etaResult && etaResult.vehicleId === targetVehicle.id
                  ? `${etaResult.durationText} (${etaResult.distanceText})`
                  : 'Road ETA'}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setFitTrigger((c) => c + 1)
                toast.success('GPS feed synced from active trackers.')
              }}
              className="grid h-8 w-8 place-items-center rounded-lg border border-[#d5dfe8] bg-white/95 text-[#15375c] shadow-md hover:bg-[#f1f5f9] cursor-pointer"
              aria-label="Sync GPS feed"
              title="Sync live GPS telemetry & refit map"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Map Layers & Options Popover */}
          {showOptionsPanel && (
            <div className="absolute top-2.5 left-12 z-20 w-[min(275px,calc(100%-64px))] rounded-xl border border-[#d5dfe8] bg-white/98 p-3 shadow-xl backdrop-blur-md">
              <div className="mb-2 flex items-center justify-between">
                <strong className="text-[14.5px] font-bold text-[#15375c]">Map &amp; Layer Controls</strong>
                <button
                  type="button"
                  onClick={() => setShowOptionsPanel(false)}
                  className="rounded p-1 text-[#64748b] hover:bg-[#f1f5f9] cursor-pointer"
                  aria-label="Close map controls"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="space-y-2.5 text-[12px]">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-[#475569]">Map style</span>
                  <div className="flex items-center rounded-lg border border-[#dce4ec] bg-[#f8fafc] p-0.5">
                    {(['roadmap', 'satellite', 'hybrid'] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setMapTypeId(t)}
                        className={cn(
                          'rounded-md px-2 py-1 text-[11.5px] font-semibold capitalize transition cursor-pointer',
                          mapTypeId === t ? 'bg-[#15375c] text-white' : 'text-[#475569]',
                        )}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Button
                    size="sm"
                    variant={showRoutes ? 'secondary' : 'outline'}
                    className="h-7 px-2 text-[12px]"
                    onClick={() => setShowRoutes((s) => !s)}
                  >
                    <Route className="mr-1 h-3 w-3" /> Routes
                  </Button>
                  <Button
                    size="sm"
                    variant={showStops ? 'secondary' : 'outline'}
                    className="h-7 px-2 text-[12px]"
                    onClick={() => setManualShowStops(!showStops)}
                  >
                    <MapPin className="mr-1 h-3 w-3" /> Stops
                  </Button>
                  <Button
                    size="sm"
                    variant={followSelected ? 'secondary' : 'outline'}
                    className="h-7 px-2 text-[12px]"
                    onClick={() => setFollowSelected((f) => !f)}
                  >
                    <Crosshair className="mr-1 h-3 w-3" /> Follow
                  </Button>
                </div>
                <div className="flex items-center justify-between border-t border-[#eef2f6] pt-2">
                  <span className="font-medium text-[#334155]">Live telemetry feed</span>
                  <Switch checked={autoLive} onCheckedChange={setAutoLive} aria-label="Toggle live GPS telemetry feed" />
                </div>
              </div>
            </div>
          )}

            {/* Interactive Route Color & 4-State Legend Bottom-Left */}
            <div className="pointer-events-auto absolute bottom-2.5 left-2.5 flex max-w-[calc(100%-36px)] flex-wrap items-center gap-1.5">
              {!vehicleId && visibleRoutes.length > 0 && (
                <div className="flex flex-wrap items-center gap-1 rounded-lg border border-[#d5dfe8] bg-white/95 p-1 shadow-xs">
                  {visibleRoutes.map((r, idx) => {
                    const color = getRouteColor(r.code, idx)
                    const active = selectedRouteCodes.includes(r.code)
                    return (
                      <button
                        key={r.code}
                        type="button"
                        onClick={() => focusSingleRoute(r.code)}
                        style={active ? { backgroundColor: color } : undefined}
                        className={cn(
                          'inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[11.5px] font-bold transition cursor-pointer',
                          active ? 'text-white' : 'text-[#15375c] hover:bg-[#f1f5f9]',
                        )}
                        title={`Focus ${r.code} · ${r.name}`}
                      >
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: active ? '#ffffff' : color }}
                        />
                        {r.code}
                      </button>
                    )
                  })}
                </div>
              )}
              {!vehicleId && (
                <div className="hidden items-center gap-1 rounded-lg border border-[#d5dfe8] bg-white/95 p-1 shadow-xs sm:flex">
                  {(['Moving', 'Stopped', 'Delayed', 'Offline'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatusFilter((prev) => (prev === st ? 'All' : st))}
                      className={cn(
                        'inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11.5px] font-semibold transition cursor-pointer',
                        statusFilter === st ? 'text-white' : 'text-[#475569] hover:bg-[#f1f5f9]',
                      )}
                      style={statusFilter === st ? { backgroundColor: BUS_STATE_THEME[st].primary } : undefined}
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: statusFilter === st ? '#ffffff' : BUS_STATE_THEME[st].primary }}
                      />
                      {st}
                    </button>
                  ))}
                </div>
              )}
              <span className="inline-flex items-center gap-1.5 rounded-md border border-[#dde7e1] bg-white/95 px-2 py-1 text-[12px] text-[#31584e] shadow-xs">
                <Wifi className="h-3 w-3 text-[#176f5f]" />
                {filteredVehicles.filter((v) => gpsDevices.find((g) => g.vehicleId === v.id)?.connectivity === 'Connected').length} connected
              </span>
            </div>
        </div>

        {/* Route Stop Scrubber / Trip Playback Strip */}
        {(focusedStops.length > 0 || (effectiveVehicleId && selectedTripId !== 'live')) && (
          <div className="mt-2.5 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] px-3 py-2">
            {selectedTripId !== 'live' && playbackPoints.length === 0 ? (
              <p className="text-[13px] text-[#76857f]">No recorded GPS telemetry points for this trip.</p>
            ) : (
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="flex items-center gap-1.5 text-[12.5px] font-bold text-[#15375c] uppercase">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: focusedRoute ? getRouteColor(focusedRoute.code) : '#2563eb' }}
                    />
                    {selectedTripId !== 'live'
                      ? 'Trip Playback'
                      : focusedRoute
                        ? `Route ${focusedRoute.code} · ${focusedRoute.name}`
                        : 'Route Stops'}
                  </span>

                  <div className="min-w-[120px] flex-1">
                    <input
                      type="range"
                      aria-label={selectedTripId !== 'live' ? 'Trip playback scrubber' : 'Route stops scrubber'}
                      min={0}
                      max={sliderMax}
                      value={sliderValue}
                      disabled={sliderMax === 0}
                      onChange={(e) => {
                        const nextVal = Number(e.target.value)
                        if (selectedTripId !== 'live') {
                          setPlaying(false)
                          setPlaybackIndex(nextVal)
                        } else {
                          setLiveStopIndex(nextVal)
                          const stop = focusedStops[nextVal]
                          if (stop && typeof stop.lat === 'number' && typeof stop.lng === 'number') {
                            setPanTrigger((c) => c + 1)
                          }
                        }
                      }}
                      style={{
                        background: `linear-gradient(to right, ${selectedTripId !== 'live' ? '#ea580c' : '#2563eb'} ${sliderPct}%, #dbe4ee ${sliderPct}%)`,
                      }}
                      className="h-1.5 w-full cursor-pointer appearance-none rounded-full accent-[#2563eb]"
                    />
                  </div>

                  {selectedTripId !== 'live' ? (
                    <div className="flex items-center gap-1">
                      <Button size="sm" variant="outline" className="h-7 px-2 text-[12px]" onClick={() => setPlaying((p) => !p)}>
                        {playing ? <Pause className="mr-1 h-3 w-3" /> : <Play className="mr-1 h-3 w-3" />}
                        {playing ? 'Pause' : 'Play'}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 px-1.5 text-[12px]"
                        onClick={() => {
                          setPlaying(false)
                          setPlaybackIndex(0)
                        }}
                      >
                        <RotateCcw className="h-3 w-3" />
                      </Button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 text-[12px] text-[#475569]">
                      {scrubbedStop && (
                        <span className="font-semibold text-[#15375c]">
                          Stop {scrubbedStop.order}/{focusedStops.length}: {scrubbedStop.name} ({scrubbedStop.etaMorning})
                        </span>
                      )}
                      {effectiveVehicleId && vehicleTrips.length > 0 && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7.5 bg-white px-2 text-[11.5px]"
                          onClick={() => setSelectedTripId(vehicleTrips[0].id)}
                        >
                          <History className="mr-1 h-3 w-3" /> Playback
                        </Button>
                      )}
                    </div>
                  )}
                </div>

                {selectedTripId !== 'live' && activePlaybackPoint && (
                  <div className="flex flex-wrap items-center gap-2 text-[12px]">
                    <Badge variant="secondary" className="font-mono text-[11.5px]">
                      {activePlaybackPoint.time} EAT
                    </Badge>
                    <span className="font-semibold text-[#19332e]">{activePlaybackPoint.speedKmh} km/h</span>
                    <span className="text-[#76857f]">
                      {activePlaybackPoint.stopName ?? `${activePlaybackPoint.lat.toFixed(4)}, ${activePlaybackPoint.lng.toFixed(4)}`}
                    </span>
                    {activePlaybackPoint.eventNote && (
                      <Badge variant="outline" className="text-[11.5px]">
                        {activePlaybackPoint.eventNote}
                      </Badge>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Filtered Fleet Status Pills Below Overview Map */}
        {!vehicleId && (
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {filteredVehicles.length === 0 ? (
              <div className="col-span-full flex items-center justify-between rounded-lg border border-dashed border-[#cbd5e1] bg-[#f8fafc] px-4 py-3 text-[13px] text-[#64748b]">
                <span>No vehicles match the selected campus, route, status, or search filters.</span>
                {hasFiltersActive && (
                  <Button size="sm" variant="outline" className="h-7 text-[12px]" onClick={resetAllFilters}>
                    Reset Filters
                  </Button>
                )}
              </div>
            ) : (
              filteredVehicles.map((v) => {
                const gps = gpsDevices.find((g) => g.vehicleId === v.id)
                const connected = gps?.connectivity === 'Connected'
                const dynState = getDynamicState(v)
                const theme = BUS_STATE_THEME[dynState]
                const overspeed = connected && (gps?.currentSpeedKmh ?? 0) > (gps?.speedLimitKmh ?? v.speedLimitKmh)
                const selected = effectiveVehicleId === v.id
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => {
                      setActiveVehicleForControls(v.id)
                      setOpenPopupVehicleId(v.id)
                      setPanTrigger((c) => c + 1)
                      onSelectVehicle?.(v.id)
                    }}
                    className={cn(
                      'flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left transition cursor-pointer',
                      selected
                        ? 'border-[#2563eb] bg-[#eff6ff]'
                        : 'border-[#e6ece8] bg-white hover:border-[#b9d0c4] hover:bg-[#f4f8f5]',
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className="grid h-7 w-7 shrink-0 place-items-center rounded-lg"
                        style={{ backgroundColor: theme.badgeBg, color: theme.badgeText }}
                      >
                        {connected ? <Bus className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-[13px] font-semibold text-[#19332e]">
                          {v.fleetNumber} · {v.registrationNumber}
                        </div>
                        <div className="truncate text-[11.5px] text-[#76857f]">
                          {connected
                            ? `${theme.label} · ${gps?.currentStopName ?? 'En route'}`
                            : gps?.connectivity === 'Offline'
                              ? `Offline · Last ${gps?.gpsTimestamp ?? gps?.lastUpdateAt ?? 'unknown'}`
                              : 'GPS unavailable (no device)'}
                        </div>
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      {connected ? (
                        <div
                          className={cn('font-mono text-[12.5px] font-semibold tabular-nums', overspeed && 'text-[#bd5c4d]')}
                          style={!overspeed ? { color: theme.badgeText } : undefined}
                        >
                          {gps?.currentSpeedKmh} km/h
                          {overspeed && <AlertTriangle className="ml-1 inline h-3 w-3" />}
                        </div>
                      ) : (
                        <span className="text-[11.5px] font-semibold" style={{ color: theme.badgeText }}>
                          {gps?.connectivity === 'Offline' ? 'Offline' : 'Unavailable'}
                        </span>
                      )}
                      <div className="font-mono text-[11px] text-[#8a9690]">{v.assignedRouteCode ?? 'Unassigned'}</div>
                    </div>
                  </button>
                )
              })
            )}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
