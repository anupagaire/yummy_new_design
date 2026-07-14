const sharp = require('sharp');
const readline = require('readline');

const CONFIG = {
  BASE_URL: 'https://restaurant.devrajsah.com.np', // TODO: set this
  EMAIL: 'newrestaurant@gmail.com',                 // TODO: your login email
  PASSWORD: 'newrestaurant',                        // TODO: your login password
  AUTH_TOKEN: '',                                   // OPTIONAL: skip login and paste token here
  RESTAURANT_ID: 58,                                // Leave 0 to auto-detect from /api/v1/user/me/
  WIPE_EXISTING_MENU: true,                         // Deletes ALL existing menu items + their photos for this restaurant before re-uploading
};

let accessToken = CONFIG.AUTH_TOKEN;

async function apiRequest(path, options = {}) {
  const res = await fetch(`${CONFIG.BASE_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...(options.headers || {}),
    },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`${options.method || 'GET'} ${path} -> ${res.status}: ${text}`);
  }
  const ct = res.headers.get('content-type') || '';
  return ct.includes('application/json') ? res.json() : null;
}

// Follows DRF pagination safely. `next` from the API is a FULL absolute URL —
// strip the BASE_URL back off before feeding it to apiRequest (which re-adds it),
// otherwise you get a double-domain / double-slash request that 404s.
async function fetchAllPages(initialPath) {
  let all = [];
  let path = initialPath;
  while (path) {
    const data = await apiRequest(path);
    const results = Array.isArray(data) ? data : (data.results || []);
    all = all.concat(results);
    if (Array.isArray(data) || !data.next) {
      path = null;
    } else {
      path = data.next.startsWith(CONFIG.BASE_URL)
        ? data.next.slice(CONFIG.BASE_URL.length)
        : data.next;
    }
  }
  return all;
}

function askConfirmation(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

async function authenticate() {
  if (accessToken) {
    console.log('Using AUTH_TOKEN from CONFIG — skipping login.');
  } else {
    if (!CONFIG.EMAIL || !CONFIG.PASSWORD) {
      throw new Error('Set CONFIG.EMAIL + CONFIG.PASSWORD, or CONFIG.AUTH_TOKEN, before running.');
    }
    console.log('Logging in...');
    const loginRes = await fetch(`${CONFIG.BASE_URL}/api/v1/login/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: CONFIG.EMAIL, password: CONFIG.PASSWORD }),
    });
    const loginData = await loginRes.json();
    if (!loginRes.ok) {
      throw new Error(`Login failed: ${loginData?.detail || loginData?.message || loginRes.status}`);
    }
    accessToken = loginData?.access ?? loginData?.data?.access;
    if (!accessToken) throw new Error('Login succeeded but no access token was returned.');
    console.log('Logged in successfully.');
  }

  if (!CONFIG.RESTAURANT_ID) {
    const meRes = await apiRequest('/api/v1/user/me/');
    const me = meRes?.data ?? meRes;
    if (!me?.restaurant) {
      throw new Error('Could not auto-detect restaurant id from /api/v1/user/me/ — set CONFIG.RESTAURANT_ID manually.');
    }
    CONFIG.RESTAURANT_ID = me.restaurant;
    console.log(`Auto-detected restaurant id: ${CONFIG.RESTAURANT_ID}`);
  }
}

// ---------------------------------------------------------------------------
// WIPE EXISTING MENU + PHOTOS FOR THIS RESTAURANT
// ---------------------------------------------------------------------------
async function wipeExistingMenu(restaurantId) {
  console.log(`\n🔎 Scanning existing menu items for restaurant ${restaurantId}...`);
  const menuItems = await fetchAllPages(`/api/v1/menu/?restaurant=${restaurantId}&page_size=200`);
  console.log(`   Found ${menuItems.length} existing menu items.`);

  if (menuItems.length === 0) {
    console.log('   Nothing to delete, moving on.\n');
    return;
  }

  console.log('🔎 Scanning existing menu photos...');
  const allPhotos = await fetchAllPages(`/api/v1/photo/?type=menu&page_size=500`);
  const menuIdSet = new Set(menuItems.map((m) => m.id));
  const photosToDelete = allPhotos.filter((p) => menuIdSet.has(p.object_id));
  console.log(`   Found ${photosToDelete.length} photos attached to these menu items.`);

  console.log('\n⚠️  This will PERMANENTLY DELETE the above menu items and their photos.');
  console.log(`⚠️  Restaurant ID: ${restaurantId}  |  Menu items: ${menuItems.length}  |  Photos: ${photosToDelete.length}`);
  const answer = await askConfirmation('Type DELETE (all caps) and press Enter to confirm, or anything else to abort: ');
  if (answer !== 'DELETE') {
    console.log('❌ Aborted. No data was deleted. Exiting.');
    process.exit(0);
  }

  console.log('\n🗑️  Deleting photos...');
  let deletedPhotos = 0;
  for (const photo of photosToDelete) {
    try {
      await apiRequest(`/api/v1/photo/${photo.id}/`, { method: 'DELETE' });
      deletedPhotos += 1;
    } catch (err) {
      console.warn(`   ⚠ Failed to delete photo ${photo.id} (menu ${photo.object_id}):`, err.message);
    }
  }
  console.log(`   ✓ Deleted ${deletedPhotos}/${photosToDelete.length} photos.`);

  console.log('\n🗑️  Deleting menu items...');
  let deletedMenus = 0;
  for (const item of menuItems) {
    try {
      await apiRequest(`/api/v1/menu/${item.id}/`, { method: 'DELETE' });
      deletedMenus += 1;
    } catch (err) {
      console.warn(`   ⚠ Failed to delete menu item ${item.id} (${item.name}):`, err.message);
    }
  }
  console.log(`   ✓ Deleted ${deletedMenus}/${menuItems.length} menu items.\n`);
}

function getImageKeyword(itemName) {
  const name = itemName.toLowerCase();
  if (name.includes('pizza')) return 'pizza,food';
  if (name.includes('burger')) return 'burger,food';
  if (name.includes('momo') || name.includes('dumpling')) return 'dumpling,momo,food';
  if (name.includes('coffee') || name.includes('latte') || name.includes('cappuccino') || name.includes('espresso') || name.includes('mocha') || name.includes('frappe')) return 'coffee,cafe';
  if (name.includes('tea') || name.includes('chiya')) return 'tea,drink';
  if (name.includes('soup')) return 'soup,food';
  if (name.includes('noodle') || name.includes('chowmein') || name.includes('thukpa')) return 'noodles,food';
  if (name.includes('sandwich')) return 'sandwich,food';
  if (name.includes('roll') || name.includes('katti')) return 'roll,food';
  if (name.includes('sekuwa') || name.includes('grill') || name.includes('bbq') || name.includes('tandoori')) return 'bbq,grill,meat';
  if (name.includes('cake') || name.includes('pastry') || name.includes('donut') || name.includes('muffin')) return 'cake,pastry,dessert';
  if (name.includes('juice') || name.includes('lassi') || name.includes('milkshake') || name.includes('mojito') || name.includes('lemonade')) return 'juice,cocktail,drink';
  if (name.includes('chicken')) return 'chicken,food';
  if (name.includes('fish') || name.includes('seafood')) return 'seafood,food';
  if (name.includes('veg') || name.includes('vegetable')) return 'vegetable,food';
  return 'food,restaurant';
}

async function compressImage(buffer, targetSizeKB = 300, maxWidth = 1600) {
  let quality = 80;
  let compressedBuffer = await sharp(buffer)
    .resize({ width: maxWidth, withoutEnlargement: true })
    .jpeg({ quality })
    .toBuffer();

  while (compressedBuffer.length / 1024 > targetSizeKB && quality > 20) {
    quality -= 10;
    compressedBuffer = await sharp(buffer)
      .resize({ width: maxWidth, withoutEnlargement: true })
      .jpeg({ quality })
      .toBuffer();
  }
  return compressedBuffer;
}

// ---------------------------------------------------------------------------
// MENU DATA (transcribed from the 5 photographed pages)
// ---------------------------------------------------------------------------
const MENU_DATA = [
  {
    category: 'Pizza',
    items: [
      { name: 'Veg Pizza', price: 480 },
      { name: 'Mushroom Pizza', price: 500 },
      { name: 'Paneer-Cheese Pizza', price: 550 },
      { name: 'Chicken Pizza', price: 580 },
      { name: 'Mix Pizza', price: 620 },
      { name: 'Margherita Pizza', price: 550 },
      { name: 'Chicken Perry Pizza (Paperino)', price: 550, description: 'Fresh mozzarella, tomato & basil' },
      { name: 'Hawaiian Pizza', price: 580 },
      { name: 'Bardali Special Pizza (Veg)', price: 650 },
      { name: 'Bardali Special Pizza (Non-Veg)', price: 750, description: 'Tomato sauce, mozzarella cheese, bacon, chicken sekuwa, capsicum, black olive' },
    ],
  },
  {
    category: 'Burger',
    items: [
      { name: 'Vegetable Burger', price: 240, description: 'Served with french fries' },
      { name: 'Vegetable Burger with Cheese', price: 280, description: 'Served with french fries' },
      { name: 'Chicken Burger', price: 260, description: 'Served with french fries' },
      { name: 'Chicken Burger with Cheese', price: 300, description: 'Served with french fries' },
      { name: 'Crispy Fried Chicken Burger', price: 300, description: 'Served with french fries' },
      { name: 'Crispy Burger with Cheese', price: 320, description: 'Served with french fries' },
      { name: 'Deluxe Chicken Burger (Chef Special)', price: 400, description: 'Chicken patties, bacon, sliced cheese, lettuce, tomato, cucumber' },
      { name: 'Fire Burger (Bardali Special)', price: 450 },
    ],
  },
  {
    category: 'Sandwich',
    items: [
      { name: 'Veg Sandwich', price: 330, description: 'Served with french fries' },
      { name: 'Chicken Sandwich', price: 350, description: 'Served with french fries' },
      { name: 'Club Sandwich', price: 400, description: 'Served with french fries' },
    ],
  },
  {
    category: 'Soup',
    items: [
      { name: 'Cream of Veg Soup', price: 230 },
      { name: 'Cream of Chicken Soup', price: 250 },
      { name: 'Hot & Sour Veg Soup (Small)', price: 190 },
      { name: 'Hot & Sour Veg Soup (Large)', price: 230 },
      { name: 'Sea Food Soup', price: 300 },
      { name: 'Thai Tom Yam Soup (Veg)', price: 250 },
      { name: 'Thai Tom Yam Soup (Non-Veg)', price: 280 },
      { name: 'Corn Soup', price: 200 },
      { name: 'Steak Soup (Non Veg)', price: 250 },
    ],
  },
  {
    category: 'Spring Roll',
    items: [
      { name: 'Veg Spring Roll', price: 270, description: 'Served with french fries' },
      { name: 'Paneer Spring Roll', price: 360, description: 'Served with french fries' },
      { name: 'Chicken Spring Roll', price: 300, description: 'Served with french fries' },
      { name: 'Mix Spring Roll', price: 420, description: 'Served with french fries' },
    ],
  },
  {
    category: 'Chowmein & Noodles',
    items: [
      { name: 'Veg Chowmein', price: 180 },
      { name: 'Egg Chowmein', price: 185 },
      { name: 'Chicken-Buff Chowmein', price: 190 },
      { name: 'Mix Chowmein', price: 230 },
    ],
  },
  {
    category: 'Thukpa',
    items: [
      { name: 'Veg Thukpa', price: 180 },
      { name: 'Chicken/Buff Thukpa', price: 200 },
      { name: 'Mix Thukpa', price: 230 },
    ],
  },
  {
    category: 'Chopsuey',
    items: [
      { name: 'Veg Chopsuey', price: 330, description: 'American/Chinese style' },
      { name: 'Non-Veg Chopsuey', price: 350, description: 'American/Chinese style' },
    ],
  },
  {
    category: 'Corn Dog',
    items: [
      { name: 'Cheese Corn Dog', price: 250 },
      { name: 'Chicken/Buff Corn Dog', price: 280 },
    ],
  },
  {
    category: 'Katti Roll',
    items: [
      { name: 'Veg Katti Roll', price: 220 },
      { name: 'Egg Katti Roll', price: 250 },
      { name: 'Chicken Katti Roll', price: 280 },
    ],
  },
  {
    category: 'Combo',
    items: [
      { name: 'Pork Combo', price: 650 },
      { name: 'Crunchy Combo', price: 580 },
      { name: 'MoMo Platter (Veg)', price: 380 },
      { name: 'MoMo Platter (Chicken/Buff)', price: 400 },
      { name: 'Non-Veg Platter (Chicken/Buff)', price: 520, description: 'Choila, chilli, sausage fry, fried' },
    ],
  },
  {
    category: 'Sekuwa',
    items: [
      { name: 'Mutton Sekuwa (Half)', price: 1300 },
      { name: 'Mutton Sekuwa (1kg)', price: 2500 },
      { name: 'Pork Sekuwa (Half)', price: 750 },
      { name: 'Pork Sekuwa (1kg)', price: 1400 },
      { name: 'Chicken-Buff Sekuwa (Half)', price: 700 },
      { name: 'Chicken-Buff Sekuwa (1kg)', price: 1300 },
    ],
  },
  {
    category: 'Tandoori / Grill / Roast',
    items: [
      { name: 'Tandoori Chicken (Half)', price: 700 },
      { name: 'Tandoori Chicken (1kg)', price: 1300 },
      { name: 'Tandoori Fish (Sahari Fresh Fish)', price: 1500 },
    ],
  },
  {
    category: 'Sekuwa Per Portion',
    items: [
      { name: 'Mutton Sekuwa Set', price: 650 },
      { name: 'Pork Sekuwa Set', price: 500 },
      { name: 'Chicken-Buff Sekuwa Set', price: 500 },
      { name: 'Mutton Bhutton', price: 480 },
    ],
  },
  {
    category: 'Khaja Set',
    items: [
      { name: 'Mutton Khaja Set', price: 650 },
      { name: 'Mutton Bhutton Khaja Set', price: 480 },
      { name: 'Pork Khaja Set', price: 480 },
      { name: 'Chicken-Buff Khaja Set', price: 450 },
      { name: 'Veg Khaja Set', price: 380 },
      { name: 'Bardali Special Khaja Set (Veg)', price: 500, description: 'Chiura, dalmot, peanuts, bhatmas sadeko, aalu jira, choila, jhol tarkari, egg pouched' },
      { name: 'Bardali Special Khaja Set (Non-Veg)', price: 550, description: 'Chiura, dalmot, peanuts, bhatmas sadeko, aalu jira, choila, jhol tarkari, egg pouched' },
    ],
  },
  {
    category: 'Khana Thali Set',
    items: [
      { name: 'Veg Khana Thali', price: 350 },
      { name: 'Chicken-Pork-Buff Khana Thali', price: 500 },
      { name: 'Mutton Khana Thali', price: 600 },
    ],
  },
  {
    category: 'Continental',
    items: [
      { name: 'Grill Sizzler (Veg)', price: 480 },
      { name: 'Grill Sizzler (Chicken/Fish)', price: 550 },
      { name: 'Grilled Veg', price: 400, description: 'Grilled seasonal veg with fried rice' },
      { name: 'Grilled Fish', price: 600, description: 'Grilled basa fish with vegetable & french fries, served with sauce' },
      { name: 'Fish & Chips', price: 550, description: 'Sliced basa fish coated with bread crumb, served with tartar sauce' },
      { name: 'Grilled Prawn', price: 550 },
    ],
  },
  {
    category: 'MoMo',
    items: [
      { name: 'Veg Momo (Steam)', price: 180 },
      { name: 'Veg Momo (Fry/Kothey)', price: 200 },
      { name: 'Veg Momo (Chilli Dry)', price: 'VERIFY' }, // obscured by glare in photo
      { name: 'Veg Momo (C Momo)', price: 220 },
      { name: 'Veg Momo (Jhol)', price: 220 },
      { name: 'Chicken-Buff Momo (Steam)', price: 190 },
      { name: 'Chicken-Buff Momo (Fry/Kothey)', price: 210 },
      { name: 'Chicken-Buff Momo (Chilli Dry)', price: 220 },
      { name: 'Chicken-Buff Momo (C Momo)', price: 230 },
      { name: 'Chicken-Buff Momo (Jhol)', price: 230 },
      { name: 'Paneer Momo', price: 250 },
      { name: 'Momo Sadeko (Veg)', price: 190 },
      { name: 'Momo Sadeko (Chicken-Buff)', price: 190 },
      { name: 'Fire Momo (Bardali Special)', price: 450 },
      { name: 'Choila Momo (Veg)', price: 230 },
      { name: 'Choila Momo (Chicken-Buff)', price: 250 },
    ],
  },
  {
    category: 'Cold Beverages',
    items: [
      { name: 'Soft Drinks (Coke/Fanta/Sprite/Dew/Slice/Soda)', price: 100 },
      { name: 'Real Juice (Per Glass/Bottle)', price: 'VARIES' }, // price depends on fruit
      { name: 'Fresh Fruit Juice', price: 'VARIES' }, // price depends on fruit
      { name: 'Red Bull Blue / Extreme Energy Drink', price: 250 },
      { name: 'Red Bull / Max Tiger', price: 230 },
      { name: 'Bhaktapur Special Juju Dhau (1 Ltr)', price: 380 },
      { name: 'Bhaktapur Special Juju Dhau (Glass)', price: 90 },
      { name: 'Mineral Water', price: 50 },
    ],
  },
  {
    category: 'Lassi',
    items: [
      { name: 'Lassi (Plain)', price: 180 },
      { name: 'Lassi (Sweet/Banana)', price: 220 },
      { name: 'Lassi (Vanilla/Strawberry/Chocolate/Mix)', price: 240 },
    ],
  },
  {
    category: 'Milkshake',
    items: [
      { name: 'Milkshake (Vanilla/Chocolate/Strawberry/Caramel/Oreo)', price: 300 },
      { name: 'Bubble Tea (Chocolate/Caramel/Strawberry)', price: 300 },
      { name: 'Ice Cream (Two Scoop, choice of flavor)', price: 180 },
    ],
  },
  {
    category: 'Refreshing Mojito',
    items: [
      { name: 'Mojito (Mint/Kiwi Lime/Cucumber Lime/Refreshing)', price: 350 },
    ],
  },
  {
    category: 'Bakery Product',
    items: [
      { name: 'Donut (Chocolate)', price: 60 },
      { name: 'Donut (Cream)', price: 45 },
      { name: 'Vanilla/Chocolate Muffin (2pc)', price: 80 },
      { name: 'Rum Ball', price: 45 },
    ],
  },
  {
    category: 'Mini Cakes',
    items: [
      { name: 'Black Forest Mini Cake (3-4 Person)', price: 500 },
      { name: 'Chocolate Mini Cake (3-4 Person)', price: 550 },
      { name: 'Pound Cake', price: 'VARIES' }, // "price as per order"
    ],
  },
  {
    category: 'Pastry',
    items: [
      { name: 'Black Forest Pastry', price: 90 },
      { name: 'White Forest Pastry', price: 95 },
      { name: 'Vanilla Pastry', price: 110 },
      { name: 'Chocolate Pastry', price: 110 },
      { name: 'Butterscotch Pastry', price: 110 },
    ],
  },
  {
    category: 'Hot Coffee',
    items: [
      { name: 'Espresso', price: 110 },
      { name: 'Double Espresso', price: 140 },
      { name: 'Macchiato', price: 180 },
      { name: 'Affogato-Canpana', price: 240 },
      { name: 'Macchiato (Caramel-Chocolate)', price: 240 },
      { name: 'Americano (Black Coffee)', price: 130 },
      { name: 'Americano (Double/Flavour)', price: 160 },
      { name: 'Cappuccino', price: 190 },
      { name: 'Flavour Cappuccino', price: 220 },
      { name: 'Latte (Honey/Chocolate/Caramel/Vanilla)', price: 220 },
      { name: 'Café Latte', price: 180 },
      { name: 'Latte (Ice-Cream/Coffee)', price: 220 },
      { name: 'Piccolo', price: 190 },
      { name: 'Cortado', price: 200 },
      { name: 'Mocha Madness', price: 260 },
      { name: 'Coffee with Brownie (Bardali Special)', price: 350 },
      { name: 'Frappe (Oreo/Vanilla/Strawberry/Caramel/Chocolate/ChocoMint/Mocha)', price: 300 },
    ],
  },
  {
    category: 'Cold Coffee',
    items: [
      { name: 'Iced Americano', price: 200 },
      { name: 'Iced Latte/Cappuccino', price: 250 },
      { name: 'Iced (Mocha/Mocha Madness/Caramel/Chocolate)', price: 300 },
      { name: 'Blended (Mocha/Caramel/Chocolate/Vanilla)', price: 'VERIFY' }, // obscured by glare in photo
    ],
  },
  {
    category: 'Coffee Alternatives',
    items: [
      { name: 'Iced Tea (Peach/Lemon/Apple)', price: 250 },
      { name: 'Iced (Lemonade/Orange)', price: 250 },
    ],
  },
  {
    category: 'Hot Beverages',
    items: [
      { name: 'Bardali Special Chya (Black)', price: 100 },
      { name: 'Bardali Special Chya (Milk)', price: 120 },
      { name: 'Black Tea', price: 40 },
      { name: 'Flavour Black Tea (Apple/Mint/Strawberry)', price: 80 },
      { name: 'Milk Tea', price: 60 },
      { name: 'Masala Tea (Black)', price: 70 },
      { name: 'Masala Tea (Milk)', price: 'VERIFY' }, // obscured by glare in photo
      { name: 'Green Tea', price: 100 },
      { name: 'Hot Lemon', price: 80 },
      { name: 'Hot Lemon with Honey', price: 140 },
      { name: 'Hot Lemon with Ginger', price: 160 },
      { name: 'Hot Chocolate', price: 250 },
    ],
  },
];

// ---------------------------------------------------------------------------
// RUN
// ---------------------------------------------------------------------------
async function main() {
  if (!CONFIG.BASE_URL.startsWith('http')) {
    console.error('Please set CONFIG.BASE_URL at the top of this file before running.');
    process.exit(1);
  }

  await authenticate();

  if (CONFIG.WIPE_EXISTING_MENU) {
    await wipeExistingMenu(CONFIG.RESTAURANT_ID);
  }

  console.log('Fetching existing categories...');
  const list = await fetchAllPages('/api/v1/category/?page_size=200');
  const categoryIdByName = new Map(list.map((c) => [c.name.trim().toLowerCase(), c.id]));

  let created = 0;
  let skipped = 0;
  let failed = 0;
  let photosUploaded = 0;

  for (const group of MENU_DATA) {
    const key = group.category.trim().toLowerCase();
    let categoryId = categoryIdByName.get(key);

    if (!categoryId) {
      try {
        const cat = await apiRequest('/api/v1/category/', {
          method: 'POST',
          body: JSON.stringify({ restaurant: CONFIG.RESTAURANT_ID, name: group.category, status: true }),
        });
        categoryId = cat.id;
        categoryIdByName.set(key, categoryId);
        console.log(`\n▶ Created category: ${group.category} (id ${categoryId})`);
      } catch (err) {
        console.error(`\n✖ FAILED to create category "${group.category}":`, err.message);
        failed += group.items.length;
        continue;
      }
    } else {
      console.log(`\n▶ Using existing category: ${group.category} (id ${categoryId})`);
    }

    for (const item of group.items) {
      const priceNum = Number(item.price);
      if (!item.price || Number.isNaN(priceNum)) {
        console.warn(`  ⚠ SKIPPED "${item.name}" — price needs manual verification (currently "${item.price}")`);
        skipped += 1;
        continue;
      }

      let menuId = null;
      try {
        const menuRes = await apiRequest('/api/v1/menu/', {
          method: 'POST',
          body: JSON.stringify({
            restaurant: CONFIG.RESTAURANT_ID,
            category: categoryId,
            name: item.name,
            description: item.description || null,
            price: priceNum.toString(),
            status: true,
            image: null,
          }),
        });
        menuId = menuRes.id;
        console.log(`  + ${item.name} — Rs. ${priceNum} (ID: ${menuId})`);
        created += 1;
      } catch (err) {
        console.error(`  ✖ FAILED to add "${item.name}":`, err.message);
        failed += 1;
        continue;
      }

      // ── PHOTO FETCH & UPLOAD ──
      if (menuId) {
        // Retry the image fetch/upload a couple times before giving up, since
        // loremflickr occasionally times out / rate-limits — this is why some
        // items previously ended up with no photo at all.
        const MAX_ATTEMPTS = 3;
        let uploaded = false;

        for (let attempt = 1; attempt <= MAX_ATTEMPTS && !uploaded; attempt += 1) {
          try {
            console.log(`    ↻ [Attempt ${attempt}/${MAX_ATTEMPTS}] Fetching image for "${item.name}"...`);
            const keyword = getImageKeyword(item.name);
            const imageUrl = `https://loremflickr.com/800/600/${encodeURIComponent(keyword)}?random=${Date.now()}_${attempt}`;

            const imgRes = await fetch(imageUrl);
            if (!imgRes.ok) throw new Error(`HTTP ${imgRes.status}`);
            const arrayBuffer = await imgRes.arrayBuffer();
            const imageBuffer = Buffer.from(arrayBuffer);

            console.log(`    ↻ Compressing to ~300KB...`);
            const compressedBuffer = await compressImage(imageBuffer, 300, 1600);

            console.log(`    ↻ Uploading photo...`);

            const form = new FormData();
            form.append('type', 'menu');
            form.append('object_id', menuId.toString());
            form.append('purpose', 'menu');
            form.append('alt', item.name);

            const blob = new Blob([compressedBuffer], { type: 'image/jpeg' });
            form.append('photo', blob, 'menu.jpg');

            const photoRes = await fetch(`${CONFIG.BASE_URL}/api/v1/photo/`, {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${accessToken}`,
                // DO NOT set 'Content-Type' manually — fetch sets the multipart boundary itself.
              },
              body: form,
            });

            if (!photoRes.ok) {
              const errText = await photoRes.text().catch(() => '');
              throw new Error(`${photoRes.status} ${errText}`);
            }

            console.log(`    ✓ Photo uploaded successfully for "${item.name}"`);
            photosUploaded += 1;
            uploaded = true;
          } catch (err) {
            console.warn(`    ⚠ Attempt ${attempt} failed for "${item.name}":`, err.message);
            if (attempt < MAX_ATTEMPTS) {
              await new Promise((resolve) => setTimeout(resolve, 800));
            }
          }
        }

        if (!uploaded) {
          console.error(`    ✖ Giving up on photo for "${item.name}" after ${MAX_ATTEMPTS} attempts.`);
        }
      }

      // Small delay to be polite to the server and avoid rate limits
      await new Promise((resolve) => setTimeout(resolve, 300));
    }
  }

  console.log('\n=======================================');
  console.log(`✅ DONE!`);
  console.log(`   Created: ${created}`);
  console.log(`   Photos Uploaded: ${photosUploaded}`);
  console.log(`   Skipped (needs price): ${skipped}`);
  console.log(`   Failed: ${failed}`);
  console.log('=======================================\n');
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});