import type { SkillResult } from './types';

export interface Skill {
  id: string;
  name: string;
  description: string;
  match: (input: string) => boolean;
  execute: (input: string) => string;
}

function tryMatch(input: string, patterns: RegExp[]): boolean {
  return patterns.some((p) => p.test(input));
}

const skills: Skill[] = [
  {
    id: 'calculator',
    name: 'Calculator',
    description: 'Evaluates arithmetic expressions',
    match: (input) => {
      const expr = input.replace(/[^0-9+\-*/().\s%^]/g, '').trim();
      return /^[\d\s+\-*/().%^]+$/.test(expr) && /[+\-*/^]/.test(expr) && /\d/.test(expr) && expr.length > 2;
    },
    execute: (input) => {
      const expr = input
        .replace(/[^0-9+\-*/().\s%^]/g, '')
        .replace(/\^/g, '**')
        .trim();
      try {
        const result = Function(`"use strict"; return (${expr})`)();
        if (typeof result === 'number' && isFinite(result)) {
          return `**Calculator skill**\n\n\`${expr.replace(/\*\*/g, '^')} = ${result}\``;
        }
        return `Could not evaluate: \`${expr}\``;
      } catch {
        return `Invalid expression: \`${expr}\``;
      }
    },
  },
  {
    id: 'base64-encode',
    name: 'Base64 Encoder',
    description: 'Encodes or decodes base64 strings',
    match: (input) => {
      const lower = input.toLowerCase();
      return (lower.includes('base64') || lower.includes('b64')) &&
        (lower.includes('encode') || lower.includes('decode') || lower.includes('convert'));
    },
    execute: (input) => {
      const lower = input.toLowerCase();
      const payload = input.replace(/base64|b64|encode|decode|convert|please|to|from/gi, '').trim();
      try {
        if (lower.includes('decode')) {
          const decoded = atob(payload);
          return `**Base64 Decoder**\n\nDecoded: \`${decoded}\``;
        }
        const encoded = btoa(payload);
        return `**Base64 Encoder**\n\nEncoded: \`${encoded}\``;
      } catch {
        return `**Base64** — could not process \`${payload}\`. Provide valid input.`;
      }
    },
  },
  {
    id: 'json-formatter',
    name: 'JSON Formatter',
    description: 'Pretty-prints and validates JSON',
    match: (input) => {
      const trimmed = input.trim();
      return (trimmed.startsWith('{') || trimmed.startsWith('[')) &&
        /["{}[\]:,]/.test(trimmed);
    },
    execute: (input) => {
      try {
        const parsed = JSON.parse(input);
        const pretty = JSON.stringify(parsed, null, 2);
        return `**JSON Formatter**\n\nValid JSON:\n\`\`\`json\n${pretty}\n\`\`\``;
      } catch (e) {
        return `**JSON Formatter** — invalid JSON: ${(e as Error).message}`;
      }
    },
  },
  {
    id: 'timestamp-converter',
    name: 'Timestamp Converter',
    description: 'Converts Unix timestamps to dates and back',
    match: (input) => {
      const lower = input.toLowerCase();
      return (lower.includes('timestamp') || lower.includes('unix time')) &&
        /\d{9,13}/.test(input);
    },
    execute: (input) => {
      const num = parseInt(input.replace(/[^0-9]/g, ''), 10);
      if (!num) return '**Timestamp Converter** — no number found.';
      const ms = num > 1e12 ? num : num * 1000;
      const date = new Date(ms);
      return `**Timestamp Converter**\n\nUnix \`${num}\` → ${date.toUTCString()}\nISO: \`${date.toISOString()}\``;
    },
  },
  {
    id: 'unit-converter',
    name: 'Unit Converter',
    description: 'Converts between common units',
    match: (input) => {
      const lower = input.toLowerCase();
      const units = ['km', 'mi', 'miles', 'meter', 'kg', 'lb', 'lbs', 'celsius', 'fahrenheit', 'kelvin', 'feet', 'ft', 'inch', 'cm'];
      return lower.includes('convert') && units.some((u) => lower.includes(u));
    },
    execute: (input) => {
      const lower = input.toLowerCase();
      const num = parseFloat(input.replace(/[^0-9.\-]/g, ''));
      if (isNaN(num)) return '**Unit Converter** — no number found.';
      let result = '';
      if (lower.includes('km') && lower.includes('mi')) {
        result = `${num} km = ${(num * 0.621371).toFixed(3)} miles`;
      } else if (lower.includes('mi') && lower.includes('km')) {
        result = `${num} miles = ${(num * 1.60934).toFixed(3)} km`;
      } else if (lower.includes('celsius') || (lower.includes('c') && lower.includes('f'))) {
        result = `${num}°C = ${(num * 9 / 5 + 32).toFixed(2)}°F`;
      } else if (lower.includes('fahrenheit') || (lower.includes('f') && lower.includes('c'))) {
        result = `${num}°F = ${((num - 32) * 5 / 9).toFixed(2)}°C`;
      } else if (lower.includes('kg') && (lower.includes('lb') || lower.includes('lbs'))) {
        result = `${num} kg = ${(num * 2.20462).toFixed(3)} lbs`;
      } else if ((lower.includes('lb') || lower.includes('lbs')) && lower.includes('kg')) {
        result = `${num} lbs = ${(num * 0.453592).toFixed(3)} kg`;
      } else {
        result = `Could not determine conversion. Try: "convert 5 km to miles"`;
      }
      return `**Unit Converter**\n\n${result}`;
    },
  },
  {
    id: 'markdown-formatter',
    name: 'Markdown Formatter',
    description: 'Formats plain text as markdown',
    match: (input) => {
      const lower = input.toLowerCase();
      return lower.includes('markdown') && (lower.includes('format') || lower.includes('convert'));
    },
    execute: (input) => {
      const text = input.replace(/markdown|format|convert|please|to/gi, '').trim();
      const lines = text.split('\n');
      const md = lines
        .map((l, i) => (i === 0 ? `# ${l}` : l))
        .join('\n');
      return `**Markdown Formatter**\n\n\`\`\`markdown\n${md}\n\`\`\``;
    },
  },
];

export function checkSkills(input: string): SkillResult {
  for (const skill of skills) {
    if (skill.match(input)) {
      const output = skill.execute(input);
      return {
        skillId: skill.id,
        skillName: skill.name,
        matched: true,
        output,
        tokensSaved: Math.ceil(input.length / 4) + 200,
      };
    }
  }
  return {
    skillId: '',
    skillName: '',
    matched: false,
    output: '',
    tokensSaved: 0,
  };
}

export function listSkills(): Skill[] {
  return skills;
}
