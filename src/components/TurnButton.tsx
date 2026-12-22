/** Keyboard and tap way to turn the car: Enter pushes it, the side arrows choose the direction. */
export function TurnButton({ turn }: { turn: (velocity: number) => void }) {
  return (
    <button
      type="button"
      className="turn"
      onClick={() => turn(6)}
      onKeyDown={(e) => {
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
        e.preventDefault();
        turn(e.key === "ArrowLeft" ? -5 : 5);
      }}
    >
      Arraste para girar
    </button>
  );
}
