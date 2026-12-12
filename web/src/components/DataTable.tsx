import type { ReactNode } from 'react';

interface DataTableProps {
  caption: string;
  columns: string[];
  rows: { cells: ReactNode[]; highlight?: boolean }[];
}

export function DataTable({ caption, columns, rows }: DataTableProps) {
  // Below this the table scrolls sideways instead of squeezing its text.
  const minWidth =
    columns.length > 4 ? 'min-w-table-wide' : columns.length > 2 ? 'min-w-table' : '';
  return (
    <div
      className="overflow-x-auto rounded-lg border bg-surface shadow-sm"
      tabIndex={0}
      role="region"
      aria-label={caption}
    >
      <table className={`w-full text-left ${minWidth}`}>
        <caption className="sr-only">{caption}</caption>
        <thead className="type-label bg-muted">
          <tr>
            {columns.map((c) => (
              <th key={c} scope="col" className="whitespace-nowrap px-16 py-16 tablet:px-24">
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
                  <th key={j} scope="row" className="type-label px-16 py-16 tablet:px-24">
                    {cell}
                  </th>
                ) : (
                  <td
                    key={j}
                    className={`type-body px-16 py-16 tablet:px-24 ${cell === '[fill]' && !row.highlight ? 'text-accent' : ''}`}
                  >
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
