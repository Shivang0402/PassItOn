import { useRef, useState } from "react";

function localDay(date: Date) {
  return [
    String(date.getFullYear()).padStart(4, "0"),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

export function SlotDate() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [value, setValue] = useState("");
  const [month, setMonth] = useState(new Date());
  const year = month.getFullYear();
  const index = month.getMonth();
  const first = new Date(year, index, 1).getDay();
  const days = new Date(year, index + 1, 0).getDate();
  const today = localDay(new Date());

  function choose(day: string) {
    setValue(day);
    dialog.current?.close();
  }

  return (
    <div className="slot-date">
      <label>
        Date
        <input
          type="date"
          name="day"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          required
        />
      </label>
      <button
        type="button"
        className="calendar-open"
        aria-label="Choose date"
        aria-haspopup="dialog"
        onClick={() => {
          setMonth(value ? new Date(value + "T12:00") : new Date());
          dialog.current?.showModal();
        }}
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <path d="M3 6h18v15H3z M7 3v6 M17 3v6 M3 11h18" />
        </svg>
      </button>
      <dialog ref={dialog} className="slot-calendar" aria-label="Choose date">
        <div className="row between">
          <button
            type="button"
            aria-label="Previous month"
            onClick={() => setMonth(new Date(year, index - 1, 1))}
          >
            ‹
          </button>
          <strong aria-live="polite">
            {month.toLocaleDateString("en-IN", { month: "long", year: "numeric" })}
          </strong>
          <button
            type="button"
            aria-label="Next month"
            onClick={() => setMonth(new Date(year, index + 1, 1))}
          >
            ›
          </button>
        </div>
        <div className="calendar-grid">
          {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((day) => (
            <small key={day}>{day}</small>
          ))}
          {Array.from({ length: days }, (_, i) => {
            const day = localDay(new Date(year, index, i + 1));
            return (
              <button
                type="button"
                key={day}
                style={i === 0 ? { gridColumnStart: first + 1 } : undefined}
                aria-label={day}
                aria-current={day === today ? "date" : undefined}
                aria-pressed={day === value}
                onClick={() => choose(day)}
              >
                {i + 1}
              </button>
            );
          })}
        </div>
        <div className="row between">
          <button type="button" onClick={() => choose(today)}>
            Today
          </button>
          <button type="button" onClick={() => dialog.current?.close()}>
            Cancel
          </button>
        </div>
      </dialog>
    </div>
  );
}
