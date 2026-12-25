// Simple recipes added to fill thin food types: salads and bread.
// Each entry uses the same shape as the definitions in server/simpleCookbook.js.

const thinSaladsBread = [
  /* -------------------------------- Salads -------------------------------- */
  {
    slug: 'simple-caesar-salad',
    title: 'Simple Caesar Salad',
    type: 'Salads',
    category: 'salad',
    description: 'Crunchy romaine with a quick lemony parmesan dressing and toasted croutons.',
    prepTime: 15,
    cookTime: 8,
    baseServings: 4,
    prices: [1.6, 0.4, 1.0, 0.2, 0.08, 0.25, 0.3, 0, 0.02],
    ingredients: [
      [2, 'heads', 'romaine lettuce', 'chopped'],
      [2, 'cups', 'bread', 'cut into cubes'],
      [0.5, 'cup', 'parmesan cheese', 'finely grated'],
      [1, 'clove', 'garlic', 'crushed'],
      [2, 'tbsp', 'lemon juice'],
      [0.3, 'cup', 'mayonnaise'],
      [3, 'tbsp', 'olive oil'],
      [null, '', 'salt', 'a pinch'],
      [null, '', 'black pepper', 'a pinch']
    ],
    steps: [
      'Heat the oven to 200°C. Toss the bread cubes with 1 tbsp of the olive oil, salt and pepper. Bake for 6 to 8 minutes, until golden and crisp.',
      'Whisk the mayonnaise, lemon juice, garlic and half of the parmesan in a small bowl. Add 1 tbsp of water if the dressing is thick.',
      'Put the romaine in a large bowl. Add the dressing and toss until the leaves are well coated.',
      'Add the croutons and the rest of the parmesan. Toss once more and serve at once.'
    ],
    equipment: ['Baking tray', 'Large bowl', 'Small bowl', 'Whisk'],
    tags: ['quick', 'vegetarian', 'fresh']
  },
  {
    slug: 'simple-cucumber-tomato-salad',
    title: 'Cucumber and Tomato Salad',
    type: 'Salads',
    category: 'salad',
    description: 'Cool cucumber and ripe tomatoes with red onion, herbs and a light lemon dressing.',
    prepTime: 10,
    cookTime: 0,
    baseServings: 4,
    prices: [0.8, 1.4, 0.25, 0.15, 0.1, 0.05, 0, 0.02],
    ingredients: [
      [1, '', 'cucumber', 'sliced'],
      [4, '', 'tomatoes', 'cut into wedges'],
      [0.5, '', 'red onion', 'very thinly sliced'],
      [2, 'tbsp', 'olive oil'],
      [1, 'tbsp', 'lemon juice'],
      [2, 'tbsp', 'fresh parsley', 'chopped'],
      [null, '', 'salt', 'to taste'],
      [null, '', 'black pepper', 'a pinch']
    ],
    steps: [
      'Put the cucumber, tomatoes and red onion in a large bowl.',
      'Whisk the olive oil, lemon juice, salt and pepper in a small bowl.',
      'Pour the dressing over the vegetables and toss gently.',
      'Add the parsley, toss again and serve straight away.'
    ],
    equipment: ['Large bowl', 'Small bowl'],
    tags: ['quick', 'vegetarian', 'fresh', 'budget']
  },

  /* --------------------------------- Bread -------------------------------- */
  {
    slug: 'simple-soda-bread',
    title: 'Simple Soda Bread',
    type: 'Bread',
    category: 'bread',
    description: 'A crusty brown loaf made with buttermilk and baking soda. No yeast and no kneading.',
    prepTime: 10,
    cookTime: 40,
    baseServings: 8,
    prices: [0.35, 0.55, 0.3, 0.04, 0.04, 0.1],
    ingredients: [
      [2, 'cups', 'whole wheat flour'],
      [2, 'cups', 'plain flour', 'plus extra for dusting'],
      [1.5, 'cups', 'buttermilk'],
      [1, 'tsp', 'baking soda'],
      [1, 'tsp', 'salt'],
      [1, 'tbsp', 'rolled oats', 'for the top']
    ],
    steps: [
      'Heat the oven to 200°C. Mix the whole wheat flour, plain flour, baking soda and salt in a large bowl.',
      'Add the buttermilk and stir with a wooden spoon until a soft dough forms.',
      'Turn the dough onto a floured surface. Shape it into a round loaf and put it on a baking tray.',
      'Cut a cross in the top with a knife. Sprinkle the oats over the top.',
      'Bake for 35 to 40 minutes, until the loaf is golden and sounds hollow when tapped on the base. Cool on a rack for 10 minutes before slicing.'
    ],
    equipment: ['Large bowl', 'Baking tray', 'Wooden spoon', 'Knife'],
    tags: ['vegetarian', 'budget', 'baking']
  },
  {
    slug: 'simple-cornbread',
    title: 'Simple Cornbread',
    type: 'Bread',
    category: 'bread',
    description: 'Golden cornbread with a soft crumb and a little sweetness. Ready in 30 minutes.',
    prepTime: 10,
    cookTime: 20,
    baseServings: 8,
    prices: [0.6, 0.3, 0.3, 0.25, 0.08, 0.55, 0.2, 0.15],
    ingredients: [
      [1, 'cup', 'cornmeal'],
      [1, 'cup', 'plain flour'],
      [2, 'tbsp', 'granulated sugar'],
      [1, 'tbsp', 'baking powder'],
      [0.5, 'tsp', 'salt'],
      [1, 'cup', 'buttermilk'],
      [1, '', 'egg'],
      [4, 'tbsp', 'butter', 'melted']
    ],
    steps: [
      'Heat the oven to 200°C. Grease a square baking tin with a little butter.',
      'Mix the cornmeal, flour, sugar, baking powder and salt in a large bowl.',
      'Whisk the buttermilk, egg and melted butter in another bowl.',
      'Pour the wet mix into the dry mix and stir until just combined. Do not overmix.',
      'Spread the batter in the tin and bake for 18 to 20 minutes, until golden and firm in the middle. Cool for 5 minutes, then cut into squares.'
    ],
    equipment: ['Square baking tin', 'Two mixing bowls', 'Whisk'],
    tags: ['vegetarian', 'budget', 'baking', 'family']
  }
];

export default thinSaladsBread;
