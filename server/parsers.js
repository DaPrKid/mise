const UNICODE_FRACTIONS = {
  '¼': 0.25,
  '½': 0.5,
  '¾': 0.75,
  '⅓': 1 / 3,
  '⅔': 2 / 3,
  '⅛': 0.125,
  '⅜': 0.375,
  '⅝': 0.625,
  '⅞': 0.875
};

const UNIT_GROUPS = {
  tbsp: ['tablespoons', 'tablespoon', 'tbsps', 'tbsp', 'tbs'],
  tsp: ['teaspoons', 'teaspoon', 'tsps', 'tsp'],
  cup: ['cups', 'cup'],
  g: ['grams', 'gram', 'g'],
  kg: ['kilograms', 'kilogram', 'kgs', 'kg'],
  ml: ['milliliters', 'milliliter', 'millilitres', 'millilitre', 'mls', 'ml'],
  l: ['liters', 'liter', 'litres', 'litre', 'l'],
  oz: ['ounces', 'ounce', 'oz'],
  lb: ['pounds', 'pound', 'lbs', 'lb'],
  clove: ['cloves', 'clove'],
  can: ['cans', 'can', 'tins', 'tin'],
  slice: ['slices', 'slice'],
  sheet: ['sheets', 'sheet'],
  bulb: ['bulbs', 'bulb'],
  bunch: ['bunches', 'bunch'],
  sprig: ['sprigs', 'sprig'],
  pinch: ['pinches', 'pinch'],
  dash: ['dashes', 'dash'],
  packet: ['packets', 'packet', 'packages', 'package', 'pkgs', 'pkg'],
  stick: ['sticks', 'stick'],
  piece: ['pieces', 'piece'],
  fillet: ['fillets', 'fillet', 'filets', 'filet'],
  jar: ['jars', 'jar'],
  handful: ['handfuls', 'handful']
};

const UNIT_ALIAS_TO_CANONICAL = new Map();
for (const [canonical, aliases] of Object.entries(UNIT_GROUPS)) {
  for (const alias of aliases) UNIT_ALIAS_TO_CANONICAL.set(alias.toLowerCase(), canonical);
}
const UNIT_ALIASES_SORTED = [...UNIT_ALIAS_TO_CANONICAL.keys()].sort((a, b) => b.length - a.length);
const UNIT_REGEX = new RegExp(
  `^(${UNIT_ALIASES_SORTED.map((u) => u.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})\\.?(?=\\s|$)`,
  'i'
);

export function decodeHtml(value = '') {
  return String(value)
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCharCode(parseInt(code, 16)));
}

function stripHtml(value = '') {
  return decodeHtml(String(value).replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' '))
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim();
}

export function parseLeadingAmount(input) {
  let s = String(input || '').trim();
  let amount = null;

  let m = s.match(/^(\d+)?\s*([¼½¾⅓⅔⅛⅜⅝⅞])/);
  if (m) {
    const whole = m[1] ? Number(m[1]) : 0;
    amount = whole + UNICODE_FRACTIONS[m[2]];
    s = s.slice(m[0].length).replace(/^[\s-]+/, '');
    return { amount, rest: s };
  }

  m = s.match(/^(\d+)\s+(\d+)\s*\/\s*(\d+)/);
  if (m && Number(m[3]) > 0) {
    amount = Number(m[1]) + Number(m[2]) / Number(m[3]);
    s = s.slice(m[0].length).replace(/^[\s-]+/, '');
    return { amount, rest: s };
  }

  m = s.match(/^(\d+)\s*\/\s*(\d+)/);
  if (m && Number(m[2]) > 0) {
    amount = Number(m[1]) / Number(m[2]);
    s = s.slice(m[0].length).replace(/^[\s-]+/, '');
    return { amount, rest: s };
  }

  m = s.match(/^(\d+(?:\.\d+)?)\s*(?:-|–|—|to)\s*(\d+(?:\.\d+)?)/i);
  if (m) {
    amount = (Number(m[1]) + Number(m[2])) / 2;
    s = s.slice(m[0].length).replace(/^[\s-]+/, '');
    return { amount, rest: s };
  }

  m = s.match(/^(\d+(?:\.\d+)?)/);
  if (m) {
    amount = Number(m[1]);
    s = s.slice(m[0].length).replace(/^[\s-]+/, '');
    return { amount, rest: s };
  }

  m = s.match(/^(a|an)\s+(?=(?:pinch|dash|handful|splash|small|large|medium)\b)/i);
  if (m) {
    return { amount: 1, rest: s.slice(m[0].length) };
  }

  return { amount: null, rest: s };
}

export function canonicalUnit(unit = '') {
  const cleaned = String(unit).trim().toLowerCase().replace(/\.$/, '');
  return UNIT_ALIAS_TO_CANONICAL.get(cleaned) || cleaned;
}

// Units that measure the same thing and can be added together after conversion.
const UNIT_SCALES = {
  tsp: { family: 'volume', factor: 1 },
  tbsp: { family: 'volume', factor: 3 },
  cup: { family: 'volume', factor: 48 },
  ml: { family: 'volume', factor: 0.202884 },
  l: { family: 'volume', factor: 202.884 },
  g: { family: 'weight', factor: 1 },
  kg: { family: 'weight', factor: 1000 },
  oz: { family: 'weight', factor: 28.3495 },
  lb: { family: 'weight', factor: 453.592 }
};

export function unitScale(unit = '') {
  return UNIT_SCALES[canonicalUnit(unit)] || null;
}

// Converts an amount from one unit to another. Returns null when the units do not match.
export function convertUnitAmount(amount, fromUnit, toUnit) {
  const from = canonicalUnit(fromUnit);
  const to = canonicalUnit(toUnit);
  if (from === to) return Number(amount);
  const a = UNIT_SCALES[from];
  const b = UNIT_SCALES[to];
  if (!a || !b || a.family !== b.family) return null;
  return (Number(amount) * a.factor) / b.factor;
}

function titleCaseFirst(text = '') {
  const t = text.trim();
  return t ? t[0].toUpperCase() + t.slice(1) : t;
}

export function parseIngredientLine(rawLine) {
  let line = String(rawLine || '')
    .replace(/\u00a0/g, ' ')
    .replace(/^[\s•·▪◦*\-–—]+/, '')
    .replace(/^\[[ xX✓]?\]\s*/, '')
    .replace(/^\d+[.)]\s+(?=[A-Za-z])/, '')
    .trim();
  if (!line) return null;

  let { amount, rest } = parseLeadingAmount(line);
  rest = rest.replace(/^of\s+/i, '').trim();

  let extraNote = '';
  const paren = rest.match(/^\(([^)]+)\)\s*(.*)$/);
  if (paren) {
    extraNote = paren[1].trim();
    rest = paren[2].trim();
  }

  let unit = '';
  const unitMatch = rest.match(UNIT_REGEX);
  if (unitMatch) {
    unit = canonicalUnit(unitMatch[1]);
    rest = rest
      .slice(unitMatch[0].replace(/\.$/, '').length)
      .replace(/^\.?\s+/, '')
      .replace(/^of\s+/i, '')
      .trim();
    if (!rest) {
      rest = unit;
      unit = '';
    }
  }

  if (!amount && amount !== 0) {
    const taste = rest.match(/^(.*?)\s+(?:to taste|as needed|for serving|for garnish)$/i);
    if (taste) {
      rest = taste[1];
      extraNote = [extraNote, taste[0].slice(taste[1].length).trim()].filter(Boolean).join('; ');
    }
  }

  let name = rest;
  let note = extraNote;
  const comma = rest.indexOf(',');
  if (comma > 0) {
    name = rest.slice(0, comma).trim();
    note = [rest.slice(comma + 1).trim(), extraNote].filter(Boolean).join('; ');
  }
  const embeddedParen = name.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
  if (embeddedParen) {
    name = embeddedParen[1].trim();
    note = [embeddedParen[2].trim(), note].filter(Boolean).join('; ');
  }

  name = name.replace(/[.;]+$/, '').trim();
  note = note.replace(/^[,;\s]+|[,;\s]+$/g, '');
  if (!name) return null;

  return {
    amount: amount === null || Number.isNaN(amount) ? null : Math.round(amount * 100) / 100,
    unit,
    name: name.toLowerCase(),
    note
  };
}

const EQUIPMENT_PATTERNS = [
  ['Oven', /\boven\b/i],
  ['Cast iron skillet', /\bcast[-\s]iron skillet\b/i],
  ['Large skillet', /\b(?:large |heavy |oven-safe )?(?:skillet|frying pan|fry pan)\b/i],
  ['Wok', /\bwok\b/i],
  ['Saucepan', /\bsaucepan\b/i],
  ['Dutch oven', /\bdutch oven\b/i],
  ['Large pot', /\b(?:large |big |heavy )?(?:pot|stockpot|stock pot)\b/i],
  ['Baking sheet', /\b(?:baking sheet|sheet pan|baking tray|sheet tray)\b/i],
  ['Baking dish', /\b(?:baking dish|casserole dish|lasagna dish)\b/i],
  ['Mixing bowl', /\b(?:mixing bowl|large bowl|medium bowl|small bowl)\b/i],
  ['Whisk', /\bwhisk\b/i],
  ['Wooden spoon', /\bwooden spoon\b/i],
  ['Spatula', /\bspatula\b/i],
  ['Tongs', /\btongs\b/i],
  ['Colander', /\bcolander\b/i],
  ['Blender', /\b(?:high-speed )?blender\b/i],
  ['Immersion blender', /\bimmersion blender\b/i],
  ['Food processor', /\bfood processor\b/i],
  ['Box grater', /\b(?:box grater|grater)\b/i],
  ["Chef's knife", /\b(?:chef'?s knife|sharp knife|kitchen knife)\b/i],
  ['Cutting board', /\bcutting board\b/i],
  ['Measuring cups and spoons', /\bmeasuring (?:cups?|spoons?)\b/i],
  ['Grill or grill pan', /\b(?:grill pan|grill|barbecue|bbq)\b/i],
  ['Rolling pin', /\brolling pin\b/i],
  ['Pastry brush', /\bpastry brush\b/i],
  ['Ladle', /\bladle\b/i],
  ['Toaster', /\btoaster\b/i],
  ['Air fryer', /\bair fryer\b/i],
  ['Slow cooker', /\bslow cooker\b/i],
  ['Pressure cooker', /\b(?:pressure cooker|instant pot)\b/i],
  ['Fine-mesh sieve', /\b(?:sieve|strainer)\b/i],
  ['Microplane', /\bmicroplane\b/i],
  ['Thermometer', /\b(?:thermometer|instant-read)\b/i]
];

export function extractEquipment(text = '') {
  const found = [];
  for (const [name, pattern] of EQUIPMENT_PATTERNS) {
    if (pattern.test(text) && !found.includes(name)) found.push(name);
  }
  return found;
}

function cleanEquipmentLine(line) {
  const cleaned = String(line)
    .replace(/^[\s•·▪◦*\-–—]+/, '')
    .replace(/^\d+[.)]\s+/, '')
    .replace(/[.;]+$/, '')
    .trim();
  if (!cleaned) return '';
  const matches = extractEquipment(cleaned);
  if (matches.length === 1) return matches[0];
  if (matches.length > 1) return matches.join(', ');
  return titleCaseFirst(cleaned.length > 48 ? cleaned.slice(0, 48).trim() : cleaned);
}

function headingType(raw) {
  const line = String(raw || '')
    .replace(/^#{1,6}\s*/, '')
    .replace(/^\*+|\*+$/g, '')
    .replace(/^__+|__+$/g, '')
    .replace(/[:：]\s*$/, '')
    .trim()
    .toLowerCase();
  if (!line || line.length > 48) return null;
  if (/^(ingredients?|what you need|what you'll need|you will need|you'll need|for the recipe)$/.test(line)) return 'ingredients';
  if (/^(instructions?|method|directions?|preparation|steps?|how to make( it)?|how to cook( it)?)$/.test(line)) return 'instructions';
  if (/^(equipment|tools?|kitchen tools?|special equipment|pots and pans|tools and equipment|what you'll need|you will need)$/.test(line)) return 'equipment';
  if (/^(notes?|tips?|serving|to serve|storage|make ahead)$/.test(line)) return 'notes';
  return null;
}

export function parseDurationText(value) {
  if (value == null) return 0;
  if (typeof value === 'number') return Math.round(value);
  const s = String(value).toLowerCase();
  let mins = 0;
  const h = s.match(/(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h)\b/);
  const m = s.match(/(\d+(?:\.\d+)?)\s*(?:minutes?|mins?|m)\b/);
  if (h) mins += Number(h[1]) * 60;
  if (m) mins += Number(m[1]);
  if (!h && !m) {
    const n = s.match(/\d+/);
    if (n) mins = Number(n[0]);
  }
  return Math.round(mins);
}

export function classifyCategory(text = '') {
  const t = String(text).toLowerCase();
  const scores = { breakfast: 0, lunch: 0, dinner: 0, dessert: 0, snack: 0, drink: 0 };
  const lists = {
    breakfast: [
      ['breakfast', 4], ['brunch', 4], ['pancake', 4], ['waffle', 4], ['shakshuka', 5], ['frittata', 4],
      ['omelet', 4], ['omelette', 4], ['oatmeal', 4], ['overnight oats', 5], ['granola', 3], ['smoothie', 3],
      ['chia pudding', 4], ['croissant', 3], ['pastr', 3], ['muffin', 3], ['scone', 3], ['french toast', 4],
      ['yogurt', 2], ['jammy egg', 4], ['avocado toast', 4], ['maple syrup', 2], ['buttermilk', 2]
    ],
    lunch: [
      ['lunch', 4], ['salad', 4], ['sandwich', 4], ['wrap', 3], ['soup', 3], ['grain bowl', 4],
      ['quinoa bowl', 4], ['poke', 3], ['panini', 4], ['slaw', 3], ['crostini', 3], ['flatbread', 1]
    ],
    dinner: [
      ['dinner', 4], ['supper', 4], ['chicken', 2], ['salmon', 2], ['pasta', 2], ['rigatoni', 3],
      ['noodle', 2], ['steak', 2], ['roast', 1], ['curry', 2], ['stir-fry', 3], ['stir fry', 3],
      ['casserole', 3], ['sausage', 2], ['risotto', 3], ['lasagna', 3], ['tacos', 2], ['chili', 1]
    ],
    dessert: [
      ['dessert', 5], ['cake', 4], ['brownie', 4], ['cookie', 4], ['cheesecake', 5], ['pudding', 4],
      ['tart', 3], ['pie', 3], ['ice cream', 4], ['sorbet', 4], ['custard', 4], ['crumble', 3],
      ['poached pear', 4], ['chocolate', 2], ['frosting', 3]
    ],
    snack: [
      ['snack', 5], ['appetizer', 4], ['appetiser', 4], ['hummus', 4], ['dip', 3], ['popcorn', 4],
      ['roasted chickpeas', 4], ['trail mix', 4], ['crackers', 3], ['energy ball', 4], ['nibbles', 4]
    ],
    drink: [
      ['drink', 5], ['smoothie', 4], ['lassi', 5], ['latte', 4], ['cocktail', 4], ['lemonade', 4],
      ['iced tea', 4], ['hot chocolate', 4], ['golden milk', 5], ['juice', 3], ['milkshake', 4], ['mocktail', 4]
    ]
  };
  for (const [category, words] of Object.entries(lists)) {
    for (const [word, weight] of words) {
      if (t.includes(word)) scores[category] += weight;
    }
  }
  const max = Math.max(...Object.values(scores));
  if (max === 0) return 'dinner';
  return Object.keys(scores).find((key) => scores[key] === max);
}

function makeTags(text, category, totalTime) {
  const t = text.toLowerCase();
  const tags = [];
  if (/\bvegetarian\b|\bveggie\b/.test(t)) tags.push('vegetarian');
  if (/\bvegan\b/.test(t)) tags.push('vegan');
  if (totalTime > 0 && totalTime <= 20) tags.push('quick');
  if (/\bone[- ]pan\b|\bskillet\b/.test(t)) tags.push('one-pan');
  if (/\bweeknight\b/.test(t)) tags.push('weeknight');
  if (/\bmeal[- ]prep\b|\bmake[- ]ahead\b|\bovernight\b/.test(t)) tags.push('make-ahead');
  if (/\bno[- ]cook\b/.test(t)) tags.push('no-cook');
  if (!tags.length) tags.push(category);
  return [...new Set(tags)].slice(0, 4);
}

export function parseRecipeText(input) {
  const text = String(input || '')
    .replace(/\r\n?/g, '\n')
    .replace(/\u00a0/g, ' ')
    .replace(/\*\*|__/g, '')
    .replace(/^#{1,6}\s*/gm, '')
    .trim();
  if (!text) {
    return {
      title: 'Untitled recipe', description: '', category: 'dinner', image: '',
      prepTime: 10, cookTime: 20, baseServings: 4, difficulty: 'Easy',
      ingredients: [], steps: [], equipment: [], tags: []
    };
  }

  const rawLines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const sections = { pre: [], ingredients: [], instructions: [], equipment: [], notes: [] };
  let current = 'pre';
  const headingSeen = new Set();
  for (const raw of rawLines) {
    const type = headingType(raw);
    if (type) {
      current = type;
      headingSeen.add(type);
      continue;
    }
    sections[current].push(raw);
  }

  const explicitTitleLine = rawLines.find((l) => /^title\s*[:\-]/i.test(l));
  let title = explicitTitleLine ? explicitTitleLine.replace(/^title\s*[:\-]\s*/i, '').trim() : '';
  const pre = sections.pre.filter((l) => l !== explicitTitleLine);

  if (!title && pre.length) {
    const first = pre[0].replace(/^#+\s*/, '').replace(/^["“]|["”]$/g, '').trim();
    if (first && first.length <= 100 && !/^(recipe|ingredients|instructions)\b/i.test(first)) {
      title = first.replace(/\s*[|–—-]\s*(recipe|easy|best).*$/i, '').trim() || first;
      pre.shift();
    }
  }
  if (!title) {
    const firstShort = rawLines.find((l) => l.length <= 100 && !headingType(l));
    title = firstShort || 'Imported recipe';
  }
  title = titleCaseFirst(title.replace(/^["“]|["”]$/g, '').replace(/\s+/g, ' ').trim());

  const meta = {};
  const metaPatterns = [
    ['prep', /^(?:prep(?:aration)?\s*time)\s*[:\-]\s*(.+)$/i],
    ['cook', /^(?:cook(?:ing)?\s*time)\s*[:\-]\s*(.+)$/i],
    ['total', /^(?:total\s*time)\s*[:\-]\s*(.+)$/i],
    ['servings', /^(?:serves|servings|yield|makes)\s*[:\-]\s*(.+)$/i],
    ['equipmentInline', /^(?:equipment|tools|you(?:'| wi)ll need)\s*[:\-]\s*(.+)$/i]
  ];
  let description = '';
  for (const line of [...pre]) {
    let matchedMeta = false;
    for (const [key, pattern] of metaPatterns) {
      const m = line.match(pattern);
      if (m) {
        meta[key] = m[1].trim();
        matchedMeta = true;
        break;
      }
    }
    if (matchedMeta) continue;
    if (!description && line.length >= 25 && line.length <= 380 && line !== title) {
      description = line.replace(/^description\s*[:\-]\s*/i, '').trim();
    }
    if (/^(description|summary)\s*[:\-]/i.test(line)) {
      description = line.replace(/^(description|summary)\s*[:\-]\s*/i, '').trim();
      break;
    }
  }

  const allText = text.toLowerCase();
  if (!meta.prep && !meta.cook && !meta.total) {
    const totalAny = allText.match(/(?:total\s*time|ready\s*in)\s*[:\-]?\s*([^\n.]{1,30})/);
    if (totalAny) meta.total = totalAny[1].trim();
  }

  const ingredientSectionLines = sections.ingredients.filter(
    (line) => !/^for\s+.+:\s*$/i.test(line) && !(line.length <= 48 && /:\s*$/.test(line))
  );
  const ingredientSectionPairs = ingredientSectionLines
    .map((line) => ({ line, parsed: parseIngredientLine(line) }))
    .filter((pair) => pair.parsed);
  let ingredients = ingredientSectionPairs.map((pair) => pair.parsed);
  let usedIngredientLines = new Set(ingredientSectionPairs.map((pair) => pair.line));

  if (!ingredients.length) {
    // No "Ingredients" heading: collect likely ingredient lines near the top.
    const candidates = [];
    for (let i = 0; i < rawLines.length; i++) {
      const line = rawLines[i];
      if (headingType(line)) continue;
      const looksLikeIngredient =
        /^[\s•·▪◦*\-–—]*\d/.test(line) ||
        /^[\s•·▪◦*\-–—]*(?:a|an|one|two|three|half|quarter)\s+/i.test(line) ||
        /^[\s•·▪◦*\-–—]*[¼½¾⅓⅔⅛]/.test(line);
      if (looksLikeIngredient && !/^\d+[.)]\s+[A-Z].{25,}/.test(line)) {
        candidates.push(line);
      } else if (candidates.length >= 2) {
        break;
      }
    }
    const pairs = candidates.map((line) => ({ line, parsed: parseIngredientLine(line) })).filter((pair) => pair.parsed);
    if (pairs.length >= 2) {
      ingredients = pairs.map((pair) => pair.parsed);
      usedIngredientLines = new Set(pairs.map((pair) => pair.line));
    }
  }

  let steps = [];
  const cleanStep = (line) =>
    line
      .replace(/^[\s•·▪◦*\-–—]+/, '')
      .replace(/^(?:step\s*)?\d+[.):\-]\s*/i, '')
      .replace(/^step\s+\d+\s*[:\-]?\s*/i, '')
      .trim();

  for (const line of sections.instructions) {
    if (!line || line.length < 8) continue;
    if (/^for\s+.+:\s*$/i.test(line) || headingType(line)) continue;
    // Split multiple inline numbered steps, e.g. "1. Mix ... 2. Bake ..."
    const inline = line.split(/(?=(?:^|\s)(?:step\s+)?\d{1,2}[.)]\s+[A-Z])/i).map(cleanStep).filter((s) => s.length >= 8);
    if (inline.length > 1) steps.push(...inline);
    else steps.push(cleanStep(line));
  }
  if (!steps.length) {
    let startIndex = 0;
    rawLines.forEach((line, index) => {
      if (usedIngredientLines.has(line)) startIndex = index + 1;
    });
    const looksLikeStepLine =
      /^(?:step\s*)?\d{1,2}[.):\-]\s+\S|^(?:preheat|heat|whisk|mix|stir|combine|add|pour|place|put|cook|bake|roast|simmer|boil|fry|sauté|saute|sear|season|serve|toss|spread|top|transfer|drain|rinse|cover|flip|slice|chop|dice|mince|melt|blend|fold|knead|roll|brush|drizzle|garnish|let|rest|remove|reduce|bring|rub|marinate|chill|assemble|line|grease|sift|beat|shape)\b/i;
    const hasIngredients = usedIngredientLines.size > 0;
    for (let i = startIndex; i < rawLines.length; i++) {
      const line = rawLines[i];
      if (headingType(line)) continue;
      if (usedIngredientLines.has(line)) continue;
      if (/^(?:prep|cook|total)\s*time\b|^(?:serves|servings|yield|makes|difficulty|equipment|tools)\b/i.test(line)) continue;
      if (line === title || line === description) continue;
      if (!hasIngredients && !looksLikeStepLine.test(line)) continue;
      const cleaned = cleanStep(line);
      if (cleaned.length >= 24 && /[a-z]/.test(cleaned)) steps.push(cleaned);
    }
  }
  steps = steps.filter((s, i, arr) => s.length >= 8 && arr.indexOf(s) === i);
  if (steps.length === 1 && steps[0].length > 300) {
    const sentences = steps[0].split(/(?<=[.!?])\s+(?=[A-Z])/).map((s) => s.trim()).filter(Boolean);
    if (sentences.length > 1) steps = sentences;
  }

  const equipment = [];
  const addEquipment = (name) => {
    const cleaned = String(name || '').trim();
    if (cleaned && !equipment.some((e) => e.toLowerCase() === cleaned.toLowerCase())) equipment.push(cleaned);
  };
  const equipmentSource = [...sections.equipment];
  if (meta.equipmentInline) equipmentSource.push(...meta.equipmentInline.split(/,| and /i));
  if (equipmentSource.length) {
    const whole = equipmentSource.join(' ');
    let matchedInline = 0;
    for (const line of equipmentSource) {
      const detected = extractEquipment(line);
      if (detected.length) {
        detected.forEach(addEquipment);
        matchedInline += 1;
      } else if (equipmentSource.length > 1 || /\n/.test(line)) {
        addEquipment(cleanEquipmentLine(line));
      }
    }
    if (!matchedInline && equipmentSource.length === 1) {
      equipmentSource[0].split(/,| and /i).forEach((part) => addEquipment(cleanEquipmentLine(part)));
    }
    if (!equipment.length) extractEquipment(whole).forEach(addEquipment);
  }
  if (!equipment.length) {
    extractEquipment(`${title}\n${steps.join('\n')}`).forEach(addEquipment);
  }

  const prepTime = meta.prep ? parseDurationText(meta.prep) : null;
  const cookTime = meta.cook ? parseDurationText(meta.cook) : null;
  const totalTime = meta.total ? parseDurationText(meta.total) : null;
  let finalPrep = prepTime ?? 10;
  let finalCook = cookTime ?? 20;
  if (prepTime === null && cookTime === null && totalTime) {
    finalPrep = Math.min(15, Math.round(totalTime / 3));
    finalCook = Math.max(0, totalTime - finalPrep);
  } else if (prepTime !== null && cookTime === null && totalTime) {
    finalCook = Math.max(0, totalTime - prepTime);
  } else if (prepTime === null && cookTime !== null && totalTime) {
    finalPrep = Math.max(0, totalTime - cookTime);
  }

  let baseServings = 4;
  const servingsRaw = meta.servings || (allText.match(/\b(?:serves|servings?|yield)\s*[:\-]?\s*(\d{1,2})/) || [])[1];
  if (servingsRaw) {
    const n = Number(String(servingsRaw).match(/\d+/)?.[0]);
    if (n >= 1 && n <= 48) baseServings = n;
  }

  const context = `${title}\n${description}\n${sections.ingredients.join(' ')}\n${steps.join(' ')}`;
  const category = classifyCategory(context);
  const total = finalPrep + finalCook;

  return {
    title: title || 'Imported recipe',
    description: description || 'A recipe saved for your kitchen.',
    category,
    image: '',
    prepTime: finalPrep,
    cookTime: finalCook,
    baseServings,
    difficulty: steps.length > 9 ? 'Medium' : 'Easy',
    ingredients,
    steps,
    equipment,
    tags: makeTags(context, category, total),
    _meta: {
      hasIngredientHeading: headingSeen.has('ingredients'),
      hasInstructionHeading: headingSeen.has('instructions')
    }
  };
}

export function parseIsoDuration(value) {
  if (!value) return 0;
  const s = String(value);
  const m = s.match(/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?)?$/i);
  if (!m) return parseDurationText(s);
  const days = Number(m[1] || 0);
  const hours = Number(m[2] || 0);
  const minutes = Number(m[3] || 0);
  const seconds = Number(m[4] || 0);
  return Math.round(days * 1440 + hours * 60 + minutes + seconds / 60);
}

export function parseServings(value) {
  if (Array.isArray(value)) value = value[0];
  if (value && typeof value === 'object') value = value.value || value.name || '';
  const match = String(value || '').match(/\d+/);
  if (!match) return 4;
  const n = Number(match[0]);
  return n >= 1 && n <= 48 ? n : 4;
}

export { stripHtml, titleCaseFirst };
