import assert from 'node:assert/strict';
import { test } from 'node:test';
import saved from './schema-org.json' with { type: 'json' };
import { schemaProblems, vocabulary } from './schema-org.mjs';

const check = (...graph) => schemaProblems({ '@context': 'https://schema.org', '@graph': graph }, saved);
const org = { '@type': 'Organization', '@id': '#o', name: 'Gummy' };

test('known types and properties pass, inherited ones and references included', () => {
  assert.deepEqual(check(org, { '@type': 'WebSite', name: 'Gummy', url: 'https://gummy.page/', inLanguage: 'en', publisher: { '@id': '#o' } }), []);
});

test('unknown types and properties fail, at any depth', () => {
  assert.deepEqual(check({ '@type': 'Gummy' }), ['type Gummy is not in the saved schema.org vocabulary']);
  assert.deepEqual(check({ ...org, flavor: 'mint' }), ['Organization has no property flavor']);
  assert.deepEqual(check({ '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, place: 2 }] }), ['ListItem has no property place']);
  assert.deepEqual(check({ ...org, constructor: 'x' }), ['Organization has no property constructor']);
});

test('a real property on the wrong type, or holding the wrong type, fails', () => {
  assert.deepEqual(check({ ...org, codeRepository: 'https://e.f/' }), ['Organization has no property codeRepository']);
  assert.deepEqual(check({ '@type': 'WebSite', '@id': '#w', publisher: { '@id': '#w' } }), ['WebSite publisher does not take a WebSite']);
});

test('empty values, dangling references, nodes without a type and another context fail', () => {
  assert.deepEqual(check({ ...org, url: '' }), ['Organization url is empty']);
  assert.deepEqual(check({ '@type': 'WebSite', publisher: { '@id': '#gone' } }), ['#gone points at nothing on the page']);
  assert.deepEqual(check({ '@type': 'WebSite', publisher: { name: 'x' } }), ['a node has no @type']);
  assert.match(schemaProblems({ '@context': 'http://e.f', '@graph': [] }, saved)[0], /@context/);
});

test('the root holds only a context and a list of nodes', () => {
  const root = (more) => schemaProblems({ '@context': 'https://schema.org', '@graph': [org], ...more }, saved);
  assert.deepEqual(root(), []);
  assert.match(root({ '@type': 'Gummy', flavor: 'mint' }).join(), /the root holds .*@type, flavor/);
  for (const graph of [undefined, {}, [], ['x']]) assert.match(root({ '@graph': graph }).join(), /not a list of nodes/);
});

test('a plain value fails where the property takes a thing or another kind of value', () => {
  assert.deepEqual(check({ '@type': 'WebSite', publisher: false }), ['WebSite publisher does not take false']);
  assert.deepEqual(check({ '@type': 'WebSite', publisher: 'Gummy' }), ['WebSite publisher does not take "Gummy"']);
  assert.deepEqual(check({ ...org, name: 5 }), ['Organization name does not take 5']);
  assert.deepEqual(check({ ...org, url: '/about/' }), ['Organization url does not take "/about/"']);
  assert.deepEqual(check({ '@type': 'ListItem', position: 1, item: 'https://e.f/' }), []);
});

test('vocabulary keeps ancestors, drops superseded properties and refuses an unknown type', () => {
  const ref = (id) => ({ '@id': `schema:${id}` });
  const graph = [
    { ...ref('Thing'), '@type': 'rdfs:Class' },
    { ...ref('Book'), '@type': 'rdfs:Class', 'rdfs:subClassOf': ref('Thing') },
    { ...ref('Car'), '@type': 'rdfs:Class', 'rdfs:subClassOf': ref('Thing') },
    { ...ref('name'), '@type': 'rdf:Property', 'schema:domainIncludes': ref('Thing'), 'schema:rangeIncludes': [ref('Text')] },
    { ...ref('old'), '@type': 'rdf:Property', 'schema:domainIncludes': ref('Book'), 'schema:supersededBy': ref('name') },
    { ...ref('doors'), '@type': 'rdf:Property', 'schema:domainIncludes': ref('Car') },
  ];
  assert.deepEqual(vocabulary(graph, ['Book']), { types: { Book: ['Thing'], Thing: [] }, properties: { name: { on: ['Thing'], takes: ['Text'] } } });
  assert.throws(() => vocabulary(graph, ['Bok']), /no type Bok/);
});
