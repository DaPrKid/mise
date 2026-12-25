import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, LoaderCircle, Plus } from 'lucide-react';
import Modal from './Modal.jsx';
import { api } from '../api.js';
import { formatPrice } from '../lib/format.js';

const emptyManual = { name: '', brand: '', size: '', price: '' };

export default function StoreProductPicker({ open, onClose, stores = [], activeStoreId = '', onPick }) {
  const [storeId, setStoreId] = useState(activeStoreId || stores[0]?.id || '');
  const [query, setQuery] = useState('');
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [live, setLive] = useState(false);
  const [picked, setPicked] = useState([]);
  const [manualOpen, setManualOpen] = useState(false);
  const [manual, setManual] = useState(emptyManual);
  const [manualBusy, setManualBusy] = useState(false);
  const [manualError, setManualError] = useState('');

  const store = stores.find((item) => item.id === storeId) || null;

  useEffect(() => {
    if (!open) return;
    setStoreId((current) => (stores.some((item) => item.id === current) ? current : activeStoreId || stores[0]?.id || ''));
    setQuery('');
    setManualOpen(false);
    setManual(emptyManual);
    setManualError('');
    setError('');
    setPicked([]);
    // The list opens fresh each time the user starts a new pick.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open || !storeId) return undefined;
    let active = true;
    setLoading(true);
    setError('');
    const term = query.trim();
    const timer = window.setTimeout(
      async () => {
        try {
          const result = await api.searchStoreProducts(storeId, term);
          if (!active) return;
          setProducts(result.products || []);
          setLive(Boolean(result.live));
          setError(result.liveError || '');
        } catch (err) {
          if (!active) return;
          setProducts([]);
          setLive(false);
          setError(err.message || 'Could not load products for that store.');
        } finally {
          if (active) setLoading(false);
        }
      },
      term ? 350 : 0
    );
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [open, storeId, query]);

  const pick = (product) => {
    if (!store || !product) return;
    onPick({
      storeId: store.id,
      storeName: store.name,
      productId: product.productId || product.id,
      name: product.name,
      brand: product.brand || '',
      size: product.size || '',
      price: product.price === null || product.price === undefined ? null : Number(product.price)
    });
    setPicked((items) => [...items.filter((item) => item.id !== product.id), { id: product.id, name: product.name }]);
  };

  const submitManual = async (event) => {
    event.preventDefault();
    if (manualBusy || !store) return;
    if (!manual.name.trim()) {
      setManualError('Type the product name.');
      return;
    }
    if (manual.price.trim() === '' || !Number.isFinite(Number(manual.price)) || Number(manual.price) < 0) {
      setManualError('Enter the price, like 3.49.');
      return;
    }
    setManualError('');
    setManualBusy(true);
    try {
      const result = await api.addStoreProduct(store.id, {
        name: manual.name.trim(),
        brand: manual.brand.trim(),
        size: manual.size.trim(),
        price: manual.price.trim()
      });
      const product = result.product;
      setProducts((items) => [product, ...items.filter((item) => item.id !== product.id)]);
      setManual(emptyManual);
      setManualOpen(false);
    } catch (err) {
      setManualError(err.message || 'Could not add that product.');
    } finally {
      setManualBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} className="store-picker-modal" label="Pick a product from a store">
      <p className="eyebrow">Store picks</p>
      <h2>Pick the exact product.</h2>
      {stores.length === 0 ? (
        <>
          <p className="muted">
            Add a store in Settings first. Then pick its products here and link them to ingredients in this recipe.
          </p>
          <div className="modal-actions">
            <Link to="/settings" className="btn btn-primary" onClick={onClose}>
              Open Settings
            </Link>
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Close
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="store-picker-controls">
            <label className="field">
              <span className="field-label">Store</span>
              <select className="input select" value={storeId} onChange={(event) => setStoreId(event.target.value)}>
                {stores.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                    {item.zipCode ? ` · ${item.zipCode}` : ''}
                  </option>
                ))}
              </select>
            </label>
            <label className="field store-picker-search">
              <span className="field-label">Search products</span>
              <input
                className="input"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="e.g. milk, olive oil"
                maxLength={80}
                autoFocus
              />
            </label>
          </div>
          <p className="field-hint">
            Pick a product to add it as an ingredient in this recipe. Search a product name{live ? ' for live store prices,' : ','} or add a product and its price by hand below.
          </p>

          <div className="store-picker-results" aria-live="polite">
            {loading ? (
              <p className="side-empty">
                <LoaderCircle size={16} className="spin" aria-hidden="true" /> Looking up products…
              </p>
            ) : products.length === 0 ? (
              <p className="side-empty">
                {query.trim()
                  ? `No products found for “${query.trim()}”. Add it by hand below.`
                  : 'No products for this store yet. Search by name, or add one by hand below.'}
              </p>
            ) : (
              <ul>
                {products.map((product) => (
                  <li key={product.id}>
                    <div className="product-text">
                      <strong>{product.name}</strong>
                      <span>{[product.brand, product.size].filter(Boolean).join(' · ') || 'Store product'}</span>
                    </div>
                    <span className="product-price">{formatPrice(product.price) || 'No price'}</span>
                    <button type="button" className="btn btn-soft btn-sm" onClick={() => pick(product)}>
                      <Plus size={15} aria-hidden="true" /> Add
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          {error ? <p className="form-error" role="alert">{error}</p> : null}

          <div className="store-picker-manual">
            {manualOpen ? (
              <form className="settings-form" onSubmit={submitManual} noValidate>
                <p className="field-hint">
                  Add this product to {store?.name}. mise uses its price for the recipe and the shopping list.
                </p>
                <label className="field">
                  <span className="field-label">Product name</span>
                  <input
                    className="input"
                    value={manual.name}
                    onChange={(event) => setManual((prev) => ({ ...prev, name: event.target.value }))}
                    placeholder="e.g. Whole milk"
                    maxLength={140}
                  />
                </label>
                <div className="manual-row">
                  <label className="field">
                    <span className="field-label">Brand <em>optional</em></span>
                    <input
                      className="input"
                      value={manual.brand}
                      onChange={(event) => setManual((prev) => ({ ...prev, brand: event.target.value }))}
                      maxLength={60}
                    />
                  </label>
                  <label className="field">
                    <span className="field-label">Size <em>optional</em></span>
                    <input
                      className="input"
                      value={manual.size}
                      onChange={(event) => setManual((prev) => ({ ...prev, size: event.target.value }))}
                      placeholder="1 gal"
                      maxLength={40}
                    />
                  </label>
                  <label className="field">
                    <span className="field-label">Price</span>
                    <input
                      className="input"
                      inputMode="decimal"
                      value={manual.price}
                      onChange={(event) => setManual((prev) => ({ ...prev, price: event.target.value }))}
                      placeholder="3.99"
                    />
                  </label>
                </div>
                {manualError ? <p className="form-error" role="alert">{manualError}</p> : null}
                <div className="settings-actions">
                  <button type="submit" className="btn btn-primary btn-sm" disabled={manualBusy}>
                    {manualBusy ? 'Adding…' : 'Add product'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setManualOpen(false)}
                    disabled={manualBusy}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <button
                type="button"
                className="text-action"
                onClick={() => {
                  setManualOpen(true);
                  setManualError('');
                }}
              >
                <Plus size={14} aria-hidden="true" /> Add a product by hand
              </button>
            )}
          </div>

          <div className="modal-actions">
            <span className="store-picker-count">
              {picked.length ? (
                <>
                  <Check size={14} aria-hidden="true" /> {picked.length} added to this recipe
                </>
              ) : null}
            </span>
            <button type="button" className="btn btn-primary" onClick={onClose}>
              Done
            </button>
          </div>
        </>
      )}
    </Modal>
  );
}
