import ast
import json
import re
import sys

SECRET_VAR_PATTERN = re.compile(
    r"(?:password|passwd|pwd|secret|api_?key|access_?key|auth_?token|bearer|private_?key|jwt_?secret|db_?pass|client_?secret)",
    re.IGNORECASE,
)

PLACEHOLDER_VALUES = {
    "",
    "changeme",
    "your_api_key",
    "your-api-key",
    "placeholder",
    "example",
    "test",
    "dummy",
    "none",
    "null",
    "undefined",
}

SQL_KEYWORDS = re.compile(r"\b(?:SELECT|INSERT|UPDATE|DELETE|DROP|ALTER)\b", re.IGNORECASE)


def mask_value(val: str) -> str:
    if not isinstance(val, str):
        return "***"
    if len(val) <= 6:
        return "***"
    return f"{val[:3]}***[REDACTED]"


def get_call_name(node: ast.Call) -> str:
    func = node.func
    parts = []
    while isinstance(func, ast.Attribute):
        parts.append(func.attr)
        func = func.value
    if isinstance(func, ast.Name):
        parts.append(func.id)
    return ".".join(reversed(parts))


def get_line_snippet(lines: list[str], lineno: int) -> str:
    if 1 <= lineno <= len(lines):
        return lines[lineno - 1].strip()[:140]
    return ""


def is_dynamic_sql_expr(expr: ast.AST) -> bool:
    if isinstance(expr, ast.JoinedStr):
        return True
    if isinstance(expr, ast.BinOp) and isinstance(expr.op, (ast.Add, ast.Mod)):
        return True
    if isinstance(expr, ast.Call) and isinstance(expr.func, ast.Attribute) and expr.func.attr == "format":
        return True
    return False


def expr_contains_sql_literal(expr: ast.AST) -> bool:
    for child in ast.walk(expr):
        if isinstance(child, ast.Constant) and isinstance(child.value, str):
            if SQL_KEYWORDS.search(child.value):
                return True
    return False


def analyze_python(source: str) -> dict:
    lines = source.splitlines()
    findings = []

    try:
        tree = ast.parse(source)
    except SyntaxError as exc:
        return {
            "syntaxError": {
                "message": exc.msg,
                "line": exc.lineno or 1,
                "column": exc.offset or 0,
            },
            "findings": [
                {
                    "ruleId": "PY-AST-SYNTAX",
                    "canonicalGroup": "syntax-error",
                    "title": "Python Syntax Error",
                    "description": f"Unable to parse Python syntax: {exc.msg}",
                    "severity": "High",
                    "category": "Quality",
                    "line": exc.lineno or 1,
                    "column": exc.offset or 0,
                    "evidence": get_line_snippet(lines, exc.lineno or 1),
                    "source": "static-scanner",
                    "scanner": "Python AST Security & Quality Scanner",
                    "confidence": "High",
                    "recommendation": "Fix the syntax error before running or deploying this Python code.",
                }
            ],
        }

    # Track names referenced for simple unused import detection
    imported_names = []
    referenced_names = set()
    in_loop_stack = []

    class Analyzer(ast.NodeVisitor):
        def visit_Import(self, node: ast.Import):
            for alias in node.names:
                bound = alias.asname or alias.name.split(".")[0]
                imported_names.append((bound, alias.name, node.lineno))
            self.generic_visit(node)

        def visit_ImportFrom(self, node: ast.ImportFrom):
            for alias in node.names:
                if alias.name == "*":
                    findings.append(
                        {
                            "ruleId": "PY-QUAL-WILDCARD-IMPORT",
                            "canonicalGroup": "wildcard-import",
                            "title": "Wildcard Import Detected",
                            "description": f"Wildcard import from '{node.module or ''}' pollutes namespace and hides symbol origins.",
                            "severity": "Low",
                            "category": "Quality",
                            "line": node.lineno,
                            "column": node.col_offset,
                            "evidence": get_line_snippet(lines, node.lineno),
                            "source": "static-scanner",
                            "scanner": "Python AST Security & Quality Scanner",
                            "confidence": "High",
                            "recommendation": "Import only the specific names or modules required.",
                        }
                    )
                else:
                    bound = alias.asname or alias.name
                    imported_names.append((bound, f"{node.module or ''}.{alias.name}", node.lineno))
            self.generic_visit(node)

        def visit_Name(self, node: ast.Name):
            if isinstance(node.ctx, ast.Load):
                referenced_names.add(node.id)
            self.generic_visit(node)

        def visit_For(self, node: ast.For):
            in_loop_stack.append("for")
            self.generic_visit(node)
            in_loop_stack.pop()

        def visit_While(self, node: ast.While):
            in_loop_stack.append("while")
            self.generic_visit(node)
            in_loop_stack.pop()

        def visit_FunctionDef(self, node: ast.FunctionDef):
            for default in node.args.defaults + node.args.kw_defaults:
                if isinstance(default, (ast.List, ast.Dict, ast.Set)):
                    findings.append(
                        {
                            "ruleId": "PY-QUAL-MUTABLE-DEFAULT",
                            "canonicalGroup": "mutable-default",
                            "title": "Mutable Default Argument",
                            "description": f"Function '{node.name}' uses a mutable default argument, which is shared across calls.",
                            "severity": "Medium",
                            "category": "Quality",
                            "line": default.lineno,
                            "column": default.col_offset,
                            "evidence": get_line_snippet(lines, node.lineno),
                            "source": "static-scanner",
                            "scanner": "Python AST Security & Quality Scanner",
                            "confidence": "High",
                            "recommendation": "Use None as the default value and initialize a new collection inside the function body.",
                        }
                    )
            self.generic_visit(node)

        def visit_Assign(self, node: ast.Assign):
            if isinstance(node.value, ast.Constant) and isinstance(node.value.value, str):
                raw_val = node.value.value.strip()
                if len(raw_val) >= 6 and raw_val.lower() not in PLACEHOLDER_VALUES and not raw_val.startswith("<"):
                    for target in node.targets:
                        target_name = ""
                        if isinstance(target, ast.Name):
                            target_name = target.id
                        elif isinstance(target, ast.Attribute):
                            target_name = target.attr
                        if target_name and SECRET_VAR_PATTERN.search(target_name):
                            findings.append(
                                {
                                    "ruleId": "PY-SEC-HARDCODED-SECRET",
                                    "canonicalGroup": "hardcoded-secret",
                                    "title": "Possible Hardcoded Credential / Secret (CWE-798)",
                                    "description": f"String literal assigned directly to sensitive variable '{target_name}'.",
                                    "severity": "Critical",
                                    "category": "Security",
                                    "line": node.lineno,
                                    "column": node.col_offset,
                                    "evidence": f"{target_name} = \"{mask_value(raw_val)}\"",
                                    "source": "static-scanner",
                                    "scanner": "Python AST Security & Quality Scanner",
                                    "confidence": "High",
                                    "recommendation": "Move credentials to environment variables or a secret manager (e.g., os.environ.get).",
                                }
                            )
            self.generic_visit(node)

        def visit_ExceptHandler(self, node: ast.ExceptHandler):
            is_pass_only = len(node.body) == 1 and isinstance(node.body[0], ast.Pass)
            if node.type is None:
                findings.append(
                    {
                        "ruleId": "PY-QUAL-BARE-EXCEPT",
                        "canonicalGroup": "bare-except",
                        "title": "Bare 'except:' Clause",
                        "description": "Catching all exceptions with bare 'except:' masks SystemExit/KeyboardInterrupt and hides bugs.",
                        "severity": "Medium",
                        "category": "Quality",
                        "line": node.lineno,
                        "column": node.col_offset,
                        "evidence": get_line_snippet(lines, node.lineno),
                        "source": "static-scanner",
                        "scanner": "Python AST Security & Quality Scanner",
                        "confidence": "High",
                        "recommendation": "Catch specific exception classes and log or handle failures explicitly.",
                    }
                )
            elif is_pass_only:
                findings.append(
                    {
                        "ruleId": "PY-QUAL-SILENT-EXCEPT",
                        "canonicalGroup": "silent-except",
                        "title": "Silenced Exception (try/except/pass)",
                        "description": "Exception handler silently ignores errors with 'pass'.",
                        "severity": "Low",
                        "category": "Quality",
                        "line": node.lineno,
                        "column": node.col_offset,
                        "evidence": get_line_snippet(lines, node.lineno),
                        "source": "static-scanner",
                        "scanner": "Python AST Security & Quality Scanner",
                        "confidence": "High",
                        "recommendation": "Log the error or handle the recovery path explicitly instead of silencing it.",
                    }
                )
            self.generic_visit(node)

        def visit_Call(self, node: ast.Call):
            name = get_call_name(node)

            if name == "eval":
                findings.append(
                    {
                        "ruleId": "PY-SEC-EVAL",
                        "canonicalGroup": "unsafe-eval",
                        "title": "Unsafe Use of eval() (CWE-95)",
                        "description": "eval() executes arbitrary Python expressions and enables code injection if reached by untrusted input.",
                        "severity": "High",
                        "category": "Security",
                        "line": node.lineno,
                        "column": node.col_offset,
                        "evidence": get_line_snippet(lines, node.lineno),
                        "source": "static-scanner",
                        "scanner": "Python AST Security & Quality Scanner",
                        "confidence": "High",
                        "recommendation": "Use ast.literal_eval() for safe literal parsing or explicit parsing logic.",
                    }
                )
            elif name == "exec":
                findings.append(
                    {
                        "ruleId": "PY-SEC-EXEC",
                        "canonicalGroup": "unsafe-exec",
                        "title": "Dangerous Use of exec() (CWE-94)",
                        "description": "exec() dynamically executes arbitrary Python code.",
                        "severity": "Critical",
                        "category": "Security",
                        "line": node.lineno,
                        "column": node.col_offset,
                        "evidence": get_line_snippet(lines, node.lineno),
                        "source": "static-scanner",
                        "scanner": "Python AST Security & Quality Scanner",
                        "confidence": "High",
                        "recommendation": "Avoid dynamic code execution; replace with safe dispatch dictionaries or structured logic.",
                    }
                )
            elif name in {"os.system", "os.popen"}:
                findings.append(
                    {
                        "ruleId": "PY-SEC-OS-CMD",
                        "canonicalGroup": "command-injection",
                        "title": f"Shell Command Execution via {name}() (CWE-78)",
                        "description": f"{name}() invokes a system shell, creating command injection risk if arguments include user input.",
                        "severity": "Critical",
                        "category": "Security",
                        "line": node.lineno,
                        "column": node.col_offset,
                        "evidence": get_line_snippet(lines, node.lineno),
                        "source": "static-scanner",
                        "scanner": "Python AST Security & Quality Scanner",
                        "confidence": "High",
                        "recommendation": "Use subprocess.run([...], shell=False) with a validated argument list.",
                    }
                )
            elif name.startswith("subprocess.") and any(
                kw.arg == "shell" and isinstance(kw.value, ast.Constant) and kw.value.value is True
                for kw in node.keywords
            ):
                findings.append(
                    {
                        "ruleId": "PY-SEC-SUBPROCESS-SHELL",
                        "canonicalGroup": "command-injection",
                        "title": f"{name} Called with shell=True (CWE-78)",
                        "description": "Executing subprocess with shell=True enables shell metacharacter / command injection.",
                        "severity": "Critical",
                        "category": "Security",
                        "line": node.lineno,
                        "column": node.col_offset,
                        "evidence": get_line_snippet(lines, node.lineno),
                        "source": "static-scanner",
                        "scanner": "Python AST Security & Quality Scanner",
                        "confidence": "High",
                        "recommendation": "Pass arguments as a list and set shell=False.",
                    }
                )
            elif name in {"pickle.loads", "pickle.load", "cPickle.loads", "marshal.loads"}:
                findings.append(
                    {
                        "ruleId": "PY-SEC-PICKLE",
                        "canonicalGroup": "unsafe-deserialization",
                        "title": f"Unsafe Deserialization via {name}() (CWE-502)",
                        "description": "Deserializing untrusted pickle/marshal data allows arbitrary remote code execution.",
                        "severity": "High",
                        "category": "Security",
                        "line": node.lineno,
                        "column": node.col_offset,
                        "evidence": get_line_snippet(lines, node.lineno),
                        "source": "static-scanner",
                        "scanner": "Python AST Security & Quality Scanner",
                        "confidence": "High",
                        "recommendation": "Use JSON or another safe data interchange format instead of pickle for untrusted data.",
                    }
                )
            elif name in {"yaml.load", "yaml.unsafe_load"}:
                has_safe_loader = any(
                    kw.arg == "Loader"
                    and isinstance(kw.value, ast.Attribute)
                    and kw.value.attr in {"SafeLoader", "CSafeLoader"}
                    for kw in node.keywords
                )
                if name == "yaml.unsafe_load" or not has_safe_loader:
                    findings.append(
                        {
                            "ruleId": "PY-SEC-YAML-LOAD",
                            "canonicalGroup": "unsafe-deserialization",
                            "title": "Unsafe YAML Deserialization (CWE-502)",
                            "description": "yaml.load() without SafeLoader can instantiate arbitrary Python objects.",
                            "severity": "High",
                            "category": "Security",
                            "line": node.lineno,
                            "column": node.col_offset,
                            "evidence": get_line_snippet(lines, node.lineno),
                            "source": "static-scanner",
                            "scanner": "Python AST Security & Quality Scanner",
                            "confidence": "High",
                            "recommendation": "Use yaml.safe_load() or pass Loader=yaml.SafeLoader.",
                        }
                    )
            elif name in {"hashlib.md5", "hashlib.sha1"}:
                used_for_sec_false = any(
                    kw.arg == "usedforsecurity" and isinstance(kw.value, ast.Constant) and kw.value.value is False
                    for kw in node.keywords
                )
                if not used_for_sec_false:
                    findings.append(
                        {
                            "ruleId": "PY-SEC-WEAK-HASH",
                            "canonicalGroup": "weak-crypto",
                            "title": f"Weak Cryptographic Hash {name}() (CWE-327)",
                            "description": "MD5/SHA1 are cryptographically broken for passwords or integrity verification.",
                            "severity": "Medium",
                            "category": "Security",
                            "line": node.lineno,
                            "column": node.col_offset,
                            "evidence": get_line_snippet(lines, node.lineno),
                            "source": "static-scanner",
                            "scanner": "Python AST Security & Quality Scanner",
                            "confidence": "Medium",
                            "recommendation": "Use hashlib.sha256() for digests or bcrypt/argon2 for password hashing.",
                        }
                    )
            elif name.startswith("requests.") and any(
                kw.arg == "verify" and isinstance(kw.value, ast.Constant) and kw.value.value is False
                for kw in node.keywords
            ):
                findings.append(
                    {
                        "ruleId": "PY-SEC-TLS-VERIFY-OFF",
                        "canonicalGroup": "tls-verification-disabled",
                        "title": "TLS Certificate Verification Disabled (CWE-295)",
                        "description": "Setting verify=False exposes HTTPS connections to man-in-the-middle attacks.",
                        "severity": "High",
                        "category": "Security",
                        "line": node.lineno,
                        "column": node.col_offset,
                        "evidence": get_line_snippet(lines, node.lineno),
                        "source": "static-scanner",
                        "scanner": "Python AST Security & Quality Scanner",
                        "confidence": "High",
                        "recommendation": "Enable verify=True and configure trusted CA certificates.",
                    }
                )
            elif (name.endswith(".execute") or name.endswith(".executemany") or name == "execute") and node.args:
                query_arg = node.args[0]
                if is_dynamic_sql_expr(query_arg) and expr_contains_sql_literal(query_arg):
                    findings.append(
                        {
                            "ruleId": "PY-SEC-SQLI",
                            "canonicalGroup": "sql-injection",
                            "title": "Potential SQL Injection via Dynamic Query Formatting (CWE-89)",
                            "description": "SQL query appears to use f-strings, % formatting, .format(), or concatenation instead of bind parameters.",
                            "severity": "Critical",
                            "category": "Security",
                            "line": node.lineno,
                            "column": node.col_offset,
                            "evidence": get_line_snippet(lines, node.lineno),
                            "source": "static-scanner",
                            "scanner": "Python AST Security & Quality Scanner",
                            "confidence": "High",
                            "recommendation": "Use parameterized queries (e.g., cursor.execute('SELECT ... WHERE id = %s', (user_id,))).",
                        }
                    )
            elif name == "re.compile" and in_loop_stack:
                findings.append(
                    {
                        "ruleId": "PY-PERF-REGEX-IN-LOOP",
                        "canonicalGroup": "perf-loop-work",
                        "title": "Regex Compiled Inside Loop",
                        "description": "re.compile() inside a loop repeatedly compiles the same regular expression.",
                        "severity": "Low",
                        "category": "Performance",
                        "line": node.lineno,
                        "column": node.col_offset,
                        "evidence": get_line_snippet(lines, node.lineno),
                        "source": "static-scanner",
                        "scanner": "Python AST Security & Quality Scanner",
                        "confidence": "High",
                        "recommendation": "Hoist re.compile() outside the loop to module or function initialization scope.",
                    }
                )

            self.generic_visit(node)

    Analyzer().visit(tree)

    for bound, full_name, lineno in imported_names:
        if bound not in referenced_names:
            findings.append(
                {
                    "ruleId": "PY-QUAL-UNUSED-IMPORT",
                    "canonicalGroup": "unused-import",
                    "title": f"Unused Import '{bound}'",
                    "description": f"Imported symbol '{full_name}' is not referenced in the file.",
                    "severity": "Informational",
                    "category": "Quality",
                    "line": lineno,
                    "column": 0,
                    "evidence": get_line_snippet(lines, lineno),
                    "source": "static-scanner",
                    "scanner": "Python AST Security & Quality Scanner",
                    "confidence": "High",
                    "recommendation": f"Remove unused import '{bound}' to keep dependencies clean.",
                }
            )

    return {"syntaxError": None, "findings": findings}


if __name__ == "__main__":
    raw = sys.stdin.read()
    result = analyze_python(raw)
    sys.stdout.write(json.dumps(result))
