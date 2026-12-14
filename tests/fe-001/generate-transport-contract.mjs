import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const contractSource = new URL('../../packages/generated/openapi.json', import.meta.url);
const metadataDestination = new URL('../../apps/miniprogram/transport/contract-statuses.ts', import.meta.url);
const methods = new Set(['get', 'post', 'patch', 'put', 'delete', 'head', 'options']);
const pathItemMetadata = new Set(['parameters', 'summary', 'description', 'servers']);
const types = new Set(['object', 'array', 'string', 'integer', 'number', 'boolean', 'null']);
const scalarKeywords = new Set([
  'type', 'format', 'pattern', 'nullable', 'enum', 'const', 'required',
  'minLength', 'maxLength', 'minimum', 'exclusiveMinimum', 'maximum', 'minItems', 'maxItems',
  'minProperties', 'uniqueItems',
]);
const schemaKeywords = new Set(['items', 'propertyNames', 'contains']);
const unionKeywords = new Set(['anyOf', 'allOf', 'oneOf']);

export function generateTransportContract(document) {
  const schemaIds = new Map();
  const schemas = [];
  const activeReferences = new Set();

  function intern(schema, location) {
    const failure = (message) => new Error(`${location}: ${message}`);
    if (!schema || typeof schema !== 'object' || Array.isArray(schema)) {
      throw failure('unsupported response schema');
    }
    if ('$ref' in schema) {
      const match = /^#\/components\/schemas\/([^/]+)$/.exec(schema.$ref);
      if (!match || Object.keys(schema).length !== 1 || activeReferences.has(match[1])) {
        throw failure(`unsupported response reference ${schema.$ref}`);
      }
      const name = match[1];
      activeReferences.add(name);
      const id = intern(document.components.schemas[name], `${location} → ${name}`);
      activeReferences.delete(name);
      return id;
    }
    const constraints = {};
    for (const [keyword, value] of Object.entries(schema).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)) {
      if (keyword === 'type' && !(Array.isArray(value) ? value : [value]).every((type) => types.has(type))) {
        throw failure(`unsupported response type ${value}`);
      }
      if (keyword === 'format' && value !== 'uuid' && value !== 'date-time') {
        throw failure(`unsupported response format ${value}`);
      }
      if (keyword === 'pattern') new RegExp(value, 'u');
      if ((keyword === 'enum' && !value.every(isScalar)) || (keyword === 'const' && !isScalar(value))) {
        throw failure(`unsupported ${keyword} containing a composite value`);
      }
      if (scalarKeywords.has(keyword)) {
        constraints[keyword] = value;
      } else if (unionKeywords.has(keyword)) {
        constraints[keyword] = value.map((branch, index) => intern(branch, `${location}.${keyword}[${index}]`));
      } else if (keyword === 'properties') {
        constraints[keyword] = Object.fromEntries(Object.entries(value).map(([name, child]) =>
          [name, intern(child, `${location}.properties.${name}`)]));
      } else if (schemaKeywords.has(keyword) || (keyword === 'additionalProperties' && typeof value !== 'boolean')) {
        constraints[keyword] = intern(value, `${location}.${keyword}`);
      } else if (keyword === 'additionalProperties') {
        constraints[keyword] = value;
      } else {
        throw failure(`unsupported response schema keyword ${keyword}`);
      }
    }
    const serial = JSON.stringify(constraints);
    const existing = schemaIds.get(serial);
    if (existing !== undefined) return existing;
    // JavaScript source treats a literal __proto__ property specially.
    if (serial.includes('"__proto__":')) throw failure('unsupported __proto__ schema property');
    const id = schemas.length;
    schemas.push(serial);
    schemaIds.set(serial, id);
    return id;
  }

  const responses = {};
  for (const [path, item] of Object.entries(document.paths)) {
    responses[path] = {};
    for (const [method, operation] of Object.entries(item)) {
      if (pathItemMetadata.has(method)) continue;
      if (!methods.has(method)) throw new Error(`Unsupported path item: ${path} ${method}`);
      const statuses = {};
      responses[path][method] = statuses;
      for (const [status, response] of Object.entries(operation.responses)) {
        const location = `${method.toUpperCase()} ${path} ${status}`;
        if (!/^[1-5][0-9]{2}$/.test(status) || !response || '$ref' in response) {
          throw new Error(`${location}: unsupported response declaration`);
        }
        if (response.content === undefined) {
          statuses[status] = null;
          continue;
        }
        const media = Object.keys(response.content);
        if (media.length !== 1 || media[0] !== 'application/json') {
          throw new Error(`${location}: unsupported response media ${media.join(', ')}`);
        }
        statuses[status] = intern(response.content[media[0]].schema, `${location} ${media[0]}`);
      }
    }
  }
  return { responses, schemas };
}

function isScalar(value) {
  return value === null || ['string', 'number', 'boolean'].includes(typeof value);
}

export function renderTransportContract({ responses, schemas }) {
  return `// Generated from packages/generated/openapi.json. Run node tests/fe-001/generate-transport-contract.mjs.\n`
    + `import type { ResponseSchema } from './response-contract';\n\n`
    + `// Each status maps to its application/json schema index or null for no content.\n`
    + `export const operationResponses: Readonly<Record<string, Record<string, Record<number, number | null>>>> = {\n`
    + Object.entries(responses).map(([path, operations]) => `  ${JSON.stringify(path)}: ${JSON.stringify(operations)},\n`).join('')
    + `};\n\nexport const responseSchemas: readonly ResponseSchema[] = [\n`
    + schemas.map((schema) => `  ${schema},\n`).join('')
    + `];\n`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const document = JSON.parse(readFileSync(contractSource, 'utf8'));
  writeFileSync(metadataDestination, renderTransportContract(generateTransportContract(document)));
}
