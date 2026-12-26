import { spawnSync } from 'node:child_process';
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
  if (/^(apps\/(?:miniprogram|operations)\/|packages\/(?!generated\/)|tests\/(?!bootstrap\.test\.mjs$))/.test(path)) return 'implementation';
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
const transportSingleSchemaKeywords = new Set(['items', 'propertyNames', 'contains']);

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
      const targetSchemas = document.components?.schemas;
      const target = targetSchemas && typeof targetSchemas === 'object' && Object.hasOwn(targetSchemas, match[1])
        ? targetSchemas[match[1]]
        : undefined;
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
      if (transportSingleSchemaKeywords.has(keyword) ||
          (keyword === 'additionalProperties' && typeof value === 'number')) {
        return [keyword, expand(value, `${location}.${keyword}`)];
      }
      if (keyword === 'additionalProperties' && typeof value !== 'boolean') {
        throw new Error(`${location}.additionalProperties: expected boolean or schema index`);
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

const astPrinter = ts.createPrinter({ removeComments: true });
const normalizeAst = (node, sourceFile) => astPrinter.printNode(ts.EmitHint.Unspecified, node, sourceFile).trim();

function parseTypeScriptAst(sourceText, fileName) {
  const sourceFile = ts.createSourceFile(fileName, sourceText, ts.ScriptTarget.Latest, true);
  if (sourceFile.parseDiagnostics.length) {
    throw new Error(`Syntax error in maintained file: ${fileName}`);
  }
  return sourceFile;
}

function stringLiteralText(node) {
  if (!node) return undefined;
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text;
  return undefined;
}

function unwrapParens(node) {
  let current = node;
  while (current && ts.isParenthesizedExpression(current)) current = current.expression;
  return current;
}

function isConstantFalsyExpression(expr) {
  const node = unwrapParens(expr);
  if (!node) return false;
  if (node.kind === ts.SyntaxKind.FalseKeyword || node.kind === ts.SyntaxKind.NullKeyword) return true;
  if (ts.isIdentifier(node) && node.text === 'undefined') return true;
  if (ts.isNumericLiteral(node) && Number(node.text) === 0) return true;
  if ((ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) && node.text === '') return true;
  if (ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.ExclamationToken) {
    const inner = unwrapParens(node.operand);
    return inner?.kind === ts.SyntaxKind.TrueKeyword || (ts.isNumericLiteral(inner) && Number(inner.text) !== 0);
  }
  return false;
}

function visitLiveAst(node, callback) {
  if (!node) return;
  if (ts.isBlock(node) || ts.isSourceFile(node)) {
    for (const statement of node.statements) {
      if (visitLiveAst(statement, callback) === 'terminated') return;
    }
    return;
  }
  if (ts.isReturnStatement(node) || ts.isThrowStatement(node)) {
    if (ts.isReturnStatement(node) && node.expression) visitLiveAst(node.expression, callback);
    callback(node);
    return 'terminated';
  }
  if (ts.isBreakStatement(node) || ts.isContinueStatement(node)) {
    callback(node);
    return 'terminated';
  }
  if (ts.isIfStatement(node)) {
    visitLiveAst(node.expression, callback);
    callback(node);
    if (isConstantFalsyExpression(node.expression)) {
      if (node.elseStatement) return visitLiveAst(node.elseStatement, callback);
      return;
    }
    visitLiveAst(node.thenStatement, callback);
    if (node.elseStatement) visitLiveAst(node.elseStatement, callback);
    return;
  }
  callback(node);
  ts.forEachChild(node, (child) => visitLiveAst(child, callback));
}

function collectLiveNodes(rootNode, predicate = () => true) {
  const matches = [];
  visitLiveAst(rootNode, (node) => {
    if (predicate(node)) matches.push(node);
  });
  return matches;
}

function parseVitestCall(call) {
  let rootExpr = call.expression;
  let viaEach = false;
  if (ts.isCallExpression(rootExpr) && ts.isPropertyAccessExpression(rootExpr.expression) &&
      rootExpr.expression.name.text === 'each') {
    viaEach = true;
    rootExpr = rootExpr.expression.expression;
  }
  const modifiers = [];
  while (ts.isPropertyAccessExpression(rootExpr)) {
    modifiers.unshift(rootExpr.name.text);
    rootExpr = rootExpr.expression;
  }
  if (!ts.isIdentifier(rootExpr) || !['describe', 'test', 'it'].includes(rootExpr.text)) return undefined;
  return {
    baseName: rootExpr.text,
    viaEach,
    modifiers,
    title: stringLiteralText(call.arguments[0]),
    fn: call.arguments[1],
  };
}

function assertNoDisabledTests(rootNode, fileName) {
  ts.forEachChild(rootNode, function scan(node) {
    if (ts.isCallExpression(node)) {
      const parsed = parseVitestCall(node);
      if (parsed && parsed.modifiers.some((mod) => ['skip', 'only', 'todo', 'fails'].includes(mod))) {
        throw new Error(`${fileName}: disabled or focused Vitest modifier (.${parsed.modifiers.join('.')}) is not allowed`);
      }
    }
    ts.forEachChild(node, scan);
  });
}

function extractVitestSuiteStructure(sourceText, fileName) {
  const sourceFile = parseTypeScriptAst(sourceText, fileName);
  assertNoDisabledTests(sourceFile, fileName);
  const leafTests = [];
  const suiteSetups = [];
  const functions = new Map();
  const seenKeys = new Map();
  const seenSuites = new Map();
  const scopes = new Set(['']);
  const sequence = [];

  function walkStatements(statements, suitePath, scope = '') {
    for (const statement of statements) {
      if (ts.isFunctionDeclaration(statement) && statement.name && !suitePath.length) {
        functions.set(statement.name.text, statement);
      }
      if (ts.isExpressionStatement(statement) && ts.isCallExpression(statement.expression)) {
        const parsed = parseVitestCall(statement.expression);
        if (parsed?.baseName === 'describe' && parsed.title !== undefined &&
             parsed.fn && (ts.isArrowFunction(parsed.fn) || ts.isFunctionExpression(parsed.fn)) &&
             ts.isBlock(parsed.fn.body)) {
          const suiteKey = `${scope} > ${parsed.title}`;
          const index = seenSuites.get(suiteKey) ?? 0;
          seenSuites.set(suiteKey, index + 1);
          const key = `${suiteKey}#${index}`;
          scopes.add(key);
          const emptyFn = ts.isArrowFunction(parsed.fn)
            ? ts.factory.updateArrowFunction(parsed.fn, parsed.fn.modifiers, parsed.fn.typeParameters,
                parsed.fn.parameters, parsed.fn.type, parsed.fn.equalsGreaterThanToken, ts.factory.createBlock([]))
            : ts.factory.updateFunctionExpression(parsed.fn, parsed.fn.modifiers, parsed.fn.asteriskToken,
                parsed.fn.name, parsed.fn.typeParameters, parsed.fn.parameters, parsed.fn.type, ts.factory.createBlock([]));
          const header = ts.factory.updateCallExpression(statement.expression, statement.expression.expression,
            statement.expression.typeArguments, statement.expression.arguments.map((arg, i) => i === 1 ? emptyFn : arg));
          sequence.push({ kind: 'suite', key, scope, statement, normalized: normalizeAst(header, sourceFile) });
          walkStatements(parsed.fn.body.statements, [...suitePath, parsed.title], key);
          sequence.push({ kind: 'end', key, scope, normalized: '' });
          continue;
        }
        if (parsed && ['test', 'it'].includes(parsed.baseName) && parsed.title !== undefined) {
          const baseKey = `${scope} :: ${parsed.baseName}${parsed.viaEach ? '.each' : ''} :: ${parsed.title}`;
          const index = seenKeys.get(baseKey) ?? 0;
          seenKeys.set(baseKey, index + 1);
          const item = {
            key: `${baseKey}#${index}`,
            title: parsed.title,
            statement,
            fn: parsed.fn,
            normalized: normalizeAst(statement, sourceFile),
          };
          leafTests.push(item);
          sequence.push({ ...item, kind: 'test', scope });
          continue;
        }
      }
      if (suitePath.length > 0) {
        suiteSetups.push({
          suite: suitePath.join(' > '),
          normalized: normalizeAst(statement, sourceFile),
        });
      }
      sequence.push({ kind: 'setup', scope, statement, normalized: normalizeAst(statement, sourceFile) });
    }
  }

  walkStatements(sourceFile.statements, []);
  return { sourceFile, leafTests, suiteSetups, functions, scopes, sequence };
}

function assertPreservedSuite(baseSuite, afterSuite, fileName, excludedTitles, setupOverrides = new Map()) {
  const afterByKey = new Map(afterSuite.leafTests.map((item) => [item.key, item]));
  for (const baseTest of baseSuite.leafTests) {
    if (excludedTitles.has(baseTest.title)) continue;
    const match = afterByKey.get(baseTest.key);
    if (!match || match.normalized !== baseTest.normalized) {
      throw new Error(`${fileName}: maintained test dropped or altered existing test "${baseTest.title}"`);
    }
  }
  const afterSetupSet = new Set(afterSuite.suiteSetups.map((item) => `${item.suite}::${item.normalized}`));
  for (const setup of baseSuite.suiteSetups) {
    if (!afterSetupSet.has(`${setup.suite}::${setup.normalized}`)) {
      throw new Error(`${fileName}: maintained test altered shared setup in describe("${setup.suite}")`);
    }
  }
  // 保全完整注册顺序、describe 包装和所有既有模块/共享依赖；只投影掉新增用例及新 suite。
  // 不允许在原作用域插入 hook、替身、赋值或新声明来改变表面未变的测试体。
  const baseTestKeys = new Set(baseSuite.leafTests.map((item) => item.key));
  assertAddedTestsDoNotReplaceDependencies(baseSuite, afterSuite, fileName, baseTestKeys);
  const project = (suite, candidate) => suite.sequence.filter((item) => {
    if (item.kind === 'test') return baseTestKeys.has(item.key);
    if (item.kind === 'suite' || item.kind === 'end') return baseSuite.scopes.has(item.key);
    return baseSuite.scopes.has(item.scope);
  }).map((item) => ({
    kind: item.kind,
    key: item.key,
    scope: item.scope,
    normalized: item.kind === 'test' && excludedTitles.has(item.title) ? item.key
      : (candidate ? setupOverrides.get(item.statement) : undefined) ?? item.normalized,
  }));
  if (canonicalJson(project(baseSuite, false)) !== canonicalJson(project(afterSuite, true))) {
    throw new Error(`${fileName}: maintained test altered module/shared setup, suite wrapper or registration order`);
  }
}

function assertAddedTestsDoNotReplaceDependencies(baseSuite, afterSuite, fileName, baseTestKeys) {
  // 普通函数的隐式 arguments 与显式参数一样可能携带既有依赖；值读取与能力调用仍分别检查。
  const protectedNames = new Set(['globalThis', 'global', 'Object', 'Array', 'Number', 'String', 'Boolean', 'Date',
    'JSON', 'Reflect', 'Promise', 'Math', 'Symbol', 'Map', 'Set', 'RegExp', 'Function', 'eval', 'structuredClone', 'process', 'arguments']);
  const addBinding = (name, names = protectedNames) => {
    if (ts.isIdentifier(name)) names.add(name.text);
    else if (ts.isObjectBindingPattern(name) || ts.isArrayBindingPattern(name)) {
      for (const item of name.elements) if (ts.isBindingElement(item)) addBinding(item.name, names);
    }
  };
  for (const statement of baseSuite.sourceFile.statements) {
    if (ts.isImportDeclaration(statement) && statement.importClause) {
      if (statement.importClause.name) addBinding(statement.importClause.name);
      const bindings = statement.importClause.namedBindings;
      if (bindings && ts.isNamespaceImport(bindings)) addBinding(bindings.name);
      else if (bindings) for (const element of bindings.elements) addBinding(element.name);
    } else if (ts.isFunctionDeclaration(statement) && statement.name) addBinding(statement.name);
    else if (ts.isVariableStatement(statement)) for (const decl of statement.declarationList.declarations) addBinding(decl.name);
  }
  const rootName = (expr) => {
    let node = unwrapParens(expr);
    while (node && (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node))) node = unwrapParens(node.expression);
    return node && ts.isIdentifier(node) ? node.text : undefined;
  };
  const replacement = () => { throw new Error(`${fileName}: added test/setup cannot replace preserved runtime dependencies`); };
  const addedRoots = afterSuite.sequence.filter((item) =>
    item.kind === 'test' && !baseTestKeys.has(item.key) || item.kind === 'suite' && !baseSuite.scopes.has(item.key))
    .map((item) => item.statement);
  const aliases = new Set();
  const unsafeAliases = new Set(['Function', 'eval']);
  const unsafeMembers = new Set(['mock', 'doMock', 'spyOn', 'stubGlobal', 'stubEnv', 'resetModules',
    'extend', 'addEqualityTesters', 'setState', 'assign', 'defineProperty', 'defineProperties', 'setPrototypeOf',
    'push', 'pop', 'shift', 'unshift', 'splice', 'sort', 'reverse', 'fill', 'set', 'only', 'skip', 'todo', 'fails']);
  const memberName = (node) => ts.isPropertyAccessExpression(node) ? node.name.text : stringLiteralText(node.argumentExpression);
  const referenceIdentifier = (node) => {
    const parent = node.parent;
    return !(parent && (ts.isPropertyAccessExpression(parent) && parent.name === node ||
      ts.isPropertyAssignment(parent) && parent.name === node ||
      (ts.isVariableDeclaration(parent) || ts.isParameter(parent) || ts.isBindingElement(parent) || ts.isFunctionDeclaration(parent)) && parent.name === node));
  };
  const protectedValue = (node) => {
    if (node.kind === ts.SyntaxKind.ThisKeyword) return true;
    if (ts.isIdentifier(node)) return referenceIdentifier(node) && (protectedNames.has(node.text) || aliases.has(node.text));
    // 只有已知的深复制才可证明与原对象隔离；浅复制、未知调用及闭包返回值按可能的别名保守处理。
    if (ts.isCallExpression(node) && (isCallTo(node, 'structuredClone') ||
        ts.isPropertyAccessExpression(node.expression) && ts.isIdentifier(node.expression.expression) &&
        node.expression.expression.text === 'JSON' && node.expression.name.text === 'parse' && node.arguments.length === 1)) return false;
    let related = false;
    ts.forEachChild(node, (child) => { related ||= protectedValue(child); });
    return related;
  };
  const protectedRoot = (node) => protectedNames.has(rootName(node)) || aliases.has(rootName(node)) || protectedValue(node);
  const unsafeReference = (node, dataRead = false, invoked = false) => {
    if (ts.isIdentifier(node)) return referenceIdentifier(node) && unsafeAliases.has(node.text);
    if (dataRead && (ts.isCallExpression(node) || ts.isNewExpression(node))) {
      return unsafeReference(node.expression, true, true) ||
        node.arguments?.some((arg) => unsafeReference(arg, true));
    }
    if (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) {
      const member = memberName(node);
      // 计算索引的值读取不是能力调用；调用/写入仍检查，存入别名的未知成员仍保守传播。
      return unsafeReference(node.expression, dataRead, invoked) || ['constructor', '__proto__'].includes(member) ||
        protectedRoot(node.expression) && (member === undefined && (!dataRead || invoked) ||
          unsafeMembers.has(member) || ['Function', 'eval'].includes(member));
    }
    let unsafe = false;
    ts.forEachChild(node, (child) => { unsafe ||= unsafeReference(child, dataRead); });
    return unsafe;
  };
  const declarations = [];
  const assignments = [];
  const loopBindings = [];
  for (const root of addedRoots) ts.forEachChild(root, function collect(node) {
    if (ts.isVariableDeclaration(node) || ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node) || ts.isParameter(node) ||
        ts.isClassDeclaration(node) || ts.isClassExpression(node)) {
      declarations.push(node);
      if (node.name) {
        const names = new Set();
        addBinding(node.name, names);
        if ([...names].some((name) => protectedNames.has(name))) replacement();
        if (ts.isParameter(node) || ts.isVariableDeclaration(node) && ts.isCatchClause(node.parent)) addBinding(node.name, aliases);
      }
    }
    if (ts.isClassDeclaration(node) && node.name && protectedNames.has(node.name.text)) replacement();
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken) assignments.push(node);
    if (ts.isForOfStatement(node) || ts.isForInStatement(node)) {
      if (ts.isVariableDeclarationList(node.initializer)) {
        for (const decl of node.initializer.declarations) loopBindings.push({ name: decl.name, value: node.expression });
      } else assignments.push({ left: node.initializer, right: node.expression });
    }
    ts.forEachChild(node, collect);
  });
  const markBinding = (name, value) => {
    if (protectedValue(value)) addBinding(name, aliases);
    if (unsafeReference(value)) addBinding(name, unsafeAliases);
    if (ts.isObjectBindingPattern(name) || ts.isArrayBindingPattern(name)) {
      for (const [index, binding] of name.elements.entries()) {
        if (!ts.isBindingElement(binding)) continue;
        if (binding.initializer) markBinding(binding.name, binding.initializer);
        const key = ts.isArrayBindingPattern(name) ? ts.factory.createNumericLiteral(index) : binding.propertyName ?? binding.name;
        if (ts.isIdentifier(key) || ts.isStringLiteral(key) || ts.isNumericLiteral(key)) {
          markBinding(binding.name, ts.factory.createElementAccessExpression(value, ts.factory.createStringLiteral(key.text)));
        } else markBinding(binding.name, value);
      }
    }
  };
  const markAssignment = (target, value) => {
    const node = unwrapParens(target);
    if (ts.isIdentifier(node)) { markBinding(node, value); return; }
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken) {
      markAssignment(node.left, value);
      markAssignment(node.left, node.right);
      return;
    }
    if (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) {
      const name = rootName(node);
      if (name && protectedValue(value)) aliases.add(name);
      if (name && unsafeReference(value)) unsafeAliases.add(name);
    } else if (ts.isArrayLiteralExpression(node)) {
      for (const element of node.elements) if (!ts.isOmittedExpression(element)) {
        markAssignment(ts.isSpreadElement(element) ? element.expression : element, value);
      }
    } else if (ts.isObjectLiteralExpression(node)) {
      for (const property of node.properties) {
        if (ts.isShorthandPropertyAssignment(property)) {
          markAssignment(property.name, value);
          if (property.objectAssignmentInitializer) markAssignment(property.name, property.objectAssignmentInitializer);
        }
        else if (ts.isPropertyAssignment(property)) markAssignment(property.initializer, value);
        else if (ts.isSpreadAssignment(property)) markAssignment(property.expression, value);
      }
    }
  };
  let previousSize;
  do {
    previousSize = aliases.size + unsafeAliases.size;
    for (const decl of declarations) {
      if ((ts.isVariableDeclaration(decl) || ts.isParameter(decl)) && decl.initializer) markBinding(decl.name, decl.initializer);
      else if ((ts.isFunctionDeclaration(decl) || ts.isFunctionExpression(decl)) && decl.name && decl.body) markBinding(decl.name, decl.body);
      else if ((ts.isClassDeclaration(decl) || ts.isClassExpression(decl)) && decl.name) markBinding(decl.name, decl);
    }
    for (const binding of loopBindings) markBinding(binding.name, binding.value);
    for (const assignment of assignments) markAssignment(assignment.left, assignment.right);
  } while (previousSize !== aliases.size + unsafeAliases.size);
  const protectedAssignment = (expr) => {
    const node = unwrapParens(expr);
    if (ts.isIdentifier(node)) return protectedNames.has(node.text);
    if (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) return protectedRoot(node.expression);
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken) return protectedAssignment(node.left);
    if (ts.isArrayLiteralExpression(node)) return node.elements.some((element) =>
      !ts.isOmittedExpression(element) && protectedAssignment(ts.isSpreadElement(element) ? element.expression : element));
    if (ts.isObjectLiteralExpression(node)) return node.properties.some((property) =>
      ts.isShorthandPropertyAssignment(property) ? protectedAssignment(property.name)
        : ts.isPropertyAssignment(property) ? protectedAssignment(property.initializer)
        : ts.isSpreadAssignment(property) && protectedAssignment(property.expression));
    return false;
  };
  const readOnlyFunctions = new Set(['expect', 'test', 'it', 'describe', 'structuredClone', 'Number', 'String', 'Boolean',
    'decodeResponse', 'generateTransportContract', 'renderTransportContract', 'expandMetadata', 'dereference',
    'readFileSync', 'readJson', 'compilerOptions', 'diagnosticsFor']);
  const readOnlyMembers = {
    Object: new Set(['keys', 'entries', 'values', 'fromEntries', 'is', 'hasOwn']),
    Array: new Set(['isArray']),
    JSON: new Set(['parse', 'stringify']),
    Number: new Set(['isInteger', 'isFinite', 'isNaN', 'parseInt', 'parseFloat']),
  };
  const readOnlyCall = (expr) => {
    const node = unwrapParens(expr);
    if (ts.isIdentifier(node)) return protectedNames.has(node.text) && readOnlyFunctions.has(node.text);
    if (ts.isCallExpression(node)) {
      const factory = unwrapParens(node.expression);
      return (ts.isPropertyAccessExpression(factory) || ts.isElementAccessExpression(factory)) && memberName(factory) === 'each' &&
        ['test', 'it', 'describe'].includes(rootName(factory)) && protectedNames.has(rootName(factory));
    }
    if (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) {
      let receiver = unwrapParens(node.expression);
      while ((ts.isPropertyAccessExpression(receiver) || ts.isElementAccessExpression(receiver)) &&
          ['not', 'resolves', 'rejects'].includes(memberName(receiver))) receiver = unwrapParens(receiver.expression);
      if (ts.isCallExpression(receiver)) {
        const factory = unwrapParens(receiver.expression);
        if (ts.isIdentifier(factory) && factory.text === 'expect') return /^to[A-Z]/.test(memberName(node) ?? '');
        return ts.isIdentifier(factory) && ['Number', 'String', 'Boolean'].includes(factory.text) ||
          (ts.isPropertyAccessExpression(factory) || ts.isElementAccessExpression(factory)) &&
          rootName(factory) === 'JSON' && memberName(factory) === 'stringify';
      }
      return ts.isIdentifier(receiver) &&
        (readOnlyMembers[receiver.text]?.has(memberName(node)) || ['expect', 'test', 'it', 'describe'].includes(receiver.text));
    }
    return false;
  };
  for (const root of addedRoots) {
    ts.forEachChild(root, function scan(node) {
      const assigned = ts.isBinaryExpression(node) && (node.operatorToken.kind === ts.SyntaxKind.EqualsToken ||
        (node.operatorToken.kind >= ts.SyntaxKind.FirstCompoundAssignment && node.operatorToken.kind <= ts.SyntaxKind.LastCompoundAssignment))
        ? node.left : ts.isDeleteExpression(node) ? node.expression
        : ts.isForOfStatement(node) || ts.isForInStatement(node) ? node.initializer
        : (ts.isPrefixUnaryExpression(node) || ts.isPostfixUnaryExpression(node)) &&
          [ts.SyntaxKind.PlusPlusToken, ts.SyntaxKind.MinusMinusToken].includes(node.operator) ? node.operand : undefined;
      if (assigned && protectedAssignment(assigned)) replacement();
      if (ts.isCallExpression(node) || ts.isNewExpression(node)) {
        const callee = unwrapParens(node.expression);
        const dependencyMember = (ts.isPropertyAccessExpression(callee) || ts.isElementAccessExpression(callee)) &&
          (protectedNames.has(rootName(callee)) || aliases.has(rootName(callee)));
        let receiver = (ts.isPropertyAccessExpression(callee) || ts.isElementAccessExpression(callee))
          ? unwrapParens(callee.expression) : undefined;
        while (receiver && (ts.isPropertyAccessExpression(receiver) || ts.isElementAccessExpression(receiver))) {
          receiver = unwrapParens(receiver.expression);
        }
        // 只读调用不意味着它返回的函数、对象或 matcher 数据接收者也可任意执行。
        const dependencyValue = ts.isIdentifier(callee) && aliases.has(callee.text) ||
          ts.isCallExpression(callee) && protectedValue(callee) ||
          receiver && ts.isCallExpression(receiver) && protectedValue(receiver);
        if (callee.kind === ts.SyntaxKind.ImportKeyword || unsafeReference(callee, true, true) ||
            node.arguments?.some((arg) => unsafeReference(arg, true)) ||
            (dependencyMember || dependencyValue || node.arguments?.some(protectedValue)) && !readOnlyCall(callee)) replacement();
      }
      ts.forEachChild(node, scan);
    });
  }
  for (const item of afterSuite.sequence) {
    if (item.kind !== 'setup' || baseSuite.scopes.has(item.scope)) continue;
    const statement = item.statement;
    if (ts.isFunctionDeclaration(statement)) continue;
    if (!ts.isVariableStatement(statement) || (statement.declarationList.flags & ts.NodeFlags.Const) === 0) replacement();
    for (const decl of statement.declarationList.declarations) {
      if (!ts.isIdentifier(decl.name) || !decl.initializer) replacement();
      try { astLiteralValue(decl.initializer); } catch { replacement(); }
    }
  }
}

function transformAst(node, replacer) {
  const result = ts.transform(node, [(context) => {
    const visit = (child) => {
      const replacement = replacer(child);
      return replacement ?? ts.visitEachChild(child, visit, context);
    };
    return (root) => ts.visitNode(root, visit);
  }]);
  try { return result.transformed[0]; } finally { result.dispose(); }
}

function soleBindingName(fn, destructured) {
  if (!ts.isArrowFunction(fn) || fn.modifiers?.length || fn.parameters.length !== 1 ||
      fn.parameters[0].initializer || fn.parameters[0].dotDotDotToken) return undefined;
  const name = fn.parameters[0].name;
  if (!destructured) return ts.isIdentifier(name) ? name.text : undefined;
  if (!ts.isArrayBindingPattern(name) || name.elements.length !== 1) return undefined;
  const element = name.elements[0];
  return ts.isBindingElement(element) && !element.initializer && !element.dotDotDotToken &&
    !element.propertyName && ts.isIdentifier(element.name) ? element.name.text : undefined;
}

function isMetadataIncludes(expr, binding) {
  return ts.isCallExpression(expr) && expr.arguments.length === 1 &&
    ts.isIdentifier(expr.arguments[0]) && expr.arguments[0].text === binding &&
    ts.isPropertyAccessExpression(expr.expression) && expr.expression.name.text === 'includes' &&
    ts.isArrayLiteralExpression(expr.expression.expression) && expr.expression.expression.elements.length > 0 &&
    expr.expression.expression.elements.every((element) => openApiPathItemMetadata.has(stringLiteralText(element)));
}

function isFilteredOperations(expr, sourceFile, keysOnly = false) {
  if (!ts.isCallExpression(expr) || expr.arguments.length !== 1 ||
      !ts.isPropertyAccessExpression(expr.expression) || expr.expression.name.text !== 'filter' ||
      normalizeAst(expr.expression.expression, sourceFile) !== `Object.${keysOnly ? 'keys' : 'entries'}(operations)`) return false;
  const fn = expr.arguments[0];
  const binding = soleBindingName(fn, !keysOnly);
  return binding !== undefined && ts.isPrefixUnaryExpression(fn.body) &&
    fn.body.operator === ts.SyntaxKind.ExclamationToken && isMetadataIncludes(fn.body.operand, binding);
}

function isMetadataContinue(statement) {
  if (!ts.isIfStatement(statement) || statement.elseStatement || !isMetadataIncludes(statement.expression, 'method')) return false;
  const then = ts.isBlock(statement.thenStatement) && statement.thenStatement.statements.length === 1
    ? statement.thenStatement.statements[0] : statement.thenStatement;
  return ts.isContinueStatement(then) && !then.label;
}

function normalizeContractTraversalTest(testStatement, sourceFile, { counts = false } = {}) {
  const replacements = new Map();
  const entries = () => ts.factory.createCallExpression(ts.factory.createPropertyAccessExpression(
    ts.factory.createIdentifier('Object'), 'entries'), undefined, [ts.factory.createIdentifier('operations')]);
  const keys = () => ts.factory.createCallExpression(ts.factory.createPropertyAccessExpression(
    ts.factory.createIdentifier('Object'), 'keys'), undefined, [ts.factory.createIdentifier('operations')]);
  ts.forEachChild(testStatement, function scan(node) {
    if (counts && isExpectChainCall(node, 'toEqual') &&
        normalizeAst(expectTargetArgs(node)[0], sourceFile) === '{ operationCount, jsonCount, contentlessCount }' &&
        node.arguments.length === 1 && ts.isObjectLiteralExpression(node.arguments[0])) {
      for (const prop of node.arguments[0].properties) {
        if (ts.isPropertyAssignment(prop) && ts.isNumericLiteral(prop.initializer)) {
          replacements.set(prop.initializer, ts.factory.createNumericLiteral(0));
        }
      }
    }
    if (ts.isForOfStatement(node) && isEntriesOf(node.expression, 'document.paths', sourceFile) && ts.isBlock(node.statement)) {
      const aliases = new Map();
      for (const statement of node.statement.statements) {
        if (!ts.isVariableStatement(statement) || (statement.declarationList.flags & ts.NodeFlags.Const) === 0 ||
            statement.declarationList.declarations.length !== 1) continue;
        const [decl] = statement.declarationList.declarations;
        if (ts.isIdentifier(decl.name) && decl.initializer && isFilteredOperations(decl.initializer, sourceFile) &&
            !['operations', 'path', 'method', 'operation', 'document', 'expect', 'operationResponses', 'responseSchemas'].includes(decl.name.text)) {
          aliases.set(decl.name.text, statement);
        }
      }
      const isAlias = (expr) => ts.isIdentifier(expr) && aliases.has(expr.text);
      const isMethodKeys = (expr) => {
        if (isFilteredOperations(expr, sourceFile, true)) return true;
        if (!ts.isCallExpression(expr) || expr.arguments.length !== 1 || !ts.isPropertyAccessExpression(expr.expression) ||
            expr.expression.name.text !== 'map' ||
            !(isAlias(expr.expression.expression) || isFilteredOperations(expr.expression.expression, sourceFile))) return false;
        const binding = soleBindingName(expr.arguments[0], true);
        return binding !== undefined && ts.isIdentifier(expr.arguments[0].body) && expr.arguments[0].body.text === binding;
      };
      for (const statement of node.statement.statements) {
        if (ts.isForOfStatement(statement) && normalizeAst(statement.initializer, sourceFile) === 'const [method, operation]' &&
            (isEntriesOf(statement.expression, 'operations', sourceFile) || isFilteredOperations(statement.expression, sourceFile) || isAlias(statement.expression)) &&
            ts.isBlock(statement.statement)) {
          const body = statement.statement.statements;
          const normalizedBody = ts.factory.updateBlock(statement.statement,
            body.length && isMetadataContinue(body[0]) ? body.slice(1) : body);
          replacements.set(statement, ts.factory.updateForOfStatement(statement, statement.awaitModifier,
            statement.initializer, entries(), normalizedBody));
        }
        if (ts.isExpressionStatement(statement) && isExpectChainCall(statement.expression, 'toEqual') &&
            normalizeAst(expectTargetArgs(statement.expression)[0], sourceFile) === 'Object.keys(operationResponses[path])' &&
            statement.expression.arguments.length === 1 && isMethodKeys(statement.expression.arguments[0])) {
          replacements.set(statement.expression.arguments[0], keys());
        }
      }
      if (aliases.size) {
        replacements.set(node.statement, ts.factory.updateBlock(node.statement,
          node.statement.statements.filter((statement) => ![...aliases.values()].includes(statement))));
      }
    }
    ts.forEachChild(node, scan);
  });
  // 替换后继续访问子节点，使别名声明、method 遍历和 key 断言在同一受控 block 中一起规范化。
  const result = ts.transform(testStatement, [(context) => {
    const visit = (node) => ts.visitEachChild(replacements.get(node) ?? node, visit, context);
    return (node) => ts.visitNode(node, visit);
  }]);
  try { return normalizeAst(result.transformed[0], sourceFile); } finally { result.dispose(); }
}

function verifyExpandMetadataPreservation(baseFn, afterFn, baseSource, afterSource) {
  if (!afterFn) throw new Error('Maintained transport count test weakened expandMetadata helper');
  const before = normalizeAst(baseFn, baseSource);
  if (before === normalizeAst(afterFn, afterSource)) return before;
  const findSchemaCondition = (fn, source) => {
    const matches = [];
    ts.forEachChild(fn, function scan(node) {
      if (ts.isIfStatement(node) && !node.elseStatement &&
          normalizeAst(node.thenStatement, source) === '{\n    return [keyword, expandMetadata(value)];\n}') matches.push(node.expression);
      ts.forEachChild(node, scan);
    });
    return matches.length === 1 ? matches[0] : undefined;
  };
  const baseCondition = findSchemaCondition(baseFn, baseSource);
  const afterCondition = findSchemaCondition(afterFn, afterSource);
  const terms = (expr, source) => {
    const node = unwrapParens(expr);
    return ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.BarBarToken
      ? [...terms(node.left, source), ...terms(node.right, source)] : [normalizeAst(node, source)];
  };
  const baselineTerms = baseCondition ? terms(baseCondition, baseSource) : [];
  const candidateTerms = afterCondition ? terms(afterCondition, afterSource) : [];
  const allowedAdditions = new Set([...transportSingleSchemaKeywords].map((keyword) => `keyword === '${keyword}'`));
  const withoutCondition = (fn, condition, source) => normalizeAst(transformAst(fn,
    (node) => node === condition ? ts.factory.createIdentifier('__preservedSchemaCondition') : undefined), source);
  if (!baselineTerms.length || new Set(candidateTerms).size !== candidateTerms.length ||
      !baselineTerms.every((term) => candidateTerms.includes(term)) ||
      !candidateTerms.every((term) => baselineTerms.includes(term) || allowedAdditions.has(term)) ||
      withoutCondition(afterFn, afterCondition, afterSource) !== withoutCondition(baseFn, baseCondition, baseSource)) {
    throw new Error('Maintained transport count test weakened expandMetadata helper');
  }
  return before;
}

function isCallTo(node, targetName) {
  return ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === targetName;
}

function isExpectChainCall(node, matcherName) {
  return ts.isCallExpression(node) &&
    ts.isPropertyAccessExpression(node.expression) &&
    node.expression.name.text === matcherName &&
    ts.isCallExpression(node.expression.expression) &&
    ts.isIdentifier(node.expression.expression.expression) &&
    node.expression.expression.expression.text === 'expect';
}

function expectTargetArgs(node) {
  return node.expression.expression.arguments;
}

function isEntriesOf(expr, expectedObjectAst, sourceFile) {
  return ts.isCallExpression(expr) &&
    ts.isPropertyAccessExpression(expr.expression) &&
    ts.isIdentifier(expr.expression.expression) &&
    expr.expression.expression.text === 'Object' &&
    expr.expression.name.text === 'entries' &&
    expr.arguments.length === 1 &&
    normalizeAst(expr.arguments[0], sourceFile) === expectedObjectAst;
}

function verifyZeroInitializedCounterLoopSafe(fnBody, names, sourceFile) {
  const zeroInits = new Set();
  for (const stmt of fnBody.statements) {
    if (!ts.isVariableStatement(stmt)) continue;
    if ((stmt.declarationList.flags & ts.NodeFlags.Const) !== 0) continue;
    for (const decl of stmt.declarationList.declarations) {
      if (ts.isIdentifier(decl.name) && names.includes(decl.name.text) &&
          decl.initializer && ts.isNumericLiteral(decl.initializer) && Number(decl.initializer.text) === 0) {
        zeroInits.add(decl.name.text);
      }
    }
  }
  if (zeroInits.size !== names.length) {
    throw new Error('Maintained transport count test must zero-initialize all counter variables with let');
  }
  ts.forEachChild(fnBody, function scanAssignments(node) {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && names.includes(node.name.text) &&
        !fnBody.statements.includes(node.parent?.parent)) {
      throw new Error(`Maintained transport count test cannot shadow counter ${node.name.text}`);
    }
    if (ts.isBinaryExpression(node)) {
      const left = unwrapParens(node.left);
      if (left && ts.isIdentifier(left) && names.includes(left.text)) {
        const op = node.operatorToken.kind;
        const isAssignment = op === ts.SyntaxKind.EqualsToken ||
          (op >= ts.SyntaxKind.FirstCompoundAssignment && op <= ts.SyntaxKind.LastCompoundAssignment);
        if (op === ts.SyntaxKind.EqualsToken) {
          throw new Error(`Maintained transport count test cannot assign directly to ${left.text}`);
        }
        if (isAssignment && (op !== ts.SyntaxKind.PlusEqualsToken || !ts.isNumericLiteral(node.right) || Number(node.right.text) !== 1)) {
          throw new Error(`Maintained transport count test may only increment ${left.text} by 1`);
        }
      }
    }
    if ((ts.isPostfixUnaryExpression(node) || ts.isPrefixUnaryExpression(node)) &&
        node.operator === ts.SyntaxKind.MinusMinusToken &&
        ts.isIdentifier(unwrapParens(node.operand)) && names.includes(unwrapParens(node.operand).text)) {
      throw new Error(`Maintained transport count test cannot decrement ${unwrapParens(node.operand).text}`);
    }
    ts.forEachChild(node, scanAssignments);
  });
}

function hasIncrementByOne(rootNode, varName) {
  return collectLiveNodes(rootNode, (node) =>
    (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusEqualsToken &&
      ts.isIdentifier(node.left) && node.left.text === varName &&
      ts.isNumericLiteral(node.right) && Number(node.right.text) === 1) ||
    ((ts.isPostfixUnaryExpression(node) || ts.isPrefixUnaryExpression(node)) &&
      node.operator === ts.SyntaxKind.PlusPlusToken &&
      ts.isIdentifier(node.operand) && node.operand.text === varName)
  ).length > 0;
}

function extractEqualCountAssertion(fnBody, sourceFile) {
  const countMatches = [];
  for (const stmt of fnBody.statements) {
    if (ts.isReturnStatement(stmt) || ts.isThrowStatement(stmt)) break;
    if (!ts.isExpressionStatement(stmt) || !isExpectChainCall(stmt.expression, 'toEqual')) continue;
    const targetArg = expectTargetArgs(stmt.expression)[0];
    const matcherArg = stmt.expression.arguments[0];
    if (!targetArg || !ts.isObjectLiteralExpression(targetArg) || !matcherArg || !ts.isObjectLiteralExpression(matcherArg)) {
      continue;
    }
    const targetNames = targetArg.properties.map((prop) =>
      ts.isShorthandPropertyAssignment(prop) ? prop.name.text : undefined);
    if (!['operationCount', 'jsonCount', 'contentlessCount'].every((name) => targetNames.includes(name)) ||
        targetNames.length !== 3) {
      continue;
    }
    const actual = {};
    for (const prop of matcherArg.properties) {
      if (!ts.isPropertyAssignment(prop) || !ts.isIdentifier(prop.name) || !ts.isNumericLiteral(prop.initializer) ||
          !Number.isSafeInteger(Number(prop.initializer.text)) || Number(prop.initializer.text) < 0 ||
          Object.hasOwn(actual, prop.name.text)) {
        throw new Error('Maintained transport count assertion must use integer literals');
      }
      actual[prop.name.text] = Number(prop.initializer.text);
    }
    if (Object.keys(actual).length !== 3 || !['operationCount', 'jsonCount', 'contentlessCount'].every((name) => Object.hasOwn(actual, name))) {
      throw new Error('Maintained transport count assertion must preserve all three counters');
    }
    countMatches.push(actual);
  }
  return countMatches;
}

export function verifyTransportCountTestAst(afterText, expectedCounts, { hasBaseTest = false, baseText = '' } = {}) {
  const afterSuite = extractVitestSuiteStructure(afterText, 'tests/fe-001/transport-contract.test.mjs');
  const { sourceFile, leafTests, functions } = afterSuite;

  const hasImportFrom = (modulePath, names) => sourceFile.statements.some((stmt) =>
    ts.isImportDeclaration(stmt) && !stmt.importClause?.isTypeOnly &&
    ts.isStringLiteral(stmt.moduleSpecifier) && stmt.moduleSpecifier.text === modulePath &&
    stmt.importClause?.namedBindings && ts.isNamedImports(stmt.importClause.namedBindings) &&
    names.every((name) => stmt.importClause.namedBindings.elements.some((el) =>
      !el.isTypeOnly && el.name.text === name && (el.propertyName ?? el.name).text === name))
  );
  if (!hasImportFrom('../../apps/miniprogram/transport/contract-statuses', ['operationResponses', 'responseSchemas']) ||
      !hasImportFrom('../../apps/miniprogram/transport/response-contract', ['decodeResponse']) ||
      !hasImportFrom('./generate-transport-contract.mjs', ['generateTransportContract'])) {
    throw new Error('Maintained transport count test dropped required runtime imports');
  }

  let targetTitle = 'every declared response preserves the full reachable OpenAPI schema and rejects the wrong media';
  let baseSuite;
  let baseCountTest;
  if (hasBaseTest) {
    baseSuite = extractVitestSuiteStructure(baseText, 'tests/fe-001/transport-contract.test.mjs');
    const baseCountTests = baseSuite.leafTests.filter((item) =>
      item.fn && ts.isBlock(item.fn.body) && extractEqualCountAssertion(item.fn.body, baseSuite.sourceFile).length > 0);
    if (baseCountTests.length !== 1) {
      throw new Error('Base transport count assertion differs from OpenAPI');
    }
    targetTitle = baseCountTests[0].title;
    baseCountTest = baseCountTests[0];
    const baseAssertion = extractEqualCountAssertion(baseCountTests[0].fn.body, baseSuite.sourceFile)[0];
    if (!baseAssertion ||
        baseAssertion.operationCount !== expectedCounts.base.operationCount ||
        baseAssertion.jsonCount !== expectedCounts.base.jsonCount ||
        baseAssertion.contentlessCount !== expectedCounts.base.contentlessCount) {
      throw new Error('Base transport count assertion differs from OpenAPI');
    }
    const setupOverrides = new Map();
    if (baseSuite.functions.has('expandMetadata')) {
      const expandFn = functions.get('expandMetadata');
      setupOverrides.set(expandFn, verifyExpandMetadataPreservation(
        baseSuite.functions.get('expandMetadata'), expandFn, baseSuite.sourceFile, sourceFile));
    }
    assertPreservedSuite(baseSuite, afterSuite, 'tests/fe-001/transport-contract.test.mjs', new Set([targetTitle]), setupOverrides);
  }

  const countTest = leafTests.find((item) => item.title === targetTitle && item.fn && ts.isBlock(item.fn.body));
  const candidateAssertion = countTest ? extractEqualCountAssertion(countTest.fn.body, sourceFile) : [];
  if (!countTest || candidateAssertion.length !== 1) {
    throw new Error('Maintained transport count test differs from OpenAPI counts');
  }
  const counts = candidateAssertion[0];
  if (counts.operationCount !== expectedCounts.candidate.operationCount ||
      counts.jsonCount !== expectedCounts.candidate.jsonCount ||
      counts.contentlessCount !== expectedCounts.candidate.contentlessCount) {
    throw new Error('Maintained transport count test differs from OpenAPI counts');
  }

  const fnBody = countTest.fn.body;
  verifyZeroInitializedCounterLoopSafe(fnBody, ['operationCount', 'jsonCount', 'contentlessCount'], sourceFile);

  const directLiveStatements = (node) => {
    const out = [];
    const list = ts.isBlock(node) ? node.statements : [node];
    for (const stmt of list) {
      if (ts.isReturnStatement(stmt) || ts.isThrowStatement(stmt) || ts.isContinueStatement(stmt) || ts.isBreakStatement(stmt)) {
        break;
      }
      out.push(stmt);
    }
    return out;
  };
  const outerLoops = directLiveStatements(fnBody).filter((stmt) =>
    ts.isForOfStatement(stmt) && isEntriesOf(stmt.expression, 'document.paths', sourceFile));
  if (outerLoops.length !== 1) {
    throw new Error('Maintained transport count test must traverse document.paths in an unconditional loop');
  }
  const outerLoop = outerLoops[0];
  const methodLoops = directLiveStatements(outerLoop.statement).filter((node) => ts.isForOfStatement(node));
  const validMethodLoop = methodLoops.find((methodLoop) => {
    const methodStmts = directLiveStatements(methodLoop.statement);
    const hasOpInc = methodStmts.some((stmt) => ts.isExpressionStatement(stmt) && hasIncrementByOne(stmt, 'operationCount'));
    const respLoops = methodStmts.filter((stmt) =>
      ts.isForOfStatement(stmt) && isEntriesOf(stmt.expression, 'operation.responses', sourceFile));
    if (!hasOpInc || !respLoops.length) return false;
    return respLoops.some((respLoop) => {
      const contentIfs = directLiveStatements(respLoop.statement).filter((stmt) =>
        ts.isIfStatement(stmt) && normalizeAst(stmt.expression, sourceFile) === 'response.content === undefined');
      return contentIfs.some((ifStmt) => {
        const thenStmts = directLiveStatements(ifStmt.thenStatement);
        const elseStmts = ifStmt.elseStatement ? directLiveStatements(ifStmt.elseStatement) : [];
        const hasContentless = thenStmts.some((s) => ts.isExpressionStatement(s) && hasIncrementByOne(s, 'contentlessCount')) &&
          thenStmts.some((s) => ts.isExpressionStatement(s) && isExpectChainCall(s.expression, 'toBeNull')) &&
          thenStmts.some((s) => ts.isExpressionStatement(s) && isExpectChainCall(s.expression, 'toEqual') &&
            collectLiveNodes(expectTargetArgs(s.expression)[0], (c) => isCallTo(c, 'decodeResponse')).length > 0);
        const derefVars = new Set(elseStmts.flatMap((s) => ts.isVariableStatement(s)
          ? s.declarationList.declarations
            .filter((d) => ts.isIdentifier(d.name) && d.initializer && collectLiveNodes(d.initializer, (c) => isCallTo(c, 'dereference')).length > 0)
            .map((d) => d.name.text)
          : []));
        const hasJson = elseStmts.some((s) => ts.isExpressionStatement(s) && hasIncrementByOne(s, 'jsonCount')) &&
          derefVars.size > 0 &&
          elseStmts.some((s) => ts.isExpressionStatement(s) && isExpectChainCall(s.expression, 'toEqual') &&
            collectLiveNodes(expectTargetArgs(s.expression)[0], (c) => isCallTo(c, 'expandMetadata')).length > 0 &&
            ts.isIdentifier(s.expression.arguments[0]) && derefVars.has(s.expression.arguments[0].text)) &&
          elseStmts.some((s) => ts.isExpressionStatement(s) && isExpectChainCall(s.expression, 'toEqual') &&
            collectLiveNodes(expectTargetArgs(s.expression)[0], (c) => isCallTo(c, 'decodeResponse')).length > 0);
        return hasContentless && hasJson;
      });
    });
  });
  if (!validMethodLoop) {
    throw new Error('Maintained transport count test dropped required traversal checks (expandMetadata/decodeResponse)');
  }
  if (baseCountTest && normalizeContractTraversalTest(baseCountTest.statement, baseSuite.sourceFile, { counts: true }) !==
      normalizeContractTraversalTest(countTest.statement, sourceFile, { counts: true })) {
    throw new Error(`Maintained transport count test dropped or altered existing test "${targetTitle}" executable assertions`);
  }
}

// The released receipt view changes a few assertions about the generated /me contract.
// Model only those new expectations before applying the normal AST preservation checks.
export function receiptFixtureBaseline(text, path, previousSource, nextSource, blobs) {
  if (previousSource === 'db4c6570f97744f6470b7c321443456fa28fd14e' &&
      nextSource === 'dbf9521d3c77b53421ef1c9cf74f50f5ef2ae553' &&
      JSON.stringify(blobs) === JSON.stringify([
        ['d44bc95ca3901f076becc5e023d8d2f577fbbe03', '3fac59d521fd86148bbba83702c0a304f1aa4821'],
        ['c15b0301d7beb48f85afbc05be43a8b3b8a7778b', '262bbcff1924a59085c73d240b73ab8539c09151'],
      ])) {
    const pairs = path === 'tests/fe-001/contract.test.mjs' ? [
      ["expect(operation.parameters).toEqual([\n      { name: 'view',", "expect(operation.parameters).toEqual([\n      { name: 'scopeKind', in: 'query', required: false, description: 'Only for DATA_REQUEST_RECEIPTS; absent selects the existing deletion receipts.', schema: { type: 'string', const: 'OWN_CONFIRMED_RETURN' } },\n      { name: 'view',"],
      ["{ $ref: '#/components/schemas/MeWithDataRequestSourceChoicesResponse' },", "{ $ref: '#/components/schemas/MeWithDataRequestSourceChoicesResponse' },\n      { $ref: '#/components/schemas/OwnReturnHistoryResponse' },"],
    ] : path === 'tests/fe-001/contract.types.ts' ? [
      ["| components['schemas']['MeWithDataRequestSourceChoicesResponse']>>;", "| components['schemas']['MeWithDataRequestSourceChoicesResponse'] | components['schemas']['OwnReturnHistoryResponse']>>;"],
    ] : [];
    for (const [from, to] of pairs) {
      if (text.split(from).length !== 2) throw new Error('Unexpected fixed export receipt fixture: ' + path);
      text = text.replace(from, to);
    }
    return text;
  }
  if (previousSource === '9cd65106f125e95b081b9b862bfda322554d9b25' &&
      nextSource === '7a0967f6960cd01b6522358e5c9c19f9fdabf41a') {
    return sourceChoiceFixtureBaseline(text, path);
  }
  if (previousSource !== '0936da22c0b6a08b42bef76d7ac9b20ae168c1b3' ||
      nextSource !== '91202bc0bd8fff45e9068d6598c7df53d3f4254b') return text;

  const replacements = {
    'tests/fe-001/contract.test.mjs': [
      ['expect(operation.parameters).toBeUndefined();', `expect(operation.parameters).toEqual([
      { name: 'view', in: 'query', required: false, schema: { type: 'string', const: 'DATA_REQUEST_RECEIPTS' } },
      { name: 'cursor', in: 'query', required: false, schema: { type: 'string', minLength: 1, maxLength: 128 } },
    ]);`],
      ["expect(operation.responses['200'].content['application/json'].schema.$ref).toBe('#/components/schemas/MeResponse');",
        `expect(operation.responses['200'].content['application/json'].schema.anyOf).toEqual([
      { $ref: '#/components/schemas/MeResponse' },
      { $ref: '#/components/schemas/MeWithDataRequestReceiptsResponse' },
    ]);`],
      ["{ kind: 'success', status: 500, body: { code: 'INTERNAL', message: 'x' } }",
        "{ kind: 'success', status: 502, body: { code: 'INTERNAL', message: 'x' } }"],
    ],
    'tests/fe-001/contract.types.ts': [
      ["type MeDataIsSchema = Expect<Equal<MeData, components['schemas']['MeResponse']>>;",
        `type MeDataIsSchema = Expect<Equal<MeData,
  components['schemas']['MeResponse'] | components['schemas']['MeWithDataRequestReceiptsResponse']>>;`],
      ['const status: 401 = result.status;', 'const status: 401 | 500 = result.status;'],
    ],
    'tests/fe-001/transport-contract.test.mjs': [
      ["invalidReference.paths['/api/v1/me'].get.responses[200].content['application/json'].schema.$ref",
        "invalidReference.paths['/api/v1/me'].get.responses[200].content['application/json'].schema.anyOf[0].$ref"],
    ],
  };
  if (!Object.hasOwn(replacements, path)) return text;
  for (const [before, after] of replacements[path]) {
    if (text.split(before).length !== 2) throw new Error(`Unexpected base receipt fixture shape: ${path}`);
    text = text.replace(before, after);
  }
  return text;
}

function sourceChoiceFixtureBaseline(text, path) {
  const replacements = {
    'tests/fe-001/contract.test.mjs': [
      ["{ name: 'view', in: 'query', required: false, schema: { type: 'string', const: 'DATA_REQUEST_RECEIPTS' } },",
        `{ name: 'view', in: 'query', required: false, schema: { anyOf: [
        { type: 'string', const: 'DATA_REQUEST_RECEIPTS' },
        { type: 'string', const: 'DATA_REQUEST_A2001_SOURCE_CHOICES' },
      ] } },
      { name: 'caseId', in: 'query', required: false, schema: expect.objectContaining({ type: 'string', format: 'uuid' }) },`],
      ["{ $ref: '#/components/schemas/MeWithDataRequestReceiptsResponse' },",
        `{ $ref: '#/components/schemas/MeWithDataRequestReceiptsResponse' },
      { $ref: '#/components/schemas/MeWithDataRequestSourceChoicesResponse' },`],
    ],
    'tests/fe-001/contract.types.ts': [
      ["components['schemas']['MeResponse'] | components['schemas']['MeWithDataRequestReceiptsResponse']>>;",
        `components['schemas']['MeResponse'] | components['schemas']['MeWithDataRequestReceiptsResponse']
    | components['schemas']['MeWithDataRequestSourceChoicesResponse']>>;`],
    ],
  };
  if (!Object.hasOwn(replacements, path)) return text;
  for (const [before, after] of replacements[path]) {
    if (text.split(before).length !== 2) throw new Error(`Unexpected base source choice fixture shape: ${path}`);
    text = text.replace(before, after);
  }
  return text;
}

export function verifyContractTestPreservation(baseText, afterText) {
  const fileName = 'tests/fe-001/contract.test.mjs';
  const entryTestTitle = 'every declared operation, status and media has an exact runtime entry';
  const baseSuite = extractVitestSuiteStructure(baseText, fileName);
  const afterSuite = extractVitestSuiteStructure(afterText, fileName);
  assertPreservedSuite(baseSuite, afterSuite, fileName, new Set([entryTestTitle]));

  const entryTest = afterSuite.leafTests.find((item) => item.title === entryTestTitle && item.fn && ts.isBlock(item.fn.body));
  if (!entryTest) {
    throw new Error(`${fileName}: dropped runtime entry traversal test`);
  }
  const directLiveStatements = (node) => {
    const out = [];
    const list = ts.isBlock(node) ? node.statements : [node];
    for (const stmt of list) {
      if (ts.isReturnStatement(stmt) || ts.isThrowStatement(stmt) || ts.isContinueStatement(stmt) || ts.isBreakStatement(stmt)) break;
      out.push(stmt);
    }
    return out;
  };
  const bodyStmts = directLiveStatements(entryTest.fn.body);
  const hasPathKeyCheck = bodyStmts.some((stmt) =>
    ts.isExpressionStatement(stmt) && isExpectChainCall(stmt.expression, 'toEqual') &&
    normalizeAst(expectTargetArgs(stmt.expression)[0], afterSuite.sourceFile) === 'Object.keys(operationResponses)' &&
    normalizeAst(stmt.expression.arguments[0], afterSuite.sourceFile) === 'Object.keys(document.paths)');
  const outerLoops = bodyStmts.filter((stmt) =>
    ts.isForOfStatement(stmt) && isEntriesOf(stmt.expression, 'document.paths', afterSuite.sourceFile));
  const hasInnerAssertions = outerLoops.length === 1 &&
    directLiveStatements(outerLoops[0].statement).some((methodLoop) => {
      if (!ts.isForOfStatement(methodLoop)) return false;
      const methodStmts = directLiveStatements(methodLoop.statement);
      const hasStatusKeysCheck = methodStmts.some((s) =>
        ts.isExpressionStatement(s) && isExpectChainCall(s.expression, 'toEqual') &&
        normalizeAst(expectTargetArgs(s.expression)[0], afterSuite.sourceFile) === 'Object.keys(statuses)');
      const respLoops = methodStmts.filter((s) =>
        ts.isForOfStatement(s) && isEntriesOf(s.expression, 'operation.responses', afterSuite.sourceFile));
      return hasStatusKeysCheck && respLoops.some((respLoop) =>
        directLiveStatements(respLoop.statement).some((ifStmt) =>
          ts.isIfStatement(ifStmt) &&
          normalizeAst(ifStmt.expression, afterSuite.sourceFile) === 'response.content === undefined' &&
          directLiveStatements(ifStmt.thenStatement).some((s) => ts.isExpressionStatement(s) && isExpectChainCall(s.expression, 'toBeNull')) &&
          ifStmt.elseStatement &&
          directLiveStatements(ifStmt.elseStatement).some((s) => ts.isExpressionStatement(s) && isExpectChainCall(s.expression, 'toBeDefined') &&
            normalizeAst(expectTargetArgs(s.expression)[0], afterSuite.sourceFile) === 'responseSchemas[statuses[status]]')));
    });
  if (!hasPathKeyCheck || !hasInnerAssertions) {
    throw new Error(`${fileName}: weakened runtime entry traversal assertions`);
  }
  const baseEntryTest = baseSuite.leafTests.find((item) => item.title === entryTestTitle);
  if (!baseEntryTest || normalizeContractTraversalTest(baseEntryTest.statement, baseSuite.sourceFile) !==
      normalizeContractTraversalTest(entryTest.statement, afterSuite.sourceFile)) {
    throw new Error(`${fileName}: weakened runtime entry traversal assertions`);
  }
}

export function verifyTypeFixturePreservation(baseText, afterText, fileName) {
  const baseSource = parseTypeScriptAst(baseText, fileName);
  const afterSource = parseTypeScriptAst(afterText, fileName);
  if (afterSource.pragmas?.has('ts-nocheck') ||
      afterSource.commentDirectives?.some((directive) => directive.type !== ts.CommentDirectiveType.ExpectError)) {
    throw new Error(`${fileName}: type fixtures cannot disable compiler checks with @ts-nocheck or @ts-ignore`);
  }
  const extractDecls = (source, text) => {
    const scanner = ts.createScanner(ts.ScriptTarget.Latest, true, ts.LanguageVariant.Standard, text);
    const tokens = [];
    while (scanner.scan() !== ts.SyntaxKind.EndOfFileToken) tokens.push(scanner.getTokenPos());
    const targets = (source.commentDirectives ?? []).map((directive) => {
      const line = source.getLineAndCharacterOfPosition(directive.range.end).line;
      const target = tokens.find((pos) => pos >= directive.range.end && source.getLineAndCharacterOfPosition(pos).line > line);
      return { type: directive.type, target };
    });
    const decls = [];
    for (const stmt of source.statements) {
      const key = ts.isFunctionDeclaration(stmt) && stmt.name ? `fn:${stmt.name.text}`
        : `stmt:${normalizeAst(stmt, source)}`;
      const statementTokens = tokens.filter((pos) => pos >= stmt.getStart(source) && pos < stmt.getEnd());
      const directives = targets.filter(({ target }) => statementTokens.includes(target))
        .map(({ type, target }) => [type, statementTokens.indexOf(target)]);
      decls.push({ key, normalized: normalizeAst(stmt, source), directives });
    }
    return decls;
  };
  const baseDecls = extractDecls(baseSource, baseText);
  const afterDecls = extractDecls(afterSource, afterText);
  const afterByKey = new Map(afterDecls.map((d) => [d.key, d]));
  for (const baseDecl of baseDecls) {
    const match = afterByKey.get(baseDecl.key);
    if (!match || match.normalized !== baseDecl.normalized || canonicalJson(match.directives) !== canonicalJson(baseDecl.directives)) {
      throw new Error(`${fileName}: altered or dropped existing type assertion declaration (${baseDecl.key})`);
    }
  }
}

// Acyclic transport for verified workflow events. CLI modules can await it without importing each other.
export const REPOSITORY = 'pyxm1618/xiaoshuyin-frontend';
function check(condition, message) {
  if (!condition) throw new Error(message);
}

function gitBytes(root, ...args) {
  const result = spawnSync('git', args, { cwd: root, maxBuffer: 16 * 1024 * 1024 });
  check(result.status === 0, `git ${args.join(' ')}: ${result.stderr || result.error?.message}`);
  return result.stdout;
}

function git(root, ...args) {
  return gitBytes(root, ...args).toString('utf8');
}

const url = `https://api.github.com/repos/${REPOSITORY}`;

export function githubHeaders(token = process.env.GITHUB_TOKEN) {
  return {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'xiaoshuyin-frontend-governance',
    ...(token ? {Authorization: `Bearer ${token}`} : {}),
  };
}

export async function githubGet(path, { token = process.env.GITHUB_TOKEN, fetchImpl = fetch, timeout = 15000 } = {}) {
  const response = await fetchImpl(url + path, {
    headers: githubHeaders(token),
    signal: AbortSignal.timeout(timeout),
  });
  if (!response.ok) throw new Error(`GitHub GET ${path}: HTTP ${response.status}`);
  return response.json();
}

export const INTEGRATION_BRANCH = 'integration/dot-v1';
const sha = (value) => typeof value === 'string' && /^[0-9a-f]{40}$/.test(value) && !/^0{40}$/.test(value);

// One binding for all matrix jobs. A same-head run for another PR/target is not evidence for this one.
export async function bindWorkflowEvent(root, env, event, getCommit) {
  check(env.GITHUB_REPOSITORY === REPOSITORY && event?.repository?.full_name === REPOSITORY,
    'Wrong workflow repository');
  const prEvent = env.GITHUB_EVENT_NAME === 'pull_request';
  check(prEvent || env.GITHUB_EVENT_NAME === 'push', 'Unsupported workflow event');
  const pr = event.pull_request;
  const target = prEvent ? env.GITHUB_BASE_REF : env.GITHUB_REF?.replace(/^refs\/heads\//, '');
  check(target === 'main' || target === INTEGRATION_BRANCH, 'Unsupported verification target');
  const ref = 'refs/heads/' + target;
  const head = git(root, 'rev-parse', 'HEAD').trim();
  if (prEvent) {
    check(pr?.base?.repo?.full_name === REPOSITORY && pr.base.ref === target && sha(pr.base.sha) &&
      pr.head?.sha === head && sha(env.GITHUB_SHA) && Number.isSafeInteger(event.number) && event.number > 0 &&
      event.number === pr.number && env.GITHUB_REF === 'refs/pull/' + event.number + '/merge', 'Invalid pull request context');
  } else {
    check(event.ref === ref && env.GITHUB_REF === ref && event.after === head && env.GITHUB_SHA === head, 'Invalid push context');
  }
  // Keep main's original PR base and per-command push semantics, including the existing
  // resolveGovernanceBase(main push) check and T023's independent current-main source anchor.
  if (target === 'main') return {target, base: prEvent ? pr.base.sha : ''};
  let base;
  if (prEvent) {
    check(pr.head?.repo?.full_name === REPOSITORY && typeof pr.head.ref === 'string' && pr.head.ref.length > 0 &&
      env.GITHUB_HEAD_REF === pr.head.ref, 'Expected a same-repository PR head');
    base = pr.base.sha;
  } else {
    check(event.created === false && event.deleted === false && event.forced === false,
      'Integration push cannot create, delete, or force-update its ref');
    base = event.before;
  }
  check(sha(base) && base !== head && spawnSync('git', ['merge-base','--is-ancestor',base,head], {cwd: root}).status === 0,
    'Integration event base must be a distinct ancestor of the checkout');
  if (prEvent) {
    // SHA-only checkout need not contain GitHub's synthetic merge. Fetch that immutable commit,
    // not the latest merge ref: a later synchronize event may already have replaced it.
    const commit = await getCommit(env.GITHUB_SHA);
    const tree = git(root, 'rev-parse', 'HEAD^{tree}').trim();
    check(commit?.sha === env.GITHUB_SHA && Array.isArray(commit.parents) && commit.parents.length === 2 &&
      commit.parents[0]?.sha === base && commit.parents[1]?.sha === head && commit.tree?.sha === tree,
      'Event merge SHA, parents or tree do not match the checked-out PR candidate');
  }
  return {target, base};
}

export async function verifiedFreshnessTarget(root, env = process.env) {
  if (env.GITHUB_ACTIONS !== 'true' && !env.GITHUB_EVENT_NAME && !env.GITHUB_EVENT_PATH && !env.GITHUB_REF) return 'main';
  check(env.GITHUB_ACTIONS === 'true' && env.GITHUB_EVENT_PATH, 'Missing trusted workflow context for freshness');
  const event = JSON.parse(readFileSync(env.GITHUB_EVENT_PATH, 'utf8'));
  const {target, base} = await bindWorkflowEvent(root, env, event, sha => githubGet('/git/commits/' + sha));
  check((env.GOVERNANCE_BASE ?? '') === base, 'Verified workflow base and freshness base disagree');
  return target;
}
