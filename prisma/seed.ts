import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { hashSecret } from '../src/common/secret-hash';

const prisma = new PrismaClient();

/**
 * Dev fixtures. The POS bootstrap screen is driven by these:
 *   Client Code ODEON · Device Code TILL-07 · secret `till-secret`
 * TILL-99 is deliberately revoked so the generic-failure path is testable.
 */
// Deterministic ids in dev. The device token carries `clientId`, and
// client-backend scopes every row by it — the two seeds MUST agree, so the id
// is pinned here rather than left to cuid().
const ODEON_ID = 'cl_odeon';
const VUE_ID = 'cl_vue';

async function main() {
  const client = await prisma.client.upsert({
    where: { code: 'ODEON' },
    update: {
      backendUrl: process.env.SEED_BACKEND_URL ?? 'http://localhost:4100',
      realtimeUrl: process.env.SEED_REALTIME_URL ?? 'http://localhost:4200',
    },
    create: {
      id: ODEON_ID,
      code: 'ODEON',
      name: 'Odeon UK',
      backendUrl: process.env.SEED_BACKEND_URL ?? 'http://localhost:4100',
      realtimeUrl: process.env.SEED_REALTIME_URL ?? 'http://localhost:4200',
      timezone: 'Europe/London',
      status: 'active',
    },
  });

  const devices = [
    { code: 'TILL-07', type: 'pos', name: 'Front counter till 7', secret: 'till-secret', status: 'active' },
    { code: 'TILL-08', type: 'pos', name: 'Front counter till 8', secret: 'till-secret-8', status: 'active' },
    { code: 'KDS-01', type: 'kds', name: 'Grill station screen', secret: 'kds-secret', status: 'active', stationId: 'grill' },
    { code: 'KDS-02', type: 'kds', name: 'Expo pass screen', secret: 'expo-secret', status: 'active', stationId: 'expo' },
    { code: 'BO-01', type: 'backoffice', name: 'Back office web', secret: 'bo-secret', status: 'active' },
    { code: 'TILL-99', type: 'pos', name: 'Decommissioned till', secret: 'till-secret-99', status: 'revoked' },
  ];

  for (const d of devices) {
    const secretHash = await hashSecret(d.secret);
    await prisma.device.upsert({
      where: { clientId_code: { clientId: client.id, code: d.code } },
      update: { status: d.status, name: d.name, stationId: d.stationId, secretHash },
      create: {
        clientId: client.id,
        code: d.code,
        type: d.type,
        name: d.name,
        status: d.status,
        stationId: d.stationId,
        secretHash,
      },
    });
  }

  // A second tenant, so multi-tenant isolation is exercisable from day one.
  const vue = await prisma.client.upsert({
    where: { code: 'VUE' },
    update: {},
    create: {
      id: VUE_ID,
      code: 'VUE',
      name: 'Vue Cinemas',
      backendUrl: 'http://localhost:4101',
      realtimeUrl: 'http://localhost:4201',
      timezone: 'Europe/London',
      status: 'suspended',
    },
  });
  await prisma.device.upsert({
    where: { clientId_code: { clientId: vue.id, code: 'TILL-01' } },
    update: {},
    create: {
      clientId: vue.id,
      code: 'TILL-01',
      type: 'pos',
      name: 'Vue till 1',
      status: 'active',
      secretHash: await hashSecret('vue-secret'),
    },
  });

  console.log('Seeded directory-service:');
  console.log(`  clientId ${ODEON_ID} — client-backend must seed the same id`);
  console.log('  ODEON / TILL-07 / till-secret   → http://localhost:4100  (resolves)');
  console.log('  ODEON / TILL-99 / till-secret-99 → revoked   (generic failure)');
  console.log('  VUE   / TILL-01 / vue-secret     → suspended client (generic failure)');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
