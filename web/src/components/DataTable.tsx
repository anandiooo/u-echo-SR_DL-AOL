import type { ReactNode } from 'react';

interface DataTableProps {
  caption: string;
  columns: string[];
  rows: { cells: ReactNode[]; highlight?: boolean }[];
}

export function DataTable({ caption, columns, rows }: DataTableProps) {
  return (
    <div
      className="overflow-x-auto rounded-lg border bg-surface shadow-sm"
      tabIndex={0}
      role="region"
      aria-label={caption}
    >
      <table className="w-full text-left">
        <caption className="sr-only">{caption}</caption>
        <thead className="type-label bg-muted">
          <tr>
            {columns.map((c) => (
              <th key={c} scope="col" className="whitespace-nowrap px-24 py-16">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} className={row.highlight ? 'bg-highlight' : i % 2 ? 'bg-page' : ''}>
              {row.cells.map((cell, j) =>
                j === 0 ? (
                  <th key={j} scope="row" className="type-label px-24 py-16">
                    {cell}
                  </th>
                ) : (
                  <td key={j} className="type-body px-24 py-16">
                    {cell}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
