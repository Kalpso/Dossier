interface CitationBadgeProps {
  index: number;
  title?: string;
  onSelect: (index: number) => void;
}

export function CitationBadge({ index, title, onSelect }: CitationBadgeProps) {
  return (
    <button
      type="button"
      onClick={() => onSelect(index)}
      title={title ? `Source [${index}]: ${title}` : `Jump to source [${index}]`}
      className="citation-ref"
    >
      {index}
    </button>
  );
}
