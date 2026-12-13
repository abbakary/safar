'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AdvancedMarker,
  Map as GoogleMap,
  Pin,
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
  Maximize2,
  MapPin,
  Navigation,
  Pause,
  Play,
  Radio,
  RefreshCw,
  RotateCcw,
  Route,
  School,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { useGoogleMapsConfig } from '@/components/school-ops/google-maps-provider'
import { useSchoolOps } from '@/lib/school-ops/store'
import type { GpsDevice, LocationPoint, TransportRoute, Vehicle } from '@/lib/school-ops/types'
import { cn } from '@/lib/utils'

interface LiveTrackingPageProps {
  onOpenBusProfile: (vehicleId: string) => void
  onOpenGpsLogs: () => void
}

const SCHOOL_CAMPUS: google.maps.LatLngLiteral = { lat: -6.759, lng: 39.258 }

type MapTypeChoice = 'roadmap' | 'satellite' | 'hybrid'
type ComputeRoutesPromise = ReturnType<typeof google.maps.routes.Route.computeRoutes>

interface LiveRouteInfo {
  vehicleId: string
  distanceText: string
  durationText: string
}

function LiveMapController({
  routes,
  showRoutes,
  focusedRouteCodes,
  playbackPoints,
  fitPoints,
  fitTrigger,
  panTarget,
  panTrigger,
  etaTarget,
  onEtaResult,
  onEtaClear,
}: {
  routes: TransportRoute[]
  showRoutes: boolean
  focusedRouteCodes: string[]
  playbackPoints: LocationPoint[]
  fitPoints: google.maps.LatLngLiteral[]
  fitTrigger: number
  panTarget: google.maps.LatLngLiteral | null
  panTrigger: number
  etaTarget: { vehicleId: string; originLat: number; originLng: number; destLat: number; destLng: number; seq: number } | null
  onEtaResult: (info: LiveRouteInfo) => void
  onEtaClear: () => void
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
    staticLinesRef.current.forEach((p) => p.setMap(null))
    staticLinesRef.current = []

    if (!map || typeof google === 'undefined' || !google.maps?.Polyline) return

    const created: google.maps.Polyline[] = []

    if (showRoutes) {
      routes.forEach((route) => {
        const path = route.stops
          .filter((s) => typeof s.lat === 'number' && typeof s.lng === 'number')
          .map((s) => ({ lat: s.lat as number, lng: s.lng as number }))
        if (path.length < 2) return

        const isFocused = focusedRouteCodes.includes(route.code)
        const line = new google.maps.Polyline({
          path,
          geodesic: true,
          strokeColor: isFocused ? '#176f5f' : '#6ea898',
          strokeOpacity: isFocused ? 0.92 : 0.45,
          strokeWeight: isFocused ? 4 : 2,
        })
        line.setMap(map)
        created.push(line)
      })
    }

    if (playbackPoints.length >= 2) {
      const pbLine = new google.maps.Polyline({
        path: playbackPoints.map((p) => ({ lat: p.lat, lng: p.lng })),
        geodesic: true,
        strokeColor: '#bb7250',
        strokeOpacity: 0.95,
        strokeWeight: 4.5,
      })
      pbLine.setMap(map)
      created.push(pbLine)
    }

    staticLinesRef.current = created

    return () => {
      created.forEach((p) => p.setMap(null))
      staticLinesRef.current = []
    }
  }, [map, routes, showRoutes, focusedRouteCodes, playbackPoints])

  // Fit bounds only on mount or explicit fitTrigger changes so 5s GPS ticks never hijack user pan/zoom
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
    map.fitBounds(bounds, { top: 76, right: 36, bottom: 36, left: 36 })
  }, [map, fitTrigger])

  useEffect(() => {
    if (!map || !panTarget || panTrigger === 0) return
    map.panTo(panTarget)
    const currentZoom = map.getZoom() ?? 12
    if (currentZoom < 14) map.setZoom(14)
  }, [map, panTarget, panTrigger])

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
            strokeColor: '#0f766e',
            strokeOpacity: 0.95,
            strokeWeight: 5,
          })
          line.setMap(map)
        })
        etaLinesRef.current = lines

        if (route.viewport) {
          map.fitBounds(route.viewport, { top: 80, right: 48, bottom: 200, left: 48 })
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

function DispatchBusMarker({
  vehicle,
  gps,
  position,
  isSelected,
  onSelect,
}: {
  vehicle: Vehicle
  gps: GpsDevice
  position: google.maps.LatLngLiteral
  isSelected: boolean
  onSelect: (id: string) => void
}) {
  const overspeed = (gps.currentSpeedKmh ?? 0) > gps.speedLimitKmh

  return (
    <AdvancedMarker
      position={position}
      title={`${vehicle.registrationNumber} (${gps.currentSpeedKmh ?? 0} km/h)`}
      zIndex={isSelected ? 60 : overspeed ? 50 : 30}
      onClick={() => onSelect(vehicle.id)}
    >
      <div className="flex cursor-pointer flex-col items-center">
        <div
          className={cn(
            'flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold shadow-lg transition-transform hover:scale-105',
            overspeed
              ? 'border-[#8f3829] bg-[#bd5c4d] text-white'
              : isSelected
                ? 'border-white bg-[#124c42] text-white ring-2 ring-[#75ad9a]'
                : 'border-white bg-[#176f5f] text-white',
          )}
        >
          <Bus className="h-3.5 w-3.5 shrink-0" />
          <span>{vehicle.registrationNumber}</span>
          <span className="rounded bg-black/25 px-1.5 font-mono text-[9px]">
            {gps.currentSpeedKmh ?? 0} km/h
          </span>
        </div>
        <div
          className={cn(
            'h-2 w-2 rotate-45 border-r border-b',
            overspeed
              ? 'border-[#8f3829] bg-[#bd5c4d]'
              : isSelected
                ? 'border-white bg-[#124c42]'
                : 'border-white bg-[#176f5f]',
          )}
        />
      </div>
    </AdvancedMarker>
  )
}

export function LiveTrackingPage({ onOpenBusProfile, onOpenGpsLogs }: LiveTrackingPageProps) {
  const {
    activeRole,
    activeParentId,
    activeBranch,
    setActiveBranch,
    vehicles,
    drivers,
    routes,
    gpsDevices,
    trips,
    locationEvents,
    speedEvents,
    getStudentsForGuardian,
    canParentTrackBusLive,
    simulateLiveGpsTick,
    acknowledgeSpeedEvent,
  } = useSchoolOps()
  const { hasApiKey, quotaExceeded } = useGoogleMapsConfig()

  // Primary progressive selectors: empty route array = All routes (full map)
  const [selectedRouteCodes, setSelectedRouteCodes] = useState<string[]>([])
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>('NONE')

  // Secondary filters (collapsed inside Map Options popover)
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'All' | 'Connected' | 'On Trip' | 'Overspeed' | 'Offline'>('All')
  const [sourceFilter, setSourceFilter] = useState<'All' | 'Dedicated GPS tracker' | 'Driver mobile app'>('All')

  // Progressive disclosure popovers (all closed on initial load)
  const [routeMenuOpen, setRouteMenuOpen] = useState(false)
  const [showOptionsPanel, setShowOptionsPanel] = useState(false)

  // Map settings
  const [mapTypeId, setMapTypeId] = useState<MapTypeChoice>('roadmap')
  const [showRoutes, setShowRoutes] = useState(true)
  const [manualShowStops, setManualShowStops] = useState<boolean | null>(null)
  const [followSelected, setFollowSelected] = useState(false)
  const [autoLive, setAutoLive] = useState(true)

  // Contextual playback & on-demand Road ETA
  const [mode, setMode] = useState<'live' | 'playback'>('live')
  const [selectedTripId, setSelectedTripId] = useState<string>('')
  const [playbackIndex, setPlaybackIndex] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [fitTrigger, setFitTrigger] = useState(1)
  const [panTrigger, setPanTrigger] = useState(0)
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

  useEffect(() => {
    if (!autoLive || mode !== 'live') return
    const timer = window.setInterval(() => {
      simulateLiveGpsTick()
    }, 5000)
    return () => window.clearInterval(timer)
  }, [autoLive, mode, simulateLiveGpsTick])

  const getBusPosition = useCallback(
    (vehicle: Vehicle): google.maps.LatLngLiteral | null => {
      const gps = gpsDevices.find((g) => g.vehicleId === vehicle.id)
      if (!gps || gps.connectivity !== 'Connected') return null
      if (typeof gps.currentLat === 'number' && typeof gps.currentLng === 'number') {
        return { lat: gps.currentLat, lng: gps.currentLng }
      }
      const route = routes.find((r) => r.code === vehicle.assignedRouteCode)
      const fallbackStop = route?.stops[Math.max(0, (route?.stops.length ?? 1) - 2)] ?? route?.stops[0]
      if (fallbackStop?.lat !== undefined && fallbackStop?.lng !== undefined) {
        return { lat: fallbackStop.lat, lng: fallbackStop.lng }
      }
      return SCHOOL_CAMPUS
    },
    [gpsDevices, routes],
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
      const isConnected = gps?.connectivity === 'Connected'
      const isOverspeed = isConnected && (gps?.currentSpeedKmh ?? 0) > (gps?.speedLimitKmh ?? v.speedLimitKmh)

      if (statusFilter === 'Connected' && !isConnected) return false
      if (statusFilter === 'On Trip' && v.status !== 'On Trip') return false
      if (statusFilter === 'Overspeed' && !isOverspeed) return false
      if (statusFilter === 'Offline' && isConnected) return false
      if (sourceFilter !== 'All' && gps?.source !== sourceFilter) return false

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase()
        const drv = drivers.find((d) => d.id === v.assignedDriverId)
        const text = `${v.registrationNumber} ${v.fleetNumber} ${v.assignedRouteCode ?? ''} ${drv?.fullName ?? ''} ${gps?.currentStopName ?? ''}`.toLowerCase()
        if (!text.includes(q)) return false
      }
      return true
    })
  }, [vehicles, parentAllowedVehicleIds, activeBranch, selectedRouteCodes, statusFilter, sourceFilter, searchQuery, gpsDevices, drivers])

  const selectedVehicle = useMemo(() => {
    if (selectedVehicleId === 'NONE') return null
    return filteredVehicles.find((v) => v.id === selectedVehicleId) ?? null
  }, [filteredVehicles, selectedVehicleId])

  const selectedGps = selectedVehicle
    ? gpsDevices.find((g) => g.vehicleId === selectedVehicle.id)
    : undefined
  const selectedDriver = selectedVehicle
    ? drivers.find((d) => d.id === selectedVehicle.assignedDriverId)
    : undefined

  const selectedRoutes = useMemo(() => {
    if (selectedRouteCodes.length === 0) return []
    return routes.filter((r) => selectedRouteCodes.includes(r.code))
  }, [routes, selectedRouteCodes])

  const focusedRouteCodes = useMemo(() => {
    if (selectedRouteCodes.length > 0) return selectedRouteCodes
    if (selectedVehicle?.assignedRouteCode) return [selectedVehicle.assignedRouteCode]
    return []
  }, [selectedRouteCodes, selectedVehicle])

  // Show stops automatically when route(s) or a vehicle are selected, unless user explicitly toggled Stops off/on
  const showStops = manualShowStops !== null ? manualShowStops : focusedRouteCodes.length > 0

  const visibleRoutes = useMemo(() => {
    if (selectedRouteCodes.length > 0) {
      return routes.filter((r) => selectedRouteCodes.includes(r.code))
    }
    return availableRoutes
  }, [routes, selectedRouteCodes, availableRoutes])

  const visibleStops = useMemo(() => {
    if (!showStops) return []
    const targetRoutes =
      focusedRouteCodes.length > 0
        ? routes.filter((r) => focusedRouteCodes.includes(r.code))
        : visibleRoutes
    const dedup = new globalThis.Map<string, { name: string; zone?: string; lat: number; lng: number }>()
    targetRoutes.forEach((route) => {
      route.stops.forEach((s) => {
        if (typeof s.lat !== 'number' || typeof s.lng !== 'number') return
        if (s.name === 'Mwangaza Academy') return
        dedup.set(s.name, { name: s.name, zone: s.zone, lat: s.lat, lng: s.lng })
      })
    })
    return Array.from(dedup.values())
  }, [showStops, focusedRouteCodes, routes, visibleRoutes])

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
    return locationEvents.filter(
      (lp) => lp.vehicleId === selectedVehicle.id && lp.tripId === effectiveTripId,
    )
  }, [mode, selectedVehicle, effectiveTripId, locationEvents])

  useEffect(() => {
    setPlaybackIndex(0)
    setPlaying(false)
  }, [effectiveTripId, selectedVehicle?.id, mode])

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

  const fitPoints = useMemo<google.maps.LatLngLiteral[]>(() => {
    const pts: google.maps.LatLngLiteral[] = [SCHOOL_CAMPUS]
    if (mode === 'playback' && playbackPoints.length > 0) {
      playbackPoints.forEach((p) => pts.push({ lat: p.lat, lng: p.lng }))
      return pts
    }
    filteredVehicles.forEach((v) => {
      const pos = getBusPosition(v)
      if (pos) pts.push(pos)
    })
    visibleRoutes.forEach((r) => {
      r.stops.forEach((s) => {
        if (typeof s.lat === 'number' && typeof s.lng === 'number') {
          pts.push({ lat: s.lat, lng: s.lng })
        }
      })
    })
    return pts
  }, [mode, playbackPoints, filteredVehicles, getBusPosition, visibleRoutes])

  const selectedBusPos = selectedVehicle ? getBusPosition(selectedVehicle) : null

  const panTarget = useMemo(() => {
    if (!followSelected && panTrigger === 0) return null
    if (mode === 'playback' && activePlaybackPoint) {
      return { lat: activePlaybackPoint.lat, lng: activePlaybackPoint.lng }
    }
    return selectedBusPos
  }, [followSelected, panTrigger, mode, activePlaybackPoint, selectedBusPos])

  const connectedCount = filteredVehicles.filter(
    (v) => gpsDevices.find((g) => g.vehicleId === v.id)?.connectivity === 'Connected',
  ).length
  const overspeedCount = filteredVehicles.filter((v) => {
    const g = gpsDevices.find((d) => d.vehicleId === v.id)
    return g?.connectivity === 'Connected' && (g.currentSpeedKmh ?? 0) > (g.speedLimitKmh ?? v.speedLimitKmh)
  }).length

  const unackSpeedAlert = selectedVehicle
    ? speedEvents.find((ev) => ev.vehicleId === selectedVehicle.id && !ev.acknowledged)
    : undefined

  const handleSelectVehicle = (id: string) => {
    setSelectedVehicleId(id)
    setMode('live')
    setEtaTarget(null)
    setEtaResult(null)
    setRouteMenuOpen(false)
    if (id !== 'NONE') {
      setPanTrigger((c) => c + 1)
    } else {
      setFitTrigger((c) => c + 1)
    }
  }

  const toggleRouteCode = (code: string) => {
    setSelectedRouteCodes((prev) => {
      const next = prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
      if (
        selectedVehicleId !== 'NONE' &&
        next.length > 0 &&
        !vehicles.some((v) => v.id === selectedVehicleId && v.assignedRouteCode && next.includes(v.assignedRouteCode))
      ) {
        setSelectedVehicleId('NONE')
      }
      return next
    })
    setMode('live')
    setEtaTarget(null)
    setEtaResult(null)
    setFitTrigger((c) => c + 1)
  }

  const clearRoutes = () => {
    setSelectedRouteCodes([])
    setSelectedVehicleId('NONE')
    setMode('live')
    setEtaTarget(null)
    setEtaResult(null)
    setFitTrigger((c) => c + 1)
  }

  const handleComputeRoadEta = () => {
    if (!selectedVehicle || !selectedBusPos) {
      toast.error('Select a connected vehicle to calculate live road ETA to campus.')
      return
    }
    setEtaTarget({
      vehicleId: selectedVehicle.id,
      originLat: selectedBusPos.lat,
      originLng: selectedBusPos.lng,
      destLat: SCHOOL_CAMPUS.lat,
      destLng: SCHOOL_CAMPUS.lng,
      seq: Date.now(),
    })
  }

  const clearEta = useCallback(() => setEtaResult(null), [])

  const resetAll = () => {
    setSelectedRouteCodes([])
    setSelectedVehicleId('NONE')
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

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#e9efec]">
      {/* Full-Bleed Google Map Canvas */}
      {!hasApiKey ? (
        <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-8 text-center text-[12px] text-[#52645e]">
          <WifiOff className="h-8 w-8 text-[#bb7250]" />
          <strong>Google Maps API key unavailable</strong>
          <p className="max-w-md text-[11px] text-[#76857f]">
            The Google Maps key is required to display the full-screen fleet map.
          </p>
        </div>
      ) : quotaExceeded ? (
        <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-8 text-center text-[12px] text-[#8c5238]">
          <AlertTriangle className="h-8 w-8 text-[#bb7250]" />
          <strong>Google Maps quota limit reached</strong>
          <p className="max-w-md text-[11px]">
            Try reloading later or check your Google Cloud project billing/quota settings.
          </p>
        </div>
      ) : (
        <GoogleMap
          mapId="DEMO_MAP_ID"
          defaultCenter={{ lat: -6.752, lng: 39.222 }}
          defaultZoom={12}
          gestureHandling="greedy"
          mapTypeId={mapTypeId}
          disableDefaultUI
          zoomControl
          fullscreenControl={false}
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          style={{ width: '100%', height: '100%' }}
        >
          <LiveMapController
            routes={visibleRoutes}
            showRoutes={showRoutes}
            focusedRouteCodes={focusedRouteCodes}
            playbackPoints={playbackPoints}
            fitPoints={fitPoints}
            fitTrigger={fitTrigger}
            panTarget={panTarget}
            panTrigger={panTrigger}
            etaTarget={etaTarget}
            onEtaResult={setEtaResult}
            onEtaClear={clearEta}
          />

          {/* Mwangaza Academy Campus */}
          <AdvancedMarker position={SCHOOL_CAMPUS} title="Mwangaza Academy Campus">
            <div className="flex items-center gap-1.5 rounded-full border-2 border-white bg-[#124c42] px-2.5 py-1 text-[10px] font-bold text-white shadow-lg">
              <School className="h-3.5 w-3.5" /> Mwangaza Academy
            </div>
          </AdvancedMarker>

          {/* Route Stops (progressive: shown when route(s) or vehicle selected, or toggled on) */}
          {visibleStops.map((stop) => (
            <AdvancedMarker
              key={stop.name}
              position={{ lat: stop.lat, lng: stop.lng }}
              title={`${stop.name}${stop.zone ? ` · ${stop.zone}` : ''}`}
            >
              <div className="flex items-center gap-1 rounded-full border border-[#176f5f] bg-white/95 px-2 py-0.5 text-[9px] font-semibold text-[#19332e] shadow">
                <span className="h-2 w-2 rounded-full bg-[#176f5f]" />
                <span>{stop.name}</span>
              </div>
            </AdvancedMarker>
          ))}

          {/* Historical Trip Playback Marker */}
          {mode === 'playback' && activePlaybackPoint && (
            <AdvancedMarker
              position={{ lat: activePlaybackPoint.lat, lng: activePlaybackPoint.lng }}
              title={`${activePlaybackPoint.time} EAT · ${activePlaybackPoint.speedKmh} km/h`}
              zIndex={70}
            >
              <Pin background="#bb7250" borderColor="#8a4d30" glyphColor="#ffffff" scale={1.15} />
            </AdvancedMarker>
          )}

          {/* Live Connected Vehicles */}
          {mode === 'live' &&
            filteredVehicles.map((v) => {
              const pos = getBusPosition(v)
              const gps = gpsDevices.find((g) => g.vehicleId === v.id)
              if (!pos || !gps) return null
              return (
                <DispatchBusMarker
                  key={v.id}
                  vehicle={v}
                  gps={gps}
                  position={pos}
                  isSelected={selectedVehicle?.id === v.id}
                  onSelect={handleSelectVehicle}
                />
              )
            })}
        </GoogleMap>
      )}

      {/* Minimal Floating Top Bar: Route(s) + Vehicle + Options (default full-map view) */}
      <div className="pointer-events-none absolute top-3 right-3 left-3 z-10 flex flex-wrap items-center justify-between gap-2">
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-xl border border-[#d6e2db] bg-white/95 p-1.5 shadow-md backdrop-blur-md">
          {/* Multi-Route Selector */}
          <div className="relative" ref={routeMenuRef}>
            <button
              type="button"
              onClick={() => {
                setRouteMenuOpen((o) => !o)
                setShowOptionsPanel(false)
              }}
              aria-label="Select route or routes"
              className={cn(
                'flex h-8 w-[185px] items-center justify-between gap-1.5 rounded-lg border px-2.5 text-[10px] font-medium transition',
                selectedRouteCodes.length > 0
                  ? 'border-[#176f5f]/40 bg-[#eef7f2] text-[#124c42]'
                  : 'border-[#e2eae5] bg-[#fafcfb] text-[#19332e] hover:border-[#b9d0c4]',
              )}
            >
              <span className="flex min-w-0 items-center gap-1.5">
                <Route className="h-3.5 w-3.5 shrink-0 text-[#176f5f]" />
                <span className="truncate">{routeButtonLabel}</span>
              </span>
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#76857f]" />
            </button>

            {routeMenuOpen && (
              <div className="absolute top-10 left-0 z-30 w-[265px] rounded-xl border border-[#d6e2db] bg-white p-2 shadow-xl">
                <div className="mb-1.5 flex items-center justify-between px-1">
                  <span className="text-[10px] font-bold text-[#19332e]">Select route(s)</span>
                  {selectedRouteCodes.length > 0 && (
                    <button
                      type="button"
                      onClick={clearRoutes}
                      className="text-[9px] font-semibold text-[#176f5f] hover:underline"
                    >
                      Show all routes
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={clearRoutes}
                  className={cn(
                    'mb-1 flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-[10px] transition',
                    selectedRouteCodes.length === 0
                      ? 'bg-[#eef7f2] font-semibold text-[#124c42]'
                      : 'text-[#52645e] hover:bg-[#f4f8f5]',
                  )}
                >
                  <span>All routes ({availableRoutes.length})</span>
                  {selectedRouteCodes.length === 0 && <Check className="h-3.5 w-3.5 text-[#176f5f]" />}
                </button>

                <div className="max-h-[220px] space-y-0.5 overflow-y-auto border-t border-[#edf2ef] pt-1">
                  {availableRoutes.map((r) => {
                    const checked = selectedRouteCodes.includes(r.code)
                    const busCount = vehicles.filter(
                      (v) => v.assignedRouteCode === r.code && (!parentAllowedVehicleIds || parentAllowedVehicleIds.has(v.id)),
                    ).length
                    return (
                      <button
                        key={r.code}
                        type="button"
                        onClick={() => toggleRouteCode(r.code)}
                        className={cn(
                          'flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-[10px] transition',
                          checked ? 'bg-[#eef7f2] font-semibold text-[#124c42]' : 'text-[#31584e] hover:bg-[#f6faf7]',
                        )}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <span
                            className={cn(
                              'grid h-3.5 w-3.5 shrink-0 place-items-center rounded border',
                              checked ? 'border-[#176f5f] bg-[#176f5f] text-white' : 'border-[#c5d3cb] bg-white',
                            )}
                          >
                            {checked && <Check className="h-2.5 w-2.5" />}
                          </span>
                          <span className="truncate">
                            <strong>{r.code}</strong> · {r.name}
                          </span>
                        </span>
                        <span className="shrink-0 text-[9px] text-[#76857f]">{busCount} bus</span>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Vehicle Selector */}
          <Select value={selectedVehicleId} onValueChange={(v) => handleSelectVehicle(v ?? 'NONE')}>
            <SelectTrigger
              className={cn(
                'h-8 w-[190px] text-[10px] font-medium',
                selectedVehicle
                  ? 'border-[#176f5f]/40 bg-[#eef7f2] text-[#124c42]'
                  : 'border-[#e2eae5] bg-[#fafcfb]',
              )}
              aria-label="Select vehicle"
            >
              <SelectValue>
                {(val: string | null) => {
                  if (!val || val === 'NONE') return `Select vehicle (${filteredVehicles.length})`
                  const v = vehicles.find((item) => item.id === val)
                  return v ? `${v.registrationNumber} · ${v.fleetNumber}` : val
                }}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="NONE">All vehicles ({filteredVehicles.length})</SelectItem>
              {filteredVehicles.map((v) => {
                const g = gpsDevices.find((d) => d.vehicleId === v.id)
                const connected = g?.connectivity === 'Connected'
                return (
                  <SelectItem key={v.id} value={v.id}>
                    {v.registrationNumber} ({v.assignedRouteCode ?? '—'}) · {connected ? `${g?.currentSpeedKmh ?? 0} km/h` : g?.connectivity ?? 'Offline'}
                  </SelectItem>
                )
              })}
            </SelectContent>
          </Select>

          {/* Secondary Map & Filter Options (collapsed by default) */}
          <Button
            size="sm"
            variant={showOptionsPanel || hasExtraFilters ? 'secondary' : 'outline'}
            className="h-8 px-2.5 text-[10px]"
            onClick={() => {
              setShowOptionsPanel((p) => !p)
              setRouteMenuOpen(false)
            }}
            aria-label="Map and filter options"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 sm:mr-1" />
            <span className="hidden sm:inline">Options</span>
            {hasExtraFilters && <span className="ml-1 h-1.5 w-1.5 rounded-full bg-[#176f5f]" />}
          </Button>

          {(selectedRouteCodes.length > 0 || selectedVehicleId !== 'NONE' || hasExtraFilters) && (
            <Button
              size="sm"
              variant="ghost"
              className="h-8 px-2 text-[10px] text-[#76857f]"
              onClick={resetAll}
              title="Reset to full map"
            >
              <X className="mr-1 h-3 w-3" /> Reset
            </Button>
          )}
        </div>

        {/* Right Minimal Live Status & Fit Button */}
        <div className="pointer-events-auto flex items-center gap-1.5 rounded-xl border border-[#d6e2db] bg-white/95 p-1.5 shadow-md backdrop-blur-md">
          <span className="inline-flex items-center gap-1 px-1.5 text-[10px] font-semibold text-[#176f5f]">
            <Wifi className="h-3 w-3" /> {connectedCount} live
          </span>
          {overspeedCount > 0 && (
            <button
              type="button"
              onClick={() => {
                setStatusFilter((prev) => (prev === 'Overspeed' ? 'All' : 'Overspeed'))
                setFitTrigger((c) => c + 1)
              }}
              className="inline-flex items-center gap-1 rounded-md bg-[#fdf3f1] px-1.5 py-0.5 text-[10px] font-semibold text-[#bd5c4d] hover:bg-[#fae4df]"
              title="Filter overspeeding vehicles"
            >
              <AlertTriangle className="h-3 w-3" /> {overspeedCount}
            </button>
          )}
          <Button
            size="sm"
            variant="outline"
            className="h-7 px-2 text-[10px]"
            onClick={() => setFitTrigger((c) => c + 1)}
            title="Fit visible fleet & routes"
          >
            <Maximize2 className="mr-1 h-3 w-3" /> Fit
          </Button>
        </div>
      </div>

      {/* Collapsible Map & Filter Options Popover (Hidden by default) */}
      {showOptionsPanel && (
        <div className="absolute top-16 left-3 z-20 w-[min(340px,calc(100vw-24px))] rounded-2xl border border-[#d6e2db] bg-white/98 p-3.5 shadow-xl backdrop-blur-md">
          <div className="mb-2.5 flex items-center justify-between">
            <strong className="text-[11px] font-bold text-[#19332e]">Map &amp; Filter Options</strong>
            <button
              type="button"
              onClick={() => setShowOptionsPanel(false)}
              className="rounded p-1 text-[#76857f] hover:bg-[#edf3ef]"
              aria-label="Close options"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="space-y-2.5 text-[10px]">
            <div className="relative">
              <Search className="pointer-events-none absolute top-2 left-2.5 h-3.5 w-3.5 text-[#8a9690]" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search plate, driver or stop..."
                className="h-8 pl-8 text-[10px]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              {activeRole !== 'Parent' && (
                <Select value={activeBranch} onValueChange={(v) => setActiveBranch(v ?? 'All campuses')}>
                  <SelectTrigger className="h-8 text-[10px]" aria-label="Campus">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="All campuses">All campuses</SelectItem>
                    <SelectItem value="Main Campus">Main Campus</SelectItem>
                    <SelectItem value="Masaki Annex">Masaki Annex</SelectItem>
                  </SelectContent>
                </Select>
              )}

              <Select value={statusFilter} onValueChange={(v) => setStatusFilter((v ?? 'All') as typeof statusFilter)}>
                <SelectTrigger className="h-8 text-[10px]" aria-label="Telemetry status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="All">All statuses</SelectItem>
                  <SelectItem value="Connected">Connected GPS</SelectItem>
                  <SelectItem value="On Trip">On Trip</SelectItem>
                  <SelectItem value="Overspeed">Overspeeding</SelectItem>
                  <SelectItem value="Offline">Offline / No GPS</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <Select value={sourceFilter} onValueChange={(v) => setSourceFilter((v ?? 'All') as typeof sourceFilter)}>
              <SelectTrigger className="h-8 w-full text-[10px]" aria-label="GPS source">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="All">All GPS sources</SelectItem>
                <SelectItem value="Dedicated GPS tracker">Dedicated GPS Tracker</SelectItem>
                <SelectItem value="Driver mobile app">Driver Mobile App</SelectItem>
              </SelectContent>
            </Select>

            <div className="flex items-center justify-between pt-1">
              <span className="font-medium text-[#52645e]">Map style</span>
              <div className="flex items-center rounded-lg border border-[#e2eae5] bg-[#f7faf8] p-0.5">
                {(['roadmap', 'satellite', 'hybrid'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setMapTypeId(t)}
                    className={cn(
                      'rounded-md px-2 py-1 text-[10px] font-medium capitalize transition',
                      mapTypeId === t ? 'bg-[#176f5f] text-white' : 'text-[#52645e]',
                    )}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <Button size="sm" variant={showRoutes ? 'secondary' : 'outline'} className="h-7 px-2 text-[10px]" onClick={() => setShowRoutes((s) => !s)}>
                <Route className="mr-1 h-3 w-3" /> Routes
              </Button>
              <Button size="sm" variant={showStops ? 'secondary' : 'outline'} className="h-7 px-2 text-[10px]" onClick={() => setManualShowStops(!showStops)}>
                <MapPin className="mr-1 h-3 w-3" /> Stops
              </Button>
              <Button size="sm" variant={followSelected ? 'secondary' : 'outline'} className="h-7 px-2 text-[10px]" onClick={() => setFollowSelected((f) => !f)}>
                <Crosshair className="mr-1 h-3 w-3" /> Follow
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="h-7 px-2 text-[10px]"
                onClick={() => {
                  simulateLiveGpsTick()
                  toast.success('GPS positions updated.')
                }}
              >
                <RefreshCw className="mr-1 h-3 w-3" /> Tick
              </Button>
            </div>

            <div className="flex items-center justify-between border-t border-[#edf2ef] pt-2">
              <span className="font-medium text-[#31584e]">Auto-refresh GPS (5s)</span>
              <Switch checked={autoLive} onCheckedChange={setAutoLive} aria-label="Toggle auto live GPS stream" />
            </div>

            <button
              type="button"
              onClick={onOpenGpsLogs}
              className="block w-full pt-1 text-left text-[10px] font-semibold text-[#176f5f] hover:underline"
            >
              Open Speed &amp; Deviation Events →
            </button>
          </div>
        </div>
      )}

      {/* Progressive Route Summary & Vehicle Chips — ONLY shown when route(s) are selected and no vehicle is locked */}
      {selectedRoutes.length > 0 && !selectedVehicle && (
        <div className="absolute bottom-3 left-3 z-10 w-[min(520px,calc(100vw-24px))] rounded-2xl border border-[#d6e2db] bg-white/95 p-3 shadow-lg backdrop-blur-md">
          <div className="flex items-start justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
              {selectedRoutes.map((r) => (
                <Badge key={r.code} className="bg-[#176f5f] text-white">
                  {r.code} · {r.name}
                </Badge>
              ))}
              <span className="text-[#52645e]">
                {selectedRoutes.reduce((sum, r) => sum + r.stops.length, 0)} stops ·{' '}
                {selectedRoutes.reduce((sum, r) => sum + r.distanceKm, 0).toFixed(1)} km
              </span>
            </div>
            <button
              type="button"
              onClick={clearRoutes}
              className="rounded-md p-1 text-[#76857f] hover:bg-[#edf3ef]"
              title="Clear route selection"
              aria-label="Clear route selection"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {filteredVehicles.length === 0 ? (
              <span className="text-[10px] text-[#76857f]">No vehicles currently assigned to the selected route(s).</span>
            ) : (
              filteredVehicles.map((v) => {
                const g = gpsDevices.find((d) => d.vehicleId === v.id)
                const connected = g?.connectivity === 'Connected'
                const overspeed = connected && (g?.currentSpeedKmh ?? 0) > (g?.speedLimitKmh ?? v.speedLimitKmh)
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => handleSelectVehicle(v.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#d9e5de] bg-[#f7faf8] px-2.5 py-1.5 text-[10px] font-medium text-[#19332e] transition hover:border-[#176f5f] hover:bg-[#eef7f2]"
                  >
                    <Bus className={cn('h-3 w-3', connected ? 'text-[#176f5f]' : 'text-[#bb7250]')} />
                    <strong>{v.registrationNumber}</strong>
                    <span className="text-[#76857f]">({v.assignedRouteCode})</span>
                    {connected ? (
                      <span className={cn('font-mono font-bold', overspeed ? 'text-[#bd5c4d]' : 'text-[#176f5f]')}>
                        {g?.currentSpeedKmh ?? 0} km/h
                      </span>
                    ) : (
                      <span className="text-[9px] text-[#a85e3d]">{g?.connectivity ?? 'Offline'}</span>
                    )}
                  </button>
                )
              })
            )}
          </div>
        </div>
      )}

      {/* Progressive Selected Vehicle Card — ONLY renders when a vehicle is selected */}
      {selectedVehicle && (
        <div className="absolute bottom-3 left-3 z-10 w-[min(460px,calc(100vw-24px))] rounded-2xl border border-[#d6e2db] bg-white/96 p-3 shadow-xl backdrop-blur-md">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <strong className="text-[13px] font-bold text-[#19332e]">{selectedVehicle.registrationNumber}</strong>
                <Badge variant="secondary" className="text-[9px]">
                  {selectedVehicle.fleetNumber} · Route {selectedVehicle.assignedRouteCode ?? '—'}
                </Badge>
                <Badge
                  variant="outline"
                  className={cn(
                    'text-[9px]',
                    selectedGps?.connectivity === 'Connected'
                      ? 'border-[#b7d9ca] bg-[#eef7f2] text-[#176f5f]'
                      : 'border-[#e8c6b7] bg-[#fcf6f2] text-[#a85e3d]',
                  )}
                >
                  {selectedGps?.connectivity === 'Connected'
                    ? selectedGps.source === 'Driver mobile app'
                      ? 'Driver App GPS'
                      : 'GPS Tracker'
                    : selectedGps?.connectivity ?? 'Offline'}
                </Badge>
              </div>
              <div className="mt-0.5 text-[10px] text-[#52645e]">
                {selectedDriver?.fullName ?? 'Unassigned'} · {selectedVehicle.status}
              </div>
            </div>

            <button
              type="button"
              onClick={() => handleSelectVehicle('NONE')}
              className="rounded-md p-1 text-[#76857f] hover:bg-[#edf3ef]"
              title="Close vehicle panel and show full map"
              aria-label="Close vehicle details"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-2 grid grid-cols-3 gap-2 text-[10px]">
            <div className="rounded-lg bg-[#f6faf7] px-2.5 py-1.5">
              <div className="flex items-center gap-1 text-[9px] text-[#76857f]">
                <Gauge className="h-3 w-3 text-[#176f5f]" /> Speed
              </div>
              <div
                className={cn(
                  'mt-0.5 text-[12px] font-bold',
                  selectedGps?.connectivity === 'Connected' &&
                    (selectedGps.currentSpeedKmh ?? 0) > (selectedGps.speedLimitKmh ?? selectedVehicle.speedLimitKmh)
                    ? 'text-[#bd5c4d]'
                    : 'text-[#19332e]',
                )}
              >
                {selectedGps?.connectivity === 'Connected' ? `${selectedGps.currentSpeedKmh ?? 0} km/h` : 'Unavailable'}
              </div>
            </div>

            <div className="rounded-lg bg-[#f6faf7] px-2.5 py-1.5">
              <div className="text-[9px] text-[#76857f]">Location</div>
              <div className="mt-0.5 truncate text-[10px] font-semibold text-[#19332e]">
                {selectedGps?.currentStopName ?? 'No live fix'}
              </div>
            </div>

            <div className="rounded-lg bg-[#f6faf7] px-2.5 py-1.5">
              <div className="text-[9px] text-[#76857f]">Updated</div>
              <div className="mt-0.5 font-mono text-[10px] font-semibold text-[#19332e]">
                {selectedGps?.gpsTimestamp ?? '—'}
              </div>
            </div>
          </div>

          {/* Action Row */}
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            {selectedBusPos && (
              <Button
                size="sm"
                variant="outline"
                className="h-7 px-2 text-[10px]"
                onClick={handleComputeRoadEta}
              >
                <Navigation className="mr-1 h-3 w-3 text-[#176f5f]" /> Road ETA
              </Button>
            )}

            <Button
              size="sm"
              variant={mode === 'playback' ? 'secondary' : 'outline'}
              className="h-7 px-2 text-[10px]"
              onClick={() => setMode((m) => (m === 'live' ? 'playback' : 'live'))}
            >
              <History className="mr-1 h-3 w-3" /> {mode === 'playback' ? 'Exit Playback' : 'Trip Playback'}
            </Button>

            {selectedBusPos && (
              <Button
                size="sm"
                variant="outline"
                className="h-7 px-2 text-[10px]"
                onClick={() => setPanTrigger((c) => c + 1)}
              >
                <Crosshair className="mr-1 h-3 w-3" /> Center
              </Button>
            )}

            <Button
              size="sm"
              className="primary-action ml-auto h-7 px-2.5 text-[10px]"
              onClick={() => onOpenBusProfile(selectedVehicle.id)}
            >
              <Eye className="mr-1 h-3 w-3" /> Bus Profile
            </Button>
          </div>

          {etaResult && etaResult.vehicleId === selectedVehicle.id && (
            <div className="mt-2 flex items-center justify-between rounded-lg border border-[#cfe3d8] bg-[#eef7f2] px-2.5 py-1 text-[10px] font-medium text-[#124c42]">
              <span>Driving route to Mwangaza Academy: <strong>{etaResult.distanceText}</strong> · <strong>{etaResult.durationText}</strong></span>
            </div>
          )}

          {mode === 'playback' && (
            <div className="mt-2 space-y-1.5 rounded-lg border border-[#e6ece8] bg-[#fafcfb] p-2 text-[10px]">
              {vehicleTrips.length === 0 ? (
                <span className="text-[#76857f]">No recorded trip telemetry for {selectedVehicle.registrationNumber}.</span>
              ) : (
                <>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Select value={effectiveTripId} onValueChange={(v) => v && setSelectedTripId(v)}>
                      <SelectTrigger className="h-7 w-[170px] text-[10px]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {vehicleTrips.map((t) => (
                          <SelectItem key={t.id} value={t.id}>
                            {t.name} ({t.date})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button size="sm" variant="outline" className="h-7 px-2 text-[10px]" onClick={() => setPlaying((p) => !p)}>
                      {playing ? <Pause className="mr-1 h-3 w-3" /> : <Play className="mr-1 h-3 w-3" />}
                      {playing ? 'Pause' : 'Play'}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 px-1.5 text-[10px]"
                      onClick={() => {
                        setPlaying(false)
                        setPlaybackIndex(0)
                      }}
                    >
                      <RotateCcw className="h-3 w-3" />
                    </Button>
                    {activePlaybackPoint && (
                      <Badge variant="outline" className="ml-auto font-mono text-[9px]">
                        {activePlaybackPoint.time} · {activePlaybackPoint.speedKmh} km/h
                      </Badge>
                    )}
                  </div>
                  {playbackPoints.length > 0 && (
                    <input
                      type="range"
                      aria-label="Trip playback timeline"
                      min={0}
                      max={playbackPoints.length - 1}
                      value={playbackIndex}
                      onChange={(e) => {
                        setPlaying(false)
                        setPlaybackIndex(Number(e.target.value))
                      }}
                      className="w-full accent-[#bb7250]"
                    />
                  )}
                </>
              )}
            </div>
          )}

          {unackSpeedAlert && (
            <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-[#ecc4bc] bg-[#fdf3f1] px-2.5 py-1.5 text-[10px] text-[#9b3f2f]">
              <span className="flex items-center gap-1.5">
                <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                Overspeed: {unackSpeedAlert.recordedSpeedKmh} km/h (limit {unackSpeedAlert.limitKmh})
              </span>
              <Button
                size="sm"
                variant="outline"
                className="h-6 border-[#dfa69b] bg-white px-2 text-[9px] text-[#9b3f2f]"
                onClick={() => {
                  acknowledgeSpeedEvent(unackSpeedAlert.id)
                  toast.success('Overspeed alert acknowledged.')
                }}
              >
                <CheckCircle2 className="mr-1 h-3 w-3" /> Ack
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
