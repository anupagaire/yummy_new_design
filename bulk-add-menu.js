/**
 * Bulk menu importer — Bardali Kitchen
 * ------------------------------------
 * Reads the MENU_DATA below (transcribed from your menu photos) and creates
 * each category + menu item via your API, using the same payload shapes as
 * MenuModal.tsx's handleSubmit / handleCreateCategory.
 *
 * BEFORE RUNNING:
 * 1. Fill in CONFIG.BASE_URL, CONFIG.EMAIL, CONFIG.PASSWORD below.
 *    - BASE_URL is your NEXT_PUBLIC_API_URL value (check your .env file).
 *    - The script logs in itself via POST /api/v1/login/, same as your
 *      LoginPage, and pulls your restaurant_id from /api/v1/user/me/
 *      automatically — you don't need to find/paste a token or id by hand.
 *    - If you'd rather use a token you already have (e.g. copied from
 *      DevTools → Local Storage → access_token), set CONFIG.AUTH_TOKEN
 *      instead and leave EMAIL/PASSWORD blank; the script will skip login.
 * 2. Search this file for "VERIFY" — a few prices were obscured by glare
 *    in the photos. Fill in the real number or the item will be skipped
 *    and logged as a warning instead of being created with a wrong price.
 * 3. Run with Node 18+ (needs built-in fetch):  node bulk-add-menu.js
 *
 * The script is idempotent-ish for categories: it fetches existing
 * categories first and reuses them by name instead of creating duplicates.
 * It does NOT de-dupe menu items — don't run it twice without clearing
 * out prior items, or you'll get doubles.
 */

const CONFIG = {
  BASE_URL: 'https://restaurant.devrajsah.com.np', // TODO: set this (your NEXT_PUBLIC_API_URL)
  EMAIL: 'newrestaurant@gmail.com',                               // TODO: your restaurant admin/staff login email
  PASSWORD: 'newrestaurant',                            // TODO: your login password
  AUTH_TOKEN: '',                          // OPTIONAL: skip EMAIL/PASSWORD and paste a token here instead
  RESTAURANT_ID: 58,                        // Leave 0 to auto-detect from /api/v1/user/me/ after login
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

// Logs in the same way LoginPage.tsx does, and resolves the restaurant id
// from /api/v1/user/me/ so you don't have to hunt for it.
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

  console.log('Fetching existing categories...');
  const existing = await apiRequest('/api/v1/category/?page_size=200');
  const list = Array.isArray(existing) ? existing : existing?.results || [];
  const categoryIdByName = new Map(list.map((c) => [c.name.trim().toLowerCase(), c.id]));

  let created = 0;
  let skipped = 0;
  let failed = 0;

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
        console.log(`Created category: ${group.category} (id ${categoryId})`);
      } catch (err) {
        console.error(`FAILED to create category "${group.category}":`, err.message);
        failed += group.items.length;
        continue;
      }
    } else {
      console.log(`Using existing category: ${group.category} (id ${categoryId})`);
    }

    for (const item of group.items) {
      const priceNum = Number(item.price);
      if (!item.price || Number.isNaN(priceNum)) {
        console.warn(`SKIPPED "${item.name}" — price needs manual verification (currently "${item.price}")`);
        skipped += 1;
        continue;
      }

      try {
        await apiRequest('/api/v1/menu/', {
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
        console.log(`  + ${item.name} — Rs. ${priceNum}`);
        created += 1;
      } catch (err) {
        console.error(`  FAILED to add "${item.name}":`, err.message);
        failed += 1;
      }
    }
  }

  console.log('\n---------------------------------------');
  console.log(`Done. Created: ${created}, Skipped (needs price): ${skipped}, Failed: ${failed}`);
  console.log('---------------------------------------');
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});