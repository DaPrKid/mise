import { useEffect, useState } from 'react';
import { Link, useNavigate, useOutletContext } from 'react-router-dom';
import { BookMarked, BookOpen, ChevronDown, Download, Globe, LoaderCircle, Plus, Users } from 'lucide-react';
import CookbookCard, { CookbookCover } from '../components/CookbookCard.jsx';
import CookbookModal from '../components/CookbookModal.jsx';
import { api } from '../api.js';

export default function CookbooksPage() {
  const { data, refresh, notify } = useOutletContext();
  const navigate = useNavigate();
  const [modalOpen, setModalOpen] = useState(false);
  const [community, setCommunity] = useState({ loading: true, error: '', cookbooks: [] });
  const [published, setPublished] = useState({ loading: true, error: '', cookbooks: [] });
  const [showAllPublished, setShowAllPublished] = useState(false);
  const [addingId, setAddingId] = useState('');

  useEffect(() => {
    let active = true;
    api
      .communityCookbooks()
      .then((response) => {
        if (active) setCommunity({ loading: false, error: '', cookbooks: response.cookbooks || [] });
      })
      .catch((error) => {
        if (active) {
          setCommunity({
            loading: false,
            error: error.message || 'Could not load cookbooks from other people just now.',
            cookbooks: []
          });
        }
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    api
      .publishedCookbooks()
      .then((response) => {
        if (active) setPublished({ loading: false, error: '', cookbooks: response.cookbooks || [] });
      })
      .catch((error) => {
        if (active) {
          setPublished({
            loading: false,
            error: error.message || 'Could not load published cookbooks just now.',
            cookbooks: []
          });
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const handleCreate = async (payload) => {
    const { cookbook } = await api.createCookbook(payload);
    await refresh();
    notify(`“${cookbook.title}” is on your shelf.`);
    setModalOpen(false);
    navigate(`/cookbooks/${cookbook.id}`);
  };

  const ownCopyFor = (item) =>
    data.cookbooks.find(
      (cookbook) =>
        cookbook.copiedFrom &&
        cookbook.copiedFrom.cookbookId === item.id &&
        cookbook.copiedFrom.ownerName === item.ownerName
    );

  const handleAddCommunity = async (item) => {
    if (addingId) return;
    setAddingId(item.id);
    try {
      const { cookbook } = await api.addCommunityCookbook(item.id);
      await refresh();
      notify(`“${item.title}” from ${item.ownerName} is now on your shelf. Save any recipe you like from it.`);
      navigate(`/cookbooks/${cookbook.id}`);
    } catch (error) {
      notify(error.message || 'Could not add that cookbook to your shelf.', 'error');
      setAddingId('');
    }
  };

  return (
    <div className="page cookbooks-page">
      <header className="page-heading">
        <div>
          <p className="eyebrow">Your shelf</p>
          <h1>Cookbooks</h1>
          <p className="lede">
            Little collections for the way you cook. Sort recipes into shelves, or look through published cookbooks from cooks and bakers around the world.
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

      <section className="community-shelf published-shelf" aria-label="Published cookbooks from cooks and bakers around the world">
        <div className="community-shelf-head">
          <p className="eyebrow">Published cookbooks</p>
          <h2>Cookbooks from cooks and bakers around the world.</h2>
          <p className="community-shelf-note">
            Recipe collections published on cooks' own sites and on BBC Food. Pick a cuisine or a kind of food, like Mexican, Chinese, Korean, Indian, Italian, Greek, BBQ or baking. Open one to look at its recipes. Save any recipe you like to your kitchen.
          </p>
        </div>
        {published.loading ? (
          <p className="side-empty community-shelf-note">
            <LoaderCircle size={15} className="spin" aria-hidden="true" /> Looking through published cookbooks…
          </p>
        ) : published.error ? (
          <p className="mini-empty">{published.error}</p>
        ) : published.cookbooks.length === 0 ? (
          <p className="mini-empty">No published cookbooks are ready right now. Try again later.</p>
        ) : (
          <>
            <div className="cookbook-grid community-grid">
              {(showAllPublished ? published.cookbooks : published.cookbooks.slice(0, 8)).map((item) => (
                <Link
                  key={item.id}
                  to={`/cookbooks/published/${item.id}`}
                  className="community-cookbook-card published-cookbook-card"
                >
                  <div className="published-cover" style={{ '--cb-accent': item.accent || '#c65f3c' }}>
                    <span className="published-cover-source">{item.sourceName}</span>
                    <strong>{item.author}</strong>
                  </div>
                  <div className="cookbook-card-info">
                    <span className="community-owner">
                      <Globe size={13} aria-hidden="true" />
                      {item.sourceName}
                    </span>
                    <h3>{item.title}</h3>
                    <p>{item.description}</p>
                  </div>
                  <span className="btn btn-soft btn-sm published-open">
                    <BookOpen size={15} aria-hidden="true" />
                    Open cookbook
                  </span>
                </Link>
              ))}
            </div>
            {published.cookbooks.length > 8 ? (
              <button
                type="button"
                className="btn btn-soft published-more"
                onClick={() => setShowAllPublished((value) => !value)}
              >
                <ChevronDown size={16} aria-hidden="true" className={showAllPublished ? 'flip' : ''} />
                {showAllPublished ? 'Show fewer cookbooks' : `Show all ${published.cookbooks.length} cookbooks`}
              </button>
            ) : null}
          </>
        )}
      </section>

      <section className="community-shelf" aria-label="Cookbooks from other cooks">
        <div className="community-shelf-head">
          <p className="eyebrow">From other cooks</p>
          <h2>Cookbooks people have made.</h2>
          <p className="community-shelf-note">
            Add one to your shelf and browse it like your own. When you find a recipe you like, save it to your kitchen to keep it, cook it and plan it.
          </p>
        </div>
        {community.loading ? (
          <p className="side-empty community-shelf-note">
            <LoaderCircle size={15} className="spin" aria-hidden="true" /> Looking for cookbooks from other people…
          </p>
        ) : community.error ? (
          <p className="mini-empty">{community.error}</p>
        ) : community.cookbooks.length === 0 ? (
          <p className="mini-empty">
            No cookbooks from other people yet. When someone shares a recipe in a cookbook, that cookbook shows here.
          </p>
        ) : (
          <div className="cookbook-grid community-grid">
            {community.cookbooks.map((item) => {
              const ownCopy = ownCopyFor(item);
              const busy = addingId === item.id;
              return (
                <article key={item.id} className="community-cookbook-card">
                  <CookbookCover cookbook={item} recipes={data.recipes} />
                  <div className="cookbook-card-info">
                    <span className="community-owner">
                      <Users size={13} aria-hidden="true" />
                      {item.ownerName}
                    </span>
                    <h3>{item.title}</h3>
                    <p>{item.description}</p>
                  </div>
                  {ownCopy ? (
                    <Link to={`/cookbooks/${ownCopy.id}`} className="btn btn-soft btn-sm">
                      <BookMarked size={15} aria-hidden="true" />
                      Open your copy
                    </Link>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => handleAddCommunity(item)}
                      disabled={Boolean(addingId)}
                    >
                      {busy ? (
                        <LoaderCircle size={15} className="spin" aria-hidden="true" />
                      ) : (
                        <Download size={15} aria-hidden="true" />
                      )}
                      {busy ? 'Adding…' : 'Add to my shelf'}
                    </button>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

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
