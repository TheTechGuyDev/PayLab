/**
 * Generates the same API call in every supported language,
 * so all code samples stay consistent with each other.
 */

export const API_BASE = 'https://paylab-api.fly.dev/v1';
export const LANGS = ['cURL', 'Node.js', 'PHP', 'Python', 'Dart'] as const;
export type Lang = (typeof LANGS)[number];

export interface Call {
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  path: string;
  body?: Record<string, unknown>;
  idempotent?: boolean;
}

function json(v: unknown, indent: number) {
  const pad = ' '.repeat(indent);
  return JSON.stringify(v, null, 2).split('\n').join(`\n${pad}`);
}

function phpArray(v: unknown, indent = 2): string {
  const pad = ' '.repeat(indent);
  const inner = ' '.repeat(indent + 2);
  if (Array.isArray(v)) return `[\n${v.map((x) => `${inner}${phpArray(x, indent + 2)}`).join(',\n')}\n${pad}]`;
  if (v && typeof v === 'object') {
    return `[\n${Object.entries(v)
      .map(([k, x]) => `${inner}'${k}' => ${phpArray(x, indent + 2)}`)
      .join(',\n')}\n${pad}]`;
  }
  if (typeof v === 'string') return `'${v.replace(/'/g, "\\'")}'`;
  if (v === null) return 'null';
  return String(v);
}

function pyValue(v: unknown, indent = 4): string {
  const pad = ' '.repeat(indent - 4);
  const inner = ' '.repeat(indent);
  if (Array.isArray(v)) return `[\n${v.map((x) => `${inner}${pyValue(x, indent + 4)}`).join(',\n')}\n${pad}]`;
  if (v && typeof v === 'object') {
    return `{\n${Object.entries(v)
      .map(([k, x]) => `${inner}"${k}": ${pyValue(x, indent + 4)}`)
      .join(',\n')}\n${pad}}`;
  }
  if (typeof v === 'string') return `"${v}"`;
  if (v === true) return 'True';
  if (v === false) return 'False';
  if (v === null) return 'None';
  return String(v);
}

export function samples(call: Call): Record<Lang, string> {
  const url = `${API_BASE}${call.path}`;
  const hasBody = !!call.body;
  const idem = call.idempotent ?? call.method === 'POST';
  const key = 'order_1001';

  const curl = [
    `curl ${call.method === 'GET' ? '' : `-X ${call.method} `}${url} \\`,
    `  -H "Authorization: Bearer $PAYLAB_SECRET_KEY"${hasBody || idem ? ' \\' : ''}`,
    ...(idem ? [`  -H "Idempotency-Key: ${key}"${hasBody ? ' \\' : ''}`] : []),
    ...(hasBody ? [`  -H "Content-Type: application/json" \\`, `  -d '${JSON.stringify(call.body, null, 2).split('\n').join('\n  ')}'`] : []),
  ].join('\n');

  const node = `const res = await fetch('${url}', {
  method: '${call.method}',
  headers: {
    Authorization: \`Bearer \${process.env.PAYLAB_SECRET_KEY}\`,${idem ? `\n    'Idempotency-Key': '${key}',` : ''}${hasBody ? `\n    'Content-Type': 'application/json',` : ''}
  },${hasBody ? `\n  body: JSON.stringify(${json(call.body, 2)}),` : ''}
});
const data = await res.json();
if (!res.ok) throw new Error(data.error.message);`;

  const php = `<?php
$ch = curl_init('${url}');
curl_setopt_array($ch, [
  CURLOPT_CUSTOMREQUEST => '${call.method}',
  CURLOPT_RETURNTRANSFER => true,
  CURLOPT_HTTPHEADER => [
    'Authorization: Bearer ' . getenv('PAYLAB_SECRET_KEY'),${idem ? `\n    'Idempotency-Key: ${key}',` : ''}${hasBody ? `\n    'Content-Type: application/json',` : ''}
  ],${hasBody ? `\n  CURLOPT_POSTFIELDS => json_encode(${phpArray(call.body, 2)}),` : ''}
]);
$data = json_decode(curl_exec($ch), true);
curl_close($ch);`;

  const python = `import os, requests

res = requests.${call.method.toLowerCase()}(
    "${url}",
    headers={
        "Authorization": f"Bearer {os.environ['PAYLAB_SECRET_KEY']}",${idem ? `\n        "Idempotency-Key": "${key}",` : ''}
    },${hasBody ? `\n    json=${pyValue(call.body, 8)},` : ''}
    timeout=30,
)
res.raise_for_status()
data = res.json()`;

  const dart = `import 'dart:convert';
import 'package:http/http.dart' as http;

// Call this from YOUR server, never from the app: the secret key must stay private.
final res = await http.${call.method.toLowerCase()}(
  Uri.parse('${url}'),
  headers: {
    'Authorization': 'Bearer $secretKey',${idem ? `\n    'Idempotency-Key': '${key}',` : ''}${hasBody ? `\n    'Content-Type': 'application/json',` : ''}
  },${hasBody ? `\n  body: jsonEncode(${json(call.body, 2)}),` : ''}
);
final data = jsonDecode(res.body);`;

  return { cURL: curl, 'Node.js': node, PHP: php, Python: python, Dart: dart };
}
