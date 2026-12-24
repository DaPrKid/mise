export const AISLES = [
  { key: 'produce', label: 'Produce', color: '#5f8f4a' },
  { key: 'meat', label: 'Meat & seafood', color: '#b65442' },
  { key: 'dairy', label: 'Dairy & eggs', color: '#c79a35' },
  { key: 'bakery', label: 'Bakery & bread', color: '#a97943' },
  { key: 'pantry', label: 'Pantry & dry goods', color: '#8b6b47' },
  { key: 'frozen', label: 'Frozen', color: '#4f8b9a' },
  { key: 'drinks', label: 'Drinks', color: '#6f7f5a' },
  { key: 'other', label: 'Other', color: '#8a857c' }
];

// The order matters: dry goods and spices are checked before fresh produce where words overlap.
const RULES = [
  ['pantry', /\b(red pepper flakes?|chili flakes?|crushed red pepper|black pepper|white pepper|peppercorns?|paprika|smoked paprika|cumin|salt|kosher salt|sea salt|oregano|thyme leaves|dried herbs?|bay leaves?|cinnamon|cardamom|nutmeg|vanilla extract|baking powder|baking soda|active dry yeast|cornstarch|cocoa)\b/],
  ['pantry', /\b(olive oil|sesame oil|neutral oil|vegetable oil|canola oil|oil|cooking spray|vinegar|rice vinegar|balsamic|soy sauce|tamari|fish sauce|hot sauce|sriracha|ketchup|mustard|mayonnaise|honey|maple syrup|molasses|jam|apricot jam|peanut butter|tahini|miso paste|miso|coconut milk|crushed tomatoes?|diced tomatoes?|tomato paste|tomato sauce|marinara|passata|stock|broth|canned|chickpeas?|beans?|lentils?|black beans|kidney beans|edamame|flour|all-purpose flour|granulated sugar|brown sugar|turbinado sugar|powdered sugar|rice|quinoa|oats|rolled oats|couscous|pasta|spaghetti|rigatoni|penne|noodles?|ramen|lentil|sesame seeds?|chia seeds?|sunflower seeds?|pepitas?|pistachios?|almonds?|walnuts?|peanuts?|roasted peanuts?|cashews?|breadcrumbs?|panko|cream of|tahini|peanut butter)\b/],
  ['dairy', /\b(milk|buttermilk|heavy cream|whipping cream|sour cream|cream|butter|unsalted butter|cheese|parmesan|cheddar|mozzarella|feta|ricotta|mascarpone|cream cheese|yogurt|greek yogurt|eggs?|egg whites?)\b/],
  ['meat', /\b(chicken|chicken breasts?|chicken thighs?|turkey|beef|steak|ground beef|mince|pork|bacon|sausage|italian sausage|ham|prosciutto|salami|lamb|veal|salmon|fish|white fish|cod|tilapia|tuna|shrimp|prawns|scallops|mussels|clams|crab|lobster)\b/],
  ['bakery', /\b(bread|sourdough|baguette|flatbreads?|pita|tortillas?|rolls?|buns?|bagels?|croissants?|pastry|puff pastry|pie crust|toast)\b/],
  ['frozen', /\b(frozen|ice cream|frozen peas|frozen berries|puff pastry)\b/],
  ['drinks', /\b(orange juice|apple juice|coffee|tea bags?|tea|wine|beer|cider|soda|sparkling water|mineral water|tonic)\b/],
  ['produce', /\b(lemons?|lemon juice|lemon zest|limes?|lime juice|oranges?|onions?|red onion|yellow onion|shallots?|garlic|cloves?|ginger|tomatoes?|cherry tomatoes?|bell peppers?|red bell pepper|green bell pepper|peppers?|spinach|baby spinach|kale|baby kale|lettuce|romaine|cabbage|red cabbage|green cabbage|carrots?|celery|broccoli|cauliflower|zucchini|cucumber|avocado|potatoes?|sweet potato|sweet potatoes|mushrooms?|fennel|bulb|shallot|corn|eggplant|asparagus|green beans?|snap peas?|snow peas?|scallions?|green onions?|herbs?|parsley|cilantro|basil|mint|dill|rosemary|sage|thyme|berries|blueberries|strawberries|raspberries|blackberries|apples?|bananas?|peaches?|pears?|mango|pineapple|watermelon|melon|grapes?|fruits?)\b/],
  ['pantry', /\b(pepper|peppers)\b/]
];

export function aisleFor(name) {
  const text = String(name || '').toLowerCase();
  for (const [key, pattern] of RULES) {
    if (pattern.test(text)) return key;
  }
  return 'other';
}

export function aisleMeta(key) {
  return AISLES.find((aisle) => aisle.key === key) || AISLES[AISLES.length - 1];
}

export function groupByAisle(items) {
  const buckets = new Map();
  for (const item of items) {
    const key = aisleFor(item.name);
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(item);
  }
  return AISLES.filter((aisle) => buckets.has(aisle.key)).map((aisle) => ({
    ...aisle,
    items: buckets.get(aisle.key)
  }));
}
