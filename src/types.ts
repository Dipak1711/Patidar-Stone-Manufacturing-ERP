export type ID = string
export type PayMode = 'Cash' | 'Bank' | 'UPI'

export interface Base { id: ID; createdAt?: string }

export interface Unit extends Base {
  name: string; type: 'manufacturing' | 'transport'; address: string; phone: string
  manager?: string; invoicePrefix: string; gstin?: string; active: boolean
}
export interface Party extends Base {
  unitId: ID; name: string; phone: string; address: string; gstin?: string
  creditDays: number; openingBalance: number; notes?: string; kind?: string
}
export type Customer = Party
export type Supplier = Party
export interface Contractor extends Base {
  unitId: ID; name: string; phone: string; work: string
  rate: number; drillingRate: number; blastingRate: number; openingBalance: number
}
export type PayType = 'monthly' | 'perTon' | 'daily' | 'custom'
export interface Employee extends Base {
  unitId: ID; name: string; phone: string; department: string; designation: string
  payType: PayType; rate: number; joinDate: string; openingBalance: number; active: boolean
}
export interface Vehicle extends Base {
  unitId: ID; regNo: string; type: string; ownership: string; use: string
  driverId?: ID; capacityTons: number; insuranceExpiry?: string
}
export interface Product extends Base { name: string; rate: number; hsn: string; gst: number }

export interface MiningEntry extends Base {
  date: string; unitId: ID; material: string; contractorId: ID; tons: number; slipNo: string
  vehicleId?: ID; rate: number; drillingRate: number; blastingRate: number
  prodAmount: number; drillAmount: number; blastAmount: number; amount: number; remarks?: string
}
export interface ProductionEntry extends Base {
  date: string; unitId: ID; machine: string; operatorId?: ID; rawTons: number
  outputs: { productId: ID; qty: number }[]; totalOutput: number; remarks?: string
}
export interface DieselIssue extends Base {
  date: string; unitId: ID; target: string; litres: number; driverId?: ID; remarks?: string
}
export interface Expense extends Base {
  date: string; unitId: ID; category: string; description: string; amount: number
  paidTo: string; mode: PayMode; enteredBy: string; attachmentId?: ID
  vehicleId?: ID; purchaseId?: ID
}
export interface PurchaseInvoice extends Base {
  unitId: ID; supplierId: ID; invoiceNo: string; date: string; dueDate: string
  category: string; description: string; qty: number; rate: number; amount: number
  gstAmount: number; total: number; litres?: number; attachmentId?: ID; enteredBy: string
}
export interface SaleLine { productId?: ID; description?: string; qty: number; rate: number; amount: number }
export interface SalesInvoice extends Base {
  unitId: ID; customerId: ID; invoiceNo: string; date: string; dueDate: string
  billType: 'tax' | 'cash'; quick: boolean; lines: SaleLine[]
  subtotal: number; discount: number; royalty: number; gstPercent: number; gstAmount: number
  total: number; vehicleNo?: string; remarks?: string; attachmentId?: ID
}
export type PartyType = 'customer' | 'supplier' | 'contractor' | 'employee' | 'other'
export interface Payment extends Base {
  date: string; unitId: ID; direction: 'in' | 'out'; mode: PayMode
  partyType: PartyType; partyId: ID; refType?: 'sale' | 'purchase' | 'trip'; refId?: ID
  amount: number; remarks?: string; refNo?: string; enteredBy: string
}
export interface SalaryEntry extends Base {
  date: string; unitId: ID; employeeId: ID; type: 'earning' | 'advance' | 'payment' | 'deduction'
  month: string; amount: number; mode?: PayMode; days?: number; tons?: number; rate?: number; remarks?: string
}
export interface TransportEntry extends Base {
  date: string; unitId: ID; kind: 'internal' | 'carting'; vehicleId: ID; driverId?: ID
  from: string; to: string; material: string; tons: number; trips: number
  customerId?: ID; rate?: number; amount: number; remarks?: string
}
export interface LedgerAdjustment extends Base {
  date: string; unitId: ID; partyType: PartyType; partyId: ID; effect: 'increase' | 'decrease'; amount: number; remarks: string
}
export interface Attachment extends Base { name: string; mime: string; data: string }
export interface AppUser extends Base {
  name: string; username: string; passwordHash: string; role: Role
  unitIds: ID[]; permissions: Permissions; active: boolean
}
export interface BackupRecord extends Base { at: string; kind: 'export' | 'import' | 'reset'; note: string; size: number }
export interface AuditEntry extends Base { at: string; user: string; action: 'add' | 'edit' | 'delete'; collection: string; summary: string }
export interface Settings extends Base {
  companyName: string; ownerName: string; phone: string; address: string; gstin: string
  bankDetails: string; openingCash: number; openingBank: number; defaultCreditDays: number
  invoiceTerms: string
}

export type Role = 'owner' | 'manager' | 'accountant' | 'employee'
export type Action = 'view' | 'add' | 'edit' | 'delete'
export type ModuleKey =
  | 'dashboard' | 'expenses' | 'mining' | 'plant' | 'vehicles' | 'diesel' | 'staff'
  | 'sales' | 'purchases' | 'payments' | 'accounting' | 'transport' | 'reports'
  | 'units' | 'users' | 'backup'
export type Permissions = Partial<Record<ModuleKey, Partial<Record<Action, boolean>>>>

/** one entry of a manageable dropdown list (Machines, Materials, Departments...) */
export interface DropdownItem extends Base { list: string; value: string }
