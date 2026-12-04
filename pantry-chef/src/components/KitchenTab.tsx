import { useMemo, useState } from 'react';
import { SAMPLE_KITCHEN } from '../data/defaults';
import { RECIPES } from '../data/recipes';
import { guessLocation } from '../lib/locations';
import { avoidReason, daysUntil } from '../lib/match';
import { uid } from '../lib/storage';
import type { Goals, Location, PantryItem, ShoppingItem } from '../types';

const LOCATIONS: { id: Location; label: string; icon: string }[] = [
  { id: 'fridge', label: 'Fridge', icon: '🧊' },
  { id: 'freezer', label: 'Freezer', icon: '❄️' },
  { id: 'pantry', label: 'Pantry', icon: '🥫' },
];

interface Props {
  inventory: PantryItem[];
  goals: Goals;
  setInventory: (fn: (items: PantryItem[]) => PantryItem[]) => void;
  shopping: ShoppingItem[];
  setShopping: (fn: (items: ShoppingItem[]) => ShoppingItem[]) => void;
  onDone: () => void;
}

function ExpiryTag({ date }: { date?: string }) {
  const days = daysUntil(date);
  if (days === undefined) return null;
  if (days < 0) return <span className="tag danger">expired</span>;
  if (days === 0) return <span className="tag danger">today</span>;
  if (days <= 3) return <span className="tag warn">{days}d left</span>;
  return <span className="tag muted">{days}d</span>;
}

function ConflictTag({ reason }: { reason?: string }) {
  if (!reason) return null;
  const label = reason === 'avoid list' ? 'on avoid list' : `contains ${reason.toLowerCase()}`;
  return <span className="tag danger" title="Won't be used in suggestions">{label}</span>;
}

export default function KitchenTab({ inventory, goals, setInventory, shopping, setShopping, onDone }: Props) {
  const [name, setName] = useState('');
  const [location, setLocation] = useState<Location>('fridge');
  const [locationTouched, setLocationTouched] = useState(false);
  const [quantity, setQuantity] = useState('');
  const [expires, setExpires] = useState('');

  const suggestions = useMemo(() => {
    const names = new Set<string>();
    RECIPES.forEach((r) => r.ingredients.forEach((i) => [i.name, ...i.alts].forEach((n) => names.add(n))));
    return [...names].sort();
  }, []);

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    setInventory((items) => [
      ...items,
      { id: uid(), name: trimmed, location, quantity: quantity.trim() || undefined, expires: expires || undefined },
    ]);
    setName('');
    setQuantity('');
    setExpires('');
    setLocationTouched(false);
  };

  const update = (id: string, patch: Partial<PantryItem>) =>
    setInventory((items) => items.map((i) => (i.id === id ? { ...i, ...patch } : i)));
  const remove = (id: string) => setInventory((items) => items.filter((i) => i.id !== id));

  const loadSample = () =>
    setInventory((items) => [...items, ...SAMPLE_KITCHEN.map((s) => ({ ...s, id: uid() }))]);

  const bought = (item: ShoppingItem) => {
    setInventory((items) => [...items, { id: uid(), name: item.name, location: guessLocation(item.name) }]);
    setShopping((list) => list.filter((s) => s.id !== item.id));
  };

  return (
    <div className="stack">
      <form className="card add-form" onSubmit={add}>
        <h2>Add an item</h2>
        <div className="row">
          <input
            className="grow"
            placeholder="e.g. chicken breast, frozen peas, canned beans"
            value={name}
            list="ingredient-names"
            onChange={(e) => {
              setName(e.target.value);
              if (!locationTouched) setLocation(guessLocation(e.target.value));
            }}
            aria-label="Item name"
          />
          <datalist id="ingredient-names">
            {suggestions.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
          <div className="segmented" role="radiogroup" aria-label="Location">
            {LOCATIONS.map((l) => (
              <button
                type="button"
                key={l.id}
                className={location === l.id ? 'active' : ''}
                onClick={() => {
                  setLocation(l.id);
                  setLocationTouched(true);
                }}
              >
                {l.icon} {l.label}
              </button>
            ))}
          </div>
        </div>
        <div className="row">
          <input placeholder="Quantity (optional)" value={quantity} onChange={(e) => setQuantity(e.target.value)} aria-label="Quantity" />
          <label className="inline">
            Use by
            <input type="date" value={expires} onChange={(e) => setExpires(e.target.value)} aria-label="Use by date" />
          </label>
          <button className="primary" type="submit" disabled={!name.trim()}>
            Add item
          </button>
        </div>
      </form>

      {inventory.length === 0 && (
        <div className="card empty">
          <p>Your kitchen is empty. Add what you have, or start with a sample kitchen to try things out.</p>
          <button className="secondary" onClick={loadSample}>Load sample kitchen</button>
        </div>
      )}

      <div className="columns">
        {LOCATIONS.map((l) => {
          const items = inventory.filter((i) => i.location === l.id);
          return (
            <section key={l.id} className="card column">
              <h2>
                {l.icon} {l.label} <span className="count">{items.length}</span>
              </h2>
              {items.length === 0 && <p className="muted small">Nothing here yet.</p>}
              <ul className="item-list">
                {items.map((item) => (
                  <li key={item.id}>
                    <div className="item-main">
                      <span className="item-name">{item.name}</span>
                      {item.quantity && <span className="muted small">{item.quantity}</span>}
                      <ExpiryTag date={item.expires} />
                      <ConflictTag reason={avoidReason(item.name, goals)} />
                    </div>
                    <div className="item-actions">
                      <select
                        value={item.location}
                        onChange={(e) => update(item.id, { location: e.target.value as Location })}
                        aria-label={`Move ${item.name}`}
                      >
                        {LOCATIONS.map((o) => (
                          <option key={o.id} value={o.id}>{o.label}</option>
                        ))}
                      </select>
                      <button className="icon" onClick={() => remove(item.id)} aria-label={`Remove ${item.name}`} title="Remove">
                        ×
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>

      <section className="card">
        <h2>🛒 Shopping list <span className="count">{shopping.length}</span></h2>
        {shopping.length === 0 ? (
          <p className="muted small">Add missing ingredients from any recipe suggestion.</p>
        ) : (
          <ul className="item-list">
            {shopping.map((s) => (
              <li key={s.id}>
                <span className="item-name">{s.name}</span>
                <div className="item-actions">
                  <button className="secondary small" onClick={() => bought(s)}>Bought → add to kitchen</button>
                  <button className="icon" onClick={() => setShopping((l) => l.filter((x) => x.id !== s.id))} aria-label={`Remove ${s.name}`}>×</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="footer-actions">
        {inventory.length > 0 && (
          <button className="link danger" onClick={() => confirm('Remove all kitchen items?') && setInventory(() => [])}>
            Clear kitchen
          </button>
        )}
        <button className="primary" onClick={onDone} disabled={inventory.length === 0}>See what I can cook →</button>
      </div>
    </div>
  );
}
