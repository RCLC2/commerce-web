import type { ArchitectureSpec } from "../types";

export interface SecurityViolation {
  rule: string;
  match: string;
  value: string;
}

const FORBIDDEN_PATTERNS: { rule: string; regex: RegExp }[] = [
  { rule: "Tailscale/Tailnet hostname", regex: /\.ts\.net\b/i },
  { rule: "Kubernetes internal cluster DNS", regex: /\.svc\.cluster\.local\b/i },
  { rule: "IPv4 address", regex: /\b(?:\d{1,3}\.){3}\d{1,3}\b/ },
  { rule: "Internal port binding", regex: /(?:[a-z0-9.-]+|localhost):\d{2,5}\b/i },
  { rule: "Secret or credential identifier", regex: /\b[a-z0-9-]+-secret\b/i },
  { rule: "External HTTP/HTTPS URL", regex: /https?:\/\//i },
  { rule: "Slack channel ID", regex: /\bC0[A-Z0-9]{8,}\b/ },
  { rule: "Vercel preview domain", regex: /\.vercel\.app\b/i },
  { rule: "Admin/management console keyword", regex: /\b(argocd|grafana|redash|tsidp|kubectl)\b/i },
];

function collectStrings(value: unknown, out: string[]): void {
  if (typeof value === "string") {
    out.push(value);
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectStrings(item, out);
    return;
  }
  if (value && typeof value === "object") {
    for (const entry of Object.values(value)) collectStrings(entry, out);
  }
}

export function scanSpecForSensitiveData(spec: ArchitectureSpec): SecurityViolation[] {
  const strings: string[] = [];
  collectStrings(spec, strings);
  const violations: SecurityViolation[] = [];

  for (const text of strings) {
    for (const { rule, regex } of FORBIDDEN_PATTERNS) {
      const match = text.match(regex);
      if (match) {
        violations.push({ rule, match: match[0], value: text });
      }
    }
  }

  return violations;
}
