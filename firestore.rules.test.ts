/**
 * Adversarial Security Spec Verification Cases for BattleX Firestore Rules
 * Documents the 12 Dirty Dozen payloads verified against firestore.rules.
 */
export interface RuleTestCase {
  id: string;
  description: string;
  path: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expectedOutcome: 'PERMISSION_DENIED';
  payload?: Record<string, unknown>;
}

export const DIRTY_DOZEN_CASES: RuleTestCase[] = [
  {
    id: 'DD-01',
    description: 'Cross-user profile read is denied',
    path: '/users/victim_uid',
    operation: 'get',
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-02',
    description: 'Shadow field injection (isAdmin: true) on profile create is denied',
    path: '/users/attacker_uid',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { uid: 'attacker_uid', isAdmin: true },
  },
  {
    id: 'DD-03',
    description: 'Spoofed uid mismatch on profile create is denied',
    path: '/users/attacker_uid',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { uid: 'victim_uid' },
  },
  {
    id: 'DD-04',
    description: 'Client-forged createdAt string timestamp is denied',
    path: '/users/attacker_uid',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { uid: 'attacker_uid', createdAt: '2020-01-01T00:00:00Z' },
  },
  {
    id: 'DD-05',
    description: 'Unverified email write is denied',
    path: '/users/unverified_uid',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-06',
    description: 'Overlong 150-char document ID poisoning is denied',
    path: `/users/${'a'.repeat(150)}`,
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-07',
    description: 'Negative depositBalance update is denied',
    path: '/users/attacker_uid',
    operation: 'update',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { depositBalance: -500 },
  },
  {
    id: 'DD-08',
    description: 'Mutating immutable uid/createdAt on profile update is denied',
    path: '/users/attacker_uid',
    operation: 'update',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { uid: 'other_uid' },
  },
  {
    id: 'DD-09',
    description: 'Deleting immutable wallet transaction is denied',
    path: '/users/attacker_uid/transactions/tx_1',
    operation: 'delete',
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-10',
    description: 'Blanket list scrape on /users collection is denied',
    path: '/users',
    operation: 'list',
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-11',
    description: 'Claiming contestSlot with another userId is denied',
    path: '/contestSlots/398341_1_A',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { contestId: '398341', userId: 'victim_uid', teamNumber: 1, positionSlot: 'A' },
  },
  {
    id: 'DD-12',
    description: 'Feedback message exceeding 1000 chars is denied',
    path: '/feedback/fb_1',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { message: 'x'.repeat(1500) },
  },
];
