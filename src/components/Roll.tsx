/** A value whose digits roll like an odometer when it changes. CSS transitions do the work, so a new value can interrupt the roll. */
export function Roll({ text }: { text: string }) {
  const chars = [...text];
  return (
    <span className="roll">
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" className="roll__face">
        {chars.map((c, i) => {
          const place = chars.length - i; // keyed from the right, so units stay units when a digit appears
          return /\d/.test(c) ? (
            <span key={place} className="roll__digit">
              <span style={{ translate: `0 ${-Number(c) * 10}%`, transitionDelay: `${Math.min(place, 8) * 18}ms` }}>{"0\n1\n2\n3\n4\n5\n6\n7\n8\n9"}</span>
            </span>
          ) : (
            <span key={`s${place}`}>{c}</span>
          );
        })}
      </span>
    </span>
  );
}
