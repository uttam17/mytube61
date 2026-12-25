'use client';

import { useMemo, useState } from 'react';
import { calculateDrinks, formatDrinkNumber } from '@/lib/drinkCalculator';

const PRESETS = [
  { id: 'standard', label: 'Standard 60', minutes: 60 },
  { id: 'mytube61', label: 'MyTube61 61', minutes: 61 },
  { id: 'century', label: 'Century Club 100', minutes: 100 },
] as const;

export function DrinkCalculator() {
  const [players, setPlayers] = useState(8);
  const [durationMinutes, setDurationMinutes] = useState(61);
  const [ozPerSip, setOzPerSip] = useState(1);

  const result = useMemo(
    () => calculateDrinks({ players, durationMinutes, ozPerSip }),
    [players, durationMinutes, ozPerSip],
  );

  return (
    <section className="bg-surface border border-surface-light rounded-2xl p-4 md:p-6 min-w-0" data-testid="drink-calculator">
      <h2 className="text-2xl font-black italic tracking-tighter mb-2">Drink / Beer Calculator</h2>
      <p className="text-sm text-text-muted leading-relaxed mb-6">
        Estimate total ounces from players, duration, and sip size. This is a planning tool, not a challenge.
        Swap in water, soda, or a smaller pour whenever you want.
      </p>

      <div className="flex flex-wrap gap-2 mb-6">
        {PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            onClick={() => setDurationMinutes(preset.minutes)}
            className={`min-h-11 px-3 rounded-full border text-[10px] font-mono uppercase tracking-widest ${
              durationMinutes === preset.minutes
                ? 'border-primary text-primary'
                : 'border-surface-light text-text-muted hover:text-text-main'
            }`}
          >
            {preset.label}
          </button>
        ))}
      </div>

      <div className="grid sm:grid-cols-3 gap-4 mb-6">
        <label className="flex flex-col gap-2 min-w-0">
          <span className="text-[10px] font-mono uppercase tracking-widest text-text-muted">Players</span>
          <input
            type="number"
            min={1}
            max={200}
            value={players}
            onChange={(event) => setPlayers(Number(event.target.value))}
            className="min-h-11 w-full min-w-0 bg-surface-dark border border-surface-light rounded-lg px-3 font-mono text-sm outline-none focus:border-primary"
          />
        </label>
        <label className="flex flex-col gap-2 min-w-0">
          <span className="text-[10px] font-mono uppercase tracking-widest text-text-muted">Duration (minutes)</span>
          <input
            type="number"
            min={1}
            max={200}
            value={durationMinutes}
            onChange={(event) => setDurationMinutes(Number(event.target.value))}
            className="min-h-11 w-full min-w-0 bg-surface-dark border border-surface-light rounded-lg px-3 font-mono text-sm outline-none focus:border-primary"
          />
        </label>
        <label className="flex flex-col gap-2 min-w-0">
          <span className="text-[10px] font-mono uppercase tracking-widest text-text-muted">Oz per sip</span>
          <input
            type="number"
            min={0.25}
            max={12}
            step={0.25}
            value={ozPerSip}
            onChange={(event) => setOzPerSip(Number(event.target.value))}
            className="min-h-11 w-full min-w-0 bg-surface-dark border border-surface-light rounded-lg px-3 font-mono text-sm outline-none focus:border-primary"
          />
        </label>
      </div>

      <dl className="grid sm:grid-cols-3 gap-4">
        <div className="bg-surface-dark rounded-xl p-4 min-w-0">
          <dt className="text-[10px] font-mono uppercase tracking-widest text-text-muted">Total ounces</dt>
          <dd className="text-3xl font-black italic text-primary mt-2" data-testid="calc-total-oz">
            {formatDrinkNumber(result.totalOz)}
          </dd>
        </div>
        <div className="bg-surface-dark rounded-xl p-4 min-w-0">
          <dt className="text-[10px] font-mono uppercase tracking-widest text-text-muted">12 oz cans</dt>
          <dd className="text-3xl font-black italic mt-2" data-testid="calc-cans">
            {formatDrinkNumber(result.cans12oz)}
          </dd>
        </div>
        <div className="bg-surface-dark rounded-xl p-4 min-w-0">
          <dt className="text-[10px] font-mono uppercase tracking-widest text-text-muted">24-can cases</dt>
          <dd className="text-3xl font-black italic mt-2" data-testid="calc-cases">
            {formatDrinkNumber(result.cases24, 2)}
          </dd>
        </div>
      </dl>
    </section>
  );
}
