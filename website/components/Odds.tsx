const NAMES = ["Home", "Draw", "Away"];

/** The three outcome cards: the model's pick is filled, the real result is ringed. */
export function Odds({ p, pick, actual = -1, digits = 0 }: { p: number[]; pick: number; actual?: number; digits?: number }) {
  return (
    <span className="odds">
      {p.map((value, i) => (
        <span key={i} className={[i === pick && "pick", i === actual && "actual"].filter(Boolean).join(" ")}>
          <small>{NAMES[i]}</small>
          <b>
            {(value * 100).toFixed(digits)}
            <i>%</i>
          </b>
          <em style={{ width: `${value * 100}%` }} />
          {i === pick && <span className="sr">, model pick</span>}
          {i === actual && <span className="sr">, actual result</span>}
        </span>
      ))}
    </span>
  );
}
