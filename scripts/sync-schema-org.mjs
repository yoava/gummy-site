import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { OUT, vocabulary } from './schema-org.mjs';

// Saves the part of the schema.org vocabulary the site uses, for check:site (ADR-017). Needs the network, so it is
// run by hand, never in CI: node scripts/sync-schema-org.mjs TYPE...
const SOURCE = 'https://schema.org/version/latest/schemaorg-current-https.jsonld';
const types = process.argv.slice(2);
if (!types.length) throw new Error('Usage: node scripts/sync-schema-org.mjs TYPE... (every type the site emits)');
const res = await fetch(SOURCE);
if (!res.ok) throw new Error(`${SOURCE} answered ${res.status}`);
const saved = vocabulary((await res.json())['@graph'], types);
await writeFile(OUT, `${JSON.stringify({ source: SOURCE, saved: new Date().toISOString().slice(0, 10), license: 'CC BY-SA 3.0, https://schema.org/docs/terms.html', ...saved }, null, 1)}\n`);
console.log(`${fileURLToPath(OUT)}: ${Object.keys(saved.types).length} types, ${Object.keys(saved.properties).length} properties`);
