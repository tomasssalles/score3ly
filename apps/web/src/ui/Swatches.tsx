import { useRef } from "react";
import { CheckIcon } from "./icons";

// A choice among a few colours, all in view (docs/style.md, "Swatches"): a radio group of buttons, each a square of its
// colour and its name, the picked one outlined in the accent and checked, so that colour is never the only signal. One
// tab stop, on the picked one; the arrow keys (and Home, End) move and pick, as in any radio group. The colours are
// given at run time (e.g. `layout`'s overlay presets, BAND_COLORS) and are the same in every theme, like everything drawn
// over the music.
export function Swatches({
  options,
  value,
  onChange,
  labelledBy,
  describedBy,
}: {
  options: { value: string; label: string; color: string }[];
  value: string;
  onChange: (value: string) => void;
  labelledBy: string;
  describedBy?: string;
}) {
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const picked = options.findIndex((o) => o.value === value);
  const tabStop = picked >= 0 ? picked : 0;

  function onKeyDown(e: React.KeyboardEvent, i: number) {
    const last = options.length - 1;
    const to =
      e.key === "ArrowRight" || e.key === "ArrowDown" ? (i === last ? 0 : i + 1)
      : e.key === "ArrowLeft" || e.key === "ArrowUp" ? (i === 0 ? last : i - 1)
      : e.key === "Home" ? 0
      : e.key === "End" ? last
      : null;
    if (to === null) return;
    e.preventDefault();
    onChange(options[to].value);
    buttons.current[to]?.focus();
  }

  return (
    <div className="swatches" role="radiogroup" aria-labelledby={labelledBy} aria-describedby={describedBy}>
      {options.map((o, i) => (
        <button
          key={o.value}
          ref={(b) => {
            buttons.current[i] = b;
          }}
          type="button"
          role="radio"
          aria-checked={i === picked}
          tabIndex={i === tabStop ? 0 : -1}
          className="swatch"
          onClick={() => onChange(o.value)}
          onKeyDown={(e) => onKeyDown(e, i)}
        >
          <span className="swatch-color" style={{ background: o.color }} aria-hidden="true" />
          <span className="swatch-name">{o.label}</span>
          <CheckIcon />
        </button>
      ))}
    </div>
  );
}
