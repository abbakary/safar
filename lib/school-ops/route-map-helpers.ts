'use client'

import { useEffect, useState } from 'react'
import { useMapsLibrary } from '@vis.gl/react-google-maps'
import type { TransportRoute } from '@/lib/school-ops/types'

export const DEFAULT_CAMPUS_CENTER: google.maps.LatLngLiteral = { lat: -6.759, lng: 39.258 }

const ROUTE_COLOR_PALETTE = [
  '#2563eb', // Cobalt Blue
  '#059669', // Emerald Green
  '#7c3aed', // Violet
  '#d97706', // Amber
  '#0891b2', // Cyan
  '#db2777', // Magenta
]

export function getRouteColor(routeCode: string, index = 0): string {
  const known: Record<string, string> = {
    'R-04': '#2563eb',
    'R-02': '#059669',
    'R-03': '#7c3aed',
    'R-01': '#d97706',
    'R-05': '#0891b2',
    'K-01': '#2563eb',
    'K-02': '#059669',
    'K-03': '#7c3aed',
  }
  if (known[routeCode]) return known[routeCode]
  let hash = index
  for (let i = 0; i < routeCode.length; i += 1) {
    hash = (hash * 31 + routeCode.charCodeAt(i)) >>> 0
  }
  return ROUTE_COLOR_PALETTE[hash % ROUTE_COLOR_PALETTE.length]
}

export function getCampusCenterFromRoutes(
  routes: TransportRoute[],
  schoolName: string,
): google.maps.LatLngLiteral {
  for (const r of routes) {
    const campusStop = r.stops.find(
      (s) =>
        (s.name.toLowerCase().includes('campus') ||
          s.zone?.toLowerCase().includes('campus') ||
          s.name.toLowerCase() === schoolName.toLowerCase()) &&
        typeof s.lat === 'number' &&
        typeof s.lng === 'number',
    )
    if (campusStop?.lat !== undefined && campusStop?.lng !== undefined) {
      return { lat: campusStop.lat, lng: campusStop.lng }
    }
  }
  const firstStop = routes
    .flatMap((r) => r.stops)
    .find((s) => typeof s.lat === 'number' && typeof s.lng === 'number')
  if (firstStop?.lat !== undefined && firstStop?.lng !== undefined) {
    return { lat: firstStop.lat, lng: firstStop.lng }
  }
  return DEFAULT_CAMPUS_CENTER
}

// Module-level cache so road-snapped paths stay crisp and instant across navigation
const roadPathCache = new Map<string, google.maps.LatLngLiteral[]>()
const inFlightRequests = new Map<string, Promise<google.maps.LatLngLiteral[] | null>>()

function buildRouteCacheKey(route: TransportRoute): string {
  const coords = route.stops
    .filter((s) => typeof s.lat === 'number' && typeof s.lng === 'number')
    .map((s) => `${(s.lat as number).toFixed(4)},${(s.lng as number).toFixed(4)}`)
    .join('|')
  return `${route.code}:${coords}`
}

export function getFallbackStopPath(route: TransportRoute): google.maps.LatLngLiteral[] {
  return route.stops
    .filter((s) => typeof s.lat === 'number' && typeof s.lng === 'number')
    .map((s) => ({ lat: s.lat as number, lng: s.lng as number }))
}

export function useRoadSnappedPaths(routes: TransportRoute[]) {
  const routesLib = useMapsLibrary('routes')
  const [pathsByCode, setPathsByCode] = useState<Record<string, google.maps.LatLngLiteral[]>>(() => {
    const initial: Record<string, google.maps.LatLngLiteral[]> = {}
    routes.forEach((r) => {
      const key = buildRouteCacheKey(r)
      initial[r.code] = roadPathCache.get(key) ?? getFallbackStopPath(r)
    })
    return initial
  })

  const routesSignature = routes.map(buildRouteCacheKey).join('||')

  useEffect(() => {
    let cancelled = false

    const immediate: Record<string, google.maps.LatLngLiteral[]> = {}
    routes.forEach((r) => {
      const key = buildRouteCacheKey(r)
      immediate[r.code] = roadPathCache.get(key) ?? getFallbackStopPath(r)
    })
    setPathsByCode(immediate)

    if (!routesLib || !routesLib.Route?.computeRoutes) return

    routes.forEach((route) => {
      const stops = getFallbackStopPath(route)
      if (stops.length < 2) return

      const key = buildRouteCacheKey(route)
      if (roadPathCache.has(key)) return

      let reqPromise = inFlightRequests.get(key)
      if (!reqPromise) {
        const origin = stops[0]
        const destination = stops[stops.length - 1]
        const intermediates = stops.slice(1, -1).map((loc) => ({ location: loc }))

        reqPromise = routesLib.Route.computeRoutes({
          origin,
          destination,
          ...(intermediates.length > 0 ? { intermediates } : {}),
          travelMode: 'DRIVING',
          fields: ['path'],
        })
          .then(({ routes: computed }) => {
            const first = computed?.[0]
            if (!first?.path || first.path.length < 2) return null
            const snapped = first.path.map((pt) => ({
              lat: pt.lat,
              lng: pt.lng,
            }))
            roadPathCache.set(key, snapped)
            return snapped
          })
          .catch(() => null)
          .finally(() => {
            inFlightRequests.delete(key)
          })

        inFlightRequests.set(key, reqPromise)
      }

      reqPromise.then((snapped) => {
        if (cancelled || !snapped) return
        setPathsByCode((prev) => ({ ...prev, [route.code]: snapped }))
      })
    })

    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routesLib, routesSignature])

  return pathsByCode
}
