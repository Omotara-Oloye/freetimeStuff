import { useMemo, useState } from 'react';
import GoalsTab from './components/GoalsTab';
import KitchenTab from './components/KitchenTab';
import SuggestionsTab from './components/SuggestionsTab';
import { DEFAULT_GOALS } from './data/defaults';
import { RECIPES } from './data/recipes';
import { todayKey, uid, useLocalStorage } from './lib/storage';
import type { Goals, PantryItem, PlannedMeal, ShoppingItem } from './types';

type Tab = 'kitchen' | 'goals' | 'suggestions';

export default function App() {
  const [inventory, setInventory] = useLocalStorage<PantryItem[]>('pc.inventory', []);
  const [goals, setGoals] = useLocalStorage<Goals>('pc.goals', DEFAULT_GOALS);
  const [plan, setPlan] = useLocalStorage<PlannedMeal[]>('pc.plan', []);
  const [shopping, setShopping] = useLocalStorage<ShoppingItem[]>('pc.shopping', []);
  const [tab, setTab] = useState<Tab>(inventory.length ? 'suggestions' : 'kitchen');

  const todaysPlan = useMemo(() => plan.filter((p) => p.date === todayKey()), [plan]);

  const addToShopping = (names: string[]) =>
    setShopping((list) => {
      const existing = new Set(list.map((s) => s.name.toLowerCase()));
      const fresh = names.filter((n) => !existing.has(n.toLowerCase())).map((name) => ({ id: uid(), name }));
      return [...list, ...fresh];
    });

  const tabs: { id: Tab; label: string; badge?: number }[] = [
    { id: 'kitchen', label: 'My Kitchen', badge: inventory.length },
    { id: 'goals', label: 'Nutrition Goals' },
    { id: 'suggestions', label: 'What to Cook' },
  ];

  return (
    <div className="app">
      <header className="header">
        <div className="brand">
          <span className="logo">🥕</span>
          <div>
            <h1>Pantry Chef</h1>
            <p>Cook with what you have, on track with your goals.</p>
          </div>
        </div>
        <nav className="tabs">
          {tabs.map((t) => (
            <button key={t.id} className={tab === t.id ? 'tab active' : 'tab'} onClick={() => setTab(t.id)}>
              {t.label}
              {t.badge ? <span className="badge">{t.badge}</span> : null}
            </button>
          ))}
        </nav>
      </header>
      <main>
        {tab === 'kitchen' && (
          <KitchenTab
            inventory={inventory}
            goals={goals}
            setInventory={setInventory}
            shopping={shopping}
            setShopping={setShopping}
            onDone={() => setTab('suggestions')}
          />
        )}
        {tab === 'goals' && <GoalsTab goals={goals} setGoals={setGoals} onDone={() => setTab('suggestions')} />}
        {tab === 'suggestions' && (
          <SuggestionsTab
            recipes={RECIPES}
            inventory={inventory}
            goals={goals}
            todaysPlan={todaysPlan}
            onPlan={(recipeId) => setPlan((p) => [...p, { id: uid(), recipeId, date: todayKey() }])}
            onUnplan={(id) => setPlan((p) => p.filter((m) => m.id !== id))}
            onShop={addToShopping}
            goTo={setTab}
          />
        )}
      </main>
    </div>
  );
}
