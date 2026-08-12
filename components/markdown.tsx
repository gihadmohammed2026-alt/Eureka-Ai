'use client';

import * as React from 'react';

// Lightweight, dependency-free markdown renderer with code-block copy support.
// Handles: headings, bold/italic/inline-code, fenced code blocks, lists, blockquotes,
// links, tables, paragraphs, and horizontal rules.

interface CodeBlockProps {
  language: string;
  code: string;
}

function CodeBlock({ language, code }: CodeBlockProps) {
  const [copied, setCopied] = React.useState(false);
  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <div className="group relative my-3">
      <div className="flex items-center justify-between rounded-t-lg border border-b-0 border-border bg-muted/60 px-3 py-1.5">
        <span className="text-xs font-mono text-muted-foreground">{language || 'text'}</span>
        <button
          onClick={handleCopy}
          className="text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          {copied ? 'Copied!' : 'Copy'}
        </button>
      </div>
      <pre className="rounded-b-lg border border-border bg-muted/30 p-3 overflow-x-auto text-sm">
        <code className="font-mono">{code}</code>
      </pre>
    </div>
  );
}

function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  // Split on inline code first
  const codeSplit = text.split(/(`[^`]+`)/g);
  codeSplit.forEach((part, i) => {
    if (/^`[^`]+`$/.test(part)) {
      nodes.push(
        <code key={`${keyPrefix}-c-${i}`} className="rounded bg-muted px-1.5 py-0.5 text-[0.85em] font-mono">
          {part.slice(1, -1)}
        </code>
      );
      return;
    }
    // Bold
    const boldSplit = part.split(/(\*\*[^*]+\*\*|__[^_]+__)/g);
    boldSplit.forEach((seg, j) => {
      if (/^\*\*[^*]+\*\*$/.test(seg) || /^__[^_]+__$/.test(seg)) {
        nodes.push(<strong key={`${keyPrefix}-b-${i}-${j}`}>{seg.replace(/\*\*|__/g, '')}</strong>);
        return;
      }
      // Italic
      const italicSplit = seg.split(/(\*[^*]+\*|_[^_]+_)/g);
      italicSplit.forEach((s, k) => {
        if (/^\*[^*]+\*$/.test(s) || /^_[^_]+_$/.test(s)) {
          nodes.push(<em key={`${keyPrefix}-i-${i}-${j}-${k}`}>{s.replace(/\*|_/g, '')}</em>);
          return;
        }
        // Links
        const linkSplit = s.split(/(\[[^\]]+\]\([^)]+\))/g);
        linkSplit.forEach((ls, l) => {
          const linkMatch = ls.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
          if (linkMatch) {
            const downloadable = linkMatch[2].startsWith('data:application/pdf') || linkMatch[2].startsWith('data:application/vnd.openxmlformats-officedocument');
            nodes.push(
              <a key={`${keyPrefix}-l-${i}-${j}-${k}-${l}`} href={linkMatch[2]} target={downloadable ? undefined : '_blank'} rel="noopener noreferrer" download={downloadable ? linkMatch[1].replace(/^Download\s+/i, '') : undefined} className="text-primary underline underline-offset-2">
                {linkMatch[1]}
              </a>
            );
          } else if (ls) {
            nodes.push(<React.Fragment key={`${keyPrefix}-t-${i}-${j}-${k}-${l}`}>{ls}</React.Fragment>);
          }
        });
      });
    });
  });
  return nodes;
}

export function Markdown({ content }: { content: string }) {
  const blocks = React.useMemo(() => parseBlocks(content), [content]);
  return (
    <div className="prose-eureka max-w-none text-sm">
      {blocks.map((block, i) => {
        if (block.type === 'code') {
          return <CodeBlock key={i} language={block.language || ''} code={block.content} />;
        }
        if (block.type === 'heading') {
          const Tag = `h${block.level}` as keyof React.JSX.IntrinsicElements;
          return React.createElement(Tag, { key: i, className: 'font-semibold mt-4 mb-2' }, renderInline(block.content, `h${i}`));
        }
        if (block.type === 'list') {
          const Tag = block.ordered ? 'ol' : 'ul';
          return React.createElement(
            Tag,
            { key: i, className: block.ordered ? 'list-decimal pl-6 my-2 space-y-1' : 'list-disc pl-6 my-2 space-y-1' },
            (block.items || []).map((item, j) => (
              <li key={j}>{renderInline(item, `li${i}-${j}`)}</li>
            ))
          );
        }
        if (block.type === 'blockquote') {
          return (
            <blockquote key={i} className="border-l-4 border-primary/40 pl-4 italic text-muted-foreground my-3">
              {renderInline(block.content, `bq${i}`)}
            </blockquote>
          );
        }
        if (block.type === 'hr') {
          return <hr key={i} className="my-4 border-border" />;
        }
        if (block.type === 'image') {
          const filename = `${(block.content || 'reeka-image').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 60) || 'reeka-image'}.png`;
          return (
            <div key={i} className="my-3">
              <img src={block.url} alt={block.content || 'Generated image'} className="max-w-full rounded-lg border border-border" />
              <a href={block.url} download={filename} className="mt-1.5 inline-block text-xs text-primary underline underline-offset-2">Download PNG</a>
            </div>
          );
        }
        if (block.type === 'table') {
          return (
            <div key={i} className="overflow-x-auto my-3">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr>
                    {(block.headers || []).map((h, j) => (
                      <th key={j} className="border border-border bg-muted px-3 py-1.5 text-left font-semibold">
                        {renderInline(h, `th${i}-${j}`)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(block.rows || []).map((row, j) => (
                    <tr key={j}>
                      {row.map((cell, k) => (
                        <td key={k} className="border border-border px-3 py-1.5">
                          {renderInline(cell, `td${i}-${j}-${k}`)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
        return <p key={i} className="leading-relaxed my-2">{renderInline(block.content, `p${i}`)}</p>;
      })}
    </div>
  );
}

interface Block {
  type: 'code' | 'heading' | 'list' | 'blockquote' | 'hr' | 'table' | 'paragraph' | 'image';
  content: string;
  language?: string;
  level?: number;
  ordered?: boolean;
  items?: string[];
  headers?: string[];
  rows?: string[][];
  url?: string;
}

function parseBlocks(md: string): Block[] {
  const lines = md.split('\n');
  const blocks: Block[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    // Fenced code block
    if (line.trim().startsWith('```')) {
      const language = line.trim().slice(3);
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      i++; // skip closing ```
      blocks.push({ type: 'code', content: codeLines.join('\n'), language });
      continue;
    }
    // Heading
    const headingMatch = line.match(/^(#{1,6})\s+(.*)$/);
    if (headingMatch) {
      blocks.push({ type: 'heading', content: headingMatch[2], level: headingMatch[1].length });
      i++;
      continue;
    }
    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) {
      blocks.push({ type: 'hr', content: '' });
      i++;
      continue;
    }
    // Image
    const imageMatch = line.trim().match(/^!\[([^\]]*)\]\((\S+)\)$/);
    if (imageMatch) {
      blocks.push({ type: 'image', content: imageMatch[1], url: imageMatch[2] });
      i++;
      continue;
    }
    // Blockquote
    if (line.trim().startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      blocks.push({ type: 'blockquote', content: quoteLines.join(' ') });
      continue;
    }
    // Table
    if (line.includes('|') && i + 1 < lines.length && /^\s*\|?[\s-:|]+\|?\s*$/.test(lines[i + 1])) {
      const headers = line.split('|').map((c) => c.trim()).filter((c) => c.length > 0);
      i += 2; // skip header + separator
      const rows: string[][] = [];
      while (i < lines.length && lines[i].includes('|')) {
        rows.push(lines[i].split('|').map((c) => c.trim()).filter((c) => c.length > 0));
        i++;
      }
      blocks.push({ type: 'table', content: '', headers, rows });
      continue;
    }
    // List
    if (/^\s*([-*]|\d+\.)\s+/.test(line)) {
      const items: string[] = [];
      let ordered = false;
      while (i < lines.length && /^\s*([-*]|\d+\.)\s+/.test(lines[i])) {
        if (/^\s*\d+\.\s+/.test(lines[i])) ordered = true;
        items.push(lines[i].replace(/^\s*([-*]|\d+\.)\s+/, ''));
        i++;
      }
      blocks.push({ type: 'list', content: '', ordered, items });
      continue;
    }
    // Empty line
    if (line.trim() === '') {
      i++;
      continue;
    }
    // Paragraph (collect consecutive non-empty lines)
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !lines[i].trim().startsWith('```') &&
      !/^(#{1,6})\s+/.test(lines[i]) &&
      !lines[i].trim().startsWith('>') &&
      !/^\s*([-*]|\d+\.)\s+/.test(lines[i]) &&
      !/^(-{3,}|\*{3,}|_{3,})\s*$/.test(lines[i])
    ) {
      paraLines.push(lines[i]);
      i++;
    }
    if (paraLines.length > 0) {
      blocks.push({ type: 'paragraph', content: paraLines.join(' ') });
    }
  }
  return blocks;
}
