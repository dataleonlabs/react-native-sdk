#!/usr/bin/env node
/**
 * Gate `npm audit` — contrôle ISO 27001:2026 A.8.8 (vulnérabilités techniques).
 *
 * `npm audit --audit-level=high` ne sait pas distinguer une faille exploitable
 * dans le SDK publié d'une faille dans l'outillage de build de react-native
 * (metro, dev-middleware, react-devtools-core), tiré comme peerDependency.
 * `--omit=dev` n'aide pas : npm conserve les peerDependencies dans l'arbre.
 *
 * Ce script échoue donc sur toute advisory HIGH/CRITICAL *sauf* celles
 * explicitement inscrites dans le registre d'exceptions `.trivyignore`,
 * qui porte pour chacune sa justification et sa date de revue.
 *
 * Usage :
 *   node scripts/audit-gate.mjs              # gate (exit 1 si faille non couverte)
 *   node scripts/audit-gate.mjs --report-only # rapport seul, exit 0
 */

import { execSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

const ALLOWLIST_FILE = '.trivyignore';
const BLOCKING_SEVERITIES = new Set(['high', 'critical']);
const reportOnly = process.argv.includes('--report-only');

/** Lit les identifiants (GHSA-*, CVE-*) du registre d'exceptions. */
function readAllowlist() {
  if (!existsSync(ALLOWLIST_FILE)) return new Set();
  return new Set(
    readFileSync(ALLOWLIST_FILE, 'utf8')
      .split('\n')
      .map((line) => line.replace(/#.*$/, '').trim())
      .filter(Boolean),
  );
}

/** `npm audit` sort en code non nul dès qu'une faille existe : le JSON est sur stdout. */
function runAudit() {
  try {
    return execSync('npm audit --json', {
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'ignore'],
    });
  } catch (error) {
    if (error.stdout) return error.stdout;
    throw error;
  }
}

/** Aplatit le rapport npm en une advisory unique par identifiant. */
function collectAdvisories(report) {
  const advisories = new Map();
  for (const [pkg, vuln] of Object.entries(report.vulnerabilities ?? {})) {
    for (const via of vuln.via ?? []) {
      // Une entrée `via` en string n'est qu'un renvoi vers un autre paquet.
      if (typeof via !== 'object' || via === null) continue;
      const id = String(via.url ?? '').split('/').pop();
      if (!id || !BLOCKING_SEVERITIES.has(via.severity)) continue;
      advisories.set(id, {
        id,
        pkg: via.name ?? pkg,
        severity: via.severity,
        title: via.title ?? '',
        url: via.url ?? '',
      });
    }
  }
  return [...advisories.values()].sort((a, b) => a.pkg.localeCompare(b.pkg));
}

let report;
try {
  report = JSON.parse(runAudit());
} catch (error) {
  console.error(`::error title=npm audit::sortie illisible — ${error.message}`);
  process.exit(2);
}

const allowlist = readAllowlist();
const advisories = collectAdvisories(report);
const accepted = advisories.filter((a) => allowlist.has(a.id));
const blocking = advisories.filter((a) => !allowlist.has(a.id));

if (accepted.length > 0) {
  console.log(`Exceptions acceptées (${ALLOWLIST_FILE}) : ${accepted.length}`);
  for (const a of accepted) {
    console.log(`  · ${a.severity.padEnd(8)} ${a.pkg.padEnd(24)} ${a.id}`);
  }
  console.log('');
}

if (blocking.length === 0) {
  console.log(`✅ Aucune vulnérabilité HIGH/CRITICAL non couverte (${advisories.length} advisory/ies analysée(s)).`);
  process.exit(0);
}

console.log(`Vulnérabilités HIGH/CRITICAL non couvertes : ${blocking.length}`);
for (const a of blocking) {
  console.log(`  · ${a.severity.padEnd(8)} ${a.pkg.padEnd(24)} ${a.id}  ${a.title}`);
  console.log(`    ${a.url}`);
  console.log(
    `::error title=npm audit (${a.severity})::${a.pkg} — ${a.title || a.id}. ` +
      `Corriger (npm audit fix / montée de version), ou justifier dans ${ALLOWLIST_FILE}.`,
  );
}

process.exit(reportOnly ? 0 : 1);
