import { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Check, LoaderCircle, MapPin, Plus, Store, Trash2 } from 'lucide-react';
import { api } from '../api.js';

const ZIP_PATTERN = /^\d{5}(-\d{4})?$/;

export default function StoreSettingsCard() {
  const { data, refresh, notify } = useOutletContext();
  const settings = data.settings || {};
  const stores = settings.stores || [];
  const activeStoreId = settings.activeStoreId || '';
  const provider = data.storeProvider || { configured: false, name: 'Kroger' };
  const [zipDraft, setZipDraft] = useState(settings.zipCode || '');
  const [zipBusy, setZipBusy] = useState(false);
  const [zipError, setZipError] = useState('');
  const [finding, setFinding] = useState(false);
  const [found, setFound] = useState([]);
  const [findNote, setFindNote] = useState('');
  const [addingId, setAddingId] = useState('');
  const [nameDraft, setNameDraft] = useState('');
  const [nameBusy, setNameBusy] = useState(false);
  const [nameError, setNameError] = useState('');
  const [rowBusy, setRowBusy] = useState('');

  const validZip = (value) => ZIP_PATTERN.test(String(value || '').trim());

  const saveZip = async (event) => {
    event.preventDefault();
    if (zipBusy) return;
    const zip = zipDraft.trim();
    if (!validZip(zip)) {
      setZipError('Enter a 5-digit ZIP code, like 45140.');
      return;
    }
    setZipError('');
    setZipBusy(true);
    try {
      await api.updateSettings({ zipCode: zip.slice(0, 5) });
      await refresh();
      notify(`ZIP code ${zip.slice(0, 5)} saved.`);
    } catch (error) {
      setZipError(error.message || 'Could not save that ZIP code.');
    } finally {
      setZipBusy(false);
    }
  };

  const findStores = async () => {
    if (finding) return;
    const zip = zipDraft.trim() || settings.zipCode || '';
    if (!validZip(zip)) {
      setZipError('Enter a 5-digit ZIP code first.');
      return;
    }
    setZipError('');
    setFindNote('');
    setFound([]);
    setFinding(true);
    try {
      if (zip.slice(0, 5) !== settings.zipCode) {
        await api.updateSettings({ zipCode: zip.slice(0, 5) });
        await refresh();
      }
      const result = await api.searchStores(zip);
      setFound(result.stores || []);
      setFindNote(result.notice || '');
      if (!result.configured) notify(result.notice || 'Live store search is not set up on this server.', 'error');
    } catch (error) {
      setFindNote(error.message || 'Could not look up stores near that ZIP code.');
    } finally {
      setFinding(false);
    }
  };

  const addFound = async (location) => {
    if (addingId) return;
    setAddingId(location.locationId);
    try {
      await api.addStore({
        name: location.name,
        chain: location.chain,
        zipCode: location.zipCode || zipDraft.trim(),
        locationId: location.locationId,
        address: location.address
      });
      await refresh();
      setFound((items) => items.filter((item) => item.locationId !== location.locationId));
      notify(`${location.name} was added to your stores.`);
    } catch (error) {
      setFindNote(error.message || 'Could not add that store.');
    } finally {
      setAddingId('');
    }
  };

  const addManual = async (event) => {
    event.preventDefault();
    if (nameBusy) return;
    const name = nameDraft.trim();
    if (!name) {
      setNameError('Type the store name.');
      return;
    }
    const zip = zipDraft.trim() || settings.zipCode || '';
    if (!validZip(zip)) {
      setNameError('Enter your ZIP code above first.');
      return;
    }
    setNameError('');
    setNameBusy(true);
    try {
      await api.addStore({ name, zipCode: zip.slice(0, 5) });
      await refresh();
      setNameDraft('');
      notify(`${name} was added to your stores.`);
    } catch (error) {
      setNameError(error.message || 'Could not add that store.');
    } finally {
      setNameBusy(false);
    }
  };

  const selectStore = async (store) => {
    if (rowBusy || store.id === activeStoreId) return;
    setRowBusy(store.id);
    try {
      await api.updateSettings({ activeStoreId: store.id });
      await refresh();
      notify(`Prices will come from ${store.name}.`);
    } catch (error) {
      notify(error.message || 'Could not choose that store.', 'error');
    } finally {
      setRowBusy('');
    }
  };

  const removeStore = async (store) => {
    if (rowBusy) return;
    setRowBusy(store.id);
    try {
      await api.deleteStore(store.id);
      await refresh();
      notify(`${store.name} was removed from your stores.`);
    } catch (error) {
      notify(error.message || 'Could not remove that store.', 'error');
    } finally {
      setRowBusy('');
    }
  };

  return (
    <section className="settings-card store-card">
      <div className="settings-card-head">
        <span className="settings-icon"><Store size={19} aria-hidden="true" /></span>
        <div>
          <p className="eyebrow">Stores &amp; prices</p>
          <h2>Shop prices from your store.</h2>
        </div>
      </div>
      <p className="settings-note">
        Pick the stores you shop at and your ZIP code. mise shows prices from the store you pick for your shopping list. In the recipe editor you can pick a product from a store and link it to an ingredient.
      </p>

      <form className="settings-form" onSubmit={saveZip} noValidate>
        <label className="field">
          <span className="field-label">Your ZIP code</span>
          <div className="store-zip-row">
            <input
              className="input"
              value={zipDraft}
              onChange={(event) => setZipDraft(event.target.value)}
              inputMode="numeric"
              placeholder="e.g. 45140"
              maxLength={10}
              autoComplete="postal-code"
            />
            <button type="submit" className="btn btn-soft btn-sm" disabled={zipBusy}>
              {zipBusy ? 'Saving…' : 'Save ZIP'}
            </button>
            {provider.configured ? (
              <button type="button" className="btn btn-primary btn-sm" onClick={findStores} disabled={finding}>
                {finding ? (
                  <LoaderCircle size={15} className="spin" aria-hidden="true" />
                ) : (
                  <MapPin size={15} aria-hidden="true" />
                )}
                {finding ? 'Looking…' : 'Find stores'}
              </button>
            ) : null}
          </div>
        </label>
      </form>
      {zipError ? <p className="form-error" role="alert">{zipError}</p> : null}
      {findNote ? <p className="settings-note subtle" role="status">{findNote}</p> : null}

      {found.length > 0 ? (
        <ul className="store-found-list">
          {found.map((location) => (
            <li key={location.locationId}>
              <div>
                <strong>{location.name}</strong>
                <span>{[location.chain, location.address, location.zipCode].filter(Boolean).join(' · ')}</span>
              </div>
              <button
                type="button"
                className="btn btn-soft btn-sm"
                onClick={() => addFound(location)}
                disabled={Boolean(addingId)}
              >
                {addingId === location.locationId ? 'Adding…' : 'Add'}
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      <form className="store-manual-form" onSubmit={addManual} noValidate>
        <label className="field">
          <span className="field-label">Add a store by name</span>
          <div className="store-zip-row">
            <input
              className="input"
              value={nameDraft}
              onChange={(event) => setNameDraft(event.target.value)}
              placeholder="e.g. Trader Joe’s"
              maxLength={80}
            />
            <button type="submit" className="btn btn-soft btn-sm" disabled={nameBusy}>
              <Plus size={15} aria-hidden="true" />
              {nameBusy ? 'Adding…' : 'Add store'}
            </button>
          </div>
        </label>
      </form>
      {nameError ? <p className="form-error" role="alert">{nameError}</p> : null}

      {stores.length > 0 ? (
        <ul className="store-list">
          {stores.map((store) => {
            const active = store.id === activeStoreId;
            return (
              <li key={store.id} className={active ? 'is-active' : ''}>
                <button
                  type="button"
                  className="store-pick"
                  onClick={() => selectStore(store)}
                  aria-pressed={active}
                  disabled={rowBusy === store.id}
                >
                  <span className="store-pick-dot" aria-hidden="true">
                    {active ? <Check size={13} aria-hidden="true" /> : null}
                  </span>
                  <span className="store-pick-text">
                    <strong>{store.name}</strong>
                    <span>
                      {[
                        store.zipCode ? `ZIP ${store.zipCode}` : '',
                        store.address,
                        `${store.productCount || 0} ${(store.productCount || 0) === 1 ? 'product' : 'products'}`
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </span>
                  {active ? <em className="store-active-tag">Prices use this store</em> : null}
                </button>
                <button
                  type="button"
                  className="icon-btn subtle"
                  onClick={() => removeStore(store)}
                  disabled={Boolean(rowBusy)}
                  aria-label={`Remove ${store.name}`}
                >
                  <Trash2 size={16} />
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="side-empty">No stores yet. Add one above, then pick products in the recipe editor.</p>
      )}

      <p className="settings-note subtle">
        {provider.configured
          ? 'Kroger keys are set on this server. Press Find stores to pick a Kroger store near your ZIP. mise then reads live Kroger product prices when you search products or update your list.'
          : 'Price lookup uses the products you add to each store. To find Kroger stores and live prices near your ZIP, set KROGER_CLIENT_ID and KROGER_CLIENT_SECRET on the server.'}
      </p>
    </section>
  );
}
