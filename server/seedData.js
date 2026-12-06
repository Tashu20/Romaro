import bcrypt from 'bcryptjs';
import config from './config.js';
import { User, Destination, Hotel, Package, Departure } from './models/index.js';

// name, state, category, best time, description, [package title, nights, price, day plans]
const data = [
  ['Goa', 'Goa', 'Beach', 'November to February', 'Golden beaches, Portuguese-era churches and relaxed seaside evenings.', ['Goa Coastal Escape', 3, 12999, ['Arrival and beach sunset', 'North Goa forts and beaches', 'Old Goa churches and river cruise', 'Departure']]],
  ['Manali', 'Himachal Pradesh', 'Mountains', 'March to June', 'Snow peaks, pine forests and riverside cafes in the Kullu valley.', ['Manali Mountain Retreat', 4, 15499, ['Arrival and Mall Road walk', 'Solang valley adventure', 'Atal Tunnel and Sissu', 'Hadimba temple and Old Manali', 'Departure']]],
  ['Jaipur', 'Rajasthan', 'Heritage', 'October to March', 'Forts, palaces and colourful bazaars in the Pink City.', ['Royal Jaipur Heritage', 2, 8999, ['City Palace and Hawa Mahal', 'Amber Fort and bazaars', 'Departure']]],
  ['Jaisalmer', 'Rajasthan', 'Desert', 'November to February', 'A golden fort city at the edge of the Thar desert.', ['Thar Desert Nights', 3, 11499, ['Fort and haveli walk', 'Sam dunes and desert camp', 'Gadisar lake', 'Departure']]],
  ['Alleppey', 'Kerala', 'Backwaters', 'September to March', 'Palm-lined canals explored by traditional houseboat.', ['Kerala Backwater Cruise', 3, 16999, ['Arrival and village walk', 'Houseboat cruise', 'Canoe ride and beach', 'Departure']]],
  ['Havelock Island', 'Andaman and Nicobar', 'Island', 'October to May', 'Clear water, coral reefs and quiet white-sand beaches.', ['Andaman Island Discovery', 5, 28999, ['Arrive at Port Blair', 'Ferry to Havelock', 'Radhanagar beach', 'Snorkelling at Elephant beach', 'Return and Cellular Jail', 'Departure']]],
  ['Leh', 'Ladakh', 'Mountains', 'May to September', 'High-altitude monasteries, blue lakes and mountain passes.', ['Ladakh High Passes', 6, 32499, ['Arrival and acclimatisation', 'Monastery circuit', 'Khardung La to Nubra', 'Nubra to Pangong', 'Pangong sunrise', 'Leh market', 'Departure']]],
  ['Hampi', 'Karnataka', 'Heritage', 'October to February', 'Stone temples and boulder landscapes of the Vijayanagara empire.', ['Hampi Ruins Trail', 2, 7499, ['Virupaksha temple and Hemakuta hill', 'Vittala temple and coracle ride', 'Departure']]],
  ['Agra', 'Uttar Pradesh', 'Heritage', 'October to March', 'The Taj Mahal and Mughal monuments.', ['Agra Taj Trail', 2, 7999, ['Taj Mahal at sunrise', 'Agra Fort and Mehtab Bagh', 'Departure']]],
  ['Varanasi', 'Uttar Pradesh', 'Heritage', 'October to March', 'Ancient ghats and temples on the Ganges.', ['Varanasi Spiritual Journey', 3, 9999, ['Arrival and evening Ganga aarti', 'Sunrise boat ride and temples', 'Sarnath visit', 'Departure']]],
  ['Udaipur', 'Rajasthan', 'Heritage', 'October to March', 'Lakes and palaces in the city of lakes.', ['Udaipur Lake Palaces', 3, 12499, ['Arrival and lake walk', 'City Palace and boat ride', 'Monsoon Palace', 'Departure']]],
  ['Rishikesh', 'Uttarakhand', 'Mountains', 'September to April', 'Yoga, river rafting and the Ganges in the foothills.', ['Rishikesh Adventure Break', 2, 8499, ['Arrival and Ganga aarti', 'Rafting and bridges', 'Departure']]],
];

// International trips, same layout; the second value is the country.
const abroad = [
  ['Bali', 'Indonesia', 'Island', 'April to October', 'Rice terraces, sea temples and tropical beaches.', ['Bali Island Bliss', 5, 54999, ['Arrival in Bali', 'Ubud rice terraces', 'Temple tour', 'Nusa Penida day trip', 'Beach day', 'Departure']]],
  ['Dubai', 'United Arab Emirates', 'Desert', 'November to March', 'Soaring towers, souks and desert safaris.', ['Dubai City and Desert', 4, 62999, ['Arrival and marina walk', 'Burj Khalifa and downtown', 'Desert safari', 'Old Dubai souks', 'Departure']]],
  ['Maldives', 'Maldives', 'Island', 'November to April', 'Turquoise lagoons and quiet island resorts.', ['Maldives Lagoon Holiday', 4, 89999, ['Arrival and transfer', 'Snorkelling trip', 'Island visit', 'Free beach day', 'Departure']]],
  ['Paris', 'France', 'Heritage', 'April to October', 'Grand monuments, museums and riverside walks.', ['Paris Classic', 5, 134999, ['Arrival in Paris', 'Eiffel Tower and Seine cruise', 'Louvre and gardens', 'Versailles', 'Montmartre', 'Departure']]],
  ['Interlaken', 'Switzerland', 'Mountains', 'May to September', 'Alpine villages, clear lakes and mountain railways.', ['Swiss Alps Explorer', 6, 149999, ['Arrival', 'Interlaken lakes', 'Jungfrau region', 'Lauterbrunnen valley', 'Lucerne day trip', 'Free day', 'Departure']]],
  ['Kyoto', 'Japan', 'Heritage', 'March to May, October to November', 'Temples, shrines and traditional streets.', ['Kyoto Temples and Gardens', 5, 129999, ['Arrival in Kyoto', 'Eastern temples', 'Arashiyama', 'Nara day trip', 'Gion walk', 'Departure']]],
  ['London', 'United Kingdom', 'City', 'May to September', 'Royal landmarks, museums and the Thames.', ['London Highlights', 5, 139999, ['Arrival', 'Westminster and Big Ben', 'British Museum', 'Tower of London', 'Camden and Hyde Park', 'Departure']]],
  ['Rome', 'Italy', 'Heritage', 'April to June, September to October', 'Ancient ruins, fountains and piazzas.', ['Roman Holiday', 4, 119999, ['Arrival', 'Colosseum and Forum', 'Vatican City', 'Trevi Fountain and Spanish Steps', 'Departure']]],
  ['New York', 'United States', 'City', 'April to June, September to November', 'Skyscrapers, parks and theatre.', ['New York City Break', 5, 169999, ['Arrival', 'Statue of Liberty', 'Central Park and museums', 'Brooklyn Bridge', 'Times Square and a show', 'Departure']]],
  ['Singapore', 'Singapore', 'City', 'February to April', 'Gardens, food and a bright waterfront.', ['Singapore Sparkle', 4, 69999, ['Arrival', 'Marina Bay', 'Sentosa Island', 'Chinatown and Little India', 'Departure']]],
  ['Bangkok', 'Thailand', 'City', 'November to February', 'Temples, markets and river life.', ['Bangkok Discovery', 4, 42999, ['Arrival', 'Grand Palace and Wat Pho', 'Floating market', 'Wat Arun and river cruise', 'Departure']]],
  ['Istanbul', 'Turkey', 'Heritage', 'April to May, September to November', 'Domes, bazaars and the Bosphorus.', ['Istanbul Crossroads', 4, 79999, ['Arrival', 'Sultanahmet', 'Bosphorus cruise', 'Grand Bazaar', 'Departure']]],
  ['Sydney', 'Australia', 'City', 'September to November', 'Harbour views and famous beaches.', ['Sydney Harbour Escape', 5, 154999, ['Arrival', 'Opera House and harbour', 'Bondi Beach', 'Blue Mountains', 'Taronga Zoo', 'Departure']]],
  ['Cairo', 'Egypt', 'Desert', 'October to April', 'The pyramids and the Nile.', ['Cairo and the Pyramids', 4, 84999, ['Arrival', 'Giza pyramids', 'Egyptian museum', 'Old Cairo and Nile cruise', 'Departure']]],
];

// Free photos from unsplash.com (Unsplash License).
const photos = {
  'Goa': 'https://images.unsplash.com/photo-1582972236019-ea4af5ffe587?auto=format&fit=crop&w=1200&q=75',
  'Manali': 'https://images.unsplash.com/photo-1597167231350-d057a45dc868?auto=format&fit=crop&w=1200&q=75',
  'Jaipur': 'https://images.unsplash.com/photo-1650530777057-3a7dbc24bf6c?auto=format&fit=crop&w=1200&q=75',
  'Jaisalmer': 'https://images.unsplash.com/photo-1759498059971-2f08746a2197?auto=format&fit=crop&w=1200&q=75',
  'Alleppey': 'https://images.unsplash.com/photo-1593693411515-c20261bcad6e?auto=format&fit=crop&w=1200&q=75',
  'Havelock Island': 'https://images.unsplash.com/photo-1586359716568-3e1907e4cf9f?auto=format&fit=crop&w=1200&q=75',
  'Leh': 'https://images.unsplash.com/photo-1600356033695-a003690a6351?auto=format&fit=crop&w=1200&q=75',
  'Hampi': 'https://images.unsplash.com/photo-1764426383343-bd8d49069b6b?auto=format&fit=crop&w=1200&q=75',
  'Bali': 'https://images.unsplash.com/photo-1555400038-63f5ba517a47?auto=format&fit=crop&w=1200&q=75',
  'Paris': 'https://images.unsplash.com/photo-1502602898657-3e91760cbb34?auto=format&fit=crop&w=1200&q=75',
  'Dubai': 'https://images.unsplash.com/photo-1512453979798-5ea266f8880c?auto=format&fit=crop&w=1200&q=75',
  'Maldives': 'https://images.unsplash.com/photo-1514282401047-d79a71a590e8?auto=format&fit=crop&w=1200&q=75',
  'Interlaken': 'https://images.unsplash.com/photo-1527668752968-14dc70a27c95?auto=format&fit=crop&w=1200&q=75',
  'Kyoto': 'https://images.unsplash.com/photo-1558870832-c8db4b5b47d1?auto=format&fit=crop&w=1200&q=75',
  'Agra': 'https://images.unsplash.com/photo-1564507592333-c60657eea523?auto=format&fit=crop&w=1200&q=75',
  'Varanasi': 'https://images.unsplash.com/photo-1561359313-0639aad49ca6?auto=format&fit=crop&w=1200&q=75',
  'Udaipur': 'https://images.unsplash.com/photo-1695956353120-54ce5e91632b?auto=format&fit=crop&w=1200&q=75',
  'Rishikesh': 'https://images.unsplash.com/photo-1720819029162-8500607ae232?auto=format&fit=crop&w=1200&q=75',
  'London': 'https://images.unsplash.com/photo-1486299267070-83823f5448dd?auto=format&fit=crop&w=1200&q=75',
  'Rome': 'https://images.unsplash.com/photo-1552832230-c0197dd311b5?auto=format&fit=crop&w=1200&q=75',
  'New York': 'https://images.unsplash.com/photo-1496588152823-86ff7695e68f?auto=format&fit=crop&w=1200&q=75',
  'Singapore': 'https://images.unsplash.com/photo-1525625293386-3f8f99389edd?auto=format&fit=crop&w=1200&q=75',
  'Bangkok': 'https://images.unsplash.com/photo-1613672803979-a6edfc5a179b?auto=format&fit=crop&w=1200&q=75',
  'Istanbul': 'https://images.unsplash.com/photo-1527838832700-5059252407fa?auto=format&fit=crop&w=1200&q=75',
  'Sydney': 'https://images.unsplash.com/photo-1506973035872-a4ec16b8e8d9?auto=format&fit=crop&w=1200&q=75',
  'Cairo': 'https://images.unsplash.com/photo-1600520611035-84157ad4084d?auto=format&fit=crop&w=1200&q=75',
};

// Things to do and popular areas.
const activities = {
  'Goa': ['Water sports at Calangute', 'Sunset at Anjuna', 'Fontainhas Latin Quarter walk', 'Dudhsagar Falls trip'],
  'Manali': ['Paragliding in Solang Valley', 'River rafting on the Beas', 'Old Manali walk', 'Hadimba Temple'],
  'Jaipur': ['Amber Fort', 'Johari Bazaar shopping', 'Hawa Mahal', 'Nahargarh sunset'],
  'Jaisalmer': ['Camel safari at Sam dunes', 'Patwon ki Haveli', 'Jaisalmer Fort walk', 'Gadisar Lake boating'],
  'Alleppey': ['Houseboat cruise', 'Canoe through village canals', 'Alappuzha Beach', 'Kerala cooking class'],
  'Havelock Island': ['Scuba diving', 'Snorkelling at Elephant Beach', 'Radhanagar Beach', 'Kayaking in mangroves'],
  'Leh': ['Pangong Lake', 'Nubra Valley', 'Thiksey Monastery', 'Leh Main Bazaar'],
  'Hampi': ['Coracle ride', 'Vittala Temple', 'Matanga Hill sunrise', 'Hampi Bazaar'],
  'Agra': ['Taj Mahal', 'Agra Fort', 'Mehtab Bagh', 'Sadar Bazaar'],
  'Varanasi': ['Ganga aarti at Dashashwamedh Ghat', 'Sunrise boat ride', 'Kashi Vishwanath Temple', 'Sarnath'],
  'Udaipur': ['Lake Pichola boat ride', 'City Palace', 'Jagdish Temple', 'Fateh Sagar Lake'],
  'Rishikesh': ['White water rafting', 'Yoga session', 'Laxman Jhula area', 'Triveni Ghat aarti'],
  'Bali': ['Tegalalang rice terraces', 'Uluwatu Temple', 'Ubud Monkey Forest', 'Seminyak beach'],
  'Dubai': ['Burj Khalifa', 'Desert safari', 'Dubai Mall', 'Gold Souk'],
  'Maldives': ['Snorkelling', 'Sunset cruise', 'Sandbank picnic', 'Local island visit'],
  'Paris': ['Eiffel Tower', 'Louvre Museum', 'Montmartre', 'Seine cruise'],
  'Interlaken': ['Jungfraujoch', 'Lake Brienz cruise', 'Paragliding', 'Harder Kulm viewpoint'],
  'Kyoto': ['Fushimi Inari Shrine', 'Arashiyama bamboo grove', 'Kinkaku-ji', 'Gion district'],
  'London': ['Big Ben and Westminster', 'British Museum', 'Tower Bridge', 'Covent Garden'],
  'Rome': ['Colosseum', 'Vatican Museums', 'Trevi Fountain', 'Trastevere'],
  'New York': ['Statue of Liberty', 'Central Park', 'Times Square', 'Brooklyn Bridge'],
  'Singapore': ['Gardens by the Bay', 'Sentosa Island', 'Night Safari', 'Orchard Road'],
  'Bangkok': ['Grand Palace', 'Wat Arun', 'Chatuchak Market', 'Chao Phraya cruise'],
  'Istanbul': ['Hagia Sophia', 'Blue Mosque', 'Grand Bazaar', 'Bosphorus cruise'],
  'Sydney': ['Opera House', 'Harbour Bridge', 'Bondi Beach', 'Darling Harbour'],
  'Cairo': ['Pyramids and Sphinx', 'Egyptian museum', 'Khan el-Khalili bazaar', 'Nile cruise'],
};

// Estimated return fares per traveller (demo values, editable in Admin).
const flightAbroad = { Bali: 32000, Dubai: 24000, Maldives: 26000, Paris: 62000, Interlaken: 68000, Kyoto: 58000, London: 64000, Rome: 56000, 'New York': 95000, Singapore: 28000, Bangkok: 22000, Istanbul: 42000, Sydney: 82000, Cairo: 40000 };
const islands = ['Havelock Island'];
const noTrain = ['Manali', 'Leh', ...islands];
function transportFor(name, country) {
  if (country !== 'India') return [{ mode: 'Flight', price: flightAbroad[name] || 40000 }];
  const list = [{ mode: 'Flight', price: islands.includes(name) ? 14000 : 8500 }];
  if (!noTrain.includes(name)) list.push({ mode: 'Train (AC)', price: 3200 });
  if (!islands.includes(name)) list.push({ mode: 'Bus (AC sleeper)', price: 2400 }, { mode: 'Private cab', price: 9000 });
  return list;
}

// Representative hotel photos (the hotels themselves are made-up sample data).
const photo = (id) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1200&q=75`;
const rooms = ['1611892440504-42a792e24d32','1631049307264-da0ec9d70304','1631049552057-403cdb8f0658','1629140727571-9b5c6f6267b4','1568495248636-6432b97bd949','1711059985570-4c32ed12a12c'].map(photo);
const pools = ['1623718649591-311775a30c43','1610641818989-c2051b5e2cfd','1582719508461-905c673771fd','1549294413-26f195200c16','1587870306141-4f19861e6c73','1757924382007-7b3228526d09'].map(photo);

function hotelDetails(name, resort, i) {
  const at = (list, n) => list[(i + n) % list.length];
  return resort
    ? {
      description: `A sample five-star resort in ${name} with a swimming pool, spacious rooms and all meals. Suited to families and couples who want to relax between sightseeing.`,
      images: [at(pools, 0), at(rooms, 1), at(pools, 3)],
      amenities: ['Wi-Fi', 'Swimming pool', 'All meals', 'Spa', 'Airport pickup', 'Air conditioning'],
    }
    : {
      description: `A sample three-star hotel in ${name} with clean, comfortable rooms and breakfast. A good-value base for travellers who spend the day outdoors.`,
      images: [at(rooms, 0), at(rooms, 2), at(rooms, 4)],
      amenities: ['Wi-Fi', 'Breakfast', 'Room service', '24-hour front desk'],
    };
}

// Departures about once a week for the next six months.
const offsets = Array.from({ length: 25 }, (_, n) => 12 + n * 7);

async function addDestination([name, state, category, bestTime, description, [title, nights, price, days]], i, country) {
  const destination = await Destination.create({ name, state, country, category, bestTime, description, imageUrl: photos[name], activities: activities[name], transport: transportFor(name, country) });
  await Hotel.create([
    { destination: destination._id, name: `${name} Comfort Inn (sample)`, stars: 3, pricePerNight: 800, ...hotelDetails(name, false, i) },
    { destination: destination._id, name: `${name} Grand Resort (sample)`, stars: 5, pricePerNight: 3200, ...hotelDetails(name, true, i) },
  ]);
  const pkg = await Package.create({
    destination: destination._id, title, nights, price,
    summary: `${nights} nights and ${nights + 1} days. ${description}`,
    inclusions: ['Standard hotel stay', 'Daily breakfast', 'Airport or station transfers', 'Guided sightseeing',
      ...(country === 'India' ? [] : ['Flights are an optional add-on; visa is not included'])],
    itinerary: days.map((t, d) => ({ day: d + 1, title: t, details: d === days.length - 1 ? 'Breakfast, check-out and transfer.' : `${t}. Breakfast included, with free time in the evening.` })),
  });
  await Departure.create(offsets.map((offset) => ({
    package: pkg._id, seats: 20, date: new Date(Date.now() + (offset + i) * 86400000),
  })));
}

const addMissing = async (list, countryOf) => {
  for (const [i, entry] of list.entries()) {
    if (!(await Destination.exists({ name: entry[0] }))) await addDestination(entry, i, countryOf(entry));
  }
};

// Adds later dates to demo packages that are running out of departures.
async function topUpDates() {
  const horizon = new Date(Date.now() + 100 * 86400000);
  const demo = [...data, ...abroad].map((entry) => entry[5][0]);
  for (const [i, pkg] of (await Package.find({ title: { $in: demo }, active: true })).entries()) {
    if (await Departure.exists({ package: pkg._id, date: { $gt: horizon } })) continue;
    const taken = (await Departure.find({ package: pkg._id })).map((d) => d.date.toDateString());
    const dates = offsets.map((offset) => new Date(Date.now() + (offset + i) * 86400000)).filter((d) => !taken.includes(d.toDateString()));
    await Departure.create(dates.map((date) => ({ package: pkg._id, seats: 20, date })));
  }
}

// Brings a database made by an earlier version up to date without touching bookings.
async function upgrade() {
  const old = await Destination.find().lean();
  if (old.some((d) => d.activities?.length)) return; // already up to date
  for (const [name, imageUrl] of Object.entries(photos)) await Destination.updateOne({ name, imageUrl: '' }, { imageUrl });
  await Destination.updateMany({ _id: { $in: old.filter((d) => !d.country).map((d) => d._id) } }, { country: 'India' });
  const hotels = await Hotel.find().populate('destination');
  for (const [i, hotel] of hotels.entries()) {
    if (hotel.name.endsWith('(sample)') && !hotel.images.length) {
      hotel.set(hotelDetails(hotel.destination.name, hotel.stars >= 5, i));
      await hotel.save();
    }
  }
  for (const d of old) {
    await Destination.updateOne({ _id: d._id }, { activities: activities[d.name] || [], transport: transportFor(d.name, d.country || 'India') });
  }
  for (const pkg of await Package.find({ inclusions: 'Note: international flights and visa are not included' })) {
    pkg.inclusions = pkg.inclusions.map((x) => (x.startsWith('Note: international') ? 'Flights are an optional add-on; visa is not included' : x));
    await pkg.save();
  }
  await addMissing(data, () => 'India');
  await addMissing(abroad, (entry) => entry[1]);
}

import { attractions as attractionData } from './attractions.js';

const attractionPhoto = (id) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=800&q=75`;

// Gives every demo destination its activities with photos and prices (admin-added places are left alone).
async function addAttractions() {
  for (const d of await Destination.find()) {
    const list = attractionData[d.name];
    if (list && !d.attractions?.length) {
      d.attractions = list.map(([name, area, price, id]) => ({ name, area, price, image: attractionPhoto(id) }));
      await d.save();
    }
  }
}

export async function seed() {
  if (!(await User.findOne({ role: 'admin' }))) {
    await User.create({ name: 'Admin', email: config.adminEmail, role: 'admin', password: await bcrypt.hash(config.adminPassword, 10) });
    console.log(`Admin account created: ${config.adminEmail}`);
  }
  if (await Package.countDocuments()) {
    await upgrade();
    await topUpDates();
    return addAttractions();
  }

  for (const [i, entry] of data.entries()) await addDestination(entry, i, 'India');
  await addMissing(abroad, (entry) => entry[1]);
  await addAttractions();
  console.log('Demo travel data added');
}
