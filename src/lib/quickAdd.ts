import type { QuickAdd } from '../components/form'
import type { AllData } from './store'
import { listOpts } from './lists'
import { today } from './utils'

const num = (x: any) => Number(x) || 0
const unitOf = (d: AllData, form: any) => form?.unitId || d.manufacturing_units[0]?.id || ''

/** small "add new" boxes shown by the "+" button beside a dropdown */
export const qaEmployee = (d: AllData, dept = 'Plant'): QuickAdd => ({
  title: 'Add Staff / Operator', collection: 'employees',
  fields: [
    { name: 'name', label: 'Name', required: true, placeholder: 'Full name' },
    { name: 'designation', label: 'Work / Designation', placeholder: 'Operator, Driver...' },
    { name: 'phone', label: 'Mobile', type: 'tel' },
    { name: 'department', label: 'Department', type: 'select', options: listOpts(d, 'departments'), init: dept },
  ],
  make: (v, f) => ({ unitId: unitOf(d, f), name: v.name.trim(), phone: v.phone, department: v.department || dept, designation: v.designation, payType: 'monthly', rate: 0, joinDate: today(), openingBalance: 0, active: true }),
})
export const qaVehicle = (d: AllData, use = 'Mine to Plant'): QuickAdd => ({
  title: 'Add Truck / Vehicle', collection: 'vehicles',
  fields: [
    { name: 'regNo', label: 'Vehicle number', required: true, placeholder: 'GJ-05-AB-1234' },
    { name: 'type', label: 'Vehicle type', type: 'select', options: listOpts(d, 'vehicle_types'), init: listOpts(d, 'vehicle_types')[0]?.value || '' },
    { name: 'capacityTons', label: 'Capacity (tons)', type: 'number', init: '25' },
  ],
  make: (v, f) => ({ unitId: unitOf(d, f), regNo: v.regNo.trim().toUpperCase(), type: v.type, ownership: 'Own', use, driverId: '', capacityTons: num(v.capacityTons), insuranceExpiry: '' }),
})
export const qaContractor = (d: AllData): QuickAdd => ({
  title: 'Add Contractor / Team', collection: 'contractors',
  fields: [
    { name: 'name', label: 'Contractor / Team name', required: true },
    { name: 'phone', label: 'Mobile', type: 'tel' },
    { name: 'work', label: 'Type of work', type: 'select', options: listOpts(d, 'work_types'), init: listOpts(d, 'work_types')[0]?.value || '' },
    { name: 'rate', label: 'Production rate / ton', type: 'number' },
    { name: 'drillingRate', label: 'Drilling rate / ton', type: 'number' },
    { name: 'blastingRate', label: 'Blasting rate / ton', type: 'number' },
  ],
  make: (v, f) => ({ unitId: unitOf(d, f), name: v.name.trim(), phone: v.phone, work: v.work, rate: num(v.rate), drillingRate: num(v.drillingRate), blastingRate: num(v.blastingRate), openingBalance: 0 }),
})
export const qaCustomer = (d: AllData): QuickAdd => ({
  title: 'Add Customer', collection: 'customers',
  fields: [
    { name: 'name', label: 'Customer name', required: true },
    { name: 'phone', label: 'Mobile', type: 'tel' },
    { name: 'kind', label: 'Customer type', type: 'select', options: listOpts(d, 'customer_types'), init: listOpts(d, 'customer_types')[0]?.value || '' },
  ],
  make: (v, f) => ({ unitId: unitOf(d, f), name: v.name.trim(), phone: v.phone, address: '', gstin: '', kind: v.kind, creditDays: 0, openingBalance: 0 }),
})
export const qaSupplier = (d: AllData): QuickAdd => ({
  title: 'Add Supplier', collection: 'suppliers',
  fields: [
    { name: 'name', label: 'Supplier name', required: true },
    { name: 'phone', label: 'Mobile', type: 'tel' },
    { name: 'kind', label: 'Supplies', type: 'select', options: listOpts(d, 'supplier_kinds'), init: listOpts(d, 'supplier_kinds')[0]?.value || '' },
  ],
  make: (v, f) => ({ unitId: unitOf(d, f), name: v.name.trim(), phone: v.phone, address: '', gstin: '', kind: v.kind, creditDays: 0, openingBalance: 0 }),
})
