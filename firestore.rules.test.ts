// Security rules test specification for ARTIC Command Center
// Verifies the 12 Dirty Dozen payloads against firestore.rules invariants.

export interface SecurityTestCase {
  id: number;
  name: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  description: string;
}

export const DIRTY_DOZEN_TESTS: SecurityTestCase[] = [
  { id: 1, name: 'Unauthenticated Santri Get', collection: 'santri', operation: 'get', expected: 'PERMISSION_DENIED', description: 'Anonymous read of santri PII must fail.' },
  { id: 2, name: 'Unauthenticated Santri List', collection: 'santri', operation: 'list', expected: 'PERMISSION_DENIED', description: 'Anonymous list of santri collection must fail.' },
  { id: 3, name: 'Self-Assigned Superadmin', collection: 'staffUsers', operation: 'create', expected: 'PERMISSION_DENIED', description: 'Creating own superadmin doc without admin/invite must fail.' },
  { id: 4, name: 'Unverified Email Spoof', collection: 'settings', operation: 'update', expected: 'PERMISSION_DENIED', description: 'email_verified=false must be rejected even with admin email.' },
  { id: 5, name: 'Shadow Field Injection', collection: 'programs', operation: 'create', expected: 'PERMISSION_DENIED', description: 'Extra undeclared keys must be rejected by hasOnly().' },
  { id: 6, name: 'Path ID Poisoning', collection: 'santri', operation: 'create', expected: 'PERMISSION_DENIED', description: 'Invalid doc ID characters must fail isValidId().' },
  { id: 7, name: 'String Size Exhaustion', collection: 'inovasi', operation: 'create', expected: 'PERMISSION_DENIED', description: 'Oversized description string (>2000 chars) must fail.' },
  { id: 8, name: 'Unbounded Array Injection', collection: 'santri', operation: 'update', expected: 'PERMISSION_DENIED', description: 'Array exceeding bounded size must fail.' },
  { id: 9, name: 'Penilaian Type Confusion', collection: 'penilaian', operation: 'update', expected: 'PERMISSION_DENIED', description: 'String value for numeric nilaiAkhir must fail.' },
  { id: 10, name: 'Pembina Deleting StaffUser', collection: 'staffUsers', operation: 'delete', expected: 'PERMISSION_DENIED', description: 'Non-admin pembina cannot delete staff accounts.' },
  { id: 11, name: 'Private Event Scrape', collection: 'events', operation: 'get', expected: 'PERMISSION_DENIED', description: 'Public get on tampilDiPublik=false event must fail.' },
  { id: 12, name: 'Pembina Phone Scrape', collection: 'pembina', operation: 'list', expected: 'PERMISSION_DENIED', description: 'Public list on pembina PII collection must fail.' },
];
