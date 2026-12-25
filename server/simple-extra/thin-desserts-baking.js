// Simple desserts and baking added to fill the thinnest food types in Simple Recipes.
// Each entry uses the same shape as the definitions in server/simpleCookbook.js.

const thinDessertsBaking = [
  /* ------------------------------- Desserts ------------------------------- */
  {
    slug: 'baked-cinnamon-apples',
    title: 'Baked Cinnamon Apples',
    type: 'Desserts',
    category: 'dessert',
    description: 'Soft baked apples with cinnamon and a light oat topping. Ready in 35 minutes.',
    prepTime: 10,
    cookTime: 25,
    baseServings: 4,
    prices: [1.6, 0.15, 0.3, 0.3, 0.1, 0.65, 0.05, 0],
    ingredients: [
      [4, '', 'apples', 'cored and halved'],
      [2, 'tbsp', 'butter', 'melted'],
      [2, 'tbsp', 'brown sugar'],
      [0.5, 'cup', 'rolled oats'],
      [1, 'tsp', 'ground cinnamon'],
      [2, 'tbsp', 'chopped walnuts', 'optional'],
      [null, '', 'salt', 'a pinch'],
      [null, '', 'vanilla ice cream', 'to serve, optional']
    ],
    steps: [
      'Heat the oven to 190°C. Put the apple halves cut side up in a small baking dish.',
      'Mix the melted butter, brown sugar, oats, cinnamon and salt in a bowl.',
      'Spoon the oat mix over the apples and sprinkle the walnuts on top.',
      'Bake for 22 to 25 minutes, until the apples are soft and the topping is golden.',
      'Serve warm, with a scoop of vanilla ice cream if you like.'
    ],
    equipment: ['Small baking dish', 'Mixing bowl', 'Spoon'],
    tags: ['vegetarian', 'baking', 'comfort']
  },
  {
    slug: 'easy-rice-pudding',
    title: 'Easy Rice Pudding',
    type: 'Desserts',
    category: 'dessert',
    description: 'Creamy stovetop rice pudding with milk, sugar and cinnamon. A cozy bowl in 35 minutes.',
    prepTime: 5,
    cookTime: 30,
    baseServings: 4,
    prices: [0.45, 1.1, 0.4, 0.25, 0.05, 0.05, 0],
    ingredients: [
      [0.5, 'cup', 'white rice'],
      [3, 'cups', 'milk'],
      [0.33, 'cup', 'sugar'],
      [1, 'tbsp', 'butter'],
      [1, 'tsp', 'vanilla extract'],
      [0.5, 'tsp', 'ground cinnamon', 'plus extra to serve'],
      [null, '', 'salt', 'a pinch']
    ],
    steps: [
      'Rinse the rice in cold water and drain it well.',
      'Put the rice, milk, sugar, butter and salt in a medium pot. Heat over medium heat until it just starts to bubble.',
      'Turn the heat to low. Simmer for 25 to 30 minutes, stirring often so the rice does not stick.',
      'Stir in the vanilla and cinnamon. Cook for 1 to 2 minutes more, until thick and creamy.',
      'Spoon into bowls and dust with a little extra cinnamon. Serve warm.'
    ],
    equipment: ['Medium pot', 'Wooden spoon', 'Measuring cup'],
    tags: ['vegetarian', 'comfort', 'budget']
  },

  /* -------------------------------- Baking -------------------------------- */
  {
    slug: 'easy-blueberry-muffins',
    title: 'Easy Blueberry Muffins',
    type: 'Baking',
    category: 'baking',
    description: 'Soft blueberry muffins with a golden top. One bowl and 12 muffins in 35 minutes.',
    prepTime: 10,
    cookTime: 20,
    baseServings: 12,
    prices: [1.0, 0.65, 0.4, 0.08, 0.15, 0.3, 0.2, 2.2, 0.25],
    ingredients: [
      [1.5, 'cups', 'plain flour'],
      [0.5, 'cup', 'sugar'],
      [2, 'tsp', 'baking powder'],
      [0.5, 'tsp', 'salt'],
      [1, '', 'egg'],
      [0.5, 'cup', 'milk'],
      [0.33, 'cup', 'butter', 'melted'],
      [1, 'cup', 'blueberries', 'fresh or frozen'],
      [1, 'tsp', 'sugar', 'for the tops']
    ],
    steps: [
      'Heat the oven to 190°C. Line a 12-hole muffin tin with paper cases.',
      'Whisk the flour, sugar, baking powder and salt in a large bowl.',
      'In a second bowl, beat the egg, milk and melted butter. Add this to the dry mix and stir until just combined.',
      'Fold in the blueberries. Spoon the mix into the cases and sprinkle the extra sugar on top.',
      'Bake for 18 to 20 minutes, until golden and a skewer comes out clean. Cool for 5 minutes before serving.'
    ],
    equipment: ['Muffin tin', 'Paper cases', 'Two mixing bowls', 'Whisk'],
    tags: ['vegetarian', 'baking', 'family']
  },
  {
    slug: 'simple-apple-crumble',
    title: 'Simple Apple Crumble',
    type: 'Baking',
    category: 'baking',
    description: 'Soft apples under a buttery oat crumble. Baked in one dish and ready in 50 minutes.',
    prepTime: 15,
    cookTime: 35,
    baseServings: 6,
    prices: [1.6, 0.3, 0.4, 0.6, 0.25, 0.1, 0.0, 0.0],
    ingredients: [
      [5, '', 'apples', 'peeled and sliced'],
      [3, 'tbsp', 'sugar'],
      [1, 'tsp', 'ground cinnamon'],
      [1, 'cup', 'plain flour'],
      [0.5, 'cup', 'rolled oats'],
      [0.5, 'cup', 'butter', 'cold, cut into small pieces'],
      [0.33, 'cup', 'brown sugar'],
      [null, '', 'salt', 'a pinch']
    ],
    steps: [
      'Heat the oven to 190°C. Put the apple slices in a baking dish with the sugar and cinnamon, and toss to coat.',
      'Put the flour, oats, brown sugar and salt in a bowl. Add the cold butter and rub it in with your fingers until the mix looks like rough crumbs.',
      'Scatter the crumble mix over the apples in an even layer.',
      'Bake for 30 to 35 minutes, until the top is golden and the apples are soft.',
      'Rest for 5 minutes, then serve warm with cream or ice cream.'
    ],
    equipment: ['Baking dish', 'Mixing bowl', 'Knife'],
    tags: ['vegetarian', 'baking', 'family']
  }
];

export default thinDessertsBaking;
