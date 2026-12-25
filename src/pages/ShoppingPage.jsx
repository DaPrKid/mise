import { useMemo, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import {
  BookOpen,
  Check,
  CheckCheck,
  Combine,
  Copy,
  LoaderCircle,
  Package,
  Plus,
  RefreshCw,
  Share2,
  ShoppingBasket,
  Store,
  Trash2,
  X
} from 'lucide-react';
import { api } from '../api.js';
import { copyText, formatFactor, formatPrice } from '../lib/format.js';
import { formatConvertedQuantity } from '../lib/convert.js';
import { groupByAisle } from '../lib/aisle.js';
import { isPantryItem, normalizePantryName, pantryKeySet } from '../lib/pantry.js';

const normalizeItemName = (name) =>
  String(name || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

function ShoppingRow({ item, onToggle, onRemove, onPrice, busy, units }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const quantity = formatConvertedQuantity(item.amount, item.unit, units) || 'as needed';
  const price = formatPrice(item.price);
  const sourceText = (item.sources || [])
    .map((source) => {
      if (!source.recipeId) return 'Added manually';
      const multiplier = Number(source.multiplier) || 1;
      return Math.abs(multiplier - 1) > 0.001
        ? `${source.title} · ${formatFactor(multiplier)}×`
        : source.title;
    })
    .join('  ·  ');

  const startEdit = () => {
    setDraft(item.price === null || item.price === undefined ? '' : String(item.price));
    setEditing(true);
  };

  const commit = () => {
    if (busy) return;
    setEditing(false);
    const raw = draft.trim();
    const value = raw === '' ? null : Number(raw);
    if (value !== null && (!Number.isFinite(value) || value < 0)) return;
    const current = item.price === null || item.price === undefined ? null : Number(item.price);
    if (value === current) return;
    onPrice(item, value);
  };

  return (
    <li className={`shopping-row ${item.checked ? 'is-checked' : ''}`}>
      <button
        type="button"
        className={`shop-check ${item.checked ? 'is-on' : ''}`}
        role="checkbox"
        aria-checked={item.checked}
        aria-label={item.checked ? `Mark ${item.name} as not bought` : `Mark ${item.name} as bought`}
        onClick={() => onToggle(item)}
        disabled={busy}
      >
        {item.checked ? <Check size={15} strokeWidth={2.6} aria-hidden="true" /> : null}
      </button>
      <div className="shop-row-text">
        <p>
          <strong className="shop-qty">{quantity}</strong>
          <span className="shop-name">{item.name}</span>
        </p>
        {sourceText ? <span className="shop-source">{sourceText}</span> : null}
        {item.product ? (
          <span className="shop-product">
            {item.product.storeName || 'Store'} pick ·{' '}
            {[item.product.brand, item.product.name, item.product.size].filter(Boolean).join(' ')}
          </span>
        ) : null}
      </div>
      {editing ? (
        <input
          className="shop-price-input"
          type="number"
          min="0"
          step="0.01"
          inputMode="decimal"
          value={draft}
          autoFocus
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              commit();
            } else if (event.key === 'Escape') {
              setEditing(false);
            }
          }}
          aria-label={`Price for ${item.name}`}
          placeholder="0.00"
        />
      ) : (
        <button
          type="button"
          className={`shop-price-btn ${price ? 'has-price' : ''}`}
          onClick={startEdit}
          disabled={busy}
          title="Set or edit the price"
          aria-label={price ? `Price for ${item.name}: ${price}. Edit price` : `Add a price for ${item.name}`}
        >
          {price ? <strong>{price}</strong> : <span>+ price</span>}
        </button>
      )}
      <button
        type="button"
        className="icon-btn subtle shop-remove"
        onClick={() => onRemove(item)}
        aria-label={`Remove ${item.name} from the shopping list`}
        disabled={busy}
      >
        <Trash2 size={16} />
      </button>
    </li>
  );
}

export default function ShoppingPage() {
  const { data, refresh, notify } = useOutletContext();
  const { shopping, recipes, pantry = [] } = data;
  const units = data.settings?.units === 'metric' ? 'metric' : 'original';
  const pantryKeys = useMemo(() => pantryKeySet(pantry), [pantry]);
  const openAll = shopping.filter((item) => !item.checked);
  const pantryHidden = openAll.filter((item) => isPantryItem(item, pantryKeys));
  const openItems = openAll.filter((item) => !isPantryItem(item, pantryKeys));
  const doneItems = shopping.filter((item) => item.checked && !isPantryItem(item, pantryKeys));
  const openGroups = useMemo(() => groupByAisle(openItems), [openItems]);
  const priceOf = (item) => (item.price === null || item.price === undefined ? 0 : Number(item.price) || 0);
  const openTotal = openItems.reduce((sum, item) => sum + priceOf(item), 0);
  const doneTotal = doneItems.reduce((sum, item) => sum + priceOf(item), 0);
  const unpricedOpen = openItems.filter((item) => item.price === null || item.price === undefined).length;
  const stores = data.settings?.stores || [];
  const activeStore = stores.find((store) => store.id === data.settings?.activeStoreId) || null;
  const duplicateCount = useMemo(() => {
    const counts = new Map();
    for (const item of openItems) {
      const key = normalizeItemName(item.name);
      if (!key) continue;
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    let extras = 0;
    for (const count of counts.values()) if (count > 1) extras += count - 1;
    return extras;
  }, [openItems]);

  const [manual, setManual] = useState({ name: '', amount: '', unit: '', price: '' });
  const [manualError, setManualError] = useState('');
  const [addingManual, setAddingManual] = useState(false);
  const [quickId, setQuickId] = useState('');
  const [addingRecipe, setAddingRecipe] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [storeMode, setStoreMode] = useState(false);
  const [pantryName, setPantryName] = useState('');
  const [pantryError, setPantryError] = useState('');
  const [pantryBusy, setPantryBusy] = useState(false);
  const [combining, setCombining] = useState(false);
  const [pricingBusy, setPricingBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const recipeSources = useMemo(() => {
    const map = new Map();
    for (const item of openItems) {
      for (const source of item.sources || []) {
        if (!source.recipeId) continue;
        const current = map.get(source.recipeId);
        map.set(source.recipeId, {
          title: source.title,
          count: (current?.count || 0) + 1
        });
      }
    }
    return [...map.values()];
  }, [openItems]);

  const buildListText = () => {
    const lines = [`Shopping list — ${openItems.length} ${openItems.length === 1 ? 'item' : 'items'} to buy`, ''];
    for (const group of openGroups) {
      lines.push(group.label.toUpperCase());
      for (const item of group.items) {
        const quantity = formatConvertedQuantity(item.amount, item.unit, units) || 'as needed';
        const itemPrice = formatPrice(item.price);
        lines.push(`- ${quantity} ${item.name}${itemPrice ? ` — ${itemPrice}` : ''}`);
      }
      lines.push('');
    }
    if (openTotal > 0) {
      lines.push(`Estimated total: ${formatPrice(openTotal)}`);
      lines.push('');
    }
    const recipeNames = [
      ...new Set(
        openItems.flatMap((item) =>
          (item.sources || []).filter((source) => source.recipeId).map((source) => source.title)
        )
      )
    ];
    if (recipeNames.length) lines.push(`Made from: ${recipeNames.join(', ')}`);
    return lines.join('\n').trim();
  };

  const handleManualSubmit = async (event) => {
    event.preventDefault();
    if (addingManual) return;
    if (!manual.name.trim()) {
      setManualError('Type an item to add.');
      return;
    }
    setManualError('');
    setAddingManual(true);
    try {
      await api.addShoppingItem({
        name: manual.name.trim(),
        amount: manual.amount === '' ? null : manual.amount,
        unit: manual.unit.trim(),
        price: manual.price.trim() === '' ? null : manual.price.trim()
      });
      await refresh();
      notify(`“${manual.name.trim()}” was added to your list.`);
      setManual({ name: '', amount: '', unit: '', price: '' });
    } catch (error) {
      setManualError(error.message || 'Could not add that item.');
    } finally {
      setAddingManual(false);
    }
  };

  const handleQuickAdd = async () => {
    if (!quickId || addingRecipe) return;
    const recipe = recipes.find((item) => item.id === quickId);
    if (!recipe) return;
    setAddingRecipe(true);
    try {
      const result = await api.addRecipeToShopping(recipe.id, recipe.baseServings);
      await refresh();
      notify(
        `Added ${result.addedLines} ${result.addedLines === 1 ? 'ingredient' : 'ingredients'} from “${recipe.title}”.`
      );
      setQuickId('');
    } catch (error) {
      notify(error.message || 'Could not add that recipe to your list.', 'error');
    } finally {
      setAddingRecipe(false);
    }
  };

  const handleToggle = async (item) => {
    if (busyId) return;
    setBusyId(item.id);
    try {
      await api.updateShoppingItem(item.id, { checked: !item.checked });
      await refresh();
    } catch (error) {
      notify(error.message || 'Could not update that item.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handlePrice = async (item, price) => {
    if (busyId) return;
    setBusyId(item.id);
    try {
      await api.updateShoppingItem(item.id, { price });
      await refresh();
    } catch (error) {
      notify(error.message || 'Could not save that price.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleRemove = async (item) => {
    if (busyId) return;
    setBusyId(item.id);
    try {
      await api.deleteShoppingItem(item.id);
      await refresh();
      notify(`“${item.name}” was removed from your list.`);
    } catch (error) {
      notify(error.message || 'Could not remove that item.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleCombine = async () => {
    if (combining) return;
    setCombining(true);
    try {
      const result = await api.combineShopping();
      await refresh();
      if (result.removed > 0) {
        notify(
          `Combined ${result.removed} ${result.removed === 1 ? 'item' : 'items'} into ${result.mergedGroups} ${result.mergedGroups === 1 ? 'line' : 'lines'} with the new total.`
        );
      } else {
        notify('No items could be combined. Items combine when they have the same name and units that convert.', 'error');
      }
    } catch (error) {
      notify(error.message || 'Could not combine the items.', 'error');
    } finally {
      setCombining(false);
    }
  };

  const handleUpdatePrices = async () => {
    if (pricingBusy) return;
    setPricingBusy(true);
    try {
      const result = await api.refreshShoppingPrices();
      await refresh();
      if (result.updated > 0) {
        notify(`Updated prices for ${result.updated} ${result.updated === 1 ? 'item' : 'items'} from ${result.store.name}.`);
      } else if (result.matched > 0) {
        notify(`Prices from ${result.store.name} are already up to date.`);
      } else if (result.liveError) {
        notify(result.liveError, 'error');
      } else {
        notify(`No prices found at ${result.store.name} for this list. Pick products for the store first.`, 'error');
      }
    } catch (error) {
      notify(error.message || 'Could not get store prices.', 'error');
    } finally {
      setPricingBusy(false);
    }
  };

  const handleClearChecked = async () => {
    if (clearing) return;
    setClearing(true);
    try {
      await api.clearCheckedShopping();
      await refresh();
      notify('Checked items were cleared from your list.');
    } catch (error) {
      notify(error.message || 'Could not clear checked items.', 'error');
    } finally {
      setClearing(false);
    }
  };

  const handleAddPantry = async (event) => {
    event.preventDefault();
    if (pantryBusy) return;
    const name = pantryName.trim();
    if (!name) {
      setPantryError('Type an item you always have at home.');
      return;
    }
    setPantryError('');
    setPantryBusy(true);
    try {
      await api.addPantryItem(name);
      await refresh();
      notify(`“${name}” is now a pantry staple. Matching list items stay hidden.`);
      setPantryName('');
    } catch (error) {
      setPantryError(error.message || 'Could not add that pantry item.');
    } finally {
      setPantryBusy(false);
    }
  };

  const handleRemovePantry = async (staple) => {
    if (pantryBusy) return;
    setPantryBusy(true);
    try {
      await api.deletePantryItem(staple.id);
      await refresh();
      notify(`“${staple.name}” is no longer hidden by your pantry.`);
    } catch (error) {
      notify(error.message || 'Could not remove that pantry item.', 'error');
    } finally {
      setPantryBusy(false);
    }
  };

  const handleCopyList = async () => {
    if (!openItems.length) return;
    const ok = await copyText(buildListText());
    if (ok) {
      setCopied(true);
      notify('Shopping list copied as plain text.');
      window.setTimeout(() => setCopied(false), 2200);
    } else {
      notify('Could not copy the list. Check your browser clipboard settings.', 'error');
    }
  };

  const handleShareList = async () => {
    if (!openItems.length || typeof navigator === 'undefined' || !navigator.share) return;
    try {
      await navigator.share({ title: 'Shopping list', text: buildListText() });
    } catch (error) {
      if (error?.name !== 'AbortError') {
        notify('Could not open the share sheet. Copy the list instead.', 'error');
      }
    }
  };

  const clearPantryItem = async (item) => {
    const staple = pantry.find((entry) => normalizePantryName(entry.name) === normalizePantryName(item.name));
    if (staple) await handleRemovePantry(staple);
  };

  const lede = openItems.length > 0
    ? `${openItems.length} ${openItems.length === 1 ? 'item' : 'items'} left to pick up, grouped by store section.${pantryHidden.length ? ` ${pantryHidden.length} more ${pantryHidden.length === 1 ? 'is' : 'are'} hidden by your pantry.` : ''}`
    : pantryHidden.length > 0
      ? `Your pantry has the rest covered. ${pantryHidden.length} ${pantryHidden.length === 1 ? 'item is' : 'items are'} hidden because you always keep ${pantryHidden.length === 1 ? 'it' : 'them'} at home.`
      : doneItems.length > 0
        ? 'Everything is in your basket. Clear the checked items when you get home.'
        : 'Your list is empty. Add a recipe’s ingredients or a few of your own items to get started.';

  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  return (
    <div className={`page shopping-page ${storeMode ? 'store-mode' : ''}`}>
      <header className="page-heading shopping-heading">
        <div>
          <p className="eyebrow">Market run</p>
          <h1>Shopping list</h1>
          <p className="lede">{lede}</p>
        </div>
        <div className="shopping-head-actions">
          {duplicateCount > 0 ? (
            <button type="button" className="btn btn-soft btn-lg" onClick={handleCombine} disabled={combining}>
              <Combine size={18} aria-hidden="true" />
              {combining ? 'Combining…' : `Combine same items (${duplicateCount})`}
            </button>
          ) : null}
          <button
            type="button"
            className={`btn btn-soft btn-lg ${storeMode ? 'is-active' : ''}`}
            aria-pressed={storeMode}
            onClick={() => setStoreMode((value) => !value)}
          >
            <Store size={18} aria-hidden="true" />
            {storeMode ? 'Exit store mode' : 'Store mode'}
          </button>
          {canShare ? (
            <button type="button" className="btn btn-soft btn-lg" onClick={handleShareList} disabled={!openItems.length}>
              <Share2 size={18} aria-hidden="true" />
              Share list
            </button>
          ) : null}
          <button type="button" className="btn btn-soft btn-lg" onClick={handleCopyList} disabled={!openItems.length}>
            {copied ? <Check size={18} aria-hidden="true" /> : <Copy size={18} aria-hidden="true" />}
            {copied ? 'Copied' : 'Copy list'}
          </button>
          {doneItems.length > 0 ? (
            <button type="button" className="btn btn-soft btn-lg" onClick={handleClearChecked} disabled={clearing}>
              <CheckCheck size={18} aria-hidden="true" />
              {clearing ? 'Clearing…' : `Clear checked (${doneItems.length})`}
            </button>
          ) : null}
        </div>
      </header>

      {storeMode ? (
        <div className="store-banner" role="status">
          <span className="store-banner-icon" aria-hidden="true"><Store size={19} /></span>
          <div>
            <strong>Store mode is on.</strong>
            <span>Bigger rows, grouped by store section. Tap an item to tick it off. Your add and pantry panels are hidden for now.</span>
          </div>
        </div>
      ) : null}

      <div className="shop-store-bar">
        <span className="shop-store-info">
          <Store size={16} aria-hidden="true" />
          {activeStore ? (
            <span>
              Prices from <strong>{activeStore.name}</strong>
              {activeStore.zipCode ? ` · ZIP ${activeStore.zipCode}` : ''} · {activeStore.productCount || 0}{' '}
              {(activeStore.productCount || 0) === 1 ? 'product' : 'products'}
            </span>
          ) : (
            <span>
              No store picked yet. <Link to="/settings">Choose a store in Settings</Link> to show store prices here.
            </span>
          )}
        </span>
        {activeStore ? (
          <button type="button" className="btn btn-soft btn-sm" onClick={handleUpdatePrices} disabled={pricingBusy || !openItems.length}>
            {pricingBusy ? (
              <LoaderCircle size={15} className="spin" aria-hidden="true" />
            ) : (
              <RefreshCw size={15} aria-hidden="true" />
            )}
            {pricingBusy ? 'Checking prices…' : 'Update prices'}
          </button>
        ) : null}
      </div>

      <div className="shopping-layout">
        <section className="shopping-main">
          {shopping.length > 0 ? (
            <div className="shopping-budget" aria-label="Shopping budget">
              <div className="budget-stat">
                <span>Still to buy</span>
                <strong>{formatPrice(openTotal)}</strong>
              </div>
              <div className="budget-stat">
                <span>In basket</span>
                <strong>{formatPrice(doneTotal)}</strong>
              </div>
              <p className="budget-note">
                {unpricedOpen > 0
                  ? `${unpricedOpen} ${unpricedOpen === 1 ? 'item still to buy has' : 'items still to buy have'} no price yet. Tap “+ price” on a row to add one.`
                  : openItems.length > 0
                    ? 'Every item still to buy has a price.'
                    : 'No prices on this list yet. Tap “+ price” on a row to add one.'}
              </p>
            </div>
          ) : null}
          {openItems.length > 0 ? (
            <div className="shopping-card">
              <div className="shopping-card-head">
                <div>
                  <p className="eyebrow">Still to buy</p>
                  <h2>To pick up</h2>
                </div>
                <span className="count-pill">{openItems.length}</span>
              </div>
              {openGroups.map((group) => (
                <div className="aisle-group" key={group.key}>
                  <h3 className="aisle-title">
                    <span className="aisle-dot" style={{ background: group.color }} aria-hidden="true" />
                    {group.label}
                    <span className="aisle-count">{group.items.length}</span>
                  </h3>
                  <ul className="shopping-list">
                    {group.items.map((item) => (
                      <ShoppingRow
                        key={item.id}
                        item={item}
                        units={units}
                        onToggle={handleToggle}
                        onRemove={handleRemove}
                        onPrice={handlePrice}
                        busy={busyId === item.id}
                      />
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          ) : pantryHidden.length > 0 ? (
            <div className="empty-state shopping-empty pantry-empty">
              <span className="empty-icon"><Package size={30} /></span>
              <p className="eyebrow">Pantry covered</p>
              <h2>Everything left is already at home.</h2>
              <p>Remove a pantry staple below if you need to buy it, or open a recipe to add more to your list.</p>
            </div>
          ) : (
            <div className={`empty-state shopping-empty ${doneItems.length > 0 ? 'all-done' : ''}`}>
              <span className="empty-icon">
                {doneItems.length > 0 ? <CheckCheck size={30} /> : <ShoppingBasket size={30} />}
              </span>
              <p className="eyebrow">{doneItems.length > 0 ? 'Basket packed' : 'An empty list'}</p>
              <h2>{doneItems.length > 0 ? 'Everything is checked off.' : 'Your list is ready when you are.'}</h2>
              <p>
                {doneItems.length > 0
                  ? 'Clear the checked items below when you get home, or uncheck something you still need.'
                  : 'Open a recipe and add its ingredients at the servings you need. You can also pick a recipe from the panel beside this list.'}
              </p>
              {doneItems.length === 0 ? (
                <div className="empty-actions">
                  <Link to="/recipes" className="btn btn-primary">Browse my recipes</Link>
                  <Link to="/discover" className="btn btn-soft">Find a new recipe</Link>
                </div>
              ) : null}
            </div>
          )}

          {pantryHidden.length > 0 ? (
            <div className="shopping-card pantry-hidden-card">
              <div className="shopping-card-head">
                <div>
                  <p className="eyebrow">In your pantry</p>
                  <h2>Already at home</h2>
                </div>
                <span className="count-pill soft">{pantryHidden.length}</span>
              </div>
              <p className="pantry-hidden-note">
                These items are on your list but hidden because you marked them as pantry staples. Remove the staple if you need to buy it.
              </p>
              <ul className="pantry-hidden-list">
                {pantryHidden.map((item) => {
                  const quantity = formatConvertedQuantity(item.amount, item.unit, units) || 'as needed';
                  return (
                    <li key={item.id}>
                      <div>
                        <strong>{quantity} {item.name}</strong>
                        <span>Pantry staple</span>
                      </div>
                      <button
                        type="button"
                        className="btn btn-soft btn-sm"
                        onClick={() => clearPantryItem(item)}
                        disabled={pantryBusy}
                      >
                        <Package size={14} aria-hidden="true" />
                        Remove from pantry
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}

          {doneItems.length > 0 ? (
            <div className="shopping-card is-done">
              <div className="shopping-card-head">
                <div>
                  <p className="eyebrow">Done and dusted</p>
                  <h2>In your basket</h2>
                </div>
                <span className="count-pill soft">{doneItems.length}</span>
              </div>
              <ul className="shopping-list">
                {doneItems.map((item) => (
                  <ShoppingRow
                    key={item.id}
                    item={item}
                    units={units}
                    onToggle={handleToggle}
                    onRemove={handleRemove}
                    busy={busyId === item.id}
                  />
                ))}
              </ul>
            </div>
          ) : null}
        </section>

        <aside className="shopping-aside">
          <section className="side-card add-item-card">
            <div className="side-card-head">
              <span className="side-icon"><Plus size={18} aria-hidden="true" /></span>
              <div>
                <p className="eyebrow">Quick add</p>
                <h3>Add your own item</h3>
              </div>
            </div>
            <form className="manual-form" onSubmit={handleManualSubmit} noValidate>
              <label className="field">
                <span className="field-label">Item</span>
                <input
                  className="input"
                  value={manual.name}
                  onChange={(event) => setManual((prev) => ({ ...prev, name: event.target.value }))}
                  placeholder="e.g. Oat milk"
                  maxLength={100}
                />
              </label>
              <div className="manual-row">
                <label className="field">
                  <span className="field-label">Qty</span>
                  <input
                    className="input"
                    inputMode="decimal"
                    value={manual.amount}
                    onChange={(event) => setManual((prev) => ({ ...prev, amount: event.target.value }))}
                    placeholder="1"
                  />
                </label>
                <label className="field">
                  <span className="field-label">Unit</span>
                  <input
                    className="input"
                    value={manual.unit}
                    onChange={(event) => setManual((prev) => ({ ...prev, unit: event.target.value }))}
                    placeholder="carton"
                    maxLength={24}
                  />
                </label>
              </div>
              <div className="manual-row single">
                <label className="field">
                  <span className="field-label">Price <em>optional</em></span>
                  <input
                    className="input"
                    inputMode="decimal"
                    value={manual.price}
                    onChange={(event) => setManual((prev) => ({ ...prev, price: event.target.value }))}
                    placeholder="e.g. 3.50"
                  />
                </label>
              </div>
              {manualError ? <p className="form-error" role="alert">{manualError}</p> : null}
              <button type="submit" className="btn btn-primary btn-block" disabled={addingManual}>
                <Plus size={16} aria-hidden="true" />
                {addingManual ? 'Adding…' : 'Add to list'}
              </button>
            </form>
          </section>

          <section className="side-card recipe-quick-card">
            <div className="side-card-head">
              <span className="side-icon"><BookOpen size={18} aria-hidden="true" /></span>
              <div>
                <p className="eyebrow">From a recipe</p>
                <h3>Add a recipe’s ingredients</h3>
              </div>
            </div>
            {recipes.length > 0 ? (
              <>
                <label className="field">
                  <span className="field-label">Recipe</span>
                  <select
                    className="input select"
                    value={quickId}
                    onChange={(event) => setQuickId(event.target.value)}
                  >
                    <option value="">Choose a recipe…</option>
                    {recipes.map((recipe) => (
                      <option key={recipe.id} value={recipe.id}>
                        {recipe.title} · serves {recipe.baseServings}
                      </option>
                    ))}
                  </select>
                </label>
                <p className="field-hint">
                  This adds the original servings. Open a recipe first to scale the amounts, then use its “Add to shopping list” button.
                </p>
                <button
                  type="button"
                  className="btn btn-soft btn-block"
                  onClick={handleQuickAdd}
                  disabled={!quickId || addingRecipe}
                >
                  {addingRecipe ? 'Adding ingredients…' : 'Add ingredients'}
                </button>
              </>
            ) : (
              <>
                <p className="side-empty">No recipes in your kitchen yet. Import one or browse Discover first.</p>
                <Link to="/import" className="btn btn-soft btn-sm btn-block">Import a recipe</Link>
              </>
            )}
          </section>

          <section className="side-card pantry-card">
            <div className="side-card-head">
              <span className="side-icon"><Package size={18} aria-hidden="true" /></span>
              <div>
                <p className="eyebrow">Pantry staples</p>
                <h3>What you always have</h3>
              </div>
            </div>
            <p className="field-hint">
              Items you keep at home stay off your store list, even when a recipe asks for them.
            </p>
            <form className="pantry-form" onSubmit={handleAddPantry} noValidate>
              <label className="field">
                <span className="sr-only">Pantry staple to add</span>
                <input
                  className="input"
                  value={pantryName}
                  onChange={(event) => setPantryName(event.target.value)}
                  placeholder="e.g. Olive oil"
                  maxLength={80}
                />
              </label>
              <button type="submit" className="btn btn-soft btn-sm" disabled={pantryBusy}>
                <Plus size={15} aria-hidden="true" />
                Add
              </button>
            </form>
            {pantryError ? <p className="form-error" role="alert">{pantryError}</p> : null}
            {pantry.length > 0 ? (
              <ul className="pantry-chips">
                {pantry.map((item) => (
                  <li key={item.id}>
                    <span>{item.name}</span>
                    <button
                      type="button"
                      onClick={() => handleRemovePantry(item)}
                      disabled={pantryBusy}
                      aria-label={`Remove ${item.name} from pantry staples`}
                    >
                      <X size={13} aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="side-empty">No pantry staples yet. Add the things you never want on your list.</p>
            )}
          </section>

          {recipeSources.length > 0 ? (
            <section className="side-card source-summary">
              <p className="eyebrow">On this list</p>
              <h3>Made from</h3>
              <ul>
                {recipeSources.map((source) => (
                  <li key={source.title}>
                    <span className="summary-dot" aria-hidden="true" />
                    <span>{source.title}</span>
                    <em>{source.count} {source.count === 1 ? 'item' : 'items'}</em>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
