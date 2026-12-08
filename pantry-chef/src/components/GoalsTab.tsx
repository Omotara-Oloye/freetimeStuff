import { useState } from 'react';
import { ALLERGENS } from '../data/allergens';
import { GOAL_PRESETS } from '../data/defaults';
import type { Allergen, Focus, Goals } from '../types';

interface Props {
  goals: Goals;
  setGoals: (fn: (g: Goals) => Goals) => void;
  onDone: () => void;
}

const FOCUS_OPTIONS: { id: Focus; label: string; hint: string }[] = [
  { id: 'balanced', label: 'Balanced', hint: 'Match all targets evenly' },
  { id: 'high-protein', label: 'High protein', hint: 'Extra protein is a plus' },
  { id: 'low-carb', label: 'Low carb', hint: 'Fewer carbs is a plus' },
  { id: 'low-calorie', label: 'Low calorie', hint: 'Lighter meals are a plus' },
];

export default function GoalsTab({ goals, setGoals, onDone }: Props) {
  const set = <K extends keyof Goals>(key: K, value: Goals[K]) => setGoals((g) => ({ ...g, [key]: value }));
  const num = (key: 'calories' | 'protein' | 'carbs' | 'fat' | 'mealsPerDay', label: string, unit: string) => (
    <label className="field">
      <span>{label}</span>
      <div className="with-unit">
        <input
          type="number"
          min={key === 'mealsPerDay' ? 1 : 0}
          max={key === 'mealsPerDay' ? 8 : undefined}
          value={goals[key]}
          onChange={(e) => set(key, Math.max(0, Number(e.target.value) || 0))}
        />
        <span className="unit">{unit}</span>
      </div>
    </label>
  );

  const [avoidText, setAvoidText] = useState('');
  const toggleAllergy = (id: Allergen) =>
    setGoals((g) => ({ ...g, allergies: g.allergies.includes(id) ? g.allergies.filter((a) => a !== id) : [...g.allergies, id] }));
  const addAvoid = (e: React.FormEvent) => {
    e.preventDefault();
    const terms = avoidText.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean);
    if (terms.length === 0) return;
    setGoals((g) => ({ ...g, avoid: [...g.avoid, ...terms.filter((t, i) => !g.avoid.includes(t) && terms.indexOf(t) === i)] }));
    setAvoidText('');
  };
  const removeAvoid = (term: string) => setGoals((g) => ({ ...g, avoid: g.avoid.filter((t) => t !== term) }));

  const macroCalories = goals.protein * 4 + goals.carbs * 4 + goals.fat * 9;

  return (
    <div className="stack">
      <section className="card">
        <h2>Quick start</h2>
        <div className="presets">
          {GOAL_PRESETS.map((p) => (
            <button key={p.label} className="preset" onClick={() => setGoals((g) => ({ ...g, ...p.goals }))}>
              <strong>{p.label}</strong>
              <span>{p.description}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="card">
        <h2>Daily targets</h2>
        <div className="grid4">
          {num('calories', 'Calories', 'kcal')}
          {num('protein', 'Protein', 'g')}
          {num('carbs', 'Carbs', 'g')}
          {num('fat', 'Fat', 'g')}
        </div>
        <p className="muted small">
          Your macros add up to about {macroCalories.toLocaleString()} kcal
          {Math.abs(macroCalories - goals.calories) > 150 ? ` (${macroCalories > goals.calories ? 'above' : 'below'} your calorie target)` : ''}.
        </p>
        <div className="grid4">{num('mealsPerDay', 'Meals per day', 'meals')}</div>
      </section>

      <section className="card">
        <h2>Focus</h2>
        <div className="presets">
          {FOCUS_OPTIONS.map((f) => (
            <button key={f.id} className={goals.focus === f.id ? 'preset active' : 'preset'} onClick={() => set('focus', f.id)}>
              <strong>{f.label}</strong>
              <span>{f.hint}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="card">
        <h2>Diet</h2>
        <div className="row wrap">
          <label className="field">
            <span>Eating style</span>
            <select value={goals.diet} onChange={(e) => set('diet', e.target.value as Goals['diet'])}>
              <option value="any">No restriction</option>
              <option value="vegetarian">Vegetarian</option>
              <option value="vegan">Vegan</option>
              <option value="pescatarian">Pescatarian</option>
            </select>
          </label>
        </div>
        <label className="check">
          <input type="checkbox" checked={goals.assumeStaples} onChange={(e) => set('assumeStaples', e.target.checked)} />
          Assume I always have salt, pepper, cooking oil and water
        </label>
      </section>

      <section className="card">
        <h2>Allergies &amp; intolerances</h2>
        <p className="muted small">
          Recipes that need these are hidden. When a recipe allows a safe swap (like tamari instead of soy sauce for gluten), it's
          used instead, and optional ingredients you can't have are marked "skip". Always check product labels.
        </p>
        <div className="chips">
          {ALLERGENS.map((a) => {
            const on = goals.allergies.includes(a.id);
            return (
              <button key={a.id} className={on ? 'chip active' : 'chip'} aria-pressed={on} onClick={() => toggleAllergy(a.id)}>
                {on ? '✓ ' : ''}
                {a.label}
              </button>
            );
          })}
        </div>
      </section>

      <section className="card">
        <h2>Avoid list</h2>
        <p className="muted small">Foods you don't eat or don't like. Recipes that need them are hidden.</p>
        <form className="row" onSubmit={addAvoid}>
          <input
            className="grow"
            aria-label="Food to avoid"
            placeholder="e.g. mushrooms, cilantro, pork"
            value={avoidText}
            onChange={(e) => setAvoidText(e.target.value)}
          />
          <button className="secondary" type="submit">Add</button>
        </form>
        {goals.avoid.length > 0 && (
          <div className="chips">
            {goals.avoid.map((term) => (
              <span key={term} className="chip removable">
                {term}
                <button className="icon" onClick={() => removeAvoid(term)} aria-label={`Remove ${term} from avoid list`}>×</button>
              </span>
            ))}
          </div>
        )}
      </section>

      <div className="footer-actions">
        <button className="primary" onClick={onDone}>See suggestions →</button>
      </div>
    </div>
  );
}
