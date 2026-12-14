'use client'

import { useMemo, useState } from 'react'
import { readUploadedFile, type UploadedFilePayload } from '@/components/school-ops/document-preview'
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

const FORM_META_CREATE: Record<string, { title: string; description: string }> = {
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

const FORM_META_EDIT: Record<string, { title: string; description: string }> = {
  Students: {
    title: 'Edit student record',
    description: 'Update student identity, route, assigned bus, guardian contact or enrolment status.',
  },
  Attendance: {
    title: 'Log linked evidence correction',
    description: 'Original scan/manual evidence stays preserved in the audit trail while appending an authorised correction.',
  },
  Staff: {
    title: 'Edit staff profile & role',
    description: 'Update employee details, campus branch, system role or employment status.',
  },
  'Trips & routes': {
    title: 'Edit trip & route assignment',
    description: 'Update schedule, assigned vehicle, driver, status or actual departure/arrival times.',
  },
  Inspections: {
    title: 'Edit vehicle inspection record',
    description: 'Update inspection metadata, passed checklist count, overall result or defect notes.',
  },
  Repairs: {
    title: 'Edit repair job',
    description: 'Update priority, workshop, cost estimates, job status or safety defect notes.',
  },
  Inventory: {
    title: 'Edit workshop inventory item',
    description: 'Adjust stock quantity, minimum threshold, unit cost, SKU or supplier details.',
  },
  Suppliers: {
    title: 'Edit supplier profile',
    description: 'Update supplier contact, tax numbers, payment terms or operational status.',
  },
  'Fuel & costs': {
    title: 'Edit fuel or operating expense',
    description: 'Update amount, fuel litres, odometer, vendor, receipt reference or approval status.',
  },
}

export function getRecordFormSpec(page: string, isEdit = false) {
  return isEdit ? (FORM_META_EDIT[page] ?? FORM_META_CREATE[page]) : FORM_META_CREATE[page]
}

export function RecordForm({
  page,
  onSubmit,
  initialValues,
  isEdit = false,
}: {
  page: string
  onSubmit: (data: FormData) => void
  initialValues?: Record<string, string | number | undefined>
  isEdit?: boolean
}) {
  const {
    vehicles,
    drivers,
    routes,
    students,
    trips,
    guardians,
    staffMembers,
    repairs,
    inventory,
    activeBranch,
    schoolCampuses,
    getDriverEligibility,
  } = useSchoolOps()

  const [selectedFiles, setSelectedFiles] = useState<Record<string, UploadedFilePayload | null>>({})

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
    const guardianOptions: FieldOption[] = guardians.map((g) => ({
      value: g.id,
      label: `${g.fullName} (${g.accountCode})`,
    }))
    const defaultBranch = activeBranch === 'All campuses' ? (schoolCampuses[0] ?? 'Main Campus') : activeBranch

    const init = (key: string, fallback?: string) => {
      const v = initialValues?.[key]
      return v !== undefined && v !== null && String(v) !== '' ? String(v) : fallback
    }

    switch (page) {
      case 'Students':
        return {
          ...(isEdit ? FORM_META_EDIT.Students : FORM_META_CREATE.Students),
          fields: [
            req('student', 'Student full name', 'text', { placeholder: 'e.g. Halima Bakari', defaultValue: init('student') }),
            req('studentId', 'Admission number', 'text', { defaultValue: init('studentId', `GD-2026-0${students.length + 315}`) }),
            req('class', 'Class / stream', 'text', { placeholder: 'Standard 4A', defaultValue: init('class') }),
            opt('academicYear', 'Academic year', 'text', { defaultValue: init('academicYear', '2026') }),
            req('branch', 'Campus / branch', 'select', { defaultValue: init('branch', defaultBranch), options: options(...schoolCampuses) }),
            req('route', 'Assigned route', 'select', { defaultValue: init('route', routes[0]?.code ?? 'R-04'), options: routeOptions }),
            req('boardingPoint', 'Boarding stop', 'text', { placeholder: 'e.g. Mbezi Mwisho', defaultValue: init('boardingPoint') }),
            req('bus', 'Assigned bus', 'select', { defaultValue: init('bus', vehicles[0]?.id ?? ''), options: vehicleOptions }),
            req('parentId', 'Parent portal link', 'select', {
              defaultValue: init('parentId', guardians[0]?.id ?? 'par-001'),
              options: guardianOptions.length ? guardianOptions : [{ value: 'par-001', label: 'Hassan Abdallah (par-001)' }],
            }),
            req('guardian', 'Primary guardian name', 'text', { placeholder: 'e.g. Hassan Abdallah', defaultValue: init('guardian') }),
            req('relationship', 'Relationship', 'select', { defaultValue: init('relationship', 'Parent'), options: options('Parent', 'Guardian', 'Relative', 'Other') }),
            req('guardianPhone', 'Guardian phone', 'tel', { placeholder: '+255 7XX XXX XXX', defaultValue: init('guardianPhone') }),
            opt('guardianEmail', 'Guardian email', 'email', { placeholder: 'parent@example.com', defaultValue: init('guardianEmail') }),
            req('notificationPreference', 'Preferred alert channel', 'select', { defaultValue: init('notificationPreference', 'SMS'), options: options('SMS', 'WhatsApp', 'Email', 'Push') }),
            req('status', 'Enrolment status', 'select', { defaultValue: init('status', 'Active'), options: options('Active', 'Draft', 'Pending', 'Inactive') }),
          ],
        }
      case 'Attendance':
        if (isEdit) {
          return {
            ...FORM_META_EDIT.Attendance,
            fields: [
              req('correctedState', 'Corrected evidence state', 'select', {
                defaultValue: init('correctedState', 'Verified'),
                options: options('Verified', 'Manual entry', 'Missing evidence', 'Excused absence'),
              }),
              req('correctedTime', 'Corrected event time', 'time', { defaultValue: init('correctedTime', '07:15') }),
              req('reason', 'Authorised correction reason', 'textarea', {
                wide: true,
                defaultValue: init('reason', ''),
                placeholder: 'Explain why this linked audit correction is being recorded…',
              }),
            ],
          }
        }
        return {
          ...FORM_META_CREATE.Attendance,
          fields: [
            req('studentId', 'Student', 'select', { defaultValue: init('studentId', students[0]?.id ?? ''), options: studentOptions }),
            req('tripId', 'Scheduled trip', 'select', { defaultValue: init('tripId', trips[0]?.id ?? ''), options: tripOptions }),
            req('eventType', 'Transport stage', 'select', {
              defaultValue: init('eventType', 'Morning boarding'),
              options: options('Morning boarding', 'Arrival at school', 'Afternoon boarding', 'Arrival at home stop'),
            }),
            req('method', 'Verification method', 'select', { defaultValue: init('method', 'QR scan'), options: options('QR scan', 'Manual list') }),
            req('recorderName', 'Recorded by', 'text', { defaultValue: init('recorderName', 'Rehema Peter') }),
            opt('manualReason', 'Manual fallback reason (required for Manual list)', 'textarea', {
              wide: true,
              defaultValue: init('manualReason'),
              placeholder: 'Explain why QR scan could not be used (e.g. badge left at home, scanner glare)',
            }),
          ],
        }
      case 'Staff':
        return {
          ...(isEdit ? FORM_META_EDIT.Staff : FORM_META_CREATE.Staff),
          fields: [
            req('staff', 'Full name', 'text', { placeholder: 'e.g. Musa Abdallah', defaultValue: init('staff') }),
            req('staffId', 'Staff / employee number', 'text', { defaultValue: init('staffId', `STF-0${staffMembers.length + 1}`) }),
            req('phone', 'Phone number', 'tel', { placeholder: '+255 7XX XXX XXX', defaultValue: init('phone') }),
            req('email', 'Work email', 'email', { placeholder: 'name@mwangaza.ac.tz', defaultValue: init('email') }),
            req('branch', 'Campus / branch', 'select', { defaultValue: init('branch', defaultBranch), options: options(...schoolCampuses) }),
            req('department', 'Department', 'select', {
              defaultValue: init('department', 'Transport'),
              options: options('Transport', 'Teaching', 'Leadership', 'Finance', 'Workshop', 'Human Resources', 'Administration'),
            }),
            req('role', 'System role', 'select', { defaultValue: init('role', 'Driver'), options: ALL_ROLES.map((r) => ({ label: r, value: r })) }),
            req('status', 'Employment status', 'select', { defaultValue: init('status', 'Active'), options: options('Active', 'On leave', 'Suspended', 'Invited') }),
            ...(!isEdit
              ? [
                  opt('licenceNumber', 'Driving licence number (if Driver)', 'text', { placeholder: 'DL-TZ-...' }),
                  opt('licenceClass', 'Licence class (if Driver)', 'text', { placeholder: 'C1 · PSV' }),
                  opt('licenceExpiry', 'Licence expiry date (if Driver)', 'date'),
                ]
              : []),
          ],
        }
      case 'Trips & routes':
        return {
          ...(isEdit ? FORM_META_EDIT['Trips & routes'] : FORM_META_CREATE['Trips & routes']),
          fields: [
            req('trip', 'Trip name', 'text', { placeholder: 'e.g. Morning pickup · R-04', defaultValue: init('trip') }),
            req('routeCode', 'Route', 'select', { defaultValue: init('routeCode', routes[0]?.code ?? 'R-04'), options: routeOptions }),
            req('direction', 'Trip direction', 'select', { defaultValue: init('direction', 'Morning pickup'), options: options('Morning pickup', 'Afternoon return') }),
            req('serviceDate', 'Service date', 'date', { defaultValue: init('serviceDate', TODAY_ISO) }),
            req('departure', 'Planned departure', 'time', { defaultValue: init('departure', '06:30') }),
            req('vehicleId', 'Assigned vehicle', 'select', { defaultValue: init('vehicleId', vehicles[0]?.id ?? ''), options: vehicleOptions }),
            req('driverId', 'Assigned driver', 'select', { defaultValue: init('driverId', drivers[0]?.id ?? ''), options: driverOptions }),
            opt('attendant', 'Bus attendant', 'text', { defaultValue: init('attendant', 'Rehema Peter') }),
            req('studentCount', 'Expected students', 'number', { defaultValue: init('studentCount', '24'), min: '0', step: '1' }),
            opt('distanceKm', 'Estimated distance (km)', 'number', { defaultValue: init('distanceKm', '18'), min: '1', step: '1' }),
            ...(isEdit
              ? [
                  req('status', 'Trip status', 'select', {
                    defaultValue: init('status', 'Scheduled'),
                    options: options('Scheduled', 'In Progress', 'Completed', 'Cancelled'),
                  }),
                  opt('actualStart', 'Actual departure time', 'time', { defaultValue: init('actualStart') }),
                  opt('actualArrival', 'Actual arrival time', 'time', { defaultValue: init('actualArrival') }),
                ]
              : []),
          ],
        }
      case 'Inspections':
        return {
          ...(isEdit ? FORM_META_EDIT.Inspections : FORM_META_CREATE.Inspections),
          fields: [
            req('vehicleId', 'Vehicle', 'select', { defaultValue: init('vehicleId', vehicles[0]?.id ?? ''), options: vehicleOptions }),
            req('inspector', 'Inspector / driver name', 'text', { defaultValue: init('inspector', drivers[0]?.fullName ?? 'Joseph Mushi') }),
            req('date', 'Inspection date', 'date', { defaultValue: init('date', TODAY_ISO) }),
            req('time', 'Inspection time', 'time', { defaultValue: init('time', '06:00') }),
            req('mileage', 'Current odometer (km)', 'number', { defaultValue: init('mileage', String(vehicles[0]?.odometerKm ?? 48220)), min: '0', step: '1' }),
            ...(isEdit
              ? [
                  req('passedItems', 'Checklist items passed (out of 10)', 'number', { defaultValue: init('passedItems', '10'), min: '0', step: '1' }),
                ]
              : INSPECTION_ITEMS.map((item) =>
                  req(item.toLowerCase().replaceAll(' ', '_'), item, 'select', {
                    defaultValue: 'Good',
                    options: options('Good', 'Defect'),
                  }),
                )),
            req('result', 'Overall inspection result', 'select', { defaultValue: init('result', 'Good'), options: options('Good', 'Defect', 'Restricted') }),
            opt('evidenceFile', 'Inspection sheet / defect photo', 'file', { accept: '.pdf,.jpg,.jpeg,.png', wide: true }),
            opt('defectNotes', 'Defect notes / corrective action', 'textarea', { wide: true, defaultValue: init('defectNotes'), placeholder: 'Detail any defects found during pre-trip inspection' }),
          ],
        }
      case 'Repairs':
        return {
          ...(isEdit ? FORM_META_EDIT.Repairs : FORM_META_CREATE.Repairs),
          fields: [
            req('job', 'Repair job code', 'text', { defaultValue: init('job', `RJ-2026-0${43 + repairs.length}`) }),
            req('vehicleId', 'Vehicle', 'select', { defaultValue: init('vehicleId', vehicles[0]?.id ?? ''), options: vehicleOptions }),
            req('date', 'Date reported', 'date', { defaultValue: init('date', TODAY_ISO) }),
            req('priority', 'Severity / priority', 'select', { defaultValue: init('priority', 'Normal'), options: options('Low', 'Normal', 'High', 'Critical') }),
            req('supplier', 'Workshop / repair supplier', 'supplier', { wide: true, supplierCategory: 'Workshop & repairs', defaultValue: init('supplierId') }),
            req('estimatedCost', 'Estimated cost (TZS)', 'number', { min: '0', step: '1', placeholder: '250000', defaultValue: init('estimatedCost') }),
            opt('actualCost', 'Actual cost (TZS)', 'number', { defaultValue: init('actualCost', '0'), min: '0', step: '1' }),
            req('status', 'Job status', 'select', { defaultValue: init('status', 'Reported'), options: options('Reported', 'Approved', 'In progress', 'Done', 'Cleared') }),
            req('issue', 'Problem description & safety impact', 'textarea', { wide: true, defaultValue: init('issue'), placeholder: 'Describe mechanical defect, parts needed or safety restriction' }),
            opt('evidenceFile', 'Workshop quote / inspection photo', 'file', { accept: '.pdf,.jpg,.jpeg,.png', wide: true }),
          ],
        }
      case 'Inventory':
        return {
          ...(isEdit ? FORM_META_EDIT.Inventory : FORM_META_CREATE.Inventory),
          fields: [
            req('part', 'Part name / description', 'text', { placeholder: 'e.g. Brake pad set · Coaster', defaultValue: init('part') }),
            req('code', 'Part code / SKU', 'text', { defaultValue: init('code', `PRT-${inventory.length + 10}`) }),
            req('category', 'Category', 'select', { defaultValue: init('category', 'Brakes'), options: options('Brakes', 'Filters', 'Lubricants', 'Tyres', 'Electrical', 'Body parts', 'Other') }),
            req('unit', 'Unit of measure', 'select', { defaultValue: init('unit', 'pcs'), options: options('pcs', 'sets', 'L', 'box', 'pair') }),
            req('quantity', isEdit ? 'Current stock quantity' : 'Quantity received', 'number', { min: '0', step: '0.01', placeholder: '10', defaultValue: init('quantity') }),
            req('minimum', 'Minimum stock threshold', 'number', { min: '0', step: '0.01', defaultValue: init('minimum', '4') }),
            req('unitCost', 'Unit cost (TZS)', 'number', { min: '0', step: '1', placeholder: '45000', defaultValue: init('unitCost') }),
            ...(isEdit
              ? []
              : [
                  req('reference', 'Purchase / delivery note ref', 'text', { placeholder: 'e.g. PO-2026-118' }),
                  req('receivedDate', 'Received date', 'date', { defaultValue: TODAY_ISO }),
                ]),
            req('supplier', 'Supplier', 'supplier', { wide: true, supplierCategory: 'Spare parts', defaultValue: init('supplierId') }),
          ],
        }
      case 'Suppliers':
        if (isEdit) {
          return {
            ...FORM_META_EDIT.Suppliers,
            fields: [
              req('name', 'Supplier / company name', 'text', { defaultValue: init('name') }),
              req('supplierCode', 'Supplier code', 'text', { defaultValue: init('supplierCode') }),
              req('category', 'Category', 'select', {
                defaultValue: init('category', 'Spare parts'),
                options: options('Spare parts', 'Fuel & lubricants', 'Workshop & repairs', 'Tyres & batteries', 'Insurance & licensing', 'General supplies'),
              }),
              req('status', 'Supplier status', 'select', { defaultValue: init('status', 'Active'), options: options('Active', 'Preferred', 'Suspended') }),
              req('contactPerson', 'Contact person', 'text', { defaultValue: init('contactPerson') }),
              req('phone', 'Phone number', 'tel', { defaultValue: init('phone') }),
              opt('email', 'Email address', 'email', { defaultValue: init('email') }),
              req('tinNumber', 'TIN number', 'text', { defaultValue: init('tinNumber') }),
              opt('vrnNumber', 'VRN / Business licence', 'text', { defaultValue: init('vrnNumber') }),
              req('paymentTerms', 'Payment terms', 'select', {
                defaultValue: init('paymentTerms', 'Net 30'),
                options: options('Cash on delivery', 'Net 15', 'Net 30', 'Mobile money', 'Bank transfer'),
              }),
              req('address', 'Physical address', 'text', { defaultValue: init('address') }),
              req('city', 'City / region', 'text', { defaultValue: init('city', 'Dar es Salaam') }),
              opt('bankOrMpesaDetails', 'Bank / M-Pesa settlement details', 'text', { wide: true, defaultValue: init('bankOrMpesaDetails') }),
              opt('notes', 'Supplier notes', 'textarea', { wide: true, defaultValue: init('notes') }),
            ],
          }
        }
        return {
          ...FORM_META_CREATE.Suppliers,
          fields: [
            req('supplier', 'Supplier profile', 'supplier', { wide: true, supplierCategory: 'Spare parts', standaloneNew: true }),
          ],
        }
      case 'Fuel & costs':
        return {
          ...(isEdit ? FORM_META_EDIT['Fuel & costs'] : FORM_META_CREATE['Fuel & costs']),
          fields: [
            req('date', 'Transaction date', 'date', { defaultValue: init('date', TODAY_ISO) }),
            req('vehicleId', 'Vehicle', 'select', { defaultValue: init('vehicleId', vehicles[0]?.id ?? ''), options: vehicleOptions }),
            req('category', 'Expense category', 'select', { defaultValue: init('category', 'Fuel'), options: EXPENSE_CATEGORIES.map((c) => ({ label: c, value: c })) }),
            req('amount', 'Total amount (TZS)', 'number', { min: '1', step: '1', placeholder: '185000', defaultValue: init('amount') }),
            opt('quantity', 'Fuel quantity (litres, if Fuel)', 'number', { min: '0', step: '0.01', placeholder: '62', defaultValue: init('quantity') }),
            opt('odometer', 'Odometer reading (km)', 'number', { min: '0', step: '1', defaultValue: init('odometer', String(vehicles[0]?.odometerKm ?? 48220)) }),
            req('reference', 'Receipt / invoice reference', 'text', { placeholder: 'e.g. FUEL-1035', defaultValue: init('reference') }),
            req('recordedBy', 'Responsible person', 'text', { defaultValue: init('recordedBy', 'Joseph Mushi') }),
            req('approvalStatus', 'Approval status', 'select', { defaultValue: init('approvalStatus', 'Pending'), options: options('Pending', 'Approved', 'Rejected') }),
            req('supplier', 'Vendor / fuel station / supplier', 'supplier', { wide: true, supplierCategory: 'Fuel & lubricants', defaultValue: init('supplierId') }),
            opt('receiptFile', 'Receipt / invoice attachment', 'file', { accept: '.pdf,.jpg,.jpeg,.png', wide: true }),
            req('notes', 'Description / vendor details', 'textarea', { wide: true, defaultValue: init('notes'), placeholder: 'Station, workshop or permit renewal details' }),
          ],
        }
      default:
        return null
    }
  }, [page, isEdit, initialValues, vehicles, drivers, routes, students, trips, guardians, staffMembers.length, repairs.length, inventory.length, activeBranch, getDriverEligibility])

  if (!spec) return null

  return (
    <form
      id="record-form"
      onSubmit={(event) => {
        event.preventDefault()
        const fd = new FormData(event.currentTarget)
        Object.entries(selectedFiles).forEach(([fieldName, meta]) => {
          if (meta) {
            fd.set(fieldName, meta.fileName)
            fd.set(`${fieldName}Name`, meta.fileName)
            fd.set(`${fieldName}__dataUrl`, meta.dataUrl)
            fd.set(`${fieldName}__mime`, meta.mimeType)
            fd.set(`${fieldName}__sizeKb`, String(meta.fileSizeKb))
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
                initialSupplierId={field.defaultValue}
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
                    type="file"
                    accept={field.accept}
                    onChange={async (e) => {
                      const file = e.target.files?.[0]
                      if (!file) {
                        setSelectedFiles((prev) => ({ ...prev, [field.name]: null }))
                        return
                      }
                      try {
                        const meta = await readUploadedFile(file)
                        setSelectedFiles((prev) => ({ ...prev, [field.name]: meta }))
                      } catch {
                        setSelectedFiles((prev) => ({ ...prev, [field.name]: null }))
                      }
                    }}
                  />
                  {selectedFiles[field.name] && (
                    <>
                      <input type="hidden" name={`${field.name}Name`} value={selectedFiles[field.name]?.fileName ?? ''} />
                      <input type="hidden" name={`${field.name}__dataUrl`} value={selectedFiles[field.name]?.dataUrl ?? ''} />
                      <input type="hidden" name={`${field.name}__mime`} value={selectedFiles[field.name]?.mimeType ?? ''} />
                      <input type="hidden" name={`${field.name}__sizeKb`} value={String(selectedFiles[field.name]?.fileSizeKb ?? '')} />
                      <span className="block text-[11.5px] text-[#176f5f]">
                        Attached: {selectedFiles[field.name]?.fileName} ({selectedFiles[field.name]?.fileSizeKb} KB)
                      </span>
                    </>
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
