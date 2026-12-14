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
  CheckCircle2,
  ChevronDown,
  Crosshair,
  Eye,
  Gauge,
  History,
  MapPin,
  Minus,
  Navigation,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Route,
  School,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  Wifi,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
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
import type { Driver, GpsDevice, LocationPoint, TransportRoute, Trip, Vehicle } from '@/lib/school-ops/types'
import { cn } from '@/lib/utils'

interface LiveTrackingPageProps {
  onOpenBusProfile: (vehicleId: string) => void
  onOpenGpsLogs: () => void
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

interface DispatchRow {
  vehicle: Vehicle
  driver: Driver | undefined
  route: TransportRoute | undefined
  gps: GpsDevice | undefined
  trip: Trip | undefined
  isConnected: boolean
  isOverspeed: boolean
  departureTime: string
  arrivalTime: string
  statusLabel: 'Moving' | 'Stopped' | 'Delayed' | 'Offline' | 'Overspeed' | 'Restricted' | 'Available' | 'Maintenance'
  statusClass: string
}

function LiveMapController({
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
}: {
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
}) {
  const map = useMap()
  const routesLib = useMapsLibrary('routes')
  const staticLinesRef = useRef<google.maps.Polyline[]>([])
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
    staticLinesRef.current.forEach((p) => p.setMap(null))
    staticLinesRef.current = []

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

        // Outer crisp white casing so the route stands out cleanly over streets and terrain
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

        // Colored road line with directional arrows along route flow
        const mainLine = new google.maps.Polyline({
          path,
          geodesic: true,
          strokeColor: routeColor,
          strokeOpacity: isFocused ? 0.98 : 0.68,
          strokeWeight: isFocused ? 4.5 : 3,
          zIndex: isFocused ? 15 : 5,
          icons: arrowSymbol
            ? [
                {
                  icon: {
                    path: arrowSymbol,
                    scale: isFocused ? 2.5 : 1.9,
                    strokeColor: '#ffffff',
                    strokeWeight: 1,
                    fillColor: routeColor,
                    fillOpacity: 1,
                  },
                  offset: '28px',
                  repeat: '115px',
                },
              ]
            : undefined,
        })
        mainLine.setMap(map)
        created.push(mainLine)
      })
    }

    if (playbackPoints.length >= 2) {
      const pbCasing = new google.maps.Polyline({
        path: playbackPoints.map((p) => ({ lat: p.lat, lng: p.lng })),
        geodesic: true,
        strokeColor: '#ffffff',
        strokeOpacity: 0.95,
        strokeWeight: 8,
        zIndex: 20,
      })
      pbCasing.setMap(map)
      created.push(pbCasing)

      const pbLine = new google.maps.Polyline({
        path: playbackPoints.map((p) => ({ lat: p.lat, lng: p.lng })),
        geodesic: true,
        strokeColor: '#ea580c',
        strokeOpacity: 0.98,
        strokeWeight: 4.5,
        zIndex: 21,
      })
      pbLine.setMap(map)
      created.push(pbLine)
    }

    staticLinesRef.current = created

    return () => {
      created.forEach((p) => p.setMap(null))
      staticLinesRef.current = []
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
    map.fitBounds(bounds, { top: 58, right: 44, bottom: 52, left: 56 })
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
  const vehicleId = etaTarget?.vehicleId ?? null
  const seq = etaTarget?.seq ?? 0

  useEffect(() => {
    if (!vehicleId || originLat === null || originLng === null || destLat === null || destLng === null) {
      etaLinesRef.current.forEach((p) => p.setMap(null))
      etaLinesRef.current = []
      lastFetchedKeyRef.current = null
      onEtaClearRef.current()
      return
    }
    if (!routesLib || !map) return

    const requestKey = `${vehicleId}:${originLat.toFixed(4)},${originLng.toFixed(4)}->${destLat.toFixed(4)},${destLng.toFixed(4)}:${seq}`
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
          map.fitBounds(route.viewport, { top: 58, right: 48, bottom: 52, left: 56 })
        }

        const distKm = typeof route.distanceMeters === 'number' ? `${(route.distanceMeters / 1000).toFixed(1)} km` : 'Route ready'
        const durMin = typeof route.durationMillis === 'number' ? `${Math.max(1, Math.round(route.durationMillis / 60000))} min` : 'ETA ready'
        onEtaResultRef.current({ vehicleId, distanceText: distKm, durationText: durMin })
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
  }, [routesLib, map, originLat, originLng, destLat, destLng, vehicleId, seq])

  useEffect(() => {
    return () => {
      etaLinesRef.current.forEach((p) => p.setMap(null))
      etaLinesRef.current = []
    }
  }, [])

  return null
}

const DispatchBusMarker = memo(function DispatchBusMarker({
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
  onOpenProfile,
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
  onSelect: (id: string) => void
  onClosePopup: () => void
  onOpenProfile: (id: string) => void
  onComputeRoadEta: () => void
}) {
  const [markerRef, marker] = useAdvancedMarkerRef()
  const smooth = useSmoothCoordinates(position.lat, position.lng, gps.headingDeg ?? 0)
  const isOverspeed =
    dynamicState !== 'Offline' &&
    gps.connectivity === 'Connected' &&
    (gps.currentSpeedKmh ?? 0) > (gps.speedLimitKmh ?? vehicle.speedLimitKmh)

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: smooth.lat, lng: smooth.lng }}
        title={`${vehicle.registrationNumber} · ${dynamicState}${gps.connectivity === 'Connected' ? ` · ${gps.currentSpeedKmh ?? 0} km/h` : ''}`}
        zIndex={isSelected || popupOpen ? 72 : isOverspeed ? 60 : dynamicState === 'Delayed' ? 54 : dynamicState === 'Moving' ? 46 : 36}
        onClick={() => onSelect(vehicle.id)}
      >
        <CustomBusPinVisual
          vehicle={vehicle}
          gps={gps}
          dynamicState={dynamicState}
          headingDeg={smooth.headingDeg}
          isSelected={isSelected}
          zoomTier={zoomTier}
          isOverspeed={isOverspeed}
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
            onOpenProfile={onOpenProfile}
            onComputeRoadEta={onComputeRoadEta}
          />
        </InfoWindow>
      )}
    </>
  )
})

function VectorFleetMap({
  schoolName,
  campusCenter,
  routes,
  showRoutes,
  showStops,
  focusedRouteCodes,
  highlightedStopName,
  vehicles,
  gpsDevices,
  getBusPosition,
  getDynamicState,
  selectedVehicleId,
  onSelectVehicle,
  mode,
  playbackPoints,
  activePlaybackPoint,
  zoomScale,
  panOffset,
  onPanOffsetChange,
  mapTypeId,
}: {
  schoolName: string
  campusCenter: google.maps.LatLngLiteral
  routes: TransportRoute[]
  showRoutes: boolean
  showStops: boolean
  focusedRouteCodes: string[]
  highlightedStopName: string | null
  vehicles: Vehicle[]
  gpsDevices: GpsDevice[]
  getBusPosition: (v: Vehicle) => google.maps.LatLngLiteral | null
  getDynamicState: (v: Vehicle) => BusDynamicState
  selectedVehicleId: string
  onSelectVehicle: (id: string) => void
  mode: 'live' | 'playback'
  playbackPoints: LocationPoint[]
  activePlaybackPoint: LocationPoint | undefined
  zoomScale: number
  panOffset: { x: number; y: number }
  onPanOffsetChange: (next: { x: number; y: number }) => void
  mapTypeId: MapTypeChoice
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
      const pos = getBusPosition(v)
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
      maxLat: maxLat + latSpan * 0.24,
      minLng: minLng - lngSpan * 0.2,
      maxLng: maxLng + lngSpan * 0.2,
    }
  }, [campusCenter, routes, vehicles, getBusPosition, playbackPoints])

  const project = useCallback(
    (lat: number, lng: number) => {
      const w = 960
      const h = 600
      const x = ((lng - bounds.minLng) / Math.max(0.0001, bounds.maxLng - bounds.minLng)) * (w - 90) + 45
      const y = ((bounds.maxLat - lat) / Math.max(0.0001, bounds.maxLat - bounds.minLat)) * (h - 90) + 45
      return { x, y }
    },
    [bounds],
  )

  const campusPt = project(campusCenter.lat, campusCenter.lng)
  const isSatellite = mapTypeId !== 'roadmap'
  const showFullStopLabels = focusedRouteCodes.length > 0

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if ((e.target as HTMLElement).closest('[data-bus-pin="true"]')) return
    dragRef.current = {
      dragging: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: panOffset.x,
      origY: panOffset.y,
    }
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragRef.current.dragging) return
    const dx = e.clientX - dragRef.current.startX
    const dy = e.clientY - dragRef.current.startY
    onPanOffsetChange({ x: dragRef.current.origX + dx, y: dragRef.current.origY + dy })
  }

  const handlePointerUp = () => {
    dragRef.current.dragging = false
  }

  return (
    <svg
      viewBox="0 0 960 600"
      preserveAspectRatio="xMidYMid slice"
      className={cn(
        'h-full w-full select-none touch-none',
        dragRef.current.dragging ? 'cursor-grabbing' : 'cursor-grab',
        isSatellite ? 'bg-[#1f2f3d]' : 'bg-[#eef2ee]',
      )}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      role="img"
      aria-label={`Interactive school fleet map for ${schoolName}`}
    >
      <defs>
        <pattern id="cityGridPattern" width="64" height="64" patternUnits="userSpaceOnUse">
          <path
            d="M 64 0 L 0 0 0 64"
            fill="none"
            stroke={isSatellite ? '#2e4456' : '#dfe6e2'}
            strokeWidth="1"
          />
        </pattern>
      </defs>

      <g transform={`translate(${480 + panOffset.x}, ${300 + panOffset.y}) scale(${zoomScale}) translate(-480, -300)`}>
        <rect x="-480" y="-300" width="1920" height="1200" fill={isSatellite ? '#1f303e' : '#edf1ed'} />
        <rect x="-480" y="-300" width="1920" height="1200" fill="url(#cityGridPattern)" />

        {!isSatellite && (
          <g>
            <path d="M 790 -60 C 840 150, 870 320, 910 680 L 1120 680 L 1120 -60 Z" fill="#d4e7f7" opacity="0.75" />
            <rect x="85" y="70" width="210" height="125" rx="12" fill="#dcecd8" />
            <rect x="360" y="290" width="165" height="105" rx="10" fill="#dcecd8" />
            <rect x="590" y="110" width="145" height="90" rx="8" fill="#e5ece7" />
            <rect
              x={campusPt.x - 62}
              y={campusPt.y - 44}
              width="124"
              height="88"
              rx="10"
              fill="#f3ebd2"
              stroke="#dfd2ae"
              strokeWidth="1.5"
            />
          </g>
        )}

        <g fill="none" strokeLinecap="round">
          <path d="M -80 120 Q 280 180 520 270 T 1040 380" stroke={isSatellite ? '#415b70' : '#ffffff'} strokeWidth="12" />
          <path d="M 130 -40 Q 250 230 450 350 T 820 620" stroke={isSatellite ? '#415b70' : '#ffffff'} strokeWidth="10" />
          <path d="M -50 400 Q 310 345 620 280 T 1040 155" stroke={isSatellite ? '#4d6a82' : '#f8d88e'} strokeWidth="7" opacity="0.85" />
        </g>

        {/* Transport Route Polylines with White Casing + Color Coding */}
        {showRoutes &&
          routes.map((route, idx) => {
            const pts = route.stops
              .filter((s) => typeof s.lat === 'number' && typeof s.lng === 'number')
              .map((s) => project(s.lat as number, s.lng as number))
            if (pts.length < 2) return null

            const hasExplicitFocus = focusedRouteCodes.length > 0
            const isFocused = !hasExplicitFocus || focusedRouteCodes.includes(route.code)
            const color = getRouteColor(route.code, idx)
            const pathD = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')

            return (
              <g key={route.code} opacity={isFocused ? 1 : 0.48}>
                <path d={pathD} fill="none" stroke="#ffffff" strokeWidth={isFocused ? 9 : 6} strokeLinejoin="round" strokeLinecap="round" />
                <path d={pathD} fill="none" stroke={color} strokeWidth={isFocused ? 4.8 : 3} strokeLinejoin="round" strokeLinecap="round" />
              </g>
            )
          })}

        {mode === 'playback' && playbackPoints.length >= 2 && (
          <path
            d={playbackPoints
              .map((pt, idx) => {
                const p = project(pt.lat, pt.lng)
                return `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`
              })
              .join(' ')}
            fill="none"
            stroke="#ea580c"
            strokeWidth="4.5"
            strokeDasharray="7 5"
            strokeLinecap="round"
          />
        )}

        {/* Stop Markers — Clean numbered circles when showing all routes, labels when focused */}
        {showStops &&
          routes
            .filter((r) => focusedRouteCodes.length === 0 || focusedRouteCodes.includes(r.code))
            .flatMap((route, rIdx) => {
              const color = getRouteColor(route.code, rIdx)
              return route.stops
                .filter((s) => typeof s.lat === 'number' && typeof s.lng === 'number' && s.name !== schoolName)
                .map((stop) => {
                  const pt = project(stop.lat as number, stop.lng as number)
                  const isHighlighted = highlightedStopName === stop.name
                  return (
                    <g key={`${route.code}-${stop.order}-${stop.name}`} transform={`translate(${pt.x}, ${pt.y})`}>
                      {isHighlighted && <circle r="17" fill={color} opacity="0.22" />}
                      <circle
                        r={isHighlighted ? 11 : 9.5}
                        fill={isHighlighted ? color : '#ffffff'}
                        stroke={color}
                        strokeWidth="2.5"
                      />
                      <text y="3.5" textAnchor="middle" fontSize="9.5" fontWeight="700" fill={isHighlighted ? '#ffffff' : color}>
                        {stop.order}
                      </text>
                      {(showFullStopLabels || isHighlighted) && (
                        <g transform="translate(0, -16)">
                          <rect
                            x={-(stop.name.length * 3.1 + 8)}
                            y="-12"
                            width={stop.name.length * 6.2 + 16}
                            height="16"
                            rx="5"
                            fill="#ffffff"
                            stroke={color}
                            strokeWidth="1"
                          />
                          <text y="-1" textAnchor="middle" fontSize="8.5" fontWeight="600" fill="#1e293b">
                            {stop.name}
                          </text>
                        </g>
                      )}
                    </g>
                  )
                })
            })}

        {/* School Campus Marker */}
        <g transform={`translate(${campusPt.x}, ${campusPt.y})`}>
          <circle r="15" fill="#163a5f" stroke="#ffffff" strokeWidth="2.5" />
          <path d="M -5 -1 L 0 -5 L 5 -1 L 5 5 L -5 5 Z" fill="#facc15" />
          <g transform="translate(0, 24)">
            <rect x={-(schoolName.length * 3.3 + 10)} y="-10" width={schoolName.length * 6.6 + 20} height="18" rx="6" fill="#163a5f" />
            <text y="2.5" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#ffffff">
              {schoolName}
            </text>
          </g>
        </g>

        {mode === 'playback' && activePlaybackPoint && (() => {
          const p = project(activePlaybackPoint.lat, activePlaybackPoint.lng)
          return (
            <g transform={`translate(${p.x}, ${p.y})`}>
              <circle r="16" fill="#ea580c" opacity="0.22" />
              <circle r="10" fill="#ea580c" stroke="#ffffff" strokeWidth="2.5" />
              <text y="-15" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#9a3412">
                {activePlaybackPoint.time} · {activePlaybackPoint.speedKmh} km/h
              </text>
            </g>
          )
        })()}

        {mode === 'live' &&
          vehicles.map((v) => {
            const pos = getBusPosition(v)
            const gps = gpsDevices.find((g) => g.vehicleId === v.id)
            if (!pos || !gps) return null
            const pt = project(pos.lat, pos.lng)
            const isSelected = selectedVehicleId === v.id
            const dynamicState = getDynamicState(v)
            const overspeed =
              dynamicState !== 'Offline' &&
              gps.connectivity === 'Connected' &&
              (gps.currentSpeedKmh ?? 0) > (gps.speedLimitKmh ?? v.speedLimitKmh)

            return (
              <g
                key={v.id}
                data-bus-pin="true"
                transform={`translate(${pt.x}, ${pt.y})`}
                className="cursor-pointer"
                onClick={() => onSelectVehicle(v.id)}
              >
                <foreignObject x="-74" y="-44" width="148" height="100" className="overflow-visible">
                  <div className="flex justify-center">
                    <CustomBusPinVisual
                      vehicle={v}
                      gps={gps}
                      dynamicState={dynamicState}
                      headingDeg={gps.headingDeg ?? 0}
                      isSelected={isSelected}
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

export function LiveTrackingPage({ onOpenBusProfile, onOpenGpsLogs }: LiveTrackingPageProps) {
  const {
    schoolName,
    schoolCampuses,
    actorName,
    activeRole,
    activeParentId,
    activeBranch,
    setActiveBranch,
    vehicles,
    drivers,
    routes,
    gpsDevices,
    trips,
    students,
    attendanceEvents,
    deviations,
    locationEvents,
    speedEvents,
    getStudentsForGuardian,
    canParentTrackBusLive,
    acknowledgeSpeedEvent,
  } = useSchoolOps()
  const { hasApiKey, quotaExceeded } = useGoogleMapsConfig()

  const [selectedRouteCodes, setSelectedRouteCodes] = useState<string[]>([])
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>('NONE')
  const [openPopupVehicleId, setOpenPopupVehicleId] = useState<string | null>(null)
  const [mapZoom, setMapZoom] = useState<number>(12)

  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilterChoice>('All')
  const [sourceFilter, setSourceFilter] = useState<SourceFilterChoice>('All')

  const [routeMenuOpen, setRouteMenuOpen] = useState(false)
  const [showOptionsPanel, setShowOptionsPanel] = useState(false)

  const [mapTypeId, setMapTypeId] = useState<MapTypeChoice>('roadmap')
  const [showRoutes, setShowRoutes] = useState(true)
  const [manualShowStops, setManualShowStops] = useState<boolean | null>(null)
  const [followSelected, setFollowSelected] = useState(false)
  const [autoLive, setAutoLive] = useState(true)

  const [mode, setMode] = useState<'live' | 'playback'>('live')
  const [selectedTripId, setSelectedTripId] = useState<string>('')
  const [playbackIndex, setPlaybackIndex] = useState(0)
  const [liveStopIndex, setLiveStopIndex] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [fitTrigger, setFitTrigger] = useState(1)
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

  const getBusPosition = useCallback(
    (vehicle: Vehicle): google.maps.LatLngLiteral | null => {
      const gps = gpsDevices.find((g) => g.vehicleId === vehicle.id)
      if (!gps || gps.connectivity === 'Not Installed') return null
      if (typeof gps.currentLat === 'number' && typeof gps.currentLng === 'number') {
        return { lat: gps.currentLat, lng: gps.currentLng }
      }
      return null
    },
    [gpsDevices],
  )

  const availableRoutes = useMemo(() => {
    if (parentAllowedVehicleIds) {
      const allowedCodes = new Set(
        vehicles.filter((v) => parentAllowedVehicleIds.has(v.id)).map((v) => v.assignedRouteCode).filter(Boolean),
      )
      return routes.filter((r) => allowedCodes.has(r.code))
    }
    return routes.filter((r) => activeBranch === 'All campuses' || r.branch === activeBranch)
  }, [routes, activeBranch, vehicles, parentAllowedVehicleIds])

  const filteredVehicles = useMemo(() => {
    return vehicles.filter((v) => {
      if (parentAllowedVehicleIds && !parentAllowedVehicleIds.has(v.id)) return false
      if (activeBranch !== 'All campuses' && v.branch !== activeBranch) return false
      if (selectedRouteCodes.length > 0 && (!v.assignedRouteCode || !selectedRouteCodes.includes(v.assignedRouteCode))) {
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
  }, [vehicles, parentAllowedVehicleIds, activeBranch, selectedRouteCodes, statusFilter, sourceFilter, searchQuery, gpsDevices, getDynamicState, drivers, routes])

  const dispatchRows = useMemo<DispatchRow[]>(() => {
    const rank = (label: DispatchRow['statusLabel']) => {
      if (label === 'Overspeed') return 0
      if (label === 'Delayed') return 1
      if (label === 'Moving') return 2
      if (label === 'Stopped') return 3
      if (label === 'Restricted') return 4
      if (label === 'Offline') return 5
      if (label === 'Maintenance') return 6
      return 7
    }

    return filteredVehicles
      .map((vehicle) => {
        const driver = drivers.find((d) => d.id === vehicle.assignedDriverId)
        const route = routes.find((r) => r.code === vehicle.assignedRouteCode)
        const gps = gpsDevices.find((g) => g.vehicleId === vehicle.id)
        const trip =
          trips.find((t) => t.vehicleId === vehicle.id && t.status === 'In Progress') ??
          trips.find((t) => t.vehicleId === vehicle.id && t.status === 'Scheduled') ??
          trips.find((t) => t.vehicleId === vehicle.id)

        const isConnected = gps?.connectivity === 'Connected'
        const isOverspeed = isConnected && (gps?.currentSpeedKmh ?? 0) > (gps?.speedLimitKmh ?? vehicle.speedLimitKmh)
        const dynState = getDynamicState(vehicle)

        let statusLabel: DispatchRow['statusLabel'] = 'Available'
        let statusClass = 'text-[#64748b]'

        if (isOverspeed) {
          statusLabel = 'Overspeed'
          statusClass = 'text-[#dc2626]'
        } else if (dynState === 'Delayed') {
          statusLabel = 'Delayed'
          statusClass = 'text-[#ea580c]'
        } else if (dynState === 'Moving') {
          statusLabel = 'Moving'
          statusClass = 'text-[#2563eb]'
        } else if (dynState === 'Stopped') {
          statusLabel = 'Stopped'
          statusClass = 'text-[#16a34a]'
        } else if (vehicle.status.startsWith('Restricted')) {
          statusLabel = 'Restricted'
          statusClass = 'text-[#b45309]'
        } else if (vehicle.status === 'Under Maintenance' || vehicle.status === 'Out of Service') {
          statusLabel = 'Maintenance'
          statusClass = 'text-[#64748b]'
        } else if (!isConnected) {
          statusLabel = 'Offline'
          statusClass = 'text-[#64748b]'
        }

        const firstStopEta = route?.stops[0]?.etaMorning ?? '06:30'
        const lastStopEta = route?.stops[route.stops.length - 1]?.etaMorning ?? '07:20'

        return {
          vehicle,
          driver,
          route,
          gps,
          trip,
          isConnected,
          isOverspeed,
          departureTime: trip?.actualStart ?? trip?.scheduledDeparture ?? firstStopEta,
          arrivalTime: trip?.actualArrival ?? lastStopEta,
          statusLabel,
          statusClass,
        }
      })
      .sort((a, b) => rank(a.statusLabel) - rank(b.statusLabel))
  }, [filteredVehicles, drivers, routes, gpsDevices, trips, getDynamicState])

  const selectedVehicle = useMemo(() => {
    if (selectedVehicleId === 'NONE') return null
    return filteredVehicles.find((v) => v.id === selectedVehicleId) ?? null
  }, [filteredVehicles, selectedVehicleId])

  const selectedGps = selectedVehicle ? gpsDevices.find((g) => g.vehicleId === selectedVehicle.id) : undefined
  const selectedRow = selectedVehicle ? dispatchRows.find((r) => r.vehicle.id === selectedVehicle.id) : undefined

  const focusedRouteCodes = useMemo(() => {
    if (selectedRouteCodes.length > 0) return selectedRouteCodes
    if (selectedVehicle?.assignedRouteCode) return [selectedVehicle.assignedRouteCode]
    return []
  }, [selectedRouteCodes, selectedVehicle])

  const visibleRoutes = useMemo(() => {
    if (selectedRouteCodes.length > 0) {
      return routes.filter((r) => selectedRouteCodes.includes(r.code))
    }
    return availableRoutes
  }, [routes, selectedRouteCodes, availableRoutes])

  const roadPaths = useRoadSnappedPaths(visibleRoutes)

  const focusedRoute = useMemo(() => {
    if (selectedVehicle?.assignedRouteCode) {
      return routes.find((r) => r.code === selectedVehicle.assignedRouteCode) ?? visibleRoutes[0] ?? null
    }
    if (selectedRouteCodes.length > 0) {
      return routes.find((r) => r.code === selectedRouteCodes[0]) ?? visibleRoutes[0] ?? null
    }
    return visibleRoutes[0] ?? null
  }, [selectedVehicle, selectedRouteCodes, routes, visibleRoutes])

  const showStops = manualShowStops !== null ? manualShowStops : true

  const visibleStops = useMemo(() => {
    if (!showStops) return []
    const targetRoutes =
      focusedRouteCodes.length > 0
        ? routes.filter((r) => focusedRouteCodes.includes(r.code))
        : visibleRoutes
    const list: { routeCode: string; color: string; order: number; name: string; zone?: string; etaMorning: string; lat: number; lng: number; showLabel: boolean }[] = []
    targetRoutes.forEach((route, idx) => {
      const color = getRouteColor(route.code, idx)
      const isRouteFocused = focusedRouteCodes.length > 0
      route.stops.forEach((s) => {
        if (typeof s.lat !== 'number' || typeof s.lng !== 'number') return
        if (s.name === schoolName) return
        list.push({
          routeCode: route.code,
          color,
          order: s.order,
          name: s.name,
          zone: s.zone,
          etaMorning: s.etaMorning,
          lat: s.lat,
          lng: s.lng,
          showLabel: isRouteFocused,
        })
      })
    })
    return list
  }, [showStops, focusedRouteCodes, routes, visibleRoutes, schoolName])

  const vehicleTrips = useMemo(() => {
    if (!selectedVehicle) return []
    return trips.filter((t) => t.vehicleId === selectedVehicle.id)
  }, [trips, selectedVehicle])

  const effectiveTripId = useMemo(() => {
    if (vehicleTrips.some((t) => t.id === selectedTripId)) return selectedTripId
    return vehicleTrips[0]?.id ?? ''
  }, [vehicleTrips, selectedTripId])

  const playbackPoints = useMemo(() => {
    if (mode !== 'playback' || !selectedVehicle || !effectiveTripId) return []
    return locationEvents.filter((lp) => lp.vehicleId === selectedVehicle.id && lp.tripId === effectiveTripId)
  }, [mode, selectedVehicle, effectiveTripId, locationEvents])

  useEffect(() => {
    setPlaybackIndex(0)
    setPlaying(false)
  }, [effectiveTripId, selectedVehicle?.id, mode])

  useEffect(() => {
    setLiveStopIndex(0)
  }, [focusedRoute?.code])

  useEffect(() => {
    if (!playing || playbackPoints.length === 0) return
    const timer = window.setInterval(() => {
      setPlaybackIndex((idx) => Math.min(playbackPoints.length - 1, idx + 1))
    }, 1100)
    return () => window.clearInterval(timer)
  }, [playing, playbackPoints.length])

  useEffect(() => {
    if (playing && playbackPoints.length > 0 && playbackIndex >= playbackPoints.length - 1) {
      setPlaying(false)
    }
  }, [playing, playbackIndex, playbackPoints.length])

  const activePlaybackPoint = playbackPoints[playbackIndex]
  const focusedStops = focusedRoute?.stops ?? []
  const clampedLiveStopIndex = Math.min(Math.max(0, liveStopIndex), Math.max(0, focusedStops.length - 1))
  const highlightedStop = mode === 'live' ? focusedStops[clampedLiveStopIndex] : undefined

  const fitPoints = useMemo<google.maps.LatLngLiteral[]>(() => {
    const pts: google.maps.LatLngLiteral[] = [campusCenter]
    if (mode === 'playback' && playbackPoints.length > 0) {
      playbackPoints.forEach((p) => pts.push({ lat: p.lat, lng: p.lng }))
      return pts
    }
    filteredVehicles.forEach((v) => {
      const pos = getBusPosition(v)
      if (pos) pts.push(pos)
    })
    visibleRoutes.forEach((r) => {
      const pathPts = roadPaths[r.code] ?? getFallbackStopPath(r)
      pathPts.forEach((pt) => pts.push(pt))
    })
    return pts
  }, [campusCenter, mode, playbackPoints, filteredVehicles, getBusPosition, visibleRoutes, roadPaths])

  const selectedBusPos = selectedVehicle ? getBusPosition(selectedVehicle) : null

  const panTarget = useMemo(() => {
    if (!followSelected && panTrigger === 0) return null
    if (mode === 'playback' && activePlaybackPoint) {
      return { lat: activePlaybackPoint.lat, lng: activePlaybackPoint.lng }
    }
    if (mode === 'live' && highlightedStop && typeof highlightedStop.lat === 'number' && typeof highlightedStop.lng === 'number' && !selectedBusPos) {
      return { lat: highlightedStop.lat, lng: highlightedStop.lng }
    }
    return selectedBusPos
  }, [followSelected, panTrigger, mode, activePlaybackPoint, highlightedStop, selectedBusPos])

  const connectedCount = filteredVehicles.filter(
    (v) => gpsDevices.find((g) => g.vehicleId === v.id)?.connectivity === 'Connected',
  ).length
  const enRouteCount = filteredVehicles.filter((v) => v.status === 'On Trip').length
  const overspeedCount = filteredVehicles.filter((v) => {
    const g = gpsDevices.find((d) => d.vehicleId === v.id)
    return g?.connectivity === 'Connected' && (g.currentSpeedKmh ?? 0) > (g.speedLimitKmh ?? v.speedLimitKmh)
  }).length

  const unackSpeedAlert = selectedVehicle
    ? speedEvents.find((ev) => ev.vehicleId === selectedVehicle.id && !ev.acknowledged)
    : undefined

  const handleSelectVehicle = useCallback(
    (id: string) => {
      if (id !== 'NONE' && id === selectedVehicleId) {
        setOpenPopupVehicleId((prev) => (prev === id ? null : id))
        return
      }
      setSelectedVehicleId(id)
      setOpenPopupVehicleId(id !== 'NONE' ? id : null)
      setMode('live')
      setEtaTarget(null)
      setEtaResult(null)
      setRouteMenuOpen(false)
      if (id !== 'NONE') {
        setPanTrigger((c) => c + 1)
      } else {
        setFitTrigger((c) => c + 1)
      }
    },
    [selectedVehicleId],
  )

  const toggleRouteCode = useCallback((code: string) => {
    setSelectedRouteCodes((prev) => (prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]))
    setFitTrigger((c) => c + 1)
  }, [])

  const clearRoutes = useCallback(() => {
    setSelectedRouteCodes([])
    setRouteMenuOpen(false)
    setFitTrigger((c) => c + 1)
  }, [])

  const focusSingleRoute = useCallback((code: string) => {
    setSelectedRouteCodes((prev) => (prev.length === 1 && prev[0] === code ? [] : [code]))
    setFitTrigger((c) => c + 1)
  }, [])

  const handleComputeRoadEtaForVehicle = useCallback(
    (veh: Vehicle) => {
      const gps = gpsDevices.find((g) => g.vehicleId === veh.id)
      const pos = getBusPosition(veh)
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
    [gpsDevices, getBusPosition, routes, hasApiKey, quotaExceeded, schoolName, campusCenter],
  )

  const handleComputeRoadEta = () => {
    if (!selectedVehicle) {
      toast.error('Select a connected vehicle to calculate live road ETA to campus.')
      return
    }
    handleComputeRoadEtaForVehicle(selectedVehicle)
  }

  const clearEta = useCallback(() => setEtaResult(null), [])

  const resetAll = () => {
    setSelectedRouteCodes([])
    setSelectedVehicleId('NONE')
    setOpenPopupVehicleId(null)
    setSearchQuery('')
    setStatusFilter('All')
    setSourceFilter('All')
    setManualShowStops(null)
    setActiveBranch('All campuses')
    setMode('live')
    setEtaTarget(null)
    setEtaResult(null)
    setRouteMenuOpen(false)
    setShowOptionsPanel(false)
    setVectorZoom(1)
    setVectorPan({ x: 0, y: 0 })
    setFitTrigger((c) => c + 1)
  }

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

  const hasExtraFilters =
    Boolean(searchQuery) ||
    statusFilter !== 'All' ||
    sourceFilter !== 'All' ||
    activeBranch !== 'All campuses' ||
    manualShowStops !== null

  const routeButtonLabel = useMemo(() => {
    if (selectedRouteCodes.length === 0) return `All routes (${availableRoutes.length})`
    if (selectedRouteCodes.length === 1) {
      const r = routes.find((item) => item.code === selectedRouteCodes[0])
      return r ? `${r.code} · ${r.name}` : selectedRouteCodes[0]
    }
    return `${selectedRouteCodes.length} routes (${selectedRouteCodes.join(', ')})`
  }, [selectedRouteCodes, availableRoutes.length, routes])

  const sliderMax =
    mode === 'playback'
      ? Math.max(0, playbackPoints.length - 1)
      : Math.max(0, focusedStops.length - 1)
  const sliderValue = mode === 'playback' ? playbackIndex : clampedLiveStopIndex
  const sliderPct = sliderMax > 0 ? Math.round((sliderValue / sliderMax) * 100) : 0

  const timelineDeparture =
    mode === 'playback'
      ? playbackPoints[0]?.time ?? selectedRow?.departureTime ?? '06:15'
      : selectedRow?.departureTime ?? focusedStops[0]?.etaMorning ?? '06:15'

  const timelineArrivalOrEta =
    etaResult && selectedVehicle && etaResult.vehicleId === selectedVehicle.id
      ? `${etaResult.durationText} (${etaResult.distanceText})`
      : mode === 'playback'
        ? activePlaybackPoint?.time ?? playbackPoints[playbackPoints.length - 1]?.time ?? '07:20'
        : highlightedStop?.etaMorning ?? selectedRow?.arrivalTime ?? focusedStops[focusedStops.length - 1]?.etaMorning ?? '07:20'

  const timelineSpeedOrDistance =
    mode === 'playback' && activePlaybackPoint
      ? `${activePlaybackPoint.speedKmh} km/h`
      : selectedGps?.connectivity === 'Connected'
        ? `${selectedGps.currentSpeedKmh ?? 0} km/h`
        : focusedRoute
          ? `${focusedRoute.distanceKm.toFixed(1)} km`
          : `${visibleRoutes.reduce((acc, r) => acc + r.distanceKm, 0).toFixed(1)} km`

  const timelineStopSummary =
    mode === 'playback'
      ? activePlaybackPoint?.stopName ?? activePlaybackPoint?.eventNote ?? `${playbackPoints.length} pings`
      : highlightedStop
        ? `${highlightedStop.order}/${focusedStops.length} · ${highlightedStop.name}`
        : `${visibleRoutes.length} active routes`

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#eaeff4]">
      {/* Slim Dark Navy Transportation Portal Header */}
      <header className="flex h-9 shrink-0 items-center justify-between gap-3 bg-[#15375c] px-3.5 text-white shadow-xs">
        <div className="flex min-w-0 items-center gap-2">
          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-[#facc15] text-[#15375c]">
            <Bus className="h-3.5 w-3.5 stroke-[2.3]" />
          </span>
          <div className="flex min-w-0 items-center gap-2">
            <span className="truncate font-display text-[11.5px] font-bold tracking-wide uppercase">
              School Transportation Portal
            </span>
            <span className="hidden h-3 w-px bg-white/25 sm:inline-block" />
            <span className="hidden truncate text-[12.5px] font-medium text-[#b9d0e8] sm:inline">
              {schoolName}
            </span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => setAutoLive((prev) => !prev)}
            className={cn(
              'inline-flex h-6.5 items-center gap-1.5 rounded border px-2 text-[11.5px] font-semibold whitespace-nowrap transition cursor-pointer',
              autoLive
                ? 'border-[#3b82f6]/50 bg-[#1e4a7a] text-white hover:bg-[#25578d]'
                : 'border-white/20 bg-white/10 text-[#cbd5e1] hover:bg-white/15',
            )}
            title="Live GPS telemetry feed (real updates only)"
          >
            <span className={cn('h-1.5 w-1.5 rounded-full', autoLive ? 'bg-[#4ade80]' : 'bg-[#94a3b8]')} />
            <span className="font-mono tabular-nums">{connectedCount} Live</span>
            <span className="hidden text-[#93c5fd] md:inline">· {autoLive ? 'Feed On' : 'Paused'}</span>
          </button>

          {overspeedCount > 0 && (
            <button
              type="button"
              onClick={() => {
                setStatusFilter((prev) => (prev === 'Overspeed' ? 'All' : 'Overspeed'))
                setFitTrigger((c) => c + 1)
              }}
              className={cn(
                'inline-flex h-6.5 items-center gap-1 rounded px-2 text-[11.5px] font-semibold whitespace-nowrap transition cursor-pointer',
                statusFilter === 'Overspeed'
                  ? 'bg-[#ef4444] text-white'
                  : 'bg-[#dc2626]/90 text-white hover:bg-[#ef4444]',
              )}
              title="Filter overspeeding buses"
            >
              <AlertTriangle className="h-3 w-3 shrink-0" />
              <span className="font-mono tabular-nums">{overspeedCount} Overspeed</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenGpsLogs}
            className="hidden h-7.5 items-center gap-1 rounded border border-white/20 bg-white/10 px-2 text-[12px] font-semibold text-white whitespace-nowrap hover:bg-white/18 sm:inline-flex cursor-pointer"
          >
            <ShieldAlert className="h-3 w-3 shrink-0 text-[#facc15]" />
            <span>GPS Logs</span>
          </button>

          <span className="hidden h-6 w-6 items-center justify-center rounded-full bg-[#244e7d] text-[11.5px] font-bold text-white xl:inline-flex">
            {actorName.slice(0, 2).toUpperCase()}
          </span>
        </div>
      </header>

      {/* Balanced Full-Fit Split — Larger Map Area (~65% width & maximized height) + Zero Outer Scroll */}
      <div className="grid min-h-0 flex-1 grid-cols-1 grid-rows-[minmax(0,1.2fr)_minmax(0,1fr)] gap-2 overflow-hidden p-2 lg:grid-cols-[minmax(0,1.72fr)_minmax(340px,1fr)] lg:grid-rows-1 xl:grid-cols-[minmax(0,1.95fr)_minmax(365px,1fr)]">
        {/* LEFT COLUMN: Expansive Route Map + Slim Bottom Route Timeline */}
        <section className="flex min-h-0 flex-col gap-2 overflow-hidden">
          {/* Full-Height Route Map Card */}
          <div className="relative min-h-0 flex-1 overflow-hidden rounded-xl border border-[#d5dfe8] bg-[#e8eef3] shadow-xs">
            {hasApiKey && !quotaExceeded ? (
              <GoogleMap
                mapId="DEMO_MAP_ID"
                defaultCenter={campusCenter}
                defaultZoom={12}
                gestureHandling="greedy"
                mapTypeId={mapTypeId}
                disableDefaultUI
                zoomControl={false}
                fullscreenControl={false}
                internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                style={{ width: '100%', height: '100%' }}
              >
                <LiveMapController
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

                <AdvancedMarker position={campusCenter} title={`${schoolName} Campus`}>
                  <div className="flex items-center gap-1 rounded-full border-2 border-white bg-[#15375c] px-2.5 py-0.5 text-[12px] font-bold text-white shadow-lg">
                    <School className="h-3.5 w-3.5 text-[#facc15]" /> {schoolName}
                  </div>
                </AdvancedMarker>

                {visibleStops.map((stop) => {
                  const isHighlighted = highlightedStop?.name === stop.name
                  const showText = stop.showLabel || isHighlighted
                  return (
                    <AdvancedMarker
                      key={`${stop.routeCode}-${stop.order}-${stop.name}`}
                      position={{ lat: stop.lat, lng: stop.lng }}
                      title={`${stop.routeCode} · Stop ${stop.order}: ${stop.name} (${stop.etaMorning})`}
                      zIndex={isHighlighted ? 55 : stop.showLabel ? 30 : 18}
                      onClick={() => focusSingleRoute(stop.routeCode)}
                    >
                      {showText ? (
                        <div
                          style={{
                            borderColor: isHighlighted ? '#ffffff' : stop.color,
                            backgroundColor: isHighlighted ? stop.color : 'rgba(255,255,255,0.96)',
                            color: isHighlighted ? '#ffffff' : '#15375c',
                          }}
                          className="flex cursor-pointer items-center gap-1 rounded-full border px-2 py-0.5 text-[11.5px] font-semibold shadow-sm"
                        >
                          <span
                            style={{
                              backgroundColor: isHighlighted ? '#ffffff' : stop.color,
                              color: isHighlighted ? stop.color : '#ffffff',
                            }}
                            className="grid h-3.5 w-3.5 place-items-center rounded-full text-[11px] font-bold"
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
                  )
                })}

                {mode === 'playback' && activePlaybackPoint && (
                  <AdvancedMarker
                    position={{ lat: activePlaybackPoint.lat, lng: activePlaybackPoint.lng }}
                    title={`${activePlaybackPoint.time} EAT · ${activePlaybackPoint.speedKmh} km/h`}
                    zIndex={70}
                  >
                    <Pin background="#ea580c" borderColor="#9a3412" glyphColor="#ffffff" scale={1.15} />
                  </AdvancedMarker>
                )}

                {mode === 'live' &&
                  filteredVehicles.map((v) => {
                    const pos = getBusPosition(v)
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
                      <DispatchBusMarker
                        key={v.id}
                        vehicle={v}
                        gps={gps}
                        driver={drv}
                        route={route}
                        dynamicState={dynState}
                        position={pos}
                        isSelected={selectedVehicle?.id === v.id}
                        popupOpen={openPopupVehicleId === v.id}
                        zoomTier={getZoomTierFromGoogleZoom(mapZoom)}
                        onBoardCount={onboard.onBoard}
                        assignedCount={onboard.assignedTotal}
                        etaInfo={etaInfo}
                        onSelect={handleSelectVehicle}
                        onClosePopup={() => setOpenPopupVehicleId(null)}
                        onOpenProfile={onOpenBusProfile}
                        onComputeRoadEta={() => handleComputeRoadEtaForVehicle(v)}
                      />
                    )
                  })}
              </GoogleMap>
            ) : (
              <>
                <VectorFleetMap
                  schoolName={schoolName}
                  campusCenter={campusCenter}
                  routes={visibleRoutes}
                  showRoutes={showRoutes}
                  showStops={showStops}
                  focusedRouteCodes={focusedRouteCodes}
                  highlightedStopName={highlightedStop?.name ?? null}
                  vehicles={filteredVehicles}
                  gpsDevices={gpsDevices}
                  getBusPosition={getBusPosition}
                  getDynamicState={getDynamicState}
                  selectedVehicleId={selectedVehicleId}
                  onSelectVehicle={handleSelectVehicle}
                  mode={mode}
                  playbackPoints={playbackPoints}
                  activePlaybackPoint={activePlaybackPoint}
                  zoomScale={vectorZoom}
                  panOffset={vectorPan}
                  onPanOffsetChange={setVectorPan}
                  mapTypeId={mapTypeId}
                />
                {mode === 'live' && openPopupVehicleId && (() => {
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
                        onOpenProfile={onOpenBusProfile}
                        onComputeRoadEta={() => handleComputeRoadEtaForVehicle(v)}
                      />
                    </div>
                  )
                })()}
              </>
            )}

            {/* Floating Top Overlay Bar inside Map (Saves 44px Header Height!) */}
            <div className="pointer-events-none absolute top-2.5 right-2.5 left-13 z-10 flex flex-wrap items-center justify-between gap-2">
              <div className="pointer-events-auto flex items-center gap-1.5 rounded-lg border border-[#d5dfe8] bg-white/95 px-2.5 py-1 shadow-md backdrop-blur-sm">
                <span className="font-display text-[11px] font-bold tracking-wide text-[#15375c] uppercase">
                  Route Map
                </span>
                <span className="rounded bg-[#eef4fa] px-1.5 py-0.5 font-mono text-[11.5px] font-semibold text-[#1e4a7a] tabular-nums">
                  {enRouteCount} en route
                </span>
              </div>

              <div className="pointer-events-auto flex items-center gap-1.5">
                <div className="relative" ref={routeMenuRef}>
                  <button
                    type="button"
                    onClick={() => {
                      setRouteMenuOpen((o) => !o)
                      setShowOptionsPanel(false)
                    }}
                    aria-label="Select route or routes"
                    className={cn(
                      'flex h-8 w-[180px] items-center justify-between gap-1.5 rounded-lg border px-2.5 text-[12px] font-semibold shadow-md backdrop-blur-sm transition sm:w-[215px] cursor-pointer',
                      selectedRouteCodes.length > 0
                        ? 'border-[#2563eb] bg-[#eff6ff]/95 text-[#1e40af]'
                        : 'border-[#d5dfe8] bg-white/95 text-[#15375c] hover:border-[#93c5fd]',
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-1.5">
                      <Route className="h-3.5 w-3.5 shrink-0 text-[#2563eb]" />
                      <span className="truncate">{routeButtonLabel}</span>
                    </span>
                    <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#64748b]" />
                  </button>

                  {routeMenuOpen && (
                    <div className="absolute top-9 right-0 z-30 w-[265px] rounded-xl border border-[#d5dfe8] bg-white p-2 shadow-xl">
                      <div className="mb-1.5 flex items-center justify-between px-1">
                        <span className="text-[12px] font-bold text-[#15375c]">Select route(s)</span>
                        {selectedRouteCodes.length > 0 && (
                          <button
                            type="button"
                            onClick={clearRoutes}
                            className="text-[11.5px] font-semibold text-[#2563eb] hover:underline cursor-pointer"
                          >
                            Show all routes
                          </button>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={clearRoutes}
                        className={cn(
                          'mb-1 flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-[12px] transition cursor-pointer',
                          selectedRouteCodes.length === 0
                            ? 'bg-[#eff6ff] font-semibold text-[#1e40af]'
                            : 'text-[#475569] hover:bg-[#f8fafc]',
                        )}
                      >
                        <span>All routes ({availableRoutes.length})</span>
                        {selectedRouteCodes.length === 0 && <Check className="h-3.5 w-3.5 text-[#2563eb]" />}
                      </button>

                      <div className="max-h-[210px] space-y-0.5 overflow-y-auto border-t border-[#eef2f6] pt-1">
                        {availableRoutes.length === 0 ? (
                          <p className="px-2 py-3 text-center text-[12px] text-[#64748b]">
                            No routes configured for this campus.
                          </p>
                        ) : (
                          availableRoutes.map((r, idx) => {
                            const checked = selectedRouteCodes.includes(r.code)
                            const color = getRouteColor(r.code, idx)
                            const busCount = vehicles.filter(
                              (v) => v.assignedRouteCode === r.code && (!parentAllowedVehicleIds || parentAllowedVehicleIds.has(v.id)),
                            ).length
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
                                <span className="shrink-0 font-mono text-[11.5px] text-[#64748b] tabular-nums">{busCount} bus</span>
                              </button>
                            )
                          })
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {(selectedRouteCodes.length > 0 || selectedVehicleId !== 'NONE' || hasExtraFilters) && (
                  <button
                    type="button"
                    onClick={resetAll}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#d5dfe8] bg-white/95 px-2 text-[12px] font-semibold text-[#475569] shadow-md hover:bg-[#f8fafc] whitespace-nowrap cursor-pointer"
                    title="Reset all filters"
                  >
                    <X className="h-3 w-3" />
                    <span className="hidden sm:inline">Reset</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setFitTrigger((c) => c + 1)
                    toast.success('GPS feed synced from active trackers.')
                  }}
                  className="grid h-8 w-8 place-items-center rounded-lg border border-[#d5dfe8] bg-white/95 text-[#15375c] shadow-md backdrop-blur-sm hover:bg-[#f1f5f9] cursor-pointer"
                  aria-label="Sync GPS feed"
                  title="Sync live GPS telemetry & refit map"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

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
                aria-label="Map layers and tracking settings"
                title="Map layers & settings"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Interactive Route Color & 4-State Bus Legend Bar (Bottom-Left inside Map) */}
            {(visibleRoutes.length > 0 || filteredVehicles.length > 0) && (
              <div className="pointer-events-auto absolute bottom-2.5 left-2.5 z-10 flex max-w-[calc(100%-24px)] flex-wrap items-center gap-1 rounded-lg border border-[#d5dfe8] bg-white/94 p-1 shadow-md backdrop-blur-sm">
                {visibleRoutes.map((r, idx) => {
                  const color = getRouteColor(r.code, idx)
                  const isFocused = focusedRouteCodes.length === 0 || focusedRouteCodes.includes(r.code)
                  const isSingle = selectedRouteCodes.length === 1 && selectedRouteCodes[0] === r.code
                  return (
                    <button
                      key={r.code}
                      type="button"
                      onClick={() => focusSingleRoute(r.code)}
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[12px] font-bold transition whitespace-nowrap cursor-pointer',
                        isSingle
                          ? 'text-white shadow-xs'
                          : isFocused
                            ? 'bg-[#f8fafc] text-[#15375c] hover:bg-[#eff6ff]'
                            : 'bg-transparent text-[#64748b] opacity-65 hover:opacity-100',
                      )}
                      style={isSingle ? { backgroundColor: color } : undefined}
                      title={`Click to ${isSingle ? 'show all routes' : `focus ${r.code} · ${r.name}`}`}
                    >
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/60"
                        style={{ backgroundColor: isSingle ? '#ffffff' : color }}
                      />
                      <span className="font-mono">{r.code}</span>
                      <span className="hidden font-medium xl:inline">{r.name}</span>
                    </button>
                  )
                })}
                <div className="hidden items-center gap-1 border-l border-[#e2e8f0] pl-1.5 sm:flex">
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
                      title={`Filter ${st} buses`}
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: statusFilter === st ? '#ffffff' : BUS_STATE_THEME[st].primary }}
                      />
                      {st}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Map Layers & Options Popover */}
            {showOptionsPanel && (
              <div className="absolute top-2.5 left-12 z-20 w-[min(285px,calc(100%-64px))] rounded-xl border border-[#d5dfe8] bg-white/98 p-3 shadow-xl backdrop-blur-md">
                <div className="mb-2 flex items-center justify-between">
                  <strong className="text-[14.5px] font-bold text-[#15375c]">Map &amp; Tracking Controls</strong>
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

                  <div className="space-y-1">
                    <label className="block text-[11.5px] font-semibold text-[#64748b] uppercase">GPS Source Filter</label>
                    <Select value={sourceFilter} onValueChange={(v) => setSourceFilter((v ?? 'All') as SourceFilterChoice)}>
                      <SelectTrigger className="h-8 w-full text-[12px]" aria-label="GPS source">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="All">All GPS sources</SelectItem>
                        <SelectItem value="Dedicated GPS tracker">Dedicated GPS Tracker</SelectItem>
                        <SelectItem value="Driver mobile app">Driver Mobile App</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex items-center justify-between border-t border-[#eef2f6] pt-2">
                    <span className="font-medium text-[#334155]">Live telemetry feed</span>
                    <Switch checked={autoLive} onCheckedChange={setAutoLive} aria-label="Toggle live GPS telemetry feed" />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Slim Bottom Route Timeline & Telemetry Bar (~78px height so map gets max vertical room) */}
          <div className="shrink-0 rounded-xl border border-[#d5dfe8] bg-white px-3.5 py-2 shadow-xs">
            <div className="flex items-center gap-3">
              <div className="flex min-w-0 shrink-0 items-center gap-1.5">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: focusedRoute ? getRouteColor(focusedRoute.code) : '#2563eb' }}
                />
                <h3 className="font-display text-[14px] font-bold tracking-wide text-[#15375c] uppercase">
                  {focusedRoute ? `Route ${focusedRoute.code}` : 'Fleet Overview'}
                </h3>
                {focusedRoute && (
                  <span className="hidden max-w-[140px] truncate text-[12.5px] font-medium text-[#64748b] xl:inline">
                    · {focusedRoute.name}
                  </span>
                )}
              </div>

              <div className="relative flex min-w-[80px] flex-1 items-center">
                <input
                  type="range"
                  aria-label={mode === 'playback' ? 'Trip playback scrubber' : 'Route stops scrubber'}
                  min={0}
                  max={sliderMax}
                  value={sliderValue}
                  disabled={sliderMax === 0}
                  onChange={(e) => {
                    const nextVal = Number(e.target.value)
                    if (mode === 'playback') {
                      setPlaying(false)
                      setPlaybackIndex(nextVal)
                    } else {
                      setLiveStopIndex(nextVal)
                      const targetStop = focusedStops[nextVal]
                      if (targetStop && typeof targetStop.lat === 'number' && typeof targetStop.lng === 'number') {
                        setPanTrigger((c) => c + 1)
                      }
                    }
                  }}
                  style={{
                    background: `linear-gradient(to right, ${mode === 'playback' ? '#ea580c' : '#2563eb'} ${sliderPct}%, #dbe4ee ${sliderPct}%)`,
                  }}
                  className="h-1.5 w-full cursor-pointer appearance-none rounded-full accent-[#2563eb] disabled:cursor-not-allowed disabled:opacity-50"
                />
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                {selectedVehicle && selectedBusPos && selectedGps?.connectivity === 'Connected' && (
                  <button
                    type="button"
                    onClick={handleComputeRoadEta}
                    className="hidden h-7.5 items-center gap-1 rounded-md border border-[#d5dfe8] bg-[#f8fafc] px-2 text-[12px] font-semibold text-[#15375c] whitespace-nowrap hover:bg-[#eff6ff] sm:inline-flex cursor-pointer"
                  >
                    <Navigation className="h-3 w-3 text-[#2563eb]" /> ETA
                  </button>
                )}

                {selectedVehicle && (
                  <div className="flex items-center rounded-md border border-[#d5dfe8] bg-[#f8fafc] p-0.5 text-[11.5px]">
                    <button
                      type="button"
                      onClick={() => setMode('live')}
                      className={cn(
                        'rounded px-1.5 py-0.5 font-semibold whitespace-nowrap cursor-pointer',
                        mode === 'live' ? 'bg-[#15375c] text-white' : 'text-[#64748b]',
                      )}
                    >
                      Stops
                    </button>
                    <button
                      type="button"
                      onClick={() => setMode('playback')}
                      className={cn(
                        'inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-semibold whitespace-nowrap cursor-pointer',
                        mode === 'playback' ? 'bg-[#ea580c] text-white' : 'text-[#64748b]',
                      )}
                    >
                      <History className="h-2.5 w-2.5" /> Replay
                    </button>
                  </div>
                )}

                {mode === 'playback' && vehicleTrips.length > 0 && (
                  <Select value={effectiveTripId} onValueChange={(v) => v && setSelectedTripId(v)}>
                    <SelectTrigger className="h-8 w-[125px] text-[11.5px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {vehicleTrips.map((t) => (
                        <SelectItem key={t.id} value={t.id}>
                          {t.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}

                {mode === 'playback' ? (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setPlaying((p) => !p)}
                      disabled={playbackPoints.length === 0}
                      className="grid h-7 w-7 place-items-center rounded-full bg-[#2563eb] text-white shadow-xs transition hover:bg-[#1d4ed8] disabled:opacity-50 cursor-pointer"
                      aria-label={playing ? 'Pause trip playback' : 'Play trip playback'}
                    >
                      {playing ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3 translate-x-[1px]" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPlaying(false)
                        setPlaybackIndex(0)
                      }}
                      className="grid h-7 w-7 place-items-center rounded-full border border-[#d5dfe8] bg-[#f8fafc] text-[#475569] hover:bg-[#eef2f6] cursor-pointer"
                      aria-label="Restart playback"
                    >
                      <RotateCcw className="h-3 w-3" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={handleFitMap}
                    className="grid h-7 w-7 place-items-center rounded-full bg-[#2563eb] font-display text-[12.5px] font-bold text-white shadow-xs transition hover:bg-[#1d4ed8] cursor-pointer"
                    aria-label="Recenter map North & fit routes"
                    title="North / Fit all visible routes"
                  >
                    N
                  </button>
                )}
              </div>
            </div>

            {/* Compact 4-Column Inline Telemetry Row */}
            <div className="mt-1.5 grid grid-cols-4 gap-2 border-t border-[#eef2f6] pt-1.5 text-[12.5px]">
              <div className="flex min-w-0 items-baseline gap-1.5">
                <span className="shrink-0 text-[#64748b]">Dep:</span>
                <span className="truncate font-mono font-bold text-[#15375c] tabular-nums">{timelineDeparture}</span>
              </div>
              <div className="flex min-w-0 items-baseline gap-1.5">
                <span className="shrink-0 text-[#64748b]">
                  {etaResult && selectedVehicle && etaResult.vehicleId === selectedVehicle.id ? 'ETA:' : 'Arr:'}
                </span>
                <span className="truncate font-mono font-bold text-[#15375c] tabular-nums">{timelineArrivalOrEta}</span>
              </div>
              <div className="flex min-w-0 items-baseline gap-1.5">
                <span className="shrink-0 text-[#64748b]">
                  {selectedGps?.connectivity === 'Connected' || mode === 'playback' ? 'Speed:' : 'Dist:'}
                </span>
                <span
                  className={cn(
                    'truncate font-mono font-bold tabular-nums',
                    selectedRow?.isOverspeed ? 'text-[#dc2626]' : 'text-[#15375c]',
                  )}
                >
                  {timelineSpeedOrDistance}
                </span>
              </div>
              <div className="flex min-w-0 items-baseline gap-1.5">
                <span className="shrink-0 text-[#64748b]">Stop:</span>
                <span className="truncate font-bold text-[#15375c]">{timelineStopSummary}</span>
              </div>
            </div>
          </div>
        </section>

        {/* RIGHT COLUMN: Dispatch Schedule + Management Filters + Scrollable Table */}
        <section className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-[#d5dfe8] bg-white shadow-xs">
          {/* Compact Header */}
          <div className="flex h-9.5 shrink-0 items-center justify-between gap-2 border-b border-[#e5ecf2] px-3">
            <h2 className="truncate font-display text-[14px] font-bold tracking-wide text-[#15375c] uppercase">
              Dispatch Schedule - Dec 12, 2026
            </h2>
            <span className="shrink-0 rounded bg-[#eef4fa] px-1.5 py-0.5 font-mono text-[12px] font-bold text-[#1e4a7a] tabular-nums">
              {dispatchRows.length} {dispatchRows.length === 1 ? 'bus' : 'buses'}
            </span>
          </div>

          {/* Management & Tracking Filters Bar */}
          <div className="shrink-0 space-y-1.5 border-b border-[#e5ecf2] bg-[#f8fafc] px-3 py-2">
            <div className="grid grid-cols-12 gap-1.5">
              {activeRole !== 'Parent' ? (
                <div className="col-span-5">
                  <Select value={activeBranch} onValueChange={(v) => setActiveBranch(v ?? 'All campuses')}>
                    <SelectTrigger className="h-8 w-full border-[#d5dfe8] bg-white text-[12px] font-medium text-[#15375c]" aria-label="Filter by campus">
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
                </div>
              ) : (
                <div className="col-span-5 flex items-center rounded-md border border-[#d5dfe8] bg-white px-2 text-[12px] font-semibold text-[#15375c]">
                  Parent View
                </div>
              )}

              <div className="col-span-5">
                <Select value={statusFilter} onValueChange={(v) => setStatusFilter((v ?? 'All') as StatusFilterChoice)}>
                  <SelectTrigger className="h-8 w-full border-[#d5dfe8] bg-white text-[12px] font-medium text-[#15375c]" aria-label="Filter by dispatch status">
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
              </div>

              <div className="col-span-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowOptionsPanel((p) => !p)}
                  className={cn(
                    'grid h-7.5 w-full place-items-center rounded-md border transition cursor-pointer',
                    showOptionsPanel || sourceFilter !== 'All'
                      ? 'border-[#2563eb] bg-[#eff6ff] text-[#2563eb]'
                      : 'border-[#d5dfe8] bg-white text-[#475569] hover:bg-[#f1f5f9]',
                  )}
                  aria-label="More GPS & map settings"
                  title="GPS source & map layer settings"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-2 left-2.5 h-3.5 w-3.5 text-[#64748b]" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search bus, plate, driver, route or stop..."
                  className="h-8 border-[#d5dfe8] bg-white pl-8 text-[12.5px] text-[#15375c] placeholder:text-[#94a3b8]"
                />
              </div>
              {hasExtraFilters && (
                <button
                  type="button"
                  onClick={resetAll}
                  className="h-7.5 shrink-0 rounded-md border border-[#d5dfe8] bg-white px-2 text-[12px] font-semibold text-[#475569] hover:bg-[#f1f5f9] whitespace-nowrap cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {/* Independently Scrollable Dispatch Schedule Table */}
          <div className="min-h-0 flex-1 overflow-y-auto">
            {dispatchRows.length === 0 ? (
              <div className="flex h-full min-h-[160px] flex-col items-center justify-center gap-2 p-6 text-center">
                <Bus className="h-7 w-7 text-[#94a3b8]" />
                <strong className="text-[14px] text-[#15375c]">No buses match your current filters</strong>
                <p className="max-w-xs text-[12.5px] text-[#64748b]">
                  {vehicles.length === 0
                    ? `Add fleet vehicles and routes for ${schoolName} to begin live GPS tracking.`
                    : 'Try clearing the campus, status, route, or search filters.'}
                </p>
                {hasExtraFilters && (
                  <Button size="sm" variant="outline" className="mt-1 h-7 text-[12px]" onClick={resetAll}>
                    Reset Filters
                  </Button>
                )}
              </div>
            ) : (
              <table className="w-full border-collapse text-left">
                <thead className="sticky top-0 z-10 border-b border-[#e2e8f0] bg-[#f4f7fa] text-[11.5px] font-bold tracking-wider text-[#475569] uppercase">
                  <tr>
                    <th className="px-3 py-2">Bus</th>
                    <th className="px-2 py-2">Driver</th>
                    <th className="px-2 py-2">Route</th>
                    <th className="px-2 py-2">Dep</th>
                    <th className="px-3 py-2 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#edf2f7] text-[13px]">
                  {dispatchRows.map((row) => {
                    const isSelected = selectedVehicle?.id === row.vehicle.id
                    const routeColor = row.vehicle.assignedRouteCode
                      ? getRouteColor(row.vehicle.assignedRouteCode)
                      : '#64748b'
                    return (
                      <tr
                        key={row.vehicle.id}
                        onClick={() => handleSelectVehicle(row.vehicle.id)}
                        className={cn(
                          'cursor-pointer transition-colors',
                          isSelected
                            ? 'bg-[#e8f1ff] shadow-[inset_3px_0_0_#2563eb]'
                            : 'hover:bg-[#f4f8fc]',
                        )}
                      >
                        <td className="px-3 py-2 align-middle whitespace-nowrap">
                          <div className="font-semibold text-[#15375c]">{row.vehicle.fleetNumber}</div>
                          <div className="font-mono text-[11.5px] text-[#64748b]">{row.vehicle.registrationNumber}</div>
                        </td>
                        <td className="px-2 py-2 align-middle">
                          <div className="max-w-[110px] truncate font-medium text-[#1e293b]">
                            {row.driver?.fullName ?? 'Unassigned'}
                          </div>
                          <div className="flex items-center gap-1 text-[11.5px] text-[#64748b]">
                            {row.isConnected ? (
                              <>
                                <Wifi className="h-2.5 w-2.5 text-[#15803d]" />
                                <span className="font-mono tabular-nums">{row.gps?.currentSpeedKmh ?? 0} km/h</span>
                              </>
                            ) : (
                              <span>{row.gps?.connectivity ?? 'Offline'}</span>
                            )}
                          </div>
                        </td>
                        <td className="px-2 py-2 align-middle whitespace-nowrap">
                          <span
                            className="inline-flex items-center gap-1 rounded bg-[#eef4fa] px-1.5 py-0.5 font-mono text-[11.5px] font-bold text-[#15375c]"
                          >
                            <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: routeColor }} />
                            {row.vehicle.assignedRouteCode ?? '—'}
                          </span>
                        </td>
                        <td className="px-2 py-2 align-middle font-mono text-[12.5px] font-medium text-[#334155] tabular-nums whitespace-nowrap">
                          {row.departureTime}
                        </td>
                        <td className="px-3 py-2 text-right align-middle whitespace-nowrap">
                          <span className={cn('font-semibold', row.statusClass)}>
                            {row.statusLabel}
                          </span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )}
          </div>

          {/* Compact Selected Bus Action Footer */}
          <div className="shrink-0 border-t border-[#e5ecf2] bg-[#f8fafc] px-3 py-2">
            {selectedVehicle ? (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-[12px]">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span className="font-bold text-[#15375c]">{selectedVehicle.registrationNumber}</span>
                    <span className="text-[#64748b]">·</span>
                    <span className="truncate text-[#475569]">
                      {selectedGps?.currentStopName ?? 'No live GPS stop'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSelectVehicle('NONE')}
                    className="shrink-0 text-[12px] font-semibold text-[#2563eb] hover:underline cursor-pointer"
                  >
                    Clear
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {selectedBusPos && selectedGps?.connectivity === 'Connected' && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7.5 border-[#d5dfe8] bg-white px-2 text-[11.5px] text-[#15375c]"
                      onClick={handleComputeRoadEta}
                    >
                      <Navigation className="mr-1 h-3 w-3 text-[#2563eb]" /> Road ETA
                    </Button>
                  )}

                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7.5 border-[#d5dfe8] bg-white px-2 text-[11.5px] text-[#15375c]"
                    onClick={() => setMode((m) => (m === 'live' ? 'playback' : 'live'))}
                  >
                    <History className="mr-1 h-3 w-3" /> {mode === 'playback' ? 'Live' : 'Playback'}
                  </Button>

                  {unackSpeedAlert && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7.5 border-[#fca5a5] bg-[#fef2f2] px-2 text-[11.5px] text-[#b91c1c]"
                      onClick={() => {
                        acknowledgeSpeedEvent(unackSpeedAlert.id)
                        toast.success('Overspeed alert acknowledged.')
                      }}
                    >
                      <CheckCircle2 className="mr-1 h-3 w-3" /> Ack
                    </Button>
                  )}

                  <Button
                    size="sm"
                    className="ml-auto h-7.5 bg-[#15375c] px-2.5 text-[11.5px] font-semibold text-white hover:bg-[#1e4a7a]"
                    onClick={() => onOpenBusProfile(selectedVehicle.id)}
                  >
                    <Eye className="mr-1 h-3 w-3" /> Profile
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2 text-[12px]">
                <div className="flex items-center gap-2 text-[#475569]">
                  <span className="inline-flex items-center gap-1 font-medium">
                    <Gauge className="h-3.5 w-3.5 text-[#2563eb]" />
                    <span className="font-mono tabular-nums">{connectedCount}</span> GPS online
                  </span>
                  <span>·</span>
                  <span>
                    <strong className="font-mono text-[#15803d] tabular-nums">{enRouteCount}</strong> en route
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onOpenGpsLogs}
                  className="font-semibold text-[#2563eb] hover:underline whitespace-nowrap cursor-pointer"
                >
                  GPS &amp; Speed Logs →
                </button>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}
