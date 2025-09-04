// Travel Smart Guide — JS
// Add your API keys here (or keep placeholders and set via prompt):
const GEOAPIFY_API_KEY = "8fc2642c1edb4f089ff4a74de4022438"; // e.g., 8fc2642c1edb4f089ff4a74de4022438
const OPENWEATHER_API_KEY = "56fc0363d2920f8729bb01ca3223829e"; // e.g., 56fc0363d2920f8729bb01ca3223829e

// Elements
const searchBtn = document.getElementById('searchBtn');
const cityInput = document.getElementById('cityInput');
const placesGrid = document.getElementById('placesGrid');
const yearEl = document.getElementById('year');
const weatherIcon = document.getElementById('weatherIcon');
const weatherCity = document.getElementById('weatherCity');
const weatherDesc = document.getElementById('weatherDesc');
const tempEl = document.getElementById('temp');
const humidityEl = document.getElementById('humidity');
const windEl = document.getElementById('wind');

// Navbar hamburger toggle (mobile)
const menuToggle = document.getElementById('menuToggle');
menuToggle?.addEventListener('click', () => document.body.classList.toggle('show-nav'));

// Footer year
yearEl.textContent = new Date().getFullYear();

// Smooth scroll: handled by CSS (scroll-behavior: smooth)

// Helpers
function el(tag, props={}, ...children){
  const node = document.createElement(tag);
  Object.assign(node, props);
  for (const child of children){
    if(typeof child === 'string') node.appendChild(document.createTextNode(child));
    else if (child) node.appendChild(child);
  }
  return node;
}

function pastelFallback(category){
  // Returns a gradient style based on simple categories
  const styles = [
    'linear-gradient(45deg,#bfe7ff,#fde6c5)',
    'linear-gradient(45deg,#a0e6c3,#9de9e2)',
    'linear-gradient(45deg,#ffb1a3,#fde6c5)',
    'linear-gradient(45deg,#bfe7ff,#a0e6c3)',
  ];
  return styles[Math.floor(Math.random()*styles.length)];
}

function mapWeatherToIcon(main, description){
  const d = (description||'').toLowerCase();
  const m = (main||'').toLowerCase();
  if(m.includes('thunder')) return 'assets/icons/thunder.svg';
  if(m.includes('drizzle') || d.includes('drizzle')) return 'assets/icons/drizzle.svg';
  if(m.includes('rain') || d.includes('rain')) return 'assets/icons/rain.svg';
  if(m.includes('snow') || d.includes('snow')) return 'assets/icons/snow.svg';
  if(m.includes('cloud')) return 'assets/icons/cloudy.svg';
  if(m.includes('clear')) return 'assets/icons/clear-day.svg';
  if(m.includes('mist') || m.includes('fog') || d.includes('haze')) return 'assets/icons/mist.svg';
  return 'assets/icons/clear-day.svg';
}

// Search handler
searchBtn.addEventListener('click', handleSearch);
cityInput.addEventListener('keydown', (e)=>{ if(e.key==='Enter') handleSearch(); });

async function handleSearch(){
  const city = cityInput.value.trim();
  if(!city){ alert('Please enter an Indian city.'); return; }

  // Ask for keys if placeholders
  if(GEOAPIFY_API_KEY.includes('YOUR_')){
    const k = prompt('Enter your Geoapify API key to enable Explore:');
    if(k) localStorage.setItem('GEOAPIFY_KEY', k);
  }
  if(OPENWEATHER_API_KEY.includes('YOUR_')){
    const w = prompt('Enter your OpenWeatherMap API key to enable Weather:');
    if(w) localStorage.setItem('OWM_KEY', w);
  }

  const geoKey = GEOAPIFY_API_KEY.includes('YOUR_') ? localStorage.getItem('GEOAPIFY_KEY') : GEOAPIFY_API_KEY;
  const owmKey = OPENWEATHER_API_KEY.includes('YOUR_') ? localStorage.getItem('OWM_KEY') : OPENWEATHER_API_KEY;

  await Promise.all([
    updateWeather(city, owmKey),
    updateExplore(city, geoKey)
  ]);
}

// WEATHER
async function updateWeather(city, key){
  try{
    if(!key) throw new Error('Missing OpenWeatherMap API key.');
    const url = `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(city)},IN&appid=${key}&units=metric`;
    const res = await fetch(url);
    if(!res.ok) throw new Error('Weather not found.');
    const data = await res.json();

    const main = data.weather?.[0]?.main || '';
    const desc = data.weather?.[0]?.description || '';
    const iconPath = mapWeatherToIcon(main, desc);

    weatherIcon.src = iconPath;
    weatherCity.textContent = data.name || city;
    weatherDesc.textContent = desc ? desc[0].toUpperCase()+desc.slice(1) : '—';
    tempEl.textContent = Math.round(data.main?.temp ?? 0) + '°C';
    humidityEl.textContent = (data.main?.humidity ?? 0) + '%';
    windEl.textContent = (data.wind?.speed ?? 0) + ' m/s';
  }catch(err){
    console.error('Error fetching weather:', err);
    weatherCity.textContent = city;
    weatherDesc.textContent = 'Weather unavailable';
    tempEl.textContent = '—';
    humidityEl.textContent = '—';
    windEl.textContent = '—';
  }
}

// EXPLORE (Geoapify)
// 1) Geocode city to get lat/lon
async function geocodeCity(city, key){
  const url = `https://api.geoapify.com/v1/geocode/search?text=${encodeURIComponent(city)}%2C%20India&format=json&apiKey=${key}`;
  const res = await fetch(url);
  if(!res.ok) throw new Error('Geocoding failed');
  const data = await res.json();
  const best = data.results?.[0];
  if(!best) throw new Error('City not found');
  return {lat: best.lat, lon: best.lon};
}

// 2) Fetch places around city center
// ✅ Multi-category Places fetcher
async function fetchPlaces(lat, lon, key) {
  const radius = 7000; // 7 km
  const categoriesList = [
    'tourism.attraction',
    'tourism.sightseeing',
    'tourism.museum',
    'entertainment.cinema',
    'entertainment.park',
    'leisure.park',
    'catering.cafe',
    'catering.restaurant'
  ];

  let allPlaces = [];

  for (const cat of categoriesList) {
    const url = `https://api.geoapify.com/v2/places?categories=${cat}&filter=circle:${lon},${lat},${radius}&limit=5&apiKey=${key}`;
    console.log("Fetching:", url);

    try {
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        allPlaces = allPlaces.concat(data.features || []);
      } else {
        console.error("Failed for category:", cat, res.status);
      }
    } catch (err) {
      console.error("Error fetching category:", cat, err);
    }
  }

  return allPlaces;
}


async function fetchImageForPlace(placeName) {
  try {
    const UNSPLASH_KEY = "--WBKjOk306WZx-FMoQytW-GcyVBBWwtVYbu31G3Hrg"; // replace with your key
    const url = `https://api.unsplash.com/search/photos?query=${encodeURIComponent(placeName)}&client_id=${UNSPLASH_KEY}&per_page=1`;
    const res = await fetch(url);
    if (!res.ok) throw new Error("Unsplash request failed");
    const data = await res.json();
    return data.results?.[0]?.urls?.small || null;
  } catch (err) {
    console.warn("No image for", placeName, err);
    return null;
  }
}

async function placeCard(feature) {
  const props = feature.properties || {};
  const name = props.name || "Unnamed place";
  const category = (props.categories && props.categories[0]) || "tourism";
  const address = props.address_line2 || props.city || props.formatted || "";

  const card = el("div", { className: "card" });
  const media = el("div", { className: "card-media" });

  // Try fetching image from Unsplash
  const image = await fetchImageForPlace(name);

  if (image) {
    const img = el("img", { src: image, alt: name });
    media.appendChild(img);
  } else {
    media.style.background = pastelFallback(category);
    const ico = el("span", { style: "font-size:40px" }, "📍");
    media.appendChild(ico);
  }

  const body = el("div", { className: "card-body" },
    el("h3", {}, name),
    el("p", {}, address || "—")
  );

  card.appendChild(media);
  card.appendChild(body);
  return card;
}


async function updateExplore(city, key) {
  try {
    if (!key) throw new Error('Missing Geoapify API key.');
    placesGrid.innerHTML = '<p>Finding great places near your city…</p>';

    const { lat, lon } = await geocodeCity(city, key);
    const features = await fetchPlaces(lat, lon, key);

    placesGrid.innerHTML = '';
    if (!features.length) {
      placesGrid.innerHTML = '<p>No places found nearby.</p>';
      return;
    }

    // Use for...of so we can await each async placeCard
    for (const f of features) {
      const card = await placeCard(f);
      placesGrid.appendChild(card);
    }

  } catch (err) {
    console.error('Explore error:', err);
    placesGrid.innerHTML = '<p>Could not load places. Check API key or try another city.</p>';
  }
}

