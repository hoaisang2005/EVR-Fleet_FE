import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FE_ROOT = path.resolve(__dirname, '..');
const BE_CONTROLLERS_DIR = path.resolve(FE_ROOT, '..', 'EVR', 'src', 'main', 'java', 'com', 'group7', 'evr', 'controllers');

function walkFiles(dir, exts) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full, exts));
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      results.push(full);
    }
  }
  return results;
}

function normalizePath(raw) {
  return raw
    .replace(/\$\{[^}]+\}/g, '{id}')
    .replace(/:\w+/g, '{id}')
    .replace(/\{[^}]+\}/g, '{id}')
    .replace(/\/+/g, '/')
    .replace(/\/$/, '') || '/';
}

test('Frontend constants export all required status & charger label maps', async () => {
  const constantsPath = path.join(FE_ROOT, 'src', 'utils', 'constants.js');
  const content = fs.readFileSync(constantsPath, 'utf8');

  for (const symbol of [
    'ROUTES',
    'USER_ROLES',
    'CONTRACT_STATUS',
    'BOOKING_STATUS',
    'CHARGING_PORT_STATUS',
    'CHARGER_TYPE_LABELS',
    'CHARGING_PORT_STATUS_LABELS',
    'BOOKING_STATUS_LABELS',
    'CONTRACT_STATUS_LABELS',
  ]) {
    assert.match(content, new RegExp(`export const ${symbol}\\b`), `Missing export ${symbol}`);
  }
});

test('Every endpoint in EVR-FE/src/services/api/endpoints.js exists in Backend Controllers', () => {
  const backendPaths = new Set();
  const controllerFiles = walkFiles(BE_CONTROLLERS_DIR, ['.java']);

  for (const file of controllerFiles) {
    const src = fs.readFileSync(file, 'utf8');
    const classPrefixMatch = src.match(/@RequestMapping\(\s*"([^"]+)"\s*\)/);
    const classPrefix = classPrefixMatch ? classPrefixMatch[1].replace(/^\/api/, '') : '';

    const mappingRegex = /@(?:Get|Post|Put|Delete|Patch)Mapping\(\s*"([^"]+)"\s*\)/g;
    let m;
    while ((m = mappingRegex.exec(src)) !== null) {
      const fullPath = normalizePath(`${classPrefix}${m[1]}`);
      backendPaths.add(fullPath);
    }
  }

  const endpointsFile = fs.readFileSync(path.join(FE_ROOT, 'src', 'services', 'api', 'endpoints.js'), 'utf8');
  const feEndpoints = [];
  const staticRe = /:\s*'(\/[^']+)'/g;
  const templateRe = /:\s*\([^)]*\)\s*=>\s*`(\/[^`]+)`/g;
  let m;
  while ((m = staticRe.exec(endpointsFile)) !== null) feEndpoints.push(m[1]);
  while ((m = templateRe.exec(endpointsFile)) !== null) feEndpoints.push(m[1]);

  assert.ok(feEndpoints.length >= 50, `Expected >= 50 endpoints, found ${feEndpoints.length}`);

  const missing = feEndpoints.filter((ep) => !backendPaths.has(normalizePath(ep)));
  assert.deepEqual(missing, [], `Frontend endpoints missing in Backend controllers: ${missing.join(', ')}`);
});

test('No stale pricePerHour or deprecated /staff/bookings/check-in references remain in Frontend', () => {
  const srcFiles = walkFiles(path.join(FE_ROOT, 'src'), ['.js', '.jsx']);
  const staleHits = [];

  for (const file of srcFiles) {
    const content = fs.readFileSync(file, 'utf8');
    if (content.includes('pricePerHour')) {
      staleHits.push(`${path.relative(FE_ROOT, file)}: pricePerHour`);
    }
    if (content.includes('/staff/bookings/check-in') || content.includes('/staff/bookings/return')) {
      staleHits.push(`${path.relative(FE_ROOT, file)}: deprecated /staff/bookings/(check-in|return)`);
    }
  }

  assert.deepEqual(staleHits, [], `Found stale references: ${staleHits.join('; ')}`);
});

test('AppRoutes.jsx registers all core Direct Contract, Charging Station, Staff, and Admin routes', () => {
  const routesSrc = fs.readFileSync(path.join(FE_ROOT, 'src', 'routes', 'AppRoutes.jsx'), 'utf8');
  const requiredRoutes = [
    '/stations/:id/charging-ports',
    '/contracts/create',
    '/contracts/history',
    '/contracts/:id',
    '/contracts/:id/modify',
    '/contracts/:id/settlement',
    '/bookings/create',
    '/bookings/history',
    '/bookings/:id',
    '/staff/contracts/check-in',
    '/staff/contracts/return',
    '/staff/contracts',
    '/staff/bookings',
    '/admin/charging-ports',
    '/admin/contracts',
    '/admin/contracts/:id',
    '/admin/reports/charging',
    '/admin/customers',
    '/admin/staff/schedule/create',
  ];

  for (const route of requiredRoutes) {
    assert.ok(routesSrc.includes(`path="${route}"`), `Missing route in AppRoutes.jsx: ${route}`);
  }
});

test('dateTime helpers convert dd/mm/yyyy and dd/mm/yyyy HH:mm reliably', async () => {
  const { formatIsoToDisplay, parseDisplayToIso } = await import('../src/utils/dateTime.js');

  assert.equal(formatIsoToDisplay('2026-12-11', false), '11/12/2026');
  assert.equal(formatIsoToDisplay('2026-12-11T12:30', true), '11/12/2026 12:30');
  assert.equal(parseDisplayToIso('11/12/2026', false), '2026-12-11');
  assert.equal(parseDisplayToIso('11/12/2026 12:30', true), '2026-12-11T12:30');
  assert.equal(parseDisplayToIso('5/2/2026 9:05', true), '2026-02-05T09:05');
  assert.equal(parseDisplayToIso('31/02/2026', false), null);
  assert.equal(parseDisplayToIso('11/12/2026 25:00', true), null);
});
