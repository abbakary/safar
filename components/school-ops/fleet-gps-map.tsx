'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useMap,
} from '@vis.gl/react-google-maps'
import {
  AlertTriangle,
  Bus,
  Maximize2,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Satellite,
  School,
  Wifi,
  WifiOff,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useGoogleMapsConfig } from '@/components/school-ops/google-maps-provider'
import { useSchoolOps } from '@/lib/school-ops/store'
import type { GpsDevice, LocationPoint, TransportRoute, Vehicle } from '@/lib/school-ops/types'
import { cn } from '@/lib/utils'

interface FleetGpsMapProps {
  vehicleId?: string
  highlightStopName?: string
  onSelectVehicle?: (vehicleId: string) => void
  onOpenLiveTracking?: () => void
  compact?: boolean
}

const SCHOOL_CAMPUS = { lat: -6.759, lng: 39.258 }

interface PolylineGroupProps {
  routes: TransportRoute[]
  focusedRouteCode?: string
  playbackPoints: LocationPoint[]
  fitPoints: google.maps.LatLngLiteral[]
  fitTrigger: number
}

function FleetMapLayers({
  routes,
  focusedRouteCode,
  playbackPoints,
  fitPoints,
  fitTrigger,
}: PolylineGroupProps) {
  const map = useMap()
  const polylinesRef = useRef<google.maps.Polyline[]>([])

  useEffect(() => {
    polylinesRef.current.forEach((p) => p.setMap(null))
    polylinesRef.current = []

    if (!map || typeof google === 'undefined' || !google.maps?.Polyline) return

    const created: google.maps.Polyline[] = []

    routes.forEach((route) => {
      const path = route.stops
        .filter((s) => typeof s.lat === 'number' && typeof s.lng === 'number')
        .map((s) => ({ lat: s.lat as number, lng: s.lng as number }))

      if (path.length < 2) return

      const isFocused = focusedRouteCode === route.code
      const line = new google.maps.Polyline({
        path,
        geodesic: true,
        strokeColor: isFocused ? '#176f5f' : '#6ea898',
        strokeOpacity: isFocused ? 0.92 : 0.65,
        strokeWeight: isFocused ? 4.5 : 2.5,
      })
      line.setMap(map)
      created.push(line)
    })

    if (playbackPoints.length >= 2) {
      const pbLine = new google.maps.Polyline({
        path: playbackPoints.map((p) => ({ lat: p.lat, lng: p.lng })),
        geodesic: true,
        strokeColor: '#bb7250',
        strokeOpacity: 0.95,
        strokeWeight: 4,
      })
      pbLine.setMap(map)
      created.push(pbLine)
    }

    polylinesRef.current = created

    return () => {
      created.forEach((p) => p.setMap(null))
      polylinesRef.current = []
    }
  }, [map, routes, focusedRouteCode, playbackPoints])

  useEffect(() => {
    if (!map || typeof google === 'undefined' || !google.maps?.LatLngBounds) return
    if (fitPoints.length === 0) return

    if (fitPoints.length === 1) {
      map.panTo(fitPoints[0])
      map.setZoom(14)
      return
    }

    const bounds = new google.maps.LatLngBounds()
    fitPoints.forEach((pt) => bounds.extend(pt))
    map.fitBounds(bounds, { top: 36, right: 36, bottom: 36, left: 36 })
  }, [map, fitTrigger, fitPoints])

  return null
}

function LiveBusMarker({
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
  onSelect?: (vehicleId: string) => void
}) {
  const [markerRef, marker] = useAdvancedMarkerRef()
  const [open, setOpen] = useState(false)
  const overspeed = (gps.currentSpeedKmh ?? 0) > gps.speedLimitKmh
  const isDriverApp = gps.source === 'Driver mobile app'

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={position}
        title={`${vehicle.registrationNumber} · ${gps.currentSpeedKmh ?? 0} km/h`}
        zIndex={isSelected ? 40 : overspeed ? 35 : 25}
        onClick={() => {
          setOpen((prev) => !prev)
          onSelect?.(vehicle.id)
        }}
      >
        <div className="flex flex-col items-center">
          <div
            className={cn(
              'flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold shadow-md transition-transform hover:scale-105',
              overspeed
                ? 'border-[#8f3829] bg-[#bd5c4d] text-white'
                : isSelected
                  ? 'border-[#0f453b] bg-[#124c42] text-white ring-2 ring-white'
                  : 'border-white bg-[#176f5f] text-white',
            )}
          >
            <Bus className="h-3 w-3 shrink-0" />
            <span>{vehicle.registrationNumber}</span>
            <span className="rounded bg-black/20 px-1 font-mono text-[9px]">
              {gps.currentSpeedKmh ?? 0} km/h
            </span>
          </div>
          <div
            className={cn(
              'h-2 w-2 rotate-45 border-r border-b',
              overspeed
                ? 'border-[#8f3829] bg-[#bd5c4d]'
                : isSelected
                  ? 'border-[#0f453b] bg-[#124c42]'
                  : 'border-white bg-[#176f5f]',
            )}
          />
        </div>
      </AdvancedMarker>

      {open && marker && (
        <InfoWindow anchor={marker} maxWidth={240} onCloseClick={() => setOpen(false)}>
          <div className="space-y-1 p-0.5 text-[11px] text-[#19332e]">
            <div className="flex items-center justify-between gap-2 font-bold">
              <span>{vehicle.registrationNumber}</span>
              <span className={overspeed ? 'text-[#bd5c4d]' : 'text-[#176f5f]'}>
                {gps.currentSpeedKmh ?? 0} / {gps.speedLimitKmh} km/h
              </span>
            </div>
            <div className="text-[10px] text-[#52645e]">
              {vehicle.fleetNumber} · Route {vehicle.assignedRouteCode ?? 'Unassigned'} · {vehicle.status}
            </div>
            <div className="text-[10px] text-[#52645e]">
              {gps.currentStopName ?? 'En route'}
            </div>
            <div className="text-[9px] text-[#76857f]">
              {isDriverApp ? 'Driver App GPS' : 'Dedicated GPS Tracker'} · {gps.gpsTimestamp ?? gps.lastUpdateAt ?? 'Live'}
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  )
}

export function FleetGpsMap({
  vehicleId,
  highlightStopName,
  onSelectVehicle,
  onOpenLiveTracking,
  compact = false,
}: FleetGpsMapProps) {
  const { vehicles, gpsDevices, routes, locationEvents, trips } = useSchoolOps()
  const { hasApiKey, quotaExceeded } = useGoogleMapsConfig()
  const [selectedTripId, setSelectedTripId] = useState<string>('live')
  const [playbackIndex, setPlaybackIndex] = useState<number>(0)
  const [playing, setPlaying] = useState(false)
  const [mapTypeId, setMapTypeId] = useState<'roadmap' | 'satellite'>('roadmap')
  const [fitTrigger, setFitTrigger] = useState(0)

  const targetVehicle = vehicleId ? vehicles.find((v) => v.id === vehicleId) : undefined
  const targetGps = vehicleId ? gpsDevices.find((g) => g.vehicleId === vehicleId) : undefined
  const targetRoute = targetVehicle?.assignedRouteCode
    ? routes.find((r) => r.code === targetVehicle.assignedRouteCode)
    : undefined

  const vehicleTrips = useMemo(
    () => (vehicleId ? trips.filter((t) => t.vehicleId === vehicleId) : []),
    [trips, vehicleId],
  )

  const playbackPoints = useMemo(() => {
    if (!vehicleId || selectedTripId === 'live') return []
    return locationEvents.filter((lp) => lp.vehicleId === vehicleId && lp.tripId === selectedTripId)
  }, [locationEvents, vehicleId, selectedTripId])

  useEffect(() => {
    setPlaybackIndex(0)
    setPlaying(false)
  }, [selectedTripId, vehicleId])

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
  const visibleRoutes = useMemo(() => (targetRoute ? [targetRoute] : routes), [targetRoute, routes])

  const getBusCoords = useCallback(
    (vId: string): google.maps.LatLngLiteral | null => {
      const gps = gpsDevices.find((g) => g.vehicleId === vId)
      const veh = vehicles.find((v) => v.id === vId)
      if (!gps || gps.connectivity !== 'Connected') return null
      if (typeof gps.currentLat === 'number' && typeof gps.currentLng === 'number') {
        return { lat: gps.currentLat, lng: gps.currentLng }
      }
      const route = routes.find((r) => r.code === veh?.assignedRouteCode)
      const fallbackStop = route?.stops[Math.max(0, (route?.stops.length ?? 1) - 2)] ?? route?.stops[0]
      if (fallbackStop?.lat !== undefined && fallbackStop?.lng !== undefined) {
        return { lat: fallbackStop.lat, lng: fallbackStop.lng }
      }
      return SCHOOL_CAMPUS
    },
    [gpsDevices, vehicles, routes],
  )

  const fitPoints = useMemo<google.maps.LatLngLiteral[]>(() => {
    const pts: google.maps.LatLngLiteral[] = [SCHOOL_CAMPUS]
    if (selectedTripId !== 'live' && playbackPoints.length > 0) {
      playbackPoints.forEach((p) => pts.push({ lat: p.lat, lng: p.lng }))
      return pts
    }
    visibleRoutes.forEach((r) => {
      r.stops.forEach((s) => {
        if (typeof s.lat === 'number' && typeof s.lng === 'number') {
          pts.push({ lat: s.lat, lng: s.lng })
        }
      })
    })
    ;(targetVehicle ? [targetVehicle] : vehicles).forEach((v) => {
      const pos = getBusCoords(v.id)
      if (pos) pts.push(pos)
    })
    return pts
  }, [selectedTripId, playbackPoints, visibleRoutes, targetVehicle, vehicles, getBusCoords])

  const defaultCenter = useMemo(() => {
    if (targetVehicle) {
      const pos = getBusCoords(targetVehicle.id)
      if (pos) return pos
    }
    return { lat: -6.752, lng: 39.222 }
  }, [targetVehicle, getBusCoords])

  const visibleStops = useMemo(() => {
    const dedup = new globalThis.Map<string, { name: string; lat: number; lng: number; isHighlight: boolean }>()
    visibleRoutes.forEach((route) => {
      route.stops.forEach((stop) => {
        if (typeof stop.lat !== 'number' || typeof stop.lng !== 'number') return
        if (stop.name === 'Mwangaza Academy') return
        const isHighlight = Boolean(
          highlightStopName && stop.name.toLowerCase() === highlightStopName.toLowerCase(),
        )
        const prev = dedup.get(stop.name)
        dedup.set(stop.name, {
          name: stop.name,
          lat: stop.lat,
          lng: stop.lng,
          isHighlight: Boolean(prev?.isHighlight || isHighlight),
        })
      })
    })
    return Array.from(dedup.values())
  }, [visibleRoutes, highlightStopName])

  return (
    <Card className="chart-card">
      <CardHeader className="chart-header">
        <div>
          <div className="title-with-icon">
            <span className="section-icon blue"><Radio /></span>
            <CardTitle>
              {targetVehicle
                ? `Google Maps telemetry · ${targetVehicle.registrationNumber}`
                : 'Live fleet Google Map · Dar es Salaam'}
            </CardTitle>
          </div>
          <p>
            {targetGps
              ? targetGps.connectivity === 'Connected'
                ? `${targetGps.source ?? 'Dedicated GPS tracker'} (${targetGps.imei}) · Last GPS update ${targetGps.lastUpdateAt}${targetGps.accuracyMeters ? ` · ±${targetGps.accuracyMeters}m` : ''}`
                : targetGps.connectivity === 'Offline'
                  ? `Tracker offline · Last known update ${targetGps.lastUpdateAt ?? 'unknown'} · Live position unavailable`
                  : 'No GPS tracker installed on this vehicle · Live speed and location unavailable'
              : 'Real-time Google Maps view of connected GPS hardware, Driver App GPS streams, routes and stops.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {vehicleId && (
            <Select value={selectedTripId} onValueChange={(v) => setSelectedTripId(v ?? 'live')}>
              <SelectTrigger className="h-8 w-[180px] text-[10px]" aria-label="Select live or historical trip playback">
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
            <Button size="sm" variant="outline" className="h-8 text-[10px]" onClick={onOpenLiveTracking}>
              <Maximize2 className="mr-1 h-3 w-3" /> Full Live Tracking
            </Button>
          )}
        </div>
      </CardHeader>

      <CardContent className="pt-3">
        {vehicleId && selectedTripId === 'live' && targetGps && targetGps.connectivity !== 'Connected' && (
          <div className="mb-3 flex items-center justify-between gap-3 rounded-lg border border-[#e8d5c9] bg-[#fcf6f2] px-3 py-2.5 text-[11px] text-[#8c5238]">
            <div className="flex items-center gap-2">
              <WifiOff className="h-4 w-4 shrink-0 text-[#bb7250]" />
              <div>
                <strong className="font-semibold">
                  {targetGps.connectivity === 'Not Installed' ? 'GPS unavailable — no tracker fitted' : 'GPS tracker offline'}
                </strong>
                <div className="text-[10px] text-[#9b6c57]">
                  {targetGps.lastUpdateAt
                    ? `Last known ping: ${targetGps.lastUpdateAt} near ${targetGps.currentStopName}. Live position is not fabricated.`
                    : 'Assign a compatible GPS tracker or start Driver App GPS sharing to view live location.'}
                </div>
              </div>
            </div>
            <Badge variant="outline" className="border-[#e2c2b0] bg-white text-[9px] text-[#9d5738]">
              {targetGps.connectivity}
            </Badge>
          </div>
        )}

        <div className={cn('relative overflow-hidden rounded-xl border border-[#e4ece7] bg-[#eef3f0]', compact ? 'h-[245px]' : 'h-[310px]')}>
          {!hasApiKey ? (
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-6 text-center text-[11px] text-[#52645e]">
              <WifiOff className="h-6 w-6 text-[#bb7250]" />
              <strong>Google Maps API key not loaded</strong>
              <p className="max-w-sm text-[10px] text-[#76857f]">
                Verify that your Google Maps Platform key is configured in the environment to render the interactive map.
              </p>
            </div>
          ) : quotaExceeded ? (
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-6 text-center text-[11px] text-[#8c5238]">
              <AlertTriangle className="h-6 w-6 text-[#bb7250]" />
              <strong>Google Maps temporarily paused (quota exceeded)</strong>
              <p className="max-w-sm text-[10px]">
                Live vehicle telemetry cards below remain accessible.
              </p>
            </div>
          ) : (
            <GoogleMap
              mapId="DEMO_MAP_ID"
              defaultCenter={defaultCenter}
              defaultZoom={targetVehicle ? 13 : 12}
              gestureHandling="greedy"
              mapTypeId={mapTypeId}
              disableDefaultUI
              zoomControl
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              style={{ width: '100%', height: '100%' }}
            >
              <FleetMapLayers
                routes={visibleRoutes}
                focusedRouteCode={targetRoute?.code}
                playbackPoints={playbackPoints}
                fitPoints={fitPoints}
                fitTrigger={fitTrigger}
              />

              {/* School Campus Marker */}
              <AdvancedMarker position={SCHOOL_CAMPUS} title="Mwangaza Academy Campus">
                <div className="flex items-center gap-1 rounded-full border border-white bg-[#124c42] px-2 py-0.5 text-[9px] font-bold text-white shadow">
                  <School className="h-3 w-3" /> Mwangaza Academy
                </div>
              </AdvancedMarker>

              {/* Route Stops */}
              {visibleStops.map((stop) => (
                <AdvancedMarker
                  key={stop.name}
                  position={{ lat: stop.lat, lng: stop.lng }}
                  title={stop.isHighlight ? `${stop.name} (Assigned stop)` : stop.name}
                >
                  {stop.isHighlight ? (
                    <Pin background="#bb7250" borderColor="#8a4d30" glyphColor="#ffffff" scale={0.95} />
                  ) : (
                    <div
                      className="h-3 w-3 rounded-full border-2 border-[#176f5f] bg-white shadow-sm"
                      title={stop.name}
                    />
                  )}
                </AdvancedMarker>
              ))}

              {/* Historical Playback Markers */}
              {vehicleId && selectedTripId !== 'live' && activePlaybackPoint && (
                <AdvancedMarker
                  position={{ lat: activePlaybackPoint.lat, lng: activePlaybackPoint.lng }}
                  title={`${activePlaybackPoint.time} · ${activePlaybackPoint.speedKmh} km/h`}
                  zIndex={50}
                >
                  <div className="flex items-center gap-1 rounded-full border-2 border-white bg-[#bb7250] px-2 py-0.5 text-[10px] font-bold text-white shadow-md">
                    <Bus className="h-3 w-3" /> {activePlaybackPoint.speedKmh} km/h
                  </div>
                </AdvancedMarker>
              )}

              {/* Live Connected Vehicles */}
              {selectedTripId === 'live' &&
                (targetVehicle ? [targetVehicle] : vehicles).map((v) => {
                  const pos = getBusCoords(v.id)
                  const gps = gpsDevices.find((g) => g.vehicleId === v.id)
                  if (!pos || !gps) return null
                  return (
                    <LiveBusMarker
                      key={v.id}
                      vehicle={v}
                      gps={gps}
                      position={pos}
                      isSelected={vehicleId === v.id}
                      onSelect={onSelectVehicle}
                    />
                  )
                })}
            </GoogleMap>
          )}

          {/* Top-right compact map controls */}
          <div className="absolute top-2.5 right-2.5 flex items-center gap-1 rounded-lg border border-[#dde7e1] bg-white/95 p-1 shadow-xs">
            <button
              type="button"
              onClick={() => setMapTypeId((m) => (m === 'roadmap' ? 'satellite' : 'roadmap'))}
              className="inline-flex items-center gap-1 rounded px-2 py-1 text-[10px] font-medium text-[#31584e] hover:bg-[#edf3ef]"
              title="Toggle map/satellite view"
            >
              <Satellite className="h-3 w-3 text-[#176f5f]" />
              {mapTypeId === 'roadmap' ? 'Satellite' : 'Map'}
            </button>
            <button
              type="button"
              onClick={() => setFitTrigger((c) => c + 1)}
              className="inline-flex items-center gap-1 rounded px-2 py-1 text-[10px] font-medium text-[#31584e] hover:bg-[#edf3ef]"
              title="Fit fleet bounds"
            >
              <Maximize2 className="h-3 w-3 text-[#176f5f]" />
              Fit
            </button>
          </div>

          {/* Bottom-left live telemetry overlay */}
          <div className="pointer-events-none absolute bottom-2.5 left-2.5 flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-md border border-[#dde7e1] bg-white/95 px-2 py-1 text-[10px] text-[#31584e] shadow-xs">
              <Wifi className="h-3 w-3 text-[#176f5f]" />
              {gpsDevices.filter((g) => g.connectivity === 'Connected').length} connected
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-md border border-[#e9d8ce] bg-white/95 px-2 py-1 text-[10px] text-[#9b5b3e] shadow-xs">
              <WifiOff className="h-3 w-3 text-[#bb7250]" />
              {gpsDevices.filter((g) => g.connectivity !== 'Connected').length} GPS unavailable
            </span>
          </div>
        </div>

        {/* Historical Playback Controls */}
        {vehicleId && selectedTripId !== 'live' && (
          <div className="mt-3 rounded-lg border border-[#e6ece8] bg-[#f8faf8] p-3">
            {playbackPoints.length === 0 ? (
              <p className="text-[11px] text-[#76857f]">No recorded GPS telemetry points for this trip.</p>
            ) : (
              <div className="flex flex-col gap-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 px-2.5 text-[10px]"
                      onClick={() => setPlaying((p) => !p)}
                    >
                      {playing ? <Pause className="mr-1 h-3 w-3" /> : <Play className="mr-1 h-3 w-3" />}
                      {playing ? 'Pause' : 'Play trip'}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 px-2 text-[10px]"
                      onClick={() => {
                        setPlaying(false)
                        setPlaybackIndex(0)
                      }}
                    >
                      <RotateCcw className="mr-1 h-3 w-3" /> Reset
                    </Button>
                  </div>
                  {activePlaybackPoint && (
                    <div className="flex flex-wrap items-center gap-2 text-[10px]">
                      <Badge variant="secondary" className="font-mono text-[10px]">
                        {activePlaybackPoint.time} EAT
                      </Badge>
                      <span className="font-semibold text-[#19332e]">
                        {activePlaybackPoint.speedKmh} km/h
                      </span>
                      <span className="text-[#76857f]">
                        {activePlaybackPoint.stopName ?? `${activePlaybackPoint.lat.toFixed(4)}, ${activePlaybackPoint.lng.toFixed(4)}`}
                      </span>
                      {activePlaybackPoint.eventNote && (
                        <Badge
                          variant="outline"
                          className={cn(
                            'text-[9px]',
                            activePlaybackPoint.isDeviation || activePlaybackPoint.speedKmh > (targetVehicle?.speedLimitKmh ?? 50)
                              ? 'border-[#e8bdb5] bg-[#fdf3f1] text-[#a84e3d]'
                              : 'border-[#d3e5db] bg-white text-[#176f5f]',
                          )}
                        >
                          {activePlaybackPoint.eventNote}
                        </Badge>
                      )}
                    </div>
                  )}
                </div>
                <input
                  type="range"
                  aria-label="Trip playback timeline"
                  min={0}
                  max={Math.max(0, playbackPoints.length - 1)}
                  value={playbackIndex}
                  onChange={(e) => {
                    setPlaying(false)
                    setPlaybackIndex(Number(e.target.value))
                  }}
                  className="w-full accent-[#176f5f]"
                />
              </div>
            )}
          </div>
        )}

        {/* Fleet status pills below overview map */}
        {!vehicleId && (
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {vehicles.map((v) => {
              const gps = gpsDevices.find((g) => g.vehicleId === v.id)
              const connected = gps?.connectivity === 'Connected'
              const overspeed = connected && (gps?.currentSpeedKmh ?? 0) > (gps?.speedLimitKmh ?? 50)
              return (
                <button
                  key={v.id}
                  onClick={() => onSelectVehicle?.(v.id)}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[#e6ece8] bg-white px-3 py-2 text-left transition hover:border-[#b9d0c4] hover:bg-[#f4f8f5]"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className={cn('grid h-7 w-7 shrink-0 place-items-center rounded-lg', connected ? 'bg-[#e8f3ee] text-[#176f5f]' : 'bg-[#f8eee8] text-[#bb7250]')}>
                      {connected ? <Bus className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-[11px] font-semibold text-[#19332e]">{v.registrationNumber}</div>
                      <div className="truncate text-[9px] text-[#76857f]">
                        {connected
                          ? `${gps?.source === 'Driver mobile app' ? 'Driver App GPS' : 'GPS Tracker'} · ${gps?.currentStopName ?? 'En route'} (${gps?.gpsTimestamp ?? gps?.lastUpdateAt ?? 'live'})`
                          : gps?.connectivity === 'Offline'
                            ? `Offline · Last ${gps?.gpsTimestamp ?? gps?.lastUpdateAt ?? 'unknown'}`
                            : 'GPS unavailable (no device)'}
                      </div>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    {connected ? (
                      <div className={cn('text-[11px] font-semibold', overspeed ? 'text-[#bd5c4d]' : 'text-[#176f5f]')}>
                        {gps?.currentSpeedKmh} km/h
                        {overspeed && <AlertTriangle className="ml-1 inline h-3 w-3" />}
                      </div>
                    ) : (
                      <span className="text-[9px] font-medium text-[#a85e3d]">Unavailable</span>
                    )}
                    <div className="text-[8px] text-[#8a9690]">{v.assignedRouteCode ?? 'Unassigned'}</div>
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
