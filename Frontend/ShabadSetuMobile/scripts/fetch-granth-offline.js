/**
 * Phase 1 Dev-Time Granth Offline Sync & Audit Script (Gated by License Verification)
 *
 * IMPORTANT:
 * - Do NOT run bulk downloads against upstream Gurbani APIs until licensing and
 *   storage permissions are explicitly verified (`--confirm-license` flag).
 * - Do NOT commit API keys into the repository; pass via environment variable if permitted.
 */

const fs = require('node:fs');
const path = require('node:path');

const args = process.argv.slice(2);
const hasLicenseConfirmation = args.includes('--confirm-license');
const sourceArg = args.find((a) => a.startsWith('--source='))?.split('=')[1] || 'G';

const SOURCE_MAX_PAGES = {
  G: 1430,
  D: 1428,
  B: 40,
  N: 100,
  A: 1050,
};

if (!hasLicenseConfirmation) {
  console.error(
    [
      'ABORTED: Bulk scripture download requires explicit licensing & storage confirmation.',
      'Verified status:',
      ' - 17 Nitnem/Sundar Gutka JSON files are already bundled locally in src/data/nitnem/.',
      ' - Upstream iGranth API requires an active API key and developer portal permission.',
      ' - GurbaniNow / Shabad OS / BaniDB open-source data is recommended for bulk offline bundling.',
      'Re-run with --confirm-license --source=G once source permissions are confirmed.',
    ].join('\n')
  );
  process.exit(1);
}

const outDir = path.resolve(__dirname, '../src/data/scripture', sourceArg);
fs.mkdirSync(outDir, { recursive: true });
console.log(
  `Ready to sync source ${sourceArg} (1..${SOURCE_MAX_PAGES[sourceArg] || 1430}) into ${outDir}`
);
