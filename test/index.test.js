import test from 'node:test';
import assert from 'node:assert/strict';
import { auditDockerignore, formatMarkdown, formatText, parseDockerignore } from '../src/index.js';

test('parses dockerignore entries and negations', () => {
  const entries = parseDockerignore('# hi\n.git\n!.env\nnode_modules/\n');
  assert.equal(entries.length, 3);
  assert.equal(entries[1].negated, true);
});

test('good dockerignore has no errors', () => {
  const result = auditDockerignore('examples/good');
  assert.equal(result.summary.errors, 0);
});

test('bad dockerignore reports missing required ignores and env negation', () => {
  const result = auditDockerignore('examples/bad');
  const rules = result.findings.map((f) => f.rule);
  assert.equal(rules.includes('missing_git_metadata'), true);
  assert.equal(rules.includes('missing_env_files'), true);
  assert.equal(rules.includes('env_unignored'), true);
  assert.ok(result.summary.errors >= 3);
});

test('missing dockerignore is an error', () => {
  const result = auditDockerignore('examples');
  assert.equal(result.findings.some((f) => f.rule === 'missing_dockerignore'), true);
});

test('strict mode upgrades recommendations', () => {
  const loose = auditDockerignore('examples/bad');
  const strict = auditDockerignore('examples/bad', { strict: true });
  assert.ok(strict.summary.errors > loose.summary.errors);
});

test('formats reports', () => {
  const result = auditDockerignore('examples/bad');
  assert.match(formatText(result), /Dockerignore Doctor/);
  assert.match(formatMarkdown(result), /Dockerignore Doctor Report/);
});
