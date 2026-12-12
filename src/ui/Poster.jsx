// Poster-style landing overlay: sky backdrop, film grain, soft-focus edges and
// small two-line labels in the corners. Purely visual except the "make him dance" link.
export function Sky() {
  return <div className="sky" aria-hidden="true" />;
}

export default function Poster({ onPlay }) {
  return (
    <div className="poster">
      <div className="fx-focus" aria-hidden="true" />
      <div className="fx-grain" aria-hidden="true" />

      <div className="pmeta tl">
        <span>Software developer —</span>
        <strong>Full stack &amp; UI/UX designer</strong>
      </div>
      <div className="pmeta tr">
        <span>Now showing:</span>
        <strong>The dancer</strong>
      </div>

      <div className="pmeta bc">
        <span>© {new Date().getFullYear()} <strong>DEHYPECHIEF®</strong> | PORTFOLIO</span>
      </div>
      <button className="pmeta br" onClick={onPlay}>
        <span>Move your mouse, he's watching</span>
        <strong>Make him dance →</strong>
      </button>
    </div>
  );
}
