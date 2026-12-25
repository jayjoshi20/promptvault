import React from 'react';

interface VersionDiffProps {
  previous: string;
  current: string;
}

const VersionDiff: React.FC<VersionDiffProps> = ({ previous, current }) => {
  const rows = diffLines(previous, current);

  if (previous === current) {
    return <p className="text-xs text-text-muted">This draft matches the comparison version.</p>;
  }

  return (
    <div className="font-mono text-[11px] leading-relaxed overflow-auto max-h-56 border border-border-glass rounded bg-black/40">
      {rows.map((row, index) => (
        <div
          key={`${row.kind}-${index}`}
          className={`px-3 py-0.5 whitespace-pre-wrap ${
            row.kind === 'add'
              ? 'bg-green-500/10 text-green-300'
              : row.kind === 'remove'
                ? 'bg-red-500/10 text-red-300'
                : 'text-text-muted'
          }`}
        >
          <span className="inline-block w-4 opacity-60">
            {row.kind === 'add' ? '+' : row.kind === 'remove' ? '-' : ' '}
          </span>
          {row.text || ' '}
        </div>
      ))}
    </div>
  );
};

function diffLines(previous: string, current: string) {
  const left = previous.split('\n');
  const right = current.split('\n');
  const rows: Array<{ kind: 'same' | 'add' | 'remove'; text: string }> = [];
  const max = Math.max(left.length, right.length);

  for (let index = 0; index < max; index += 1) {
    const before = left[index];
    const after = right[index];
    if (before === after) {
      if (before !== undefined) rows.push({ kind: 'same', text: before });
      continue;
    }
    if (before !== undefined) rows.push({ kind: 'remove', text: before });
    if (after !== undefined) rows.push({ kind: 'add', text: after });
  }

  return rows;
}

export default VersionDiff;
