import { useState } from 'react';
import { Link, useNavigate, useOutletContext } from 'react-router-dom';
import { BookMarked, Plus } from 'lucide-react';
import CookbookCard from '../components/CookbookCard.jsx';
import CookbookModal from '../components/CookbookModal.jsx';
import { api } from '../api.js';

export default function CookbooksPage() {
  const { data, refresh, notify } = useOutletContext();
  const navigate = useNavigate();
  const [modalOpen, setModalOpen] = useState(false);

  const handleCreate = async (payload) => {
    const { cookbook } = await api.createCookbook(payload);
    await refresh();
    notify(`“${cookbook.title}” is on your shelf.`);
    setModalOpen(false);
    navigate(`/cookbooks/${cookbook.id}`);
  };

  return (
    <div className="page cookbooks-page">
      <header className="page-heading">
        <div>
          <p className="eyebrow">Your shelf</p>
          <h1>Cookbooks</h1>
          <p className="lede">
            Little collections for the way you cook. Sort recipes into shelves for weeknights, weekends, or whatever comes next.
          </p>
        </div>
        <button type="button" className="btn btn-primary btn-lg" onClick={() => setModalOpen(true)}>
          <Plus size={18} aria-hidden="true" />
          New cookbook
        </button>
      </header>

      {data.cookbooks.length > 0 ? (
        <>
          <div className="results-bar">
            <p>
              <strong>{data.cookbooks.length}</strong> {data.cookbooks.length === 1 ? 'cookbook' : 'cookbooks'} on your shelf
            </p>
          </div>
          <div className="cookbook-grid">
            {data.cookbooks.map((cookbook) => (
              <CookbookCard key={cookbook.id} cookbook={cookbook} recipes={data.recipes} />
            ))}
            <button type="button" className="cookbook-add-card" onClick={() => setModalOpen(true)}>
              <span className="cookbook-add-icon">
                <Plus size={26} />
              </span>
              <strong>Start another cookbook</strong>
              <span>A new shelf for a new mood.</span>
            </button>
          </div>
        </>
      ) : (
        <div className="empty-state">
          <span className="empty-icon">
            <BookMarked size={30} />
          </span>
          <p className="eyebrow">A blank shelf</p>
          <h2>Make your first cookbook.</h2>
          <p>Give it a name and a cover colour, then start filling it with recipes you love.</p>
          <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
            <Plus size={16} aria-hidden="true" />
            New cookbook
          </button>
        </div>
      )}

      <section className="shelf-tip">
        <div>
          <p className="eyebrow">Good to know</p>
          <h3>One recipe can live on more than one shelf.</h3>
        </div>
        <p>
          Add a recipe to several cookbooks from its page, or pick cookbooks when you import or discover something new.
          Removing it from a cookbook never deletes the recipe itself.
        </p>
        <Link to="/recipes" className="text-link">Browse my recipes</Link>
      </section>

      <CookbookModal open={modalOpen} onClose={() => setModalOpen(false)} onSave={handleCreate} />
    </div>
  );
}
