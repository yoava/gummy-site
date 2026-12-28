// The site's JSON-LD against a saved part of the schema.org vocabulary (ADR-017). Offline; the copy is refreshed by
// scripts/sync-schema-org.mjs.

export const OUT = new URL('./schema-org.json', import.meta.url);

const list = (v) => (v === undefined ? [] : Array.isArray(v) ? v : [v]);
const ids = (v) => list(v).map((x) => x['@id'].replace('schema:', ''));

/** From the full vocabulary: the given types with their ancestors, and every property those may carry. */
export function vocabulary(graph, wanted) {
  const nodes = new Map(graph.map((n) => [n['@id'].replace('schema:', ''), n]));
  const types = {};
  const add = (t) => {
    if (t in types) return;
    const node = nodes.get(t);
    if (!list(node?.['@type']).includes('rdfs:Class')) throw new Error(`schema.org has no type ${t}`);
    types[t] = ids(node['rdfs:subClassOf']).filter((p) => nodes.has(p));
    types[t].forEach(add);
  };
  wanted.forEach(add);
  const properties = {};
  for (const [name, n] of [...nodes].sort(([a], [b]) => (a < b ? -1 : 1))) {
    if (!list(n['@type']).includes('rdf:Property') || n['schema:supersededBy']) continue;
    const on = ids(n['schema:domainIncludes']).filter((t) => t in types);
    if (on.length) properties[name] = { on, takes: ids(n['schema:rangeIncludes']) };
  }
  return { types, properties };
}

const DATA = { Text: 'string', Date: 'string', DateTime: 'string', Time: 'string', Number: 'number', Integer: 'number', Float: 'number', Boolean: 'boolean' };
// A web address may stand for anything: it can name a thing as well as be a value.
const takesPlain = (takes, v) => takes.some((t) => DATA[t] === typeof v) || (typeof v === 'string' && /^https?:\/\/\S+$/.test(v) && takes.some((t) => !(t in DATA)));

/** Problems in one page's JSON-LD: a wrong envelope, unknown types and properties, and values a property does not take. */
export function schemaProblems(data, { types, properties }) {
  const out = [];
  if (data['@context'] !== 'https://schema.org') out.push(`@context is ${data['@context']}`);
  if (Object.keys(data).sort().join() !== '@context,@graph') out.push(`the root holds ${Object.keys(data).join(', ')}, not only @context and @graph`);
  if (!Array.isArray(data['@graph']) || !data['@graph'].length || data['@graph'].some((n) => !n || typeof n !== 'object')) out.push('@graph is not a list of nodes');
  const lineage = (t) => [t, ...(types[t] ?? []).flatMap(lineage)];
  const nodes = [];
  const collect = (v) => {
    if (Array.isArray(v)) v.forEach(collect);
    else if (v && typeof v === 'object') {
      nodes.push(v);
      Object.values(v).forEach(collect);
    }
  };
  collect(data['@graph'] ?? []);
  const byId = new Map(nodes.filter((n) => n['@type'] && n['@id']).map((n) => [n['@id'], n]));
  for (const node of nodes) {
    const type = node['@type'];
    if (type === undefined) {
      if (Object.keys(node).join() !== '@id') out.push('a node has no @type');
      else if (!byId.has(node['@id'])) out.push(`${node['@id']} points at nothing on the page`);
      continue;
    }
    if (!(type in types)) {
      out.push(`type ${type} is not in the saved schema.org vocabulary`);
      continue;
    }
    const line = lineage(type);
    for (const [name, value] of Object.entries(node)) {
      if (['@type', '@id'].includes(name)) continue;
      const p = Object.hasOwn(properties, name) ? properties[name] : null;
      if (!p?.on.some((t) => line.includes(t))) {
        out.push(`${type} has no property ${name}`);
        continue;
      }
      for (const v of list(value)) {
        if (v === null || v === '') out.push(`${type} ${name} is empty`);
        else if (typeof v !== 'object' && !takesPlain(p.takes, v)) out.push(`${type} ${name} does not take ${JSON.stringify(v)}`);
        if (!v || typeof v !== 'object') continue;
        const given = v['@type'] ?? byId.get(v['@id'])?.['@type'];
        if (given in types && !lineage(given).some((t) => p.takes.includes(t))) out.push(`${type} ${name} does not take a ${given}`);
      }
    }
  }
  return out;
}
