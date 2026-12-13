'use client'

import { useMemo, useState } from 'react'
import { SupplierPicker } from '@/components/school-ops/supplier-picker'
import { Input } from '@/components/ui/input'
import { TODAY_ISO } from '@/lib/school-ops/seed-data'
import { useSchoolOps } from '@/lib/school-ops/store'
import type { ExpenseCategory, SupplierCategory, UserRole } from '@/lib/school-ops/types'

type FieldOption = { label: string; value: string }
type RecordField = {
  name: string
  label: string
  type?: 'text' | 'email' | 'tel' | 'date' | 'time' | 'number' | 'select' | 'textarea' | 'file' | 'supplier'
  placeholder?: string
  options?: FieldOption[]
  required?: boolean
  defaultValue?: string
  min?: string
  step?: string
  accept?: string
  wide?: boolean
  supplierCategory?: SupplierCategory
  standaloneNew?: boolean
}
type RecordFormSpec = { title: string; description: string; fields: RecordField[] }

const options = (...values: string[]) => values.map((value) => ({ label: value, value }))
const req = (
  name: string,
  label: string,
  type: RecordField['type'] = 'text',
  extra: Partial<RecordField> = {},
): RecordField => ({ name, label, type, required: true, ...extra })
const opt = (
  name: string,
  label: string,
  type: RecordField['type'] = 'text',
  extra: Partial<RecordField> = {},
): RecordField => ({ name, label, type, ...extra })

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Fuel',
  'Maintenance',
  'Spare parts',
  'Insurance',
  'Licensing',
  'Inspection',
  'Trip expenses',
  'Other costs',
]

const ALL_ROLES: UserRole[] = [
  'School director',
  'Transport manager',
  'HR manager',
  'Accountant',
  'Maintenance officer',
  'Driver',
  'Bus attendant',
  'Teacher',
  'Parent',
]

const INSPECTION_ITEMS = [
  'Brakes',
  'Tyres',
  'Steering',
  'Headlights',
  'Indicators',
  'Seat belts',
  'Emergency exit',
  'First aid kit',
  'Fire extinguisher',
  'Oil and coolant',
]

const FORM_META: Record<string, { title: string; description: string }> = {
  Students: {
    title: 'Add student to transport roster',
    description: 'Link student identity, class, route, assigned bus and guardian notification channel.',
  },
  Attendance: {
    title: 'Record student transport evidence',
    description: 'Capture one stage of boarding or arrival evidence linked to a real student and scheduled trip.',
  },
  Staff: {
    title: 'Add staff member or driver',
    description: 'Create an employee & portal account record. Drivers also appear in Driver Management for licence tracking.',
  },
  'Trips & routes': {
    title: 'Create trip & route assignment',
    description: 'Assign a compliant vehicle, eligible driver and route. Policy blocks apply automatically if documents or licences are expired.',
  },
  Inspections: {
    title: 'Record daily vehicle inspection',
    description: 'Complete the 10-point safety checklist. Defects automatically restrict the bus until maintenance clearance.',
  },
  Repairs: {
    title: 'Report repair job',
    description: 'Log mechanical issues with priority, workshop and estimated cost. Critical defects place the bus on safety hold.',
  },
  Inventory: {
    title: 'Receive workshop stock',
    description: 'Record spare parts receipt with supplier details, purchase reference and minimum stock threshold.',
  },
  Suppliers: {
    title: 'Register new supplier',
    description: 'Add a verified parts, fuel or workshop supplier with tax, contact and payment terms.',
  },
  'Fuel & costs': {
    title: 'Record bus fuel or operating cost',
    description: 'Log any of the 8 Go Drop expense categories against a bus and supplier with receipt reference.',
  },
}

export function getRecordFormSpec(page: string) {
  return FORM_META[page]
}

export function RecordForm({ page, onSubmit }: { page: string; onSubmit: (data: FormData) => void }) {
  const {
    vehicles,
    drivers,
    routes,
    students,
    trips,
    staffMembers,
    repairs,
    inventory,
    activeBranch,
    getDriverEligibility,
  } = useSchoolOps()

  const [selectedFileNames, setSelectedFileNames] = useState<Record<string, string>>({})

  const spec = useMemo<RecordFormSpec | null>(() => {
    const vehicleOptions: FieldOption[] = vehicles.map((v) => ({
      value: v.id,
      label: `${v.registrationNumber} (${v.fleetNumber} · ${v.status})`,
    }))
    const driverOptions: FieldOption[] = drivers.map((d) => ({
      value: d.id,
      label: `${d.fullName} (${d.staffNumber} · Licence: ${getDriverEligibility(d.id).licenceStatus})`,
    }))
    const routeOptions: FieldOption[] = routes.map((r) => ({
      value: r.code,
      label: `${r.code} · ${r.name} (${r.distanceKm} km)`,
    }))
    const studentOptions: FieldOption[] = students.map((s) => ({
      value: s.id,
      label: `${s.fullName} (${s.admissionNumber} · ${s.routeCode})`,
    }))
    const tripOptions: FieldOption[] = trips.map((t) => ({
      value: t.id,
      label: `${t.name} (${t.date} · ${t.status})`,
    }))
    const defaultBranch = activeBranch === 'All campuses' ? 'Main Campus' : activeBranch

    switch (page) {
      case 'Students':
        return {
          ...FORM_META.Students,
          fields: [
            req('student', 'Student full name', 'text', { placeholder: 'e.g. Halima Bakari' }),
            req('studentId', 'Admission number', 'text', { defaultValue: `GD-2026-0${students.length + 315}` }),
            req('class', 'Class / stream', 'text', { placeholder: 'Standard 4A' }),
            opt('academicYear', 'Academic year', 'text', { defaultValue: '2026' }),
            req('branch', 'Campus / branch', 'select', { defaultValue: defaultBranch, options: options('Main Campus', 'Masaki Annex') }),
            req('route', 'Assigned route', 'select', { defaultValue: routes[0]?.code ?? 'R-04', options: routeOptions }),
            req('boardingPoint', 'Boarding stop', 'text', { placeholder: 'e.g. Mbezi Mwisho' }),
            req('bus', 'Assigned bus', 'select', { defaultValue: vehicles[0]?.id ?? '', options: vehicleOptions }),
            req('parentId', 'Parent portal link', 'select', {
              defaultValue: 'par-001',
              options: [
                { value: 'par-001', label: 'Hassan Abdallah (par-001)' },
                { value: 'par-002', label: 'Grace Mwakalinga (par-002)' },
                { value: 'par-003', label: 'Charles Lyimo (par-003)' },
                { value: 'par-004', label: 'Juma Mwambene (par-004)' },
              ],
            }),
            req('guardian', 'Primary guardian name', 'text', { placeholder: 'e.g. Hassan Abdallah' }),
            req('relationship', 'Relationship', 'select', { defaultValue: 'Parent', options: options('Parent', 'Guardian', 'Relative', 'Other') }),
            req('guardianPhone', 'Guardian phone', 'tel', { placeholder: '+255 7XX XXX XXX' }),
            opt('guardianEmail', 'Guardian email', 'email', { placeholder: 'parent@example.com' }),
            req('notificationPreference', 'Preferred alert channel', 'select', { defaultValue: 'SMS', options: options('SMS', 'WhatsApp', 'Email', 'Push') }),
            req('status', 'Enrolment status', 'select', { defaultValue: 'Active', options: options('Active', 'Pending', 'Inactive') }),
          ],
        }
      case 'Attendance':
        return {
          ...FORM_META.Attendance,
          fields: [
            req('studentId', 'Student', 'select', { defaultValue: students[0]?.id ?? '', options: studentOptions }),
            req('tripId', 'Scheduled trip', 'select', { defaultValue: trips[0]?.id ?? '', options: tripOptions }),
            req('eventType', 'Transport stage', 'select', {
              defaultValue: 'Morning boarding',
              options: options('Morning boarding', 'Arrival at school', 'Afternoon boarding', 'Arrival at home stop'),
            }),
            req('method', 'Verification method', 'select', { defaultValue: 'QR scan', options: options('QR scan', 'Manual list') }),
            req('recorderName', 'Recorded by', 'text', { defaultValue: 'Rehema Peter' }),
            opt('manualReason', 'Manual fallback reason (required for Manual list)', 'textarea', {
              wide: true,
              placeholder: 'Explain why QR scan could not be used (e.g. badge left at home, scanner glare)',
            }),
          ],
        }
      case 'Staff':
        return {
          ...FORM_META.Staff,
          fields: [
            req('staff', 'Full name', 'text', { placeholder: 'e.g. Musa Abdallah' }),
            req('staffId', 'Staff / employee number', 'text', { defaultValue: `STF-0${staffMembers.length + 1}` }),
            req('phone', 'Phone number', 'tel', { placeholder: '+255 7XX XXX XXX' }),
            req('email', 'Work email', 'email', { placeholder: 'name@mwangaza.ac.tz' }),
            req('branch', 'Campus / branch', 'select', { defaultValue: defaultBranch, options: options('Main Campus', 'Masaki Annex') }),
            req('department', 'Department', 'select', {
              defaultValue: 'Transport',
              options: options('Transport', 'Teaching', 'Leadership', 'Finance', 'Workshop', 'Human Resources', 'Administration'),
            }),
            req('role', 'System role', 'select', { defaultValue: 'Driver', options: ALL_ROLES.map((r) => ({ label: r, value: r })) }),
            req('status', 'Employment status', 'select', { defaultValue: 'Active', options: options('Active', 'On leave', 'Suspended', 'Invited') }),
            opt('licenceNumber', 'Driving licence number (if Driver)', 'text', { placeholder: 'DL-TZ-...' }),
            opt('licenceClass', 'Licence class (if Driver)', 'text', { placeholder: 'C1 · PSV' }),
            opt('licenceExpiry', 'Licence expiry date (if Driver)', 'date'),
          ],
        }
      case 'Trips & routes':
        return {
          ...FORM_META['Trips & routes'],
          fields: [
            req('trip', 'Trip name', 'text', { placeholder: 'e.g. Morning pickup · R-04' }),
            req('routeCode', 'Route', 'select', { defaultValue: routes[0]?.code ?? 'R-04', options: routeOptions }),
            req('direction', 'Trip direction', 'select', { defaultValue: 'Morning pickup', options: options('Morning pickup', 'Afternoon return') }),
            req('serviceDate', 'Service date', 'date', { defaultValue: TODAY_ISO }),
            req('departure', 'Planned departure', 'time', { defaultValue: '06:30' }),
            req('vehicleId', 'Assigned vehicle', 'select', { defaultValue: vehicles[0]?.id ?? '', options: vehicleOptions }),
            req('driverId', 'Assigned driver', 'select', { defaultValue: drivers[0]?.id ?? '', options: driverOptions }),
            opt('attendant', 'Bus attendant', 'text', { defaultValue: 'Rehema Peter' }),
            req('studentCount', 'Expected students', 'number', { defaultValue: '24', min: '0', step: '1' }),
            opt('distanceKm', 'Estimated distance (km)', 'number', { defaultValue: '18', min: '1', step: '1' }),
          ],
        }
      case 'Inspections':
        return {
          ...FORM_META.Inspections,
          fields: [
            req('vehicleId', 'Vehicle', 'select', { defaultValue: vehicles[0]?.id ?? '', options: vehicleOptions }),
            req('inspector', 'Inspector / driver name', 'text', { defaultValue: drivers[0]?.fullName ?? 'Joseph Mushi' }),
            req('date', 'Inspection date', 'date', { defaultValue: TODAY_ISO }),
            req('time', 'Inspection time', 'time', { defaultValue: '06:00' }),
            req('mileage', 'Current odometer (km)', 'number', { defaultValue: String(vehicles[0]?.odometerKm ?? 48220), min: '0', step: '1' }),
            ...INSPECTION_ITEMS.map((item) =>
              req(item.toLowerCase().replaceAll(' ', '_'), item, 'select', {
                defaultValue: 'Good',
                options: options('Good', 'Defect'),
              }),
            ),
            req('result', 'Overall inspection result', 'select', { defaultValue: 'Good', options: options('Good', 'Defect', 'Restricted') }),
            opt('evidenceFile', 'Inspection sheet / defect photo', 'file', { accept: '.pdf,.jpg,.jpeg,.png', wide: true }),
            opt('defectNotes', 'Defect notes / corrective action', 'textarea', { wide: true, placeholder: 'Detail any defects found during pre-trip inspection' }),
          ],
        }
      case 'Repairs':
        return {
          ...FORM_META.Repairs,
          fields: [
            req('job', 'Repair job code', 'text', { defaultValue: `RJ-2026-0${43 + repairs.length}` }),
            req('vehicleId', 'Vehicle', 'select', { defaultValue: vehicles[0]?.id ?? '', options: vehicleOptions }),
            req('date', 'Date reported', 'date', { defaultValue: TODAY_ISO }),
            req('priority', 'Severity / priority', 'select', { defaultValue: 'Normal', options: options('Low', 'Normal', 'High', 'Critical') }),
            req('supplier', 'Workshop / repair supplier', 'supplier', { wide: true, supplierCategory: 'Workshop & repairs' }),
            req('estimatedCost', 'Estimated cost (TZS)', 'number', { min: '0', step: '1', placeholder: '250000' }),
            opt('actualCost', 'Actual cost (TZS)', 'number', { defaultValue: '0', min: '0', step: '1' }),
            req('status', 'Job status', 'select', { defaultValue: 'Reported', options: options('Reported', 'Approved', 'In progress', 'Done', 'Cleared') }),
            req('issue', 'Problem description & safety impact', 'textarea', { wide: true, placeholder: 'Describe mechanical defect, parts needed or safety restriction' }),
            opt('evidenceFile', 'Workshop quote / inspection photo', 'file', { accept: '.pdf,.jpg,.jpeg,.png', wide: true }),
          ],
        }
      case 'Inventory':
        return {
          ...FORM_META.Inventory,
          fields: [
            req('part', 'Part name / description', 'text', { placeholder: 'e.g. Brake pad set · Coaster' }),
            req('code', 'Part code / SKU', 'text', { defaultValue: `PRT-${inventory.length + 10}` }),
            req('category', 'Category', 'select', { defaultValue: 'Brakes', options: options('Brakes', 'Filters', 'Lubricants', 'Tyres', 'Electrical', 'Body parts', 'Other') }),
            req('unit', 'Unit of measure', 'select', { defaultValue: 'pcs', options: options('pcs', 'sets', 'L', 'box', 'pair') }),
            req('quantity', 'Quantity received', 'number', { min: '0.01', step: '0.01', placeholder: '10' }),
            req('minimum', 'Minimum stock threshold', 'number', { min: '0', step: '0.01', defaultValue: '4' }),
            req('unitCost', 'Unit cost (TZS)', 'number', { min: '0', step: '1', placeholder: '45000' }),
            req('reference', 'Purchase / delivery note ref', 'text', { placeholder: 'e.g. PO-2026-118' }),
            req('receivedDate', 'Received date', 'date', { defaultValue: TODAY_ISO }),
            req('supplier', 'Supplier', 'supplier', { wide: true, supplierCategory: 'Spare parts' }),
          ],
        }
      case 'Suppliers':
        return {
          ...FORM_META.Suppliers,
          fields: [
            req('supplier', 'Supplier profile', 'supplier', { wide: true, supplierCategory: 'Spare parts', standaloneNew: true }),
          ],
        }
      case 'Fuel & costs':
        return {
          ...FORM_META['Fuel & costs'],
          fields: [
            req('date', 'Transaction date', 'date', { defaultValue: TODAY_ISO }),
            req('vehicleId', 'Vehicle', 'select', { defaultValue: vehicles[0]?.id ?? '', options: vehicleOptions }),
            req('category', 'Expense category', 'select', { defaultValue: 'Fuel', options: EXPENSE_CATEGORIES.map((c) => ({ label: c, value: c })) }),
            req('amount', 'Total amount (TZS)', 'number', { min: '1', step: '1', placeholder: '185000' }),
            opt('quantity', 'Fuel quantity (litres, if Fuel)', 'number', { min: '0', step: '0.01', placeholder: '62' }),
            opt('odometer', 'Odometer reading (km)', 'number', { min: '0', step: '1', defaultValue: String(vehicles[0]?.odometerKm ?? 48220) }),
            req('reference', 'Receipt / invoice reference', 'text', { placeholder: 'e.g. FUEL-1035' }),
            req('recordedBy', 'Responsible person', 'text', { defaultValue: 'Joseph Mushi' }),
            req('approvalStatus', 'Approval status', 'select', { defaultValue: 'Pending', options: options('Pending', 'Approved', 'Rejected') }),
            req('supplier', 'Vendor / fuel station / supplier', 'supplier', { wide: true, supplierCategory: 'Fuel & lubricants' }),
            opt('receiptFile', 'Receipt / invoice attachment', 'file', { accept: '.pdf,.jpg,.jpeg,.png', wide: true }),
            req('notes', 'Description / vendor details', 'textarea', { wide: true, placeholder: 'Station, workshop or permit renewal details' }),
          ],
        }
      default:
        return null
    }
  }, [page, vehicles, drivers, routes, students, trips, staffMembers.length, repairs.length, inventory.length, activeBranch, getDriverEligibility])

  if (!spec) return null

  return (
    <form
      id="record-form"
      onSubmit={(event) => {
        event.preventDefault()
        const fd = new FormData(event.currentTarget)
        Object.entries(selectedFileNames).forEach(([fieldName, fileName]) => {
          if (fileName && !fd.get(`${fieldName}Name`)) {
            fd.set(`${fieldName}Name`, fileName)
          }
        })
        onSubmit(fd)
      }}
    >
      <div className="dialog-fields">
        {spec.fields.map((field) => {
          if (field.type === 'supplier') {
            return (
              <SupplierPicker
                key={field.name}
                label={field.label}
                required={field.required}
                defaultCategory={field.supplierCategory}
                standaloneNew={field.standaloneNew}
              />
            )
          }
          const id = `${page.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${field.name}`
          return (
            <div className={`record-form-field${field.wide ? ' record-form-field-wide' : ''}`} key={field.name}>
              <label htmlFor={id}>
                {field.label}
                {field.required && <span aria-hidden="true"> *</span>}
              </label>
              {field.type === 'select' ? (
                <select
                  id={id}
                  name={field.name}
                  required={field.required}
                  defaultValue={field.defaultValue ?? ''}
                >
                  {!field.defaultValue && (
                    <option value="" disabled>
                      Select {field.label.toLowerCase()}
                    </option>
                  )}
                  {field.options?.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              ) : field.type === 'textarea' ? (
                <textarea
                  id={id}
                  name={field.name}
                  required={field.required}
                  placeholder={field.placeholder}
                  defaultValue={field.defaultValue}
                  rows={3}
                />
              ) : field.type === 'file' ? (
                <div className="space-y-1">
                  <Input
                    id={id}
                    name={field.name}
                    type="file"
                    accept={field.accept}
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      setSelectedFileNames((prev) => ({
                        ...prev,
                        [field.name]: file?.name ?? '',
                      }))
                    }}
                  />
                  {selectedFileNames[field.name] && (
                    <span className="block text-[9px] text-[#176f5f]">
                      Attached: {selectedFileNames[field.name]}
                    </span>
                  )}
                </div>
              ) : (
                <Input
                  id={id}
                  name={field.name}
                  type={field.type ?? 'text'}
                  required={field.required}
                  defaultValue={field.defaultValue}
                  min={field.min}
                  step={field.step}
                  placeholder={field.placeholder}
                />
              )}
            </div>
          )
        })}
      </div>
    </form>
  )
}
