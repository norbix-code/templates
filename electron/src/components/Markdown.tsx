// A small Markdown renderer for blog posts: ## and ### headings, paragraphs,
// - and 1. lists, **bold**, *italic*, `code`, fenced code blocks, "> Tip:" /
// "> Safety:" call-outs and links inside the shop. It builds React elements
// (never HTML strings), so a post can not inject markup or scripts.

import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

type Block =
  | { kind: 'h2' | 'h3' | 'p'; text: string }
  | { kind: 'ul' | 'ol'; items: string[] }
  | { kind: 'code'; lang: string; text: string }
  | { kind: 'note'; text: string };

export function parseBlocks(source: string): Block[] {
  const lines = source.replace(/\r\n/g, '\n').split('\n');
  const blocks: Block[] = [];
  let para: string[] = [];
  const flush = () => {
    if (para.length) blocks.push({ kind: 'p', text: para.join(' ') });
    para = [];
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const fence = line.match(/^```\s*([\w+-]*)/);
    if (fence) {
      flush();
      const code: string[] = [];
      for (i++; i < lines.length && !/^```/.test(lines[i]); i++)
        code.push(lines[i]);
      blocks.push({ kind: 'code', lang: fence[1], text: code.join('\n') });
      continue;
    }
    if (!line.trim()) {
      flush();
      continue;
    }
    const heading = line.match(/^(#{2,3})\s+(.*)$/);
    if (heading) {
      flush();
      blocks.push({
        kind: heading[1] === '##' ? 'h2' : 'h3',
        text: heading[2],
      });
      continue;
    }
    if (/^>\s?/.test(line)) {
      flush();
      blocks.push({ kind: 'note', text: line.replace(/^>\s?/, '') });
      continue;
    }
    const bullet = line.match(/^\s*[-*]\s+(.*)$/);
    const number = line.match(/^\s*\d+[.)]\s+(.*)$/);
    if (bullet || number) {
      flush();
      const kind = bullet ? 'ul' : 'ol';
      const last = blocks[blocks.length - 1];
      const text = (bullet ?? number)![1];
      if (last && last.kind === kind) last.items.push(text);
      else blocks.push({ kind, items: [text] });
      continue;
    }
    // A line that continues the previous list item.
    const last = blocks[blocks.length - 1];
    if (!para.length && last && (last.kind === 'ul' || last.kind === 'ol')) {
      last.items[last.items.length - 1] += ` ${line.trim()}`;
      continue;
    }
    para.push(line.trim());
  }
  flush();
  return blocks;
}

/** Inline marks: `code`, **bold**, *italic*, [text](/inside/link). */
export function inline(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /`([^`]+)`|\*\*([^*]+)\*\*|\*([^*]+)\*|\[([^\]]+)\]\(([^)\s]+)\)/g;
  let at = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m.index > at) out.push(text.slice(at, m.index));
    const key = out.length;
    if (m[1] !== undefined)
      out.push(
        <code key={key} className="rounded bg-soft px-1.5 py-0.5 text-[0.9em]">
          {m[1]}
        </code>,
      );
    else if (m[2] !== undefined)
      out.push(
        <strong key={key} className="font-semibold text-ink">
          {m[2]}
        </strong>,
      );
    else if (m[3] !== undefined) out.push(<em key={key}>{m[3]}</em>);
    else if (m[5].startsWith('/'))
      out.push(
        <Link key={key} to={m[5]} className="font-medium text-brand underline">
          {m[4]}
        </Link>,
      );
    else out.push(m[4]); // links outside the shop are shown as plain text
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push(text.slice(at));
  return out;
}

/**
 * `log`: a build log. Every "## 2026-05-02 · Title" heading becomes a dated
 * entry on a timeline line.
 */
export function Markdown({
  source,
  log = false,
}: {
  source: string;
  log?: boolean;
}) {
  return (
    <div
      className={`space-y-5 text-[17px] leading-[1.7] text-fg ${log ? 'border-l-2 border-border-token pl-6' : ''}`}
    >
      {parseBlocks(source).map((b, i) => {
        switch (b.kind) {
          case 'h2': {
            const dated =
              log && b.text.match(/^(\d{4}-\d{2}-\d{2})\s*[·:-]\s*(.*)$/);
            if (dated)
              return (
                <h2
                  key={i}
                  className="relative pt-6 text-[22px] font-semibold leading-tight text-ink"
                >
                  <span className="absolute -left-[33px] top-[30px] h-4 w-4 rounded-full border-[3px] border-surface bg-accent" />
                  <time
                    dateTime={dated[1]}
                    className="mb-1 block text-xs font-semibold uppercase tracking-wider text-fg-subtle"
                  >
                    {dated[1]}
                  </time>
                  {inline(dated[2])}
                </h2>
              );
            return (
              <h2
                key={i}
                className="pt-4 text-[26px] font-semibold leading-tight text-ink"
              >
                {inline(b.text)}
              </h2>
            );
          }
          case 'h3':
            return (
              <h3 key={i} className="pt-2 text-[20px] font-semibold text-ink">
                {inline(b.text)}
              </h3>
            );
          case 'ul':
            return (
              <ul
                key={i}
                className="list-disc space-y-2 pl-6 marker:text-accent"
              >
                {b.items.map((it, j) => (
                  <li key={j}>{inline(it)}</li>
                ))}
              </ul>
            );
          case 'ol':
            return (
              <ol
                key={i}
                className="list-decimal space-y-2 pl-6 marker:font-semibold marker:text-brand"
              >
                {b.items.map((it, j) => (
                  <li key={j}>{inline(it)}</li>
                ))}
              </ol>
            );
          case 'code':
            return (
              <pre
                key={i}
                className="overflow-x-auto rounded-token-lg bg-ink p-5 text-[14px] leading-relaxed text-white"
              >
                <code>{b.text}</code>
              </pre>
            );
          case 'note': {
            const safety = /^(safety|saugumas|dėmesio|warning)\b/i.test(b.text);
            return (
              <p
                key={i}
                className={`rounded-token-lg border-l-4 px-5 py-4 text-[16px] ${safety ? 'border-danger bg-error-bg text-error-fg' : 'border-brand bg-info-bg text-info-fg'}`}
              >
                {inline(b.text)}
              </p>
            );
          }
          default:
            return <p key={i}>{inline(b.text)}</p>;
        }
      })}
    </div>
  );
}
