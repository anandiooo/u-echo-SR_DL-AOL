interface DiagramProps {
  /** One of our own SVG files from docs/diagrams/, imported with ?raw so it uses the page's font. */
  svg: string;
  label: string;
}

/** A diagram that scrolls sideways on small screens instead of shrinking its text. */
export const Diagram = ({ svg, label }: DiagramProps) => (
  <div className="overflow-x-auto rounded-lg" tabIndex={0} role="region" aria-label={label}>
    <div className="min-w-table-wide" dangerouslySetInnerHTML={{ __html: svg }} />
  </div>
);
