import { useMemo, useState } from 'react';
import { ALLERGENS } from '../data/allergens';
import { fitsDiet, matchedOption, mealTarget, normalize, scoreRecipe, sumNutrition, type IngredientStatus, type Suggestion } from '../lib/match';
import type { Goals, MealType, Nutrition, PantryItem, PlannedMeal, Recipe } from '../types';

type SortKey = 'best' | 'coverage' | 'fit' | 'protein' | 'calories';

interface Props {
  recipes: Recipe[];
  inventory: PantryItem[];
  goals: Goals;
  todaysPlan: PlannedMeal[];
  onPlan: (recipeId: string) => void;
  onUnplan: (id: string) => void;
  onShop: (names: string[]) => void;
  goTo: (tab: 'kitchen' | 'goals') => void;
}

const pct = (n: number) => `${Math.round(n * 100)}%`;

function Progress({ label, value, goal, unit }: { label: string; value: number; goal: number; unit: string }) {
  const ratio = goal > 0 ? value / goal : 0;
  return (
    <div className="progress">
      <div className="progress-label">
        <span>{label}</span>
        <span className="muted">
          {Math.round(value)} / {goal} {unit}
        </span>
      </div>
      <div className="bar">
        <div className={ratio > 1.05 ? 'fill over' : 'fill'} style={{ width: `${Math.min(100, ratio * 100)}%` }} />
      </div>
    </div>
  );
}

function Macros({ n }: { n: Nutrition }) {
  return (
    <div className="macros">
      <span><strong>{n.calories}</strong> kcal</span>
      <span><strong>{n.protein}g</strong> protein</span>
      <span><strong>{n.carbs}g</strong> carbs</span>
      <span><strong>{n.fat}g</strong> fat</span>
    </div>
  );
}

function RecipeCard({ s, onPlan, onShop }: { s: Suggestion; onPlan: () => void; onShop: () => void }) {
  const [open, setOpen] = useState(false);
  const [shopped, setShopped] = useState(false);
  const { recipe } = s;
  const required = s.have.length + s.missing.length;
  // Name the option the on-hand item actually matched (e.g. oat milk rather than the first allowed alternate).
  const swapTo = (to: string) => {
    const st = [...s.have, ...s.optional].find((x) => x.ingredient.name === to);
    return (st?.item && matchedOption(st.item.name, st.ingredient)) ?? to;
  };
  // What each on-hand item stands in for, so the steps (written for the recipe's main ingredient) still make sense.
  const used = (st: IngredientStatus) => (st.item && matchedOption(st.item.name, st.ingredient)) ?? st.ingredient.name;
  const original = (st: IngredientStatus) => s.swaps.find((sw) => sw.to === st.ingredient.name)?.from ?? st.ingredient.name;
  const subs = [...s.have, ...s.optional].filter((st) => st.item && used(st) !== original(st));
  const notes = [
    ...subs.map((st) => `Use ${used(st)} instead of ${original(st)}.`),
    ...s.swaps
      .filter((sw) => !subs.some((st) => st.ingredient.name === sw.to))
      .map((sw) => `Use ${sw.to} instead of ${sw.from}.`),
    ...s.skipped.map((sk) => `Leave out the ${sk.name}.`),
  ];
  return (
    <article className="card recipe">
      <div className="recipe-head">
        <span className="recipe-emoji">{recipe.emoji}</span>
        <div className="grow">
          <h3>{recipe.name}</h3>
          <div className="muted small">
            {recipe.minutes} min · {recipe.meals.join(', ')}
          </div>
        </div>
        <div className="score" title="Overall match">{pct(Math.min(1, s.score))}</div>
      </div>

      <div className="pills">
        <span className={s.missing.length === 0 ? 'pill good' : 'pill'}>
          {s.missing.length === 0 ? 'Ready to cook' : `${s.have.length}/${required} ingredients`}
        </span>
        <span className={s.fit >= 0.75 ? 'pill good' : s.fit >= 0.5 ? 'pill' : 'pill warn'}>Goal fit {pct(s.fit)}</span>
        {s.useSoon.length > 0 && <span className="pill warn">Uses expiring: {s.useSoon.map((i) => i.name.toLowerCase()).join(', ')}</span>}
        {s.swaps.map((sw) => (
          <span key={sw.from} className="pill info" title={`Swapped because of: ${sw.reason}`}>
            Swap: {sw.from} → {swapTo(sw.to)}
          </span>
        ))}
      </div>

      <Macros n={recipe.nutrition} />

      <ul className="ingredients">
        {s.have.map((st) => (
          <li key={st.ingredient.name} className="have">
            ✓ {used(st)}
            {subs.includes(st) ? (
              <span className="muted"> (instead of {original(st)})</span>
            ) : st.item && normalize(st.item.name) !== normalize(used(st)) ? (
              <span className="muted"> ({st.item.name})</span>
            ) : null}
            {st.staple ? <span className="muted"> (staple)</span> : null}
          </li>
        ))}
        {s.missing.map(({ ingredient }) => (
          <li key={ingredient.name} className="missing">
            ✗ {ingredient.name}
            {ingredient.alts.length ? <span className="muted"> or {ingredient.alts.slice(0, 2).join(' / ')}</span> : null}
          </li>
        ))}
        {s.optional.map((st) => (
          <li key={st.ingredient.name} className={st.item ? 'have optional' : 'optional'}>
            {st.item ? '✓' : '○'} {used(st)}{' '}
            <span className="muted">{subs.includes(st) ? `(optional, instead of ${original(st)})` : '(optional)'}</span>
          </li>
        ))}
        {s.skipped.map(({ name, reason }) => (
          <li key={name} className="skipped">
            ⊘ <s>{name}</s> <span className="muted">(skip: {reason})</span>
          </li>
        ))}
      </ul>

      {open && notes.length > 0 && <p className="step-note">{notes.join(' ')}</p>}
      {open && (
        <ol className="steps">
          {recipe.steps.map((step, i) => (
            <li key={i}>{step}</li>
          ))}
        </ol>
      )}

      <div className="recipe-actions">
        <button className="link" onClick={() => setOpen((o) => !o)}>{open ? 'Hide steps' : 'Show steps'}</button>
        {s.missing.length > 0 && (
          <button
            className="secondary small"
            disabled={shopped}
            onClick={() => {
              onShop();
              setShopped(true);
            }}
          >
            {shopped ? 'Added to list' : 'Add missing to list'}
          </button>
        )}
        <button className="primary small" onClick={onPlan}>+ Add to today</button>
      </div>
    </article>
  );
}

export default function SuggestionsTab({ recipes, inventory, goals, todaysPlan, onPlan, onUnplan, onShop, goTo }: Props) {
  const [meal, setMeal] = useState<MealType | 'any'>('any');
  const [maxMissing, setMaxMissing] = useState<number>(2);
  const [sort, setSort] = useState<SortKey>('best');
  const [query, setQuery] = useState('');

  const byId = useMemo(() => new Map(recipes.map((r) => [r.id, r])), [recipes]);
  const planned = todaysPlan.map((p) => ({ plan: p, recipe: byId.get(p.recipeId) })).filter((p) => p.recipe);
  const plannedNutrition = planned.map((p) => p.recipe!.nutrition);
  const eaten = sumNutrition(plannedNutrition);
  const target = mealTarget(goals, plannedNutrition, meal === 'any' ? undefined : meal);

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = recipes
      .filter((r) => fitsDiet(r, goals))
      .filter((r) => meal === 'any' || r.meals.includes(meal))
      .filter((r) => !q || r.name.toLowerCase().includes(q) || r.ingredients.some((i) => i.name.includes(q)))
      .map((r) => scoreRecipe(r, inventory, goals, target))
      .filter((s) => s.missing.length <= maxMissing);
    const sorters: Record<SortKey, (a: Suggestion, b: Suggestion) => number> = {
      best: (a, b) => b.score - a.score,
      coverage: (a, b) => b.coverage - a.coverage || b.score - a.score,
      fit: (a, b) => b.fit - a.fit,
      protein: (a, b) => b.recipe.nutrition.protein - a.recipe.nutrition.protein,
      calories: (a, b) => a.recipe.nutrition.calories - b.recipe.nutrition.calories,
    };
    return list.sort(sorters[sort]);
    // target is derived from goals/plan/meal which are already dependencies
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recipes, inventory, goals, meal, maxMissing, sort, query, todaysPlan]);

  const avoiding = [
    ...ALLERGENS.filter((a) => goals.allergies.includes(a.id)).map((a) => a.label.toLowerCase()),
    ...goals.avoid,
  ];
  const readyCount = suggestions.filter((s) => s.missing.length === 0).length;

  return (
    <div className="stack">
      {inventory.length === 0 && (
        <div className="card empty">
          <p>Add what's in your fridge, freezer and pantry to get personalized suggestions.</p>
          <button className="primary" onClick={() => goTo('kitchen')}>Go to My Kitchen</button>
        </div>
      )}

      <div className="summary">
        <section className="card">
          <h2>Today</h2>
          <Progress label="Calories" value={eaten.calories} goal={goals.calories} unit="kcal" />
          <Progress label="Protein" value={eaten.protein} goal={goals.protein} unit="g" />
          <Progress label="Carbs" value={eaten.carbs} goal={goals.carbs} unit="g" />
          <Progress label="Fat" value={eaten.fat} goal={goals.fat} unit="g" />
          {planned.length > 0 && (
            <ul className="planned">
              {planned.map(({ plan, recipe }) => (
                <li key={plan.id}>
                  {recipe!.emoji} {recipe!.name} <span className="muted small">{recipe!.nutrition.calories} kcal</span>
                  <button className="icon" onClick={() => onUnplan(plan.id)} aria-label={`Remove ${recipe!.name} from today`}>×</button>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="card target">
          <h2>{meal === 'snack' ? 'Snack target' : 'Next meal target'}</h2>
          <Macros n={target} />
          <p className="muted small">
            Based on what's left of your daily goals across {Math.max(1, goals.mealsPerDay - planned.length)} remaining
            meal{goals.mealsPerDay - planned.length === 1 ? '' : 's'} · focus: {goals.focus.replace('-', ' ')}
            {goals.diet !== 'any' ? ` · ${goals.diet}` : ''}
            {avoiding.length > 0 ? ` · avoiding: ${avoiding.join(', ')}` : ''}. <button className="link" onClick={() => goTo('goals')}>Edit goals</button>
          </p>
        </section>
      </div>

      <div className="filters card">
        <div className="segmented">
          {(['any', 'breakfast', 'lunch', 'dinner', 'snack'] as const).map((m) => (
            <button key={m} className={meal === m ? 'active' : ''} onClick={() => setMeal(m)}>
              {m === 'any' ? 'All meals' : m[0].toUpperCase() + m.slice(1)}
            </button>
          ))}
        </div>
        <label className="inline">
          Missing at most
          <select value={maxMissing} onChange={(e) => setMaxMissing(Number(e.target.value))}>
            <option value={0}>0 items</option>
            <option value={1}>1 item</option>
            <option value={2}>2 items</option>
            <option value={3}>3 items</option>
            <option value={99}>any</option>
          </select>
        </label>
        <label className="inline">
          Sort by
          <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
            <option value="best">Best overall</option>
            <option value="coverage">Ingredients on hand</option>
            <option value="fit">Nutrition fit</option>
            <option value="protein">Most protein</option>
            <option value="calories">Fewest calories</option>
          </select>
        </label>
        <input className="grow" placeholder="Search recipes or ingredients" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>

      <p className="muted small">
        {suggestions.length} suggestion{suggestions.length === 1 ? '' : 's'} · {readyCount} ready to cook with what you have
      </p>

      {suggestions.length === 0 ? (
        <div className="card empty">
          <p>No recipes match. Try allowing more missing items, a different meal, or loosening diet, allergy or avoid-list filters.</p>
        </div>
      ) : (
        <div className="recipes">
          {suggestions.map((s) => (
            <RecipeCard
              key={s.recipe.id}
              s={s}
              onPlan={() => onPlan(s.recipe.id)}
              onShop={() => onShop(s.missing.map((m) => m.ingredient.name))}
            />
          ))}
        </div>
      )}
    </div>
  );
}
