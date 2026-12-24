import { useEffect, useState } from 'react';
import Modal from './Modal.jsx';

const ACCENTS = ['#c65f3c', '#d29a2e', '#6d8a5c', '#3f6b78', '#8a5a7a', '#3d4b7a', '#8a6a4b', '#b0473d'];

export default function CookbookModal({ open, onClose, initial = null, onSave }) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [accent, setAccent] = useState(ACCENTS[0]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTitle(initial?.title || '');
    setDescription(initial?.description || '');
    setAccent(initial?.accent || ACCENTS[0]);
    setError('');
    setSaving(false);
  }, [open, initial]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!title.trim()) {
      setError('Give your cookbook a name.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onSave({
        title: title.trim(),
        description: description.trim(),
        accent,
        ...(initial?.recipeIds ? { recipeIds: initial.recipeIds } : {})
      });
    } catch (err) {
      setError(err.message || 'Could not save the cookbook. Please try again.');
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} className="cookbook-modal" label={initial ? 'Edit cookbook' : 'New cookbook'}>
      <div className="modal-head">
        <p className="eyebrow">{initial ? 'Edit cookbook' : 'New cookbook'}</p>
        <h2>{initial ? 'Make this shelf yours.' : 'Start a new collection.'}</h2>
        <p>Group recipes by weeknight dinners, dinner parties, or whatever you feel like cooking.</p>
      </div>
      <form onSubmit={handleSubmit} className="modal-form">
        <label className="field">
          <span className="field-label">Cookbook name</span>
          <input
            className="input"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="e.g. Sunday Suppers"
            maxLength={80}
            autoFocus
          />
        </label>
        <label className="field">
          <span className="field-label">Short description</span>
          <textarea
            className="input textarea"
            rows={3}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="What belongs on this shelf?"
            maxLength={400}
          />
        </label>
        <div className="field">
          <span className="field-label">Cover colour</span>
          <div className="accent-row" role="radiogroup" aria-label="Cover colour">
            {ACCENTS.map((color) => (
              <button
                key={color}
                type="button"
                role="radio"
                aria-checked={accent === color}
                aria-label={`Cover colour ${color}`}
                className={`accent-swatch ${accent === color ? 'is-active' : ''}`}
                style={{ '--swatch': color }}
                onClick={() => setAccent(color)}
              >
                <span />
              </button>
            ))}
          </div>
        </div>
        {error ? <p className="form-error" role="alert">{error}</p> : null}
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving…' : initial ? 'Save changes' : 'Create cookbook'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
