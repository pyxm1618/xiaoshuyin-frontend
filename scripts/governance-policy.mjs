import { createHash } from 'node:crypto';
import { closeSync, fstatSync, lstatSync, openSync, readFileSync, readSync } from 'node:fs';
import { extname, join } from 'node:path';
import ts from 'typescript';

const legacyStatusHeader = `// Generated index of declared HTTP status codes per operation, from
// packages/generated/openapi.json (the same-source OpenAPI contract). It lets the
// thin typed transport reject contract-undeclared statuses instead of casting an
// unknown status to a declared type. Regenerate with the script embedded in the
// contract test; the test fails if this file drifts from openapi.json.
export interface OperationStatuses {
  readonly success: readonly number[];
  readonly all: readonly number[];
}

export const operationStatuses: Readonly<Record<string, Readonly<Record<string, OperationStatuses>>>> = {
`;

export function renderLegacyContractStatuses(document) {
  const methods = ['get', 'post', 'put', 'patch', 'delete'];
  const paths = [];
  for (const path of Object.keys(document.paths).sort()) {
    const operations = [];
    for (const method of methods) {
      const operation = document.paths[path][method];
      if (!operation) continue;
      const all = Object.keys(operation.responses ?? {}).map(Number).filter(Number.isFinite).sort((a, b) => a - b);
      const success = all.filter((code) => code >= 200 && code < 300);
      operations.push(`      ${method}: { success: [${success.join(', ')}], all: [${all.join(', ')}] }`);
    }
    if (operations.length) paths.push(`  ${JSON.stringify(path)}: {\n${operations.join(',\n')}\n  }`);
  }
  return legacyStatusHeader + paths.join(',\n') + '\n};\n';
}

export const engineeringApproval = '.specify/engineering-authority-approval.json';
export const planningFiles = ['spec.md', 'plan.md', 'checklist.md', 'tasks.md', 'analyze.md'];
export const digest = (text) => createHash('sha256').update(text).digest('hex');
export const planDigest = (name, text) =>
  digest(name === 'tasks.md' ? text.replace(/^- \[[xX]\](?= T\d{3,}\b)/gm, '- [ ]') : text);

const pngSignature = Buffer.from('89504e470d0a1a0a', 'hex');

function matchesVideoContainer(file, fileSize, header) {
  let hasMovie = false;
  let hasMedia = false;
  let offset = 0;
  // Read top-level headers by offset and skip payloads, including the recording itself.
  while (offset + 8 <= fileSize) {
    const read = readSync(file, header, 0, 16, offset);
    if (read < 8) return false;
    const type = header.toString('latin1', 4, 8);
    let size = header.readUInt32BE(0);
    const headerSize = size === 1 ? 16 : 8;
    if (size === 1) {
      if (read < 16) return false;
      size = Number(header.readBigUInt64BE(8));
    } else if (size === 0) {
      size = fileSize - offset;
    }
    if (!Number.isSafeInteger(size) || size < headerSize || size > fileSize - offset) return false;
    const payloadSize = size - headerSize;
    // A file type atom is optional in older MP4 and QuickTime containers.
    if (type === 'ftyp' && (payloadSize < 8 || payloadSize % 4 !== 0)) return false;
    if (type === 'moov') {
      hasMovie ||= payloadSize >= 8;
    } else if (type === 'mdat') {
      hasMedia ||= payloadSize > 0;
    }
    if (hasMovie && hasMedia) return true;
    offset += size;
  }
  return false;
}

export function matchesEvidenceMediaFormat(path) {
  if (!lstatSync(path).isFile()) return false;
  const extension = extname(path);
  const file = openSync(path, 'r');
  try {
    const { size } = fstatSync(file);
    const header = Buffer.alloc(24);
    if (extension === '.mp4' || extension === '.mov') {
      return matchesVideoContainer(file, size, header);
    }
    const read = readSync(file, header, 0, header.length, 0);
    if (extension === '.png') {
      return size >= 33 && read >= 24 && header.subarray(0, 8).equals(pngSignature) &&
        header.readUInt32BE(8) === 13 && header.toString('latin1', 12, 16) === 'IHDR' &&
        header.readUInt32BE(16) > 0 && header.readUInt32BE(20) > 0;
    }
    if (extension === '.jpg' || extension === '.jpeg') {
      return read >= 4 && header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff &&
        header[3] !== 0 && header[3] !== 0xd9;
    }
    if (extension === '.webp' && read >= 21) {
      const riffSize = header.readUInt32LE(4) + 8;
      const chunkSize = header.readUInt32LE(16);
      return header.toString('latin1', 0, 4) === 'RIFF' && header.toString('latin1', 8, 12) === 'WEBP' &&
        ['VP8 ', 'VP8L', 'VP8X'].includes(header.toString('latin1', 12, 16)) &&
        chunkSize > 0 && 20 + chunkSize + (chunkSize % 2) <= riffSize && riffSize <= size;
    }
    return false;
  } finally {
    closeSync(file);
  }
}

export function pathClass(path) {
  if (/^(apps\/miniprogram\/|packages\/(?!generated\/)|tests\/(?!bootstrap\.test\.mjs$))/.test(path)) return 'implementation';
  if (/^(package\.json|bun\.lock|project\.config\.json|\.env\.example|\.gitignore|\.gitattributes|\.node-version)$/.test(path) ||
      /^scripts\/(?:build|engineering)\//.test(path)) return 'shared';
  if (/^(tsconfig\.json|AGENTS\.md|README\.md|specs\/README\.md|tests\/bootstrap\.test\.mjs)$/.test(path) ||
      /^\.specify\/|^\.agents\/skills\/|^\.github\/workflows\//.test(path) ||
      /^scripts\/(?:governance(?:-policy)?|upstream|verify-all|check-ruleset)\.mjs$/.test(path)) return 'governance';
  if (/^specs\/\d{3,}-fe-[a-z0-9-]+\//.test(path)) return 'planning';
  return 'unknown';
}

export function validateAuditAdmission(root, feature, readBase, expectedImpact,
  readCandidate = (path) => readFileSync(join(root, path), 'utf8')) {
  const prefix = `specs/${feature}/`;
  const record = JSON.parse(readBase(prefix + 'audit1.json'));
  if (record.feature !== feature || record.role !== 'Plan AI 2' || record.decision !== 'PASS' ||
      typeof record.evidence !== 'string' || !record.evidence.trim() ||
      Object.keys(record.artifacts ?? {}).length !== planningFiles.length) {
    throw new Error(`Invalid Audit 1 admission: ${feature}`);
  }
  if (expectedImpact && record.authorityImpact !== expectedImpact) {
    throw new Error(`Audit 1 must be renewed for the Authority change: ${feature}`);
  }
  const spec = readBase(prefix + 'spec.md');
  const semantics = spec.match(/^\*\*Business Semantics\*\*: (NONE|CHANGED)$/m)?.[1];
  const assessment = record.semanticAssessment;
  if (!assessment || assessment.businessSemantics !== semantics ||
      typeof assessment.rationale !== 'string' || !assessment.rationale.trim() ||
      typeof assessment.evidence !== 'string' || !assessment.evidence.trim()) {
    throw new Error(`Audit 1 semantic assessment missing or inconsistent: ${feature}`);
  }
  for (const name of planningFiles) {
    const committed = readBase(prefix + name);
    const current = readCandidate(prefix + name);
    const hash = planDigest(name, committed);
    if (!committed.trim() || record.artifacts[name] !== hash || planDigest(name, current) !== hash) {
      throw new Error(`Audit 1 planning artifact mismatch: ${prefix + name}`);
    }
  }
}

const openApiPathItemMetadata = new Set(['parameters', 'summary', 'description', 'servers']);
const openApiOperationMethods = new Set(['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace']);

export function contractPathOperations(path, item) {
  if (!item || typeof item !== 'object' || Array.isArray(item)) {
    throw new Error(`Invalid OpenAPI path item: ${path}`);
  }
  const operations = [];
  for (const [key, value] of Object.entries(item)) {
    if (openApiPathItemMetadata.has(key)) continue;
    if (!openApiOperationMethods.has(key)) {
      throw new Error(`Unsupported OpenAPI path item key: ${path} ${key}`);
    }
    operations.push([key, value]);
  }
  return operations;
}

export function canonicalJson(value) {
  if (value === undefined) return 'undefined';
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${canonicalJson(value[key])}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

function astLiteralValue(node) {
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text;
  if (ts.isNumericLiteral(node)) return Number(node.text);
  if (node.kind === ts.SyntaxKind.TrueKeyword) return true;
  if (node.kind === ts.SyntaxKind.FalseKeyword) return false;
  if (node.kind === ts.SyntaxKind.NullKeyword) return null;
  if (ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.MinusToken && ts.isNumericLiteral(node.operand)) {
    return -Number(node.operand.text);
  }
  if (ts.isArrayLiteralExpression(node)) {
    return node.elements.map((element) => {
      if (ts.isOmittedExpression(element) || ts.isSpreadElement(element)) {
        throw new Error('Unsupported array literal element in transport metadata');
      }
      return astLiteralValue(element);
    });
  }
  if (ts.isObjectLiteralExpression(node)) {
    const object = Object.create(null);
    for (const property of node.properties) {
      if (!ts.isPropertyAssignment(property)) {
        throw new Error('Unsupported object property in transport metadata');
      }
      const key = ts.isIdentifier(property.name) || ts.isStringLiteral(property.name) || ts.isNumericLiteral(property.name)
        ? property.name.text
        : undefined;
      if (key === undefined || key === '__proto__' || Object.hasOwn(object, key)) {
        throw new Error(`Invalid object property key in transport metadata: ${String(key)}`);
      }
      object[key] = astLiteralValue(property.initializer);
    }
    return object;
  }
  if (ts.isAsExpression(node) && ts.isTypeReferenceNode(node.type) &&
      ts.isIdentifier(node.type.typeName) && node.type.typeName.text === 'const') {
    return astLiteralValue(node.expression);
  }
  throw new Error('Unsupported expression in transport metadata');
}

export function extractTransportContractMetadata(sourceText) {
  const source = ts.createSourceFile('contract-statuses.ts', sourceText, ts.ScriptTarget.Latest, true);
  if (source.parseDiagnostics.length) {
    throw new Error('Syntax error in transport contract metadata');
  }
  let operationResponses;
  let responseSchemas;
  for (const statement of source.statements) {
    if (ts.isImportDeclaration(statement)) {
      if (!statement.importClause?.isTypeOnly) {
        throw new Error('Runtime imports are not allowed in transport contract metadata');
      }
      continue;
    }
    if (!ts.isVariableStatement(statement) ||
        (statement.declarationList.flags & ts.NodeFlags.Const) === 0 ||
        statement.modifiers?.some((modifier) => modifier.kind !== ts.SyntaxKind.ExportKeyword) ||
        !statement.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword) ||
        statement.declarationList.declarations.length !== 1) {
      throw new Error('Unsupported statement in transport contract metadata');
    }
    const [declaration] = statement.declarationList.declarations;
    if (!ts.isIdentifier(declaration.name) || !declaration.initializer) {
      throw new Error('Unsupported declaration in transport contract metadata');
    }
    const name = declaration.name.text;
    const value = astLiteralValue(declaration.initializer);
    if (name === 'operationResponses') {
      if (operationResponses !== undefined || !value || typeof value !== 'object' || Array.isArray(value)) {
        throw new Error('Invalid operationResponses metadata');
      }
      operationResponses = value;
    } else if (name === 'responseSchemas') {
      if (responseSchemas !== undefined || !Array.isArray(value)) {
        throw new Error('Invalid responseSchemas metadata');
      }
      responseSchemas = value;
    } else {
      throw new Error(`Unexpected export in transport contract metadata: ${name}`);
    }
  }
  if (!operationResponses || !responseSchemas) {
    throw new Error('Missing operationResponses or responseSchemas export');
  }
  return { operationResponses, responseSchemas };
}

export function verifyTransportMetadataEquivalence(document, { operationResponses, responseSchemas }) {
  const sameKeys = (left, right) => left.length === right.length && new Set(left).size === left.length &&
    right.every((key) => left.includes(key));
  const pathKeys = Object.keys(document.paths ?? {});
  if (!sameKeys(Object.keys(operationResponses), pathKeys)) {
    throw new Error('Transport metadata paths differ from OpenAPI');
  }

  const activeRefs = new Set();
  const dereference = (schema, location) => {
    if (Array.isArray(schema)) return schema.map((item, idx) => dereference(item, `${location}[${idx}]`));
    if (schema === null || typeof schema !== 'object') return schema;
    if ('$ref' in schema) {
      const match = /^#\/components\/schemas\/([^/]+)$/.exec(schema.$ref);
      if (!match || Object.keys(schema).length !== 1 || activeRefs.has(match[1])) {
        throw new Error(`${location}: unsupported OpenAPI schema reference ${schema.$ref}`);
      }
      const target = document.components?.schemas?.[match[1]];
      if (!target || typeof target !== 'object') {
        throw new Error(`${location}: missing OpenAPI schema component ${match[1]}`);
      }
      activeRefs.add(match[1]);
      const resolved = dereference(target, `${location} -> ${match[1]}`);
      activeRefs.delete(match[1]);
      return resolved;
    }
    return Object.fromEntries(Object.entries(schema).map(([key, child]) => [key, dereference(child, `${location}.${key}`)]));
  };

  const activeIndices = new Set();
  const expand = (index, location) => {
    if (!Number.isInteger(index) || index < 0 || index >= responseSchemas.length || activeIndices.has(index)) {
      throw new Error(`${location}: invalid or cyclic response schema index ${index}`);
    }
    const schema = responseSchemas[index];
    if (!schema || typeof schema !== 'object' || Array.isArray(schema)) {
      throw new Error(`${location}: invalid response schema entry ${index}`);
    }
    activeIndices.add(index);
    const expanded = Object.fromEntries(Object.entries(schema).map(([keyword, value]) => {
      if (keyword === 'properties') {
        if (!value || typeof value !== 'object' || Array.isArray(value)) {
          throw new Error(`${location}.properties: invalid properties map`);
        }
        return [keyword, Object.fromEntries(Object.entries(value).map(([key, child]) =>
          [key, expand(child, `${location}.properties.${key}`)]))];
      }
      if (keyword === 'items' || keyword === 'propertyNames' || keyword === 'contains' ||
          (keyword === 'additionalProperties' && typeof value === 'number')) {
        return [keyword, expand(value, `${location}.${keyword}`)];
      }
      if (keyword === 'anyOf' || keyword === 'allOf' || keyword === 'oneOf') {
        if (!Array.isArray(value)) {
          throw new Error(`${location}.${keyword}: expected array of schema indices`);
        }
        return [keyword, value.map((child, idx) => expand(child, `${location}.${keyword}[${idx}]`))];
      }
      return [keyword, value];
    }));
    activeIndices.delete(index);
    return expanded;
  };

  for (const [path, item] of Object.entries(document.paths)) {
    const operations = contractPathOperations(path, item);
    const recordedMethods = operationResponses[path];
    if (!recordedMethods || typeof recordedMethods !== 'object' || Array.isArray(recordedMethods)) {
      throw new Error(`Invalid metadata operations for ${path}`);
    }
    if (!sameKeys(Object.keys(recordedMethods), operations.map(([method]) => method))) {
      throw new Error(`Transport metadata methods differ from OpenAPI for ${path}`);
    }
    for (const [method, operation] of operations) {
      const statuses = recordedMethods[method];
      const expectedStatuses = Object.keys(operation.responses ?? {});
      if (!statuses || typeof statuses !== 'object' || Array.isArray(statuses) ||
          !sameKeys(Object.keys(statuses), expectedStatuses)) {
        throw new Error(`Transport metadata statuses differ from OpenAPI for ${method.toUpperCase()} ${path}`);
      }
      for (const [statusText, response] of Object.entries(operation.responses)) {
        const location = `${method.toUpperCase()} ${path} ${statusText}`;
        if (!/^[1-5][0-9]{2}$/.test(statusText) || !response || typeof response !== 'object' || '$ref' in response) {
          throw new Error(`${location}: unsupported OpenAPI response declaration`);
        }
        const index = statuses[statusText];
        if (response.content === undefined) {
          if (index !== null) throw new Error(`${location}: expected null metadata for contentless response`);
          continue;
        }
        const media = Object.keys(response.content);
        if (media.length !== 1 || media[0] !== 'application/json') {
          throw new Error(`${location}: unsupported OpenAPI response media ${media.join(', ')}`);
        }
        const original = dereference(response.content['application/json'].schema, location);
        const metadataSchema = expand(index, location);
        if (canonicalJson(metadataSchema) !== canonicalJson(original)) {
          throw new Error(`${location}: transport metadata differs from OpenAPI schema`);
        }
      }
    }
  }
}
