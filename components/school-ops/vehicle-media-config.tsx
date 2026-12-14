'use client'

import { useState } from 'react'
import { Camera, Compass, MapPin, RotateCcw, Upload, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import {
  BUS_STATE_THEME,
  CustomBusPinVisual,
  DEFAULT_BUS_MARKER_IMAGE,
  resizeImageFileToDataUrl,
  type BusDynamicState,
} from '@/components/school-ops/school-bus-marker'
import type { Vehicle } from '@/lib/school-ops/types'

export interface VehicleMediaDraft {
  photoUrl: string
  markerImageUrl: string
  directionArrowUrl: string
  showDirectionArrow: boolean
}

const PREVIEW_STATES: BusDynamicState[] = ['Moving', 'Stopped', 'Delayed', 'Offline']

export function VehicleMediaConfigFields({
  draft,
  onChange,
  previewVehicle,
  disabled = false,
}: {
  draft: VehicleMediaDraft
  onChange: (next: VehicleMediaDraft) => void
  previewVehicle: Pick<Vehicle, 'id' | 'fleetNumber' | 'registrationNumber' | 'speedLimitKmh'>
  disabled?: boolean
}) {
  const [busyField, setBusyField] = useState<'photo' | 'marker' | 'arrow' | null>(null)

  const handleFilePick = async (
    field: 'photo' | 'marker' | 'arrow',
    file: File | undefined,
  ) => {
    if (!file) return
    if (!file.type.startsWith('image/')) {
      toast.error('Please select a PNG, JPG, WebP, or SVG image file.')
      return
    }
    try {
      setBusyField(field)
      const dataUrl = await resizeImageFileToDataUrl(file, {
        maxDim: field === 'photo' ? 640 : 256,
        preserveAlpha: field !== 'photo',
      })
      if (field === 'photo') {
        onChange({ ...draft, photoUrl: dataUrl })
        toast.success('Bus profile photograph ready.')
      } else if (field === 'marker') {
        onChange({ ...draft, markerImageUrl: dataUrl })
        toast.success('Custom map marker image ready.')
      } else {
        onChange({ ...draft, directionArrowUrl: dataUrl, showDirectionArrow: true })
        toast.success('Custom direction arrow ready.')
      }
    } catch {
      toast.error('Could not process that image file.')
    } finally {
      setBusyField(null)
    }
  }

  const dummyVehicle: Vehicle = {
    id: previewVehicle.id || 'preview',
    fleetNumber: previewVehicle.fleetNumber || 'BUS-001',
    registrationNumber: previewVehicle.registrationNumber || 'SB-001',
    branch: 'Main Campus',
    vehicleType: 'School bus',
    ownershipType: 'School-owned',
    ownerDetails: '',
    make: 'School Bus',
    model: '',
    year: 2024,
    colour: 'School Yellow',
    seatingCapacity: 30,
    odometerKm: 0,
    monthlyBudgetTzs: 0,
    status: 'On Trip',
    assignedRouteCode: null,
    assignedDriverId: null,
    criticalDefectOpen: false,
    speedLimitKmh: previewVehicle.speedLimitKmh || 50,
    photoUrl: draft.photoUrl || undefined,
    markerImageUrl: draft.markerImageUrl || undefined,
    directionArrowUrl: draft.directionArrowUrl || undefined,
    showDirectionArrow: draft.showDirectionArrow,
  }

  return (
    <div className="space-y-3 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <strong className="text-[14.5px] font-bold text-[#15375c]">
            Bus Photo &amp; Custom Map Marker Assets
          </strong>
          <p className="text-[11.5px] text-[#64748b]">
            Upload an actual bus photograph, a custom map marker (defaults to Go Drop yellow school bus pin), and optional heading arrow.
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-lg border border-[#dce4ec] bg-white px-2.5 py-1">
          <Compass className="h-3.5 w-3.5 text-[#2563eb]" />
          <span className="text-[12px] font-medium text-[#334155]">Direction arrow</span>
          <Switch
            disabled={disabled}
            checked={draft.showDirectionArrow}
            onCheckedChange={(checked) => onChange({ ...draft, showDirectionArrow: checked })}
            aria-label="Toggle direction arrow on map marker"
          />
        </div>
      </div>

      {/* 3 Asset Upload / URL Rows */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {/* 1. Bus Profile Photograph */}
        <div className="space-y-1.5 rounded-lg border border-[#e2e8f0] bg-white p-2.5">
          <div className="flex items-center justify-between">
            <label className="flex items-center gap-1 text-[12px] font-semibold text-[#15375c]">
              <Camera className="h-3 w-3 text-[#176f5f]" /> Bus Profile Photo
            </label>
            {draft.photoUrl && !disabled && (
              <button
                type="button"
                onClick={() => onChange({ ...draft, photoUrl: '' })}
                className="text-[11.5px] text-[#bd5c4d] hover:underline cursor-pointer"
              >
                Remove
              </button>
            )}
          </div>
          <div className="flex h-20 items-center justify-center overflow-hidden rounded-md border border-dashed border-[#cbd5e1] bg-[#f8fafc]">
            {draft.photoUrl ? (
              <img src={draft.photoUrl} alt="Bus profile preview" className="h-full w-full object-cover" />
            ) : (
              <span className="px-2 text-center text-[11.5px] text-[#94a3b8]">No bus photo uploaded</span>
            )}
          </div>
          <Input
            disabled={disabled}
            value={draft.photoUrl.startsWith('data:') ? 'Uploaded image stored' : draft.photoUrl}
            onChange={(e) => onChange({ ...draft, photoUrl: e.target.value })}
            placeholder="Paste photo URL or upload..."
            className="h-7 text-[11.5px]"
          />
          {!disabled && (
            <label className="inline-flex h-7 w-full cursor-pointer items-center justify-center gap-1 rounded-md border border-[#d5dfe8] bg-[#f8fafc] px-2 text-[11.5px] font-semibold text-[#15375c] hover:bg-[#eff6ff]">
              <Upload className="h-3 w-3" />
              {busyField === 'photo' ? 'Processing…' : 'Upload Bus Photo'}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                className="sr-only"
                onChange={(e) => handleFilePick('photo', e.target.files?.[0])}
              />
            </label>
          )}
        </div>

        {/* 2. Custom Map Marker Image */}
        <div className="space-y-1.5 rounded-lg border border-[#e2e8f0] bg-white p-2.5">
          <div className="flex items-center justify-between">
            <label className="flex items-center gap-1 text-[12px] font-semibold text-[#15375c]">
              <MapPin className="h-3 w-3 text-[#2563eb]" /> Map Marker Image
            </label>
            {draft.markerImageUrl && !disabled && (
              <button
                type="button"
                onClick={() => onChange({ ...draft, markerImageUrl: '' })}
                className="inline-flex items-center gap-0.5 text-[11.5px] text-[#2563eb] hover:underline cursor-pointer"
              >
                <RotateCcw className="h-2.5 w-2.5" /> Default
              </button>
            )}
          </div>
          <div className="flex h-20 items-center justify-center overflow-hidden rounded-md border border-dashed border-[#cbd5e1] bg-[#f8fafc] p-1">
            <img
              src={draft.markerImageUrl || DEFAULT_BUS_MARKER_IMAGE}
              alt="Bus map marker preview"
              className="h-full max-h-16 w-auto object-contain"
            />
          </div>
          <Input
            disabled={disabled}
            value={draft.markerImageUrl.startsWith('data:') ? 'Custom marker uploaded' : draft.markerImageUrl}
            onChange={(e) => onChange({ ...draft, markerImageUrl: e.target.value })}
            placeholder="Default yellow school bus pin"
            className="h-7 text-[11.5px]"
          />
          {!disabled && (
            <label className="inline-flex h-7 w-full cursor-pointer items-center justify-center gap-1 rounded-md border border-[#d5dfe8] bg-[#f8fafc] px-2 text-[11.5px] font-semibold text-[#15375c] hover:bg-[#eff6ff]">
              <Upload className="h-3 w-3" />
              {busyField === 'marker' ? 'Processing…' : 'Upload Custom Marker'}
              <input
                type="file"
                accept="image/png,image/webp,image/svg+xml,image/jpeg"
                className="sr-only"
                onChange={(e) => handleFilePick('marker', e.target.files?.[0])}
              />
            </label>
          )}
        </div>

        {/* 3. Optional Direction Arrow */}
        <div className="space-y-1.5 rounded-lg border border-[#e2e8f0] bg-white p-2.5">
          <div className="flex items-center justify-between">
            <label className="flex items-center gap-1 text-[12px] font-semibold text-[#15375c]">
              <Compass className="h-3 w-3 text-[#ea580c]" /> Direction Arrow (Opt.)
            </label>
            {draft.directionArrowUrl && !disabled && (
              <button
                type="button"
                onClick={() => onChange({ ...draft, directionArrowUrl: '' })}
                className="inline-flex items-center gap-0.5 text-[11.5px] text-[#bd5c4d] hover:underline cursor-pointer"
              >
                <X className="h-2.5 w-2.5" /> Reset
              </button>
            )}
          </div>
          <div className="flex h-20 items-center justify-center overflow-hidden rounded-md border border-dashed border-[#cbd5e1] bg-[#f8fafc] p-2">
            {draft.directionArrowUrl ? (
              <img src={draft.directionArrowUrl} alt="Direction arrow preview" className="h-10 w-10 object-contain" />
            ) : (
              <div className="flex flex-col items-center gap-1 text-center">
                <svg width="20" height="20" viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M8 1 L13 11 L8 8.5 L3 11 Z" fill="#2563eb" stroke="#15375c" strokeWidth="1" />
                </svg>
                <span className="text-[12.5px] text-[#64748b]">
                  {draft.showDirectionArrow ? 'Built-in compass arrow' : 'Arrow hidden'}
                </span>
              </div>
            )}
          </div>
          <Input
            disabled={disabled}
            value={draft.directionArrowUrl.startsWith('data:') ? 'Custom arrow uploaded' : draft.directionArrowUrl}
            onChange={(e) => onChange({ ...draft, directionArrowUrl: e.target.value })}
            placeholder="Default SVG heading arrow"
            className="h-7 text-[11.5px]"
          />
          {!disabled && (
            <label className="inline-flex h-7 w-full cursor-pointer items-center justify-center gap-1 rounded-md border border-[#d5dfe8] bg-[#f8fafc] px-2 text-[11.5px] font-semibold text-[#15375c] hover:bg-[#eff6ff]">
              <Upload className="h-3 w-3" />
              {busyField === 'arrow' ? 'Processing…' : 'Upload Arrow Icon'}
              <input
                type="file"
                accept="image/png,image/svg+xml,image/webp"
                className="sr-only"
                onChange={(e) => handleFilePick('arrow', e.target.files?.[0])}
              />
            </label>
          )}
        </div>
      </div>

      {/* Live 4-State Map Marker Preview */}
      <div className="rounded-lg border border-[#e2e8f0] bg-white p-2.5">
        <div className="mb-2 flex items-center justify-between text-[11.5px]">
          <span className="font-bold tracking-wide text-[#475569] uppercase">
            Live Map Marker States Preview
          </span>
          <span className="text-[#64748b]">
            {draft.markerImageUrl ? 'Custom marker active' : 'Default yellow school bus marker'}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {PREVIEW_STATES.map((st, idx) => (
            <div
              key={st}
              className="flex flex-col items-center justify-center gap-1.5 rounded-lg border border-[#eef2f6] bg-[#f8fafc] py-3"
            >
              <CustomBusPinVisual
                vehicle={dummyVehicle}
                gps={{
                  id: 'prev',
                  vehicleId: dummyVehicle.id,
                  imei: 'PREVIEW',
                  provider: 'Preview',
                  simStatus: 'Active',
                  connectivity: st === 'Offline' ? 'Offline' : 'Connected',
                  deviceStatus: st === 'Delayed' ? 'Delayed' : st === 'Offline' ? 'Offline' : 'Connected',
                  lastUpdateAt: 'Now',
                  currentSpeedKmh: st === 'Moving' ? 42 : st === 'Delayed' ? 18 : st === 'Stopped' ? 0 : null,
                  speedLimitKmh: dummyVehicle.speedLimitKmh,
                  currentLat: -6.75,
                  currentLng: 39.25,
                  currentStopName: 'Preview',
                  headingDeg: idx * 65 + 35,
                }}
                dynamicState={st}
                headingDeg={idx * 65 + 35}
                zoomTier="normal"
              />
              <span
                className="rounded-full px-2 py-0.5 text-[12.5px] font-bold"
                style={{
                  backgroundColor: BUS_STATE_THEME[st].badgeBg,
                  color: BUS_STATE_THEME[st].badgeText,
                }}
              >
                {st}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export function VehicleMediaSummaryCard({
  vehicle,
  canEdit,
  onSaveMedia,
}: {
  vehicle: Vehicle
  canEdit: boolean
  onSaveMedia: (updates: Partial<Vehicle>) => void
}) {
  const [draft, setDraft] = useState<VehicleMediaDraft>({
    photoUrl: vehicle.photoUrl ?? '',
    markerImageUrl: vehicle.markerImageUrl ?? '',
    directionArrowUrl: vehicle.directionArrowUrl ?? '',
    showDirectionArrow: vehicle.showDirectionArrow !== false,
  })
  const [dirty, setDirty] = useState(false)

  const handleChange = (next: VehicleMediaDraft) => {
    setDraft(next)
    setDirty(true)
  }

  const handleSave = () => {
    onSaveMedia({
      photoUrl: draft.photoUrl.trim() || undefined,
      markerImageUrl: draft.markerImageUrl.trim() || undefined,
      directionArrowUrl: draft.directionArrowUrl.trim() || undefined,
      showDirectionArrow: draft.showDirectionArrow,
    })
    setDirty(false)
    toast.success(`Saved bus photo & custom map marker for ${vehicle.registrationNumber}.`)
  }

  return (
    <div className="space-y-3">
      <VehicleMediaConfigFields
        draft={draft}
        onChange={handleChange}
        previewVehicle={vehicle}
        disabled={!canEdit}
      />
      {canEdit && dirty && (
        <div className="flex justify-end">
          <Button size="sm" className="primary-action h-8 text-[12px]" onClick={handleSave}>
            Save photo &amp; marker assets
          </Button>
        </div>
      )}
    </div>
  )
}
