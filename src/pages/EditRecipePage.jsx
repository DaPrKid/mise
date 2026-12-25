import { Link, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import { ChevronLeft, Utensils } from 'lucide-react';
import RecipeEditor from '../components/RecipeEditor.jsx';
import { api } from '../api.js';

export default function EditRecipePage() {
  const { id } = useParams();
  const { data, refresh, notify } = useOutletContext();
  const navigate = useNavigate();
  const recipe = data.recipes.find((item) => item.id === id);

  if (!recipe) {
    return (
      <div className="page">
        <div className="empty-state tall">
          <span className="empty-icon">
            <Utensils size={30} />
          </span>
          <p className="eyebrow">Recipe not found</p>
          <h1>There is nothing to edit here.</h1>
          <p>This recipe may have been removed from your kitchen.</p>
          <Link to="/recipes" className="btn btn-primary">Back to my recipes</Link>
        </div>
      </div>
    );
  }

  const handleSave = async (payload) => {
    await api.updateRecipe(recipe.id, payload);
    await refresh();
    notify('Your recipe was updated.');
    navigate(`/recipes/${recipe.id}`);
  };

  return (
    <div className="page editor-page">
      <div className="detail-topbar">
        <Link to={`/recipes/${recipe.id}`} className="back-link">
          <ChevronLeft size={17} aria-hidden="true" />
          Back to recipe
        </Link>
      </div>
      <RecipeEditor
        initial={recipe}
        mode="edit"
        submitLabel="Save changes"
        settings={data.settings}
        onSave={handleSave}
        onCancel={() => navigate(`/recipes/${recipe.id}`)}
      />
    </div>
  );
}
