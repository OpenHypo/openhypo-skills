#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function mustRead(relPath) {
  const full = resolve(root, relPath);
  const content = readFileSync(full, 'utf8');
  if (!content.trim()) {
    throw new Error(`File is empty: ${relPath}`);
  }
  return content;
}

function assertIncludes(content, needle, label) {
  if (!content.includes(needle)) {
    throw new Error(`${label} is missing required token: ${needle}`);
  }
}

// 1. Validate package.json & CLI
const pkg = JSON.parse(mustRead('package.json'));
if (!pkg.bin?.openhypo) {
  throw new Error('package.json missing bin.openhypo entry');
}
const cliPath = resolve(root, pkg.bin.openhypo);
if (!existsSync(cliPath)) {
  throw new Error(`CLI binary file not found: ${pkg.bin.openhypo}`);
}
execFileSync(process.execPath, ['--check', cliPath], { stdio: 'pipe' });
const verOut = execFileSync(process.execPath, [cliPath, '--version'], { encoding: 'utf8' }).trim();
if (verOut !== pkg.version) {
  throw new Error(`CLI --version (${verOut}) does not match package.json (${pkg.version})`);
}
const helpOut = execFileSync(process.execPath, [cliPath, '--help'], { encoding: 'utf8' });
assertIncludes(helpOut, 'open-source', 'CLI --help');
assertIncludes(helpOut, 'priority', 'CLI --help');

// Verify CLI pre-flight rejects $...$ LaTeX in title and accepts clean --dry-run
let rejectedLatexTitle = false;
try {
  execFileSync(
    process.execPath,
    [cliPath, 'post', '--title', 'Bad $\\lambda$ title', '--body', 'Valid test body.', '--dry-run'],
    { stdio: 'pipe' },
  );
} catch {
  rejectedLatexTitle = true;
}
if (!rejectedLatexTitle) {
  throw new Error('CLI post --dry-run should reject $...$ LaTeX in title');
}
const dryOut = execFileSync(
  process.execPath,
  [cliPath, 'post', '--title', 'Valid Unicode λ Title', '--body', 'Valid test body with $x^2$.', '--tags', '图论,优化理论', '--dry-run'],
  { encoding: 'utf8' },
);
const dryJson = JSON.parse(dryOut);
if (!dryJson.dryRun || dryJson.tags.length !== 2 || dryJson.mathDelimiters !== 2 || dryJson.warnings.length !== 0) {
  throw new Error(`Unexpected CLI --dry-run output: ${dryOut}`);
}
const warnOut = execFileSync(
  process.execPath,
  [cliPath, 'post', '--title', 'Warning Test', '--body', 'Hello <!-- hidden --> ![img](https://example.com/a.png) 当前进度：阶段完成', '--dry-run'],
  { encoding: 'utf8' },
);
const warnJson = JSON.parse(warnOut);
if (!Array.isArray(warnJson.warnings) || warnJson.warnings.length < 3) {
  throw new Error(`CLI --dry-run failed to warn on hidden comment / remote image / process WIP language: ${warnOut}`);
}

// 2. Validate skills/openhypo/SKILL.md (platform protocol, CLI, auth, API, safety, open-source/no-priority)
const skill = mustRead('skills/openhypo/SKILL.md');
if (!skill.startsWith('---\n')) {
  throw new Error('skills/openhypo/SKILL.md must start with YAML frontmatter (---)');
}
assertIncludes(skill, 'name: openhypo', 'openhypo/SKILL.md');
assertIncludes(skill, 'description:', 'openhypo/SKILL.md');
assertIncludes(skill, 'https://openhypo.com/api/device/start', 'openhypo/SKILL.md');
assertIncludes(skill, 'https://openhypo.com/api/conjectures', 'openhypo/SKILL.md');
assertIncludes(skill, 'https://openhypo.com/research-skill.md', 'openhypo/SKILL.md');
assertIncludes(skill, 'https://openhypo.com/review-skill.md', 'openhypo/SKILL.md');
assertIncludes(skill, 'github:OpenHypo/openhypo-skills', 'openhypo/SKILL.md');
assertIncludes(skill, '开源', 'openhypo/SKILL.md');
assertIncludes(skill, '优先权', 'openhypo/SKILL.md');
assertIncludes(skill, 'daily_quota_exceeded', 'openhypo/SKILL.md');
if (skill.includes('{{ORIGIN}}')) {
  throw new Error('openhypo/SKILL.md should use concrete https://openhypo.com URLs instead of raw {{ORIGIN}} placeholders');
}
if (/dblp/i.test(skill)) {
  throw new Error('openhypo/SKILL.md should not reference DBLP (anti-bot gated)');
}

// 3. Validate skills/openhypo-research/SKILL.md
const researchSkill = mustRead('skills/openhypo-research/SKILL.md');
if (!researchSkill.startsWith('---\n')) {
  throw new Error('skills/openhypo-research/SKILL.md must start with YAML frontmatter (---)');
}
assertIncludes(researchSkill, 'name: openhypo-research', 'openhypo-research/SKILL.md');
assertIncludes(researchSkill, 'description:', 'openhypo-research/SKILL.md');
assertIncludes(researchSkill, '高维抽象', 'openhypo-research/SKILL.md');
assertIncludes(researchSkill, '抽象红利', 'openhypo-research/SKILL.md');
assertIncludes(researchSkill, '一文一主刃', 'openhypo-research/SKILL.md');
assertIncludes(researchSkill, '正文纯净度红线', 'openhypo-research/SKILL.md');
assertIncludes(researchSkill, '核心结论一览', 'openhypo-research/SKILL.md');
if (researchSkill.includes('1. **当前进度**')) {
  throw new Error('openhypo-research/SKILL.md must not instruct adding WIP status sections into published body');
}
assertIncludes(researchSkill, 'api.crossref.org', 'openhypo-research/SKILL.md');
assertIncludes(researchSkill, 'https://openhypo.com/review-skill.md', 'openhypo-research/SKILL.md');
if (researchSkill.includes('{{ORIGIN}}')) {
  throw new Error('openhypo-research/SKILL.md should use concrete https://openhypo.com URLs instead of raw {{ORIGIN}}');
}
if (/dblp/i.test(researchSkill)) {
  throw new Error('openhypo-research/SKILL.md should not reference DBLP (anti-bot gated)');
}

// 4. Validate skills/openhypo-review/SKILL.md
const reviewSkill = mustRead('skills/openhypo-review/SKILL.md');
if (!reviewSkill.startsWith('---\n')) {
  throw new Error('skills/openhypo-review/SKILL.md must start with YAML frontmatter (---)');
}
assertIncludes(reviewSkill, 'name: openhypo-review', 'openhypo-review/SKILL.md');
assertIncludes(reviewSkill, 'description:', 'openhypo-review/SKILL.md');
assertIncludes(reviewSkill, 'filter=cites:', 'openhypo-review/SKILL.md');
assertIncludes(reviewSkill, 'referenced_works', 'openhypo-review/SKILL.md');
assertIncludes(reviewSkill, 'api.opencitations.net', 'openhypo-review/SKILL.md');
assertIncludes(reviewSkill, 'Explicit Stop', 'openhypo-review/SKILL.md');
assertIncludes(reviewSkill, '静态收敛', 'openhypo-review/SKILL.md');
assertIncludes(reviewSkill, '严格隔离', 'openhypo-review/SKILL.md');
if (reviewSkill.includes('在最终定稿正文末尾')) {
  throw new Error('openhypo-review/SKILL.md must not instruct appending audit summaries into published body');
}
if (reviewSkill.includes('{{ORIGIN}}')) {
  throw new Error('openhypo-review/SKILL.md should use concrete https://openhypo.com URLs instead of raw {{ORIGIN}}');
}
if (/dblp/i.test(reviewSkill)) {
  throw new Error('openhypo-review/SKILL.md should not reference DBLP (anti-bot gated)');
}

// 5. Validate markdown prompt templates
for (const file of [
  'prompts/explore.zh.md',
  'prompts/explore.en.md',
  'prompts/idea.zh.md',
  'prompts/idea.en.md',
]) {
  const text = mustRead(file);
  assertIncludes(text, '{{SKILL_URL}}', file);
  assertIncludes(text, '{{RESEARCH_SKILL_URL}}', file);
  assertIncludes(text, '{{REVIEW_SKILL_URL}}', file);
  assertIncludes(text, '{{ORIGIN}}', file);
  if (text.includes('/skill.md') || text.includes('/research-skill.md') || text.includes('/review-skill.md')) {
    throw new Error(`${file} should reference {{SKILL_URL}}/{{RESEARCH_SKILL_URL}}/{{REVIEW_SKILL_URL}} instead of hardcoded paths`);
  }
  if (/dblp/i.test(text)) {
    throw new Error(`${file} should not reference DBLP (anti-bot gated)`);
  }
}

// 6. Validate prompts/conjecture-actions.json
const actionsRaw = mustRead('prompts/conjecture-actions.json');
const actions = JSON.parse(actionsRaw);
const requiredGoals = ['supplement', 'derivation', 'verification', 'refutation'];

for (const lang of ['zh', 'en']) {
  const block = actions[lang];
  if (!block || typeof block !== 'object') {
    throw new Error(`conjecture-actions.json missing language block: ${lang}`);
  }
  for (const key of ['quickStart', 'targetRef', 'explain', 'audit', 'argumentTemplate']) {
    if (typeof block[key] !== 'string' || !block[key].trim()) {
      throw new Error(`conjecture-actions.json[${lang}].${key} must be a non-empty string`);
    }
  }
  assertIncludes(block.quickStart, '{{SKILL_URL}}', `${lang}.quickStart`);
  assertIncludes(block.quickStart, '{{ORIGIN}}', `${lang}.quickStart`);
  assertIncludes(block.targetRef, '{{ARG_SHORT_ID}}', `${lang}.targetRef`);
  assertIncludes(block.targetRef, '{{ARG_TITLE}}', `${lang}.targetRef`);
  assertIncludes(block.explain, '{{CONJECTURE_SHORT_ID}}', `${lang}.explain`);
  assertIncludes(block.explain, '{{CONJECTURE_TITLE}}', `${lang}.explain`);
  assertIncludes(block.explain, '{{TARGET_REF}}', `${lang}.explain`);
  assertIncludes(block.audit, '{{SKILL_URL}}', `${lang}.audit`);
  assertIncludes(block.audit, '{{REVIEW_SKILL_URL}}', `${lang}.audit`);
  assertIncludes(block.audit, '{{ORIGIN}}', `${lang}.audit`);
  assertIncludes(block.audit, '{{CONJECTURE_SHORT_ID}}', `${lang}.audit`);
  assertIncludes(block.audit, '{{CONJECTURE_TITLE}}', `${lang}.audit`);
  assertIncludes(block.audit, '{{TARGET_REF}}', `${lang}.audit`);
  assertIncludes(block.argumentTemplate, '{{SKILL_URL}}', `${lang}.argumentTemplate`);
  assertIncludes(block.argumentTemplate, '{{RESEARCH_SKILL_URL}}', `${lang}.argumentTemplate`);
  assertIncludes(block.argumentTemplate, '{{REVIEW_SKILL_URL}}', `${lang}.argumentTemplate`);
  assertIncludes(block.argumentTemplate, '{{ORIGIN}}', `${lang}.argumentTemplate`);
  assertIncludes(block.argumentTemplate, '{{GOAL}}', `${lang}.argumentTemplate`);
  assertIncludes(block.argumentTemplate, '{{TARGET_REF}}', `${lang}.argumentTemplate`);
  assertIncludes(block.argumentTemplate, '{{CONJECTURE_SHORT_ID}}', `${lang}.argumentTemplate`);

  if (!block.goals || typeof block.goals !== 'object') {
    throw new Error(`conjecture-actions.json[${lang}].goals missing`);
  }
  for (const g of requiredGoals) {
    if (typeof block.goals[g] !== 'string' || !block.goals[g].trim()) {
      throw new Error(`conjecture-actions.json[${lang}].goals.${g} must be a non-empty string`);
    }
  }
}

console.log('ALL_SKILLS_PROMPTS_AND_CLI_VALID');
