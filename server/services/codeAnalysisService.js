import crypto from 'crypto';
import { execFile } from 'child_process';
import { createRequire } from 'module';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const require = createRequire(import.meta.url);

export const MAX_CODE_CHARS = 30000;

export const SEVERITY_ORDER = ['Critical', 'High', 'Medium', 'Low', 'Informational'];

export const SCORING_WEIGHTS = {
  Critical: 22,
  High: 12,
  Medium: 6,
  Low: 2,
  Informational: 0,
};

let eslintLinterInstance = null;
function getEslintLinter() {
  if (eslintLinterInstance) return eslintLinterInstance;
  try {
    const { Linter } = require('../../client/node_modules/eslint/lib/api.js');
    eslintLinterInstance = new Linter();
    return eslintLinterInstance;
  } catch {
    return null;
  }
}

/**
 * Redact potential secrets/tokens from snippets so user credentials are never persisted or logged.
 */
export function redactSecrets(text = '') {
  if (typeof text !== 'string' || !text) return '';
  return text
    .replace(/-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----/g, '[REDACTED_PRIVATE_KEY]')
    .replace(/\b(AIza[0-9A-Za-z\-_]{16,})\b/g, 'AIza***[REDACTED]')
    .replace(/\b(sk-[A-Za-z0-9]{16,}|sk_live_[A-Za-z0-9]{10,}|rzp_live_[A-Za-z0-9]{8,}|ghp_[A-Za-z0-9]{16,}|AKIA[0-9A-Z]{12,}|xox[baprs]-[A-Za-z0-9-]{10,})\b/g, '[REDACTED_TOKEN]')
    .replace(/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g, '[REDACTED_JWT]')
    .replace(
      /((?:password|passwd|pwd|secret|api_?key|access_?key|auth_?token|private_?key|jwt_?secret|client_?secret)\s*[:=]\s*)(["'`])([^"'`\r\n]{4,})\2/gi,
      '$1$2***[REDACTED]$2'
    );
}

export function hashCode(code = '') {
  return crypto.createHash('sha256').update(String(code)).digest('hex');
}

export function normalizeSeverity(severity) {
  const s = String(severity || '').toLowerCase();
  if (s === 'critical') return 'Critical';
  if (s === 'high' || s === 'error') return 'High';
  if (s === 'medium' || s === 'warning' || s === 'warn') return 'Medium';
  if (s === 'low') return 'Low';
  return 'Informational';
}

const ESLINT_RULE_METADATA = {
  'no-eval': {
    canonicalGroup: 'unsafe-eval',
    severity: 'Critical',
    category: 'Security',
    title: 'Unsafe eval() Execution (CWE-95)',
    recommendation: 'Avoid eval(); parse JSON with JSON.parse() or use explicit functions.',
  },
  'no-implied-eval': {
    canonicalGroup: 'unsafe-eval',
    severity: 'High',
    category: 'Security',
    title: 'Implied eval() in Timer / Function String',
    recommendation: 'Pass function references instead of strings to setTimeout/setInterval.',
  },
  'no-new-func': {
    canonicalGroup: 'unsafe-eval',
    severity: 'High',
    category: 'Security',
    title: 'Dynamic Function Constructor (CWE-95)',
    recommendation: 'Replace new Function(...) with static functions or safe data mapping.',
  },
  'no-script-url': {
    canonicalGroup: 'xss-dom',
    severity: 'High',
    category: 'Security',
    title: 'javascript: URL Execution Risk (CWE-79)',
    recommendation: 'Bind event handlers directly instead of using javascript: URLs.',
  },
  'no-undef': {
    canonicalGroup: 'undefined-symbol',
    severity: 'Medium',
    category: 'Quality',
    title: 'Undefined Variable Reference',
    recommendation: 'Declare or import the variable before referencing it.',
  },
  'no-unused-vars': {
    canonicalGroup: 'unused-var',
    severity: 'Low',
    category: 'Quality',
    title: 'Unused Variable',
    recommendation: 'Remove unused bindings or use them intentionally.',
  },
  'no-dupe-keys': {
    canonicalGroup: 'duplicate-key',
    severity: 'High',
    category: 'Quality',
    title: 'Duplicate Object Literal Key',
    recommendation: 'Remove or rename duplicate keys to prevent silent value overwrites.',
  },
  'no-duplicate-case': {
    canonicalGroup: 'duplicate-case',
    severity: 'High',
    category: 'Quality',
    title: 'Duplicate Switch Case Label',
    recommendation: 'Ensure every switch case branch has a unique condition.',
  },
  'no-unreachable': {
    canonicalGroup: 'unreachable-code',
    severity: 'Medium',
    category: 'Quality',
    title: 'Unreachable Code After Return/Throw',
    recommendation: 'Remove dead code or adjust control flow.',
  },
  'no-const-assign': {
    canonicalGroup: 'const-reassign',
    severity: 'High',
    category: 'Quality',
    title: 'Reassignment of Const Variable',
    recommendation: 'Use let if reassignment is needed, or avoid mutating const bindings.',
  },
  'valid-typeof': {
    canonicalGroup: 'invalid-typeof',
    severity: 'High',
    category: 'Quality',
    title: 'Invalid typeof Comparison',
    recommendation: 'Compare typeof against valid JS type strings (string, number, object, etc.).',
  },
  eqeqeq: {
    canonicalGroup: 'strict-equality',
    severity: 'Low',
    category: 'Quality',
    title: 'Non-Strict Equality (== / !=)',
    recommendation: 'Use === and !== to prevent unexpected type coercion.',
  },
  'no-var': {
    canonicalGroup: 'legacy-var',
    severity: 'Low',
    category: 'Quality',
    title: "Legacy 'var' Declaration",
    recommendation: 'Prefer block-scoped const or let instead of var.',
  },
  'no-empty': {
    canonicalGroup: 'empty-block',
    severity: 'Medium',
    category: 'Quality',
    title: 'Empty Block / Swallowed Error',
    recommendation: 'Handle or log errors explicitly rather than leaving empty catch/control blocks.',
  },
  'prefer-const': {
    canonicalGroup: 'prefer-const',
    severity: 'Informational',
    category: 'Quality',
    title: 'Variable Never Reassigned (prefer const)',
    recommendation: 'Use const when a variable binding is not reassigned.',
  },
  complexity: {
    canonicalGroup: 'cyclomatic-complexity',
    severity: 'Medium',
    category: 'Performance',
    title: 'High Cyclomatic Complexity',
    recommendation: 'Refactor deeply branched functions into smaller single-purpose helpers.',
  },
};

/**
 * Run ESLint programmatic static analysis for JS/JSX.
 */
export function runEslintStaticAnalysis(code, language = 'JavaScript') {
  const normalizedLang = String(language || '').toLowerCase();
  if (!['javascript', 'js', 'jsx', 'react', 'typescript', 'ts'].includes(normalizedLang)) {
    return { scannerName: 'ESLint v9 Linter', executed: false, skippedReason: `Not a JS/TS target (${language})`, findings: [] };
  }

  const linter = getEslintLinter();
  if (!linter) {
    return { scannerName: 'ESLint v9 Linter', executed: false, skippedReason: 'ESLint package unavailable', findings: [] };
  }

  const lines = code.split(/\r?\n/);
  const filename = normalizedLang.includes('ts') ? 'submitted.jsx' : 'submitted.jsx';

  const messages = linter.verify(
    code,
    [
      {
        files: ['**/*.js', '**/*.jsx'],
        languageOptions: {
          ecmaVersion: 'latest',
          sourceType: 'module',
          parserOptions: { ecmaFeatures: { jsx: true } },
        },
        rules: {
          'no-eval': 'error',
          'no-implied-eval': 'error',
          'no-new-func': 'error',
          'no-script-url': 'error',
          'no-undef': 'warn',
          'no-unused-vars': 'warn',
          'no-dupe-keys': 'error',
          'no-duplicate-case': 'error',
          'no-unreachable': 'warn',
          'no-const-assign': 'error',
          'valid-typeof': 'error',
          eqeqeq: 'warn',
          'no-var': 'warn',
          'no-empty': 'warn',
          'prefer-const': 'warn',
          complexity: ['warn', { max: 12 }],
        },
      },
    ],
    filename
  );

  // If TypeScript-specific syntax causes a parse fatal error in JS espree parser, skip ESLint gracefully
  const hasFatal = messages.some((m) => m.fatal);
  if (hasFatal && (normalizedLang.includes('typescript') || normalizedLang === 'ts')) {
    return {
      scannerName: 'ESLint v9 Linter',
      executed: false,
      skippedReason: 'TypeScript syntax requires TS parser; falling back to pattern security scanner',
      findings: [],
    };
  }

  const findings = messages.map((msg) => {
    if (msg.fatal) {
      return {
        ruleId: 'ESLINT-PARSE-ERROR',
        canonicalGroup: 'syntax-error',
        title: 'JavaScript Syntax / Parse Error',
        description: msg.message,
        severity: 'High',
        category: 'Quality',
        line: msg.line || 1,
        column: msg.column || 0,
        evidence: redactSecrets((lines[(msg.line || 1) - 1] || '').trim().slice(0, 140)),
        source: 'static-scanner',
        scanner: 'ESLint v9 Linter',
        confidence: 'High',
        recommendation: 'Resolve the syntax error so the module parses cleanly.',
      };
    }

    const meta = ESLINT_RULE_METADATA[msg.ruleId] || {};
    return {
      ruleId: `ESLINT:${msg.ruleId || 'rule'}`,
      canonicalGroup: meta.canonicalGroup || msg.ruleId || 'eslint-rule',
      title: meta.title || `ESLint Rule Violation (${msg.ruleId})`,
      description: msg.message,
      severity: meta.severity || (msg.severity === 2 ? 'High' : 'Low'),
      category: meta.category || 'Quality',
      line: msg.line || 1,
      column: msg.column || 0,
      evidence: redactSecrets((lines[(msg.line || 1) - 1] || '').trim().slice(0, 140)),
      source: 'static-scanner',
      scanner: 'ESLint v9 Linter',
      confidence: 'High',
      recommendation: meta.recommendation || `Address ESLint rule '${msg.ruleId}'.`,
    };
  });

  return {
    scannerName: 'ESLint v9 Linter',
    executed: true,
    findings,
  };
}

/**
 * Execute isolated Python AST security & quality scanner over stdin (no shell, strict timeout).
 */
export function runPythonAstAnalysis(code, language = 'Python') {
  if (String(language || '').toLowerCase() !== 'python') {
    return Promise.resolve({
      scannerName: 'Python AST Security & Quality Scanner',
      executed: false,
      skippedReason: `Not a Python target (${language})`,
      findings: [],
    });
  }

  const scriptPath = path.join(__dirname, 'pythonAstScanner.py');

  return new Promise((resolve) => {
    const child = execFile(
      'python',
      [scriptPath],
      {
        shell: false,
        timeout: 5000,
        maxBuffer: 256 * 1024,
        windowsHide: true,
      },
      (err, stdout) => {
        if (err) {
          resolve({
            scannerName: 'Python AST Security & Quality Scanner',
            executed: false,
            skippedReason: `Python scanner unavailable or timed out: ${err.message}`,
            findings: [],
          });
          return;
        }
        try {
          const parsed = JSON.parse(stdout || '{}');
          const safeFindings = (parsed.findings || []).map((f) => ({
            ...f,
            evidence: redactSecrets(f.evidence || ''),
          }));
          resolve({
            scannerName: 'Python AST Security & Quality Scanner',
            executed: true,
            findings: safeFindings,
          });
        } catch {
          resolve({
            scannerName: 'Python AST Security & Quality Scanner',
            executed: false,
            skippedReason: 'Malformed output from Python AST scanner',
            findings: [],
          });
        }
      }
    );

    if (child.stdin) {
      child.stdin.write(code);
      child.stdin.end();
    }
  });
}

const MULTI_LANG_SECURITY_RULES = [
  {
    ruleId: 'SEC-HARDCODED-API-KEY',
    canonicalGroup: 'hardcoded-secret',
    regex: /\b(?:AIza[0-9A-Za-z\-_]{16,}|sk-[A-Za-z0-9]{16,}|sk_live_[A-Za-z0-9]{10,}|rzp_live_[A-Za-z0-9]{8,}|ghp_[A-Za-z0-9]{16,}|AKIA[0-9A-Z]{12,}|xox[baprs]-[A-Za-z0-9-]{10,})\b/,
    severity: 'Critical',
    category: 'Security',
    confidence: 'High',
    title: 'Hardcoded API Key / Token Detected (CWE-798)',
    description: 'Code contains a literal token matching known provider key formats.',
    recommendation: 'Remove hardcoded credentials immediately, rotate any leaked key, and load from environment variables.',
  },
  {
    ruleId: 'SEC-HARDCODED-CREDENTIAL',
    canonicalGroup: 'hardcoded-secret',
    regex: /\b(?:password|passwd|pwd|secret|api_?key|jwt_?secret|private_?key|db_?pass)\b\s*[:=]\s*["'`][^"'`\r\n]{6,}["'`]/i,
    severity: 'Critical',
    category: 'Security',
    confidence: 'Medium',
    title: 'Hardcoded Secret / Password Assignment (CWE-798)',
    description: 'Credential-named variable appears initialized with a hardcoded string literal.',
    recommendation: 'Read secrets from process.env / os.environ / secret management rather than source code.',
  },
  {
    ruleId: 'SEC-SQLI-CONCAT',
    canonicalGroup: 'sql-injection',
    regex: /(?:SELECT|INSERT\s+INTO|UPDATE\s+\w+\s+SET|DELETE\s+FROM)[^\n;]*(?:\$\{[^}]+\}|["']\s*\+\s*[a-zA-Z_$]|%s|%\([a-zA-Z_]+\)s|\.format\()/i,
    severity: 'Critical',
    category: 'Security',
    confidence: 'High',
    title: 'Potential SQL Injection via String Interpolation/Concatenation (CWE-89)',
    description: 'SQL statement appears constructed with dynamic string concatenation or interpolation.',
    recommendation: 'Use parameterized prepared statements / bind variables instead of string formatting.',
  },
  {
    ruleId: 'SEC-XSS-SINK',
    canonicalGroup: 'xss-dom',
    regex: /(?:dangerouslySetInnerHTML|\.innerHTML\s*=|\.outerHTML\s*=|document\.write\s*\()/,
    severity: 'High',
    category: 'Security',
    confidence: 'High',
    title: 'Potential Cross-Site Scripting (XSS) Sink (CWE-79)',
    description: 'Direct HTML/DOM insertion sink can execute attacker-controlled scripts if input is unsanitized.',
    recommendation: 'Use safe text rendering (textContent / React JSX escaping) or sanitize HTML with DOMPurify.',
  },
  {
    ruleId: 'SEC-CMD-INJECTION',
    canonicalGroup: 'command-injection',
    regex: /(?:child_process.*exec(?:Sync)?\s*\(|Runtime\.getRuntime\(\)\.exec\(|shell_exec\s*\(|system\s*\(\s*\$)/,
    severity: 'Critical',
    category: 'Security',
    confidence: 'High',
    title: 'Dangerous Shell / Command Execution Pattern (CWE-78)',
    description: 'Invoking shell commands directly risks command injection when parameters derive from input.',
    recommendation: 'Avoid shell execution or use execFile/spawn with shell: false and validated arguments.',
  },
  {
    ruleId: 'SEC-UNSAFE-EVAL-CALL',
    canonicalGroup: 'unsafe-eval',
    regex: /\b(?:eval|new\s+Function)\s*\(/,
    severity: 'Critical',
    category: 'Security',
    confidence: 'High',
    title: 'Dynamic Code Execution Call (CWE-95)',
    description: 'Dynamic code evaluation executes strings as executable code.',
    recommendation: 'Replace dynamic evaluation with safe data parsing or static control flow.',
  },
  {
    ruleId: 'SEC-INSECURE-AUTH-JWT',
    canonicalGroup: 'insecure-auth',
    regex: /(?:algorithms\s*:\s*\[\s*['"]none['"]|jwt\.decode\s*\(|rejectUnauthorized\s*:\s*false|md5\s*\()/i,
    severity: 'High',
    category: 'Security',
    confidence: 'Medium',
    title: 'Insecure Authentication / Cryptography Pattern',
    description: 'Detected weak hashing, unverified JWT decoding, or disabled TLS certificate validation.',
    recommendation: 'Enforce strong signature verification (HS256/RS256), TLS validation, and SHA-256/bcrypt/argon2.',
  },
  {
    ruleId: 'PERF-AWAIT-IN-LOOP',
    canonicalGroup: 'perf-loop-work',
    regex: /(?:for|while)\s*\([^\)]*\)\s*\{[^}]*\bawait\s+(?:fetch|axios|sql|db|prisma|mongoose)\b/,
    severity: 'Medium',
    category: 'Performance',
    confidence: 'Medium',
    title: 'Sequential Await / I/O Inside Loop (N+1 Pattern)',
    description: 'Awaiting network or database calls sequentially inside a loop can bottleneck latency.',
    recommendation: 'Batch queries or use Promise.all() / bounded concurrency where order allows.',
  },
];

const PLACEHOLDER_LINE_REGEX = /(?:your[_-]|example|placeholder|changeme|\*{3,}|REDACTED)/i;

/**
 * Multi-language line & block pattern security/performance scanner.
 */
export function runMultiLanguageSecurityScanner(code, language = 'JavaScript') {
  const lines = code.split(/\r?\n/);
  const findings = [];

  for (const rule of MULTI_LANG_SECURITY_RULES) {
    if (rule.ruleId === 'PERF-AWAIT-IN-LOOP') {
      const m = rule.regex.exec(code);
      if (m) {
        const prefix = code.slice(0, m.index);
        const lineNum = prefix.split(/\r?\n/).length;
        findings.push({
          ruleId: rule.ruleId,
          canonicalGroup: rule.canonicalGroup,
          title: rule.title,
          description: rule.description,
          severity: rule.severity,
          category: rule.category,
          line: lineNum,
          column: 0,
          evidence: redactSecrets((lines[lineNum - 1] || '').trim().slice(0, 140)),
          source: 'static-scanner',
          scanner: 'Pattern Security & Secret Scanner',
          confidence: rule.confidence,
          recommendation: rule.recommendation,
          language,
        });
      }
      continue;
    }

    lines.forEach((rawLine, idx) => {
      const trimmed = rawLine.trim();
      if (!trimmed || trimmed.startsWith('//') || trimmed.startsWith('#') || trimmed.startsWith('*')) return;
      if (rule.canonicalGroup === 'hardcoded-secret' && PLACEHOLDER_LINE_REGEX.test(trimmed)) return;
      if (rule.regex.test(rawLine)) {
        findings.push({
          ruleId: rule.ruleId,
          canonicalGroup: rule.canonicalGroup,
          title: rule.title,
          description: rule.description,
          severity: rule.severity,
          category: rule.category,
          line: idx + 1,
          column: 0,
          evidence: redactSecrets(trimmed.slice(0, 140)),
          source: 'static-scanner',
          scanner: 'Pattern Security & Secret Scanner',
          confidence: rule.confidence,
          recommendation: rule.recommendation,
        });
      }
    });
  }

  return {
    scannerName: 'Pattern Security & Secret Scanner',
    executed: true,
    findings,
  };
}

/**
 * Deduplicate findings reported on the same canonical issue + line by multiple scanners.
 */
export function deduplicateFindings(rawFindings = []) {
  const map = new Map();
  let deduplicatedCount = 0;

  for (const item of rawFindings) {
    const group = item.canonicalGroup || item.ruleId || 'other';
    const lineKey = Number(item.line || 0);
    const key = `${group}::L${lineKey}`;

    if (!map.has(key)) {
      map.set(key, {
        ...item,
        severity: normalizeSeverity(item.severity),
        ruleIds: [item.ruleId].filter(Boolean),
        scanners: [item.scanner].filter(Boolean),
      });
    } else {
      deduplicatedCount += 1;
      const existing = map.get(key);
      const existingRank = SEVERITY_ORDER.indexOf(existing.severity);
      const nextRank = SEVERITY_ORDER.indexOf(normalizeSeverity(item.severity));

      const mergedRuleIds = Array.from(new Set([...existing.ruleIds, item.ruleId].filter(Boolean)));
      const mergedScanners = Array.from(new Set([...existing.scanners, item.scanner].filter(Boolean)));

      // Prefer AST/ESLint finding or higher severity finding as primary record
      const preferNew =
        (nextRank !== -1 && (existingRank === -1 || nextRank < existingRank)) ||
        (nextRank === existingRank && existing.scanner === 'Pattern Security & Secret Scanner' && item.scanner !== 'Pattern Security & Secret Scanner');

      const primary = preferNew ? { ...item, severity: normalizeSeverity(item.severity) } : existing;
      map.set(key, {
        ...primary,
        ruleIds: mergedRuleIds,
        scanners: mergedScanners,
        deduplicatedFrom: mergedRuleIds.length > 1 ? mergedRuleIds : undefined,
      });
    }
  }

  const findings = Array.from(map.values()).sort((a, b) => {
    const sevDiff = SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity);
    if (sevDiff !== 0) return sevDiff;
    return Number(a.line || 0) - Number(b.line || 0);
  });

  return { findings, deduplicatedCount };
}

/**
 * Compute transparent deterministic Code Quality Score from actual findings.
 */
export function calculateCodeQualityScore(findings = []) {
  const countsBySeverity = {
    Critical: 0,
    High: 0,
    Medium: 0,
    Low: 0,
    Informational: 0,
  };

  for (const f of findings) {
    const sev = normalizeSeverity(f.severity);
    countsBySeverity[sev] = (countsBySeverity[sev] || 0) + 1;
  }

  const deductionBreakdown = SEVERITY_ORDER.map((sev) => ({
    severity: sev,
    count: countsBySeverity[sev],
    weightPerFinding: SCORING_WEIGHTS[sev],
    deduction: countsBySeverity[sev] * SCORING_WEIGHTS[sev],
  }));

  const totalDeduction = deductionBreakdown.reduce((acc, row) => acc + row.deduction, 0);
  const score = Math.max(0, Math.min(100, 100 - totalDeduction));

  return {
    score,
    baseScore: 100,
    totalDeduction,
    countsBySeverity,
    deductionBreakdown,
    formula:
      'Score = max(0, 100 - (Critical * 22 + High * 12 + Medium * 6 + Low * 2)) computed strictly from deduplicated static & security findings.',
  };
}

/**
 * Full static + security analysis pipeline across scanners.
 */
export async function runStaticCodeAnalysis({ code, language = 'JavaScript' }) {
  if (typeof code !== 'string' || !code.trim()) {
    throw new Error('Source code must be a non-empty string.');
  }
  if (code.length > MAX_CODE_CHARS) {
    throw new Error(`Source code exceeds maximum allowed length of ${MAX_CODE_CHARS} characters.`);
  }

  const eslintResult = runEslintStaticAnalysis(code, language);
  const pythonResult = await runPythonAstAnalysis(code, language);
  const patternResult = runMultiLanguageSecurityScanner(code, language);

  const scannersUsed = [eslintResult, pythonResult, patternResult].map((s) => ({
    name: s.scannerName,
    executed: Boolean(s.executed),
    findingCount: s.findings.length,
    ...(s.skippedReason ? { skippedReason: s.skippedReason } : {}),
  }));

  const combined = [...eslintResult.findings, ...pythonResult.findings, ...patternResult.findings];
  const { findings, deduplicatedCount } = deduplicateFindings(combined);
  const scoringBreakdown = calculateCodeQualityScore(findings);

  const categoryCounts = {
    Security: findings.filter((f) => f.category === 'Security').length,
    Quality: findings.filter((f) => f.category === 'Quality').length,
    Performance: findings.filter((f) => f.category === 'Performance').length,
  };

  return {
    language,
    lineCount: code.split(/\r?\n/).length,
    codeHash: hashCode(code),
    scannersUsed,
    findings,
    deduplicatedCount,
    qualityScore: scoringBreakdown.score,
    scoringBreakdown,
    findingsSummary: {
      total: findings.length,
      deduplicatedCount,
      countsBySeverity: scoringBreakdown.countsBySeverity,
      categoryCounts,
    },
    disclaimer:
      'Static analysis and AI review identify common bug and vulnerability patterns, but do not guarantee complete security or replace penetration testing and manual security audits.',
  };
}
