// Обрано Vue 3 (глобальна CDN-збірка без збірки та Node.js): реактивність через data()/computed
// та компоненти з props дозволяють оновлювати картки прогнозу без ручних DOM-маніпуляцій.
console.log('script.js підключено (Vue 3 + IndexedDB + Canvas + Hash SPA Router)');

// Ендпоінт публічного Open-Meteo API для поточної погоди в Києві (без ключа)
const OPEN_METEO_URL = 'https://api.open-meteo.com/v1/forecast?latitude=50.45&longitude=30.52&current=temperature_2m,weather_code&timezone=auto';

// Практична робота №14 (Варіант 1): запити до власного локального сервера Node.js (/api/cities)
const LOCAL_API_CITIES_URL = '/api/cities';

async function fetchCitiesFromLocalApi() {
  const response = await fetch(LOCAL_API_CITIES_URL);
  if (!response.ok) {
    throw new Error(`Помилка HTTP ${response.status} під час запиту до ${LOCAL_API_CITIES_URL}`);
  }
  const data = await response.json();
  if (!Array.isArray(data)) {
    throw new Error('Некоректний формат відповіді /api/cities: очікувався масив');
  }
  return data;
}

async function fetchCityByIdFromLocalApi(cityId) {
  const url = `${LOCAL_API_CITIES_URL}/${encodeURIComponent(cityId)}`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Помилка HTTP ${response.status} під час запиту до ${url}`);
  }
  return await response.json();
}


// Ключі для localStorage та прапорця одноразової міграції в IndexedDB
const LS_CITIES_KEY = 'weatherDashboardCities_v1';
const LS_MIGRATED_KEY = 'weatherDashboardCitiesMigrated_v1';
const LS_LAST_CITY_KEY = 'weatherDashboardLastCity_v1';

// Параметри бази даних та об'єктного сховища IndexedDB для варіанта 1 ("cities", keyPath "id")
const DB_NAME = 'WeatherDashboardDB';
const DB_VERSION = 1;
const STORE_CITIES = 'cities';

// Словник перетворення WMO weather_code з Open-Meteo у текстовий опис та іконку
const WEATHER_CODE_MAP = {
  0: { label: 'Ясно', icon: 'assets/img/sunny.svg' },
  1: { label: 'Переважно ясно', icon: 'assets/img/partly-cloudy.svg' },
  2: { label: 'Мінлива хмарність', icon: 'assets/img/partly-cloudy.svg' },
  3: { label: 'Хмарно', icon: 'assets/img/cloudy.svg' },
  45: { label: 'Туман', icon: 'assets/img/cloudy.svg' },
  48: { label: 'Паморозь / туман', icon: 'assets/img/cloudy.svg' },
  51: { label: 'Легка мряка', icon: 'assets/img/rain.svg' },
  53: { label: 'Помірна мряка', icon: 'assets/img/rain.svg' },
  55: { label: 'Сильна мряка', icon: 'assets/img/rain.svg' },
  61: { label: 'Невеликий дощ', icon: 'assets/img/rain.svg' },
  63: { label: 'Помірний дощ', icon: 'assets/img/rain.svg' },
  65: { label: 'Сильний дощ', icon: 'assets/img/rain.svg' },
  71: { label: 'Невеликий сніг', icon: 'assets/img/cloudy.svg' },
  73: { label: 'Помірний сніг', icon: 'assets/img/cloudy.svg' },
  75: { label: 'Сильний сніг', icon: 'assets/img/cloudy.svg' },
  80: { label: 'Зливовий дощ', icon: 'assets/img/rain.svg' },
  95: { label: 'Гроза', icon: 'assets/img/rain.svg' }
};

// Початковий масив об'єктів прогнозу варіанта 1 з унікальним id для :key у Vue
const initialForecast = [
  { id: 1, day: 'Пт', tempC: 19, description: 'Мінлива хмарність', icon: 'assets/img/partly-cloudy.svg' },
  { id: 2, day: 'Сб', tempC: 18, description: 'Хмарно', icon: 'assets/img/cloudy.svg' },
  { id: 3, day: 'Нд', tempC: -2, description: 'Мороз та короткочасний дощ', icon: 'assets/img/rain.svg' },
  { id: 4, day: 'Пн', tempC: 20, description: 'Сонячно', icon: 'assets/img/sunny.svg' },
  { id: 5, day: 'Вт', tempC: 22, description: 'Ясно', icon: 'assets/img/sunny.svg' },
  { id: 6, day: 'Ср', tempC: 20, description: 'Невелика хмарність', icon: 'assets/img/partly-cloudy.svg' },
  { id: 7, day: 'Чт', tempC: -1, description: 'Легкий мороз, сонячно', icon: 'assets/img/sunny.svg' }
];

// Базовий список збережених міст (id, name, lat, lon, temperature, weatherCode, time)
const defaultSavedCities = [
  { id: 'kyiv', name: 'Київ', lat: 50.45, lon: 30.52, temperature: null, weatherCode: null, time: 'ще не оновлювалося' },
  { id: 'lviv', name: 'Львів', lat: 49.84, lon: 24.03, temperature: null, weatherCode: null, time: 'ще не оновлювалося' }
];

// Компонент картки дня прогнозу: отримує дані через props та перемикає локальний стан showFahrenheit
const WeatherCard = {
  props: {
    day: { type: String, required: true },
    tempC: { type: Number, required: true },
    description: { type: String, required: true },
    icon: { type: String, default: 'assets/img/sunny.svg' }
  },
  data() {
    return {
      showFahrenheit: false
    };
  },
  computed: {
    tempFahrenheit() {
      const value = (this.tempC * 9) / 5 + 32;
      return Number.isInteger(value) ? String(value) : value.toFixed(1);
    },
    isCold() {
      return this.tempC < 0;
    },
    cardClasses() {
      return {
        card: true,
        'forecast-card': true,
        cold: this.isCold
      };
    }
  },
  template: `
    <article :class="cardClasses" @click="showFahrenheit = !showFahrenheit" title="Клікніть, щоб перемкнути °F">
      <h3>{{ day }}</h3>
      <img class="weather-icon" :src="icon" :alt="day + ': ' + description" />
      <p class="forecast-temp">{{ tempC }}&deg;C</p>
      <p v-if="showFahrenheit" class="temp-fahrenheit">{{ tempFahrenheit }}&deg;F</p>
      <p class="forecast-desc">{{ description }}</p>
    </article>
  `
};

// Реактивний кореневий застосунок Vue 3 для списку карток прогнозу
const forecastApp = Vue.createApp({
  components: {
    WeatherCard
  },
  data() {
    return {
      items: initialForecast.map(entry => ({ ...entry })),
      nextId: initialForecast.length + 1
    };
  },
  methods: {
    addForecastItem(day, tempC, description, icon) {
      this.items.push({
        id: this.nextId++,
        day,
        tempC,
        description,
        icon
      });
      this.updateAverageTempSummary();
    },
    upsertApiTodayItem(tempC, description, icon) {
      const existingIndex = this.items.findIndex(item => item.day === 'Сьогодні (API)');
      const apiItem = {
        id: existingIndex !== -1 ? this.items[existingIndex].id : this.nextId++,
        day: 'Сьогодні (API)',
        tempC,
        description,
        icon
      };
      if (existingIndex !== -1) {
        this.items[existingIndex] = apiItem;
      } else {
        this.items.unshift(apiItem);
      }
      this.updateAverageTempSummary();
    },
    updateAverageTempSummary() {
      const avgTempEl = document.querySelector('#avg-temp');
      if (!avgTempEl) return;
      if (this.items.length === 0) {
        avgTempEl.textContent = 'Середня температура за період: 0.0°C';
        return;
      }
      const sum = this.items.reduce((acc, item) => acc + item.tempC, 0);
      const avg = (sum / this.items.length).toFixed(1);
      avgTempEl.textContent = `Середня температура за період: ${avg}°C`;
    }
  },
  mounted() {
    this.updateAverageTempSummary();
  }
}).mount('#vue-forecast-app');

/* Ручну функцію renderForecast із Практикуму №7 замінено реактивним компонентом WeatherCard
   та директивою v-for у Vue 3: список перемальовується автоматично зі стану items. */

// Елементи форми, кнопки, Canvas-анімації, SPA-контейнера та блоку Open-Meteo і збережених міст
const spaRouterViewEl = document.querySelector('#spa-router-view');
const forecastForm = document.querySelector('#forecast-form');
const dayInput = document.querySelector('#day-input');
const tempInput = document.querySelector('#temp-input');
const descInput = document.querySelector('#desc-input');
const dayErrorEl = document.querySelector('#day-error');
const tempErrorEl = document.querySelector('#temp-error');
const hottestDayBtn = document.querySelector('#hottest-day-btn');
const hottestDayOutput = document.querySelector('#hottest-day-output');
const refreshBtn = document.querySelector('#refresh-weather-btn');
const toggleCanvasBtn = document.querySelector('#toggle-canvas-btn');
const weatherCanvas = document.querySelector('#weather-canvas');
const loadingStatusEl = document.querySelector('#loading-status');
const apiErrorBannerEl = document.querySelector('#api-error-banner');
const apiCurrentSummaryEl = document.querySelector('#api-current-summary');
const storageStatusEl = document.querySelector('#storage-status');
const addCityForm = document.querySelector('#add-city-form');
const savedCityNameInput = document.querySelector('#saved-city-name');
const savedCityLatInput = document.querySelector('#saved-city-lat');
const savedCityLonInput = document.querySelector('#saved-city-lon');
const savedCitiesListEl = document.querySelector('#saved-cities-list');
const syncCitiesBtn = document.querySelector('#sync-cities-btn');
const currentCityNameEl = document.querySelector('.current-weather .city-name');
const currentTempMainEl = document.querySelector('.current-weather .temp-main');
const currentWeatherDescEl = document.querySelector('.current-weather .weather-desc');


// =========================================================
// Практична робота №15: Захист від XSS, аудит сховища та HTTPS
// =========================================================

// Екранує спеціальні HTML-символи перед підстановкою в розмітку
function escapeHtml(str) {
  const map = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  };
  return String(str ?? '').replace(/[&<>"']/g, ch => map[ch]);
}

// Останній обраний/завантажений стан погоди для маршруту "/"
let latestCurrentWeather = {
  city: 'Київ',
  temperature: 21,
  weatherCode: 0,
  time: 'очікується оновлення'
};

// Стан Canvas-анімації варіанта 1 залежно від поточного weatherCode з Open-Meteo / IndexedDB
const weatherAnimState = {
  weatherCode: 0,
  temperature: 21,
  sunAngle: 0,
  cloudShift: 0,
  rainDrops: Array.from({ length: 14 }, (_, idx) => ({
    x: 16 + ((idx * 17) % 64),
    y: 44 + ((idx * 13) % 44),
    speed: 1.5 + (idx % 3) * 0.45,
    length: 7 + (idx % 3) * 2
  })),
  snowFlakes: Array.from({ length: 12 }, (_, idx) => ({
    x: 16 + ((idx * 19) % 64),
    y: 44 + ((idx * 11) % 44),
    speed: 0.7 + (idx % 3) * 0.25,
    phase: idx * 0.6
  })),
  rafId: null,
  isRunning: true
};

// Визначає режим анімації за кодом погоди WMO (rain, snow, cloudy, partly-cloudy, clear)
function getWeatherAnimationMode(code) {
  if ([51, 53, 55, 61, 63, 65, 80, 95].includes(code)) {
    return 'rain';
  }
  if ([71, 73, 75].includes(code)) {
    return 'snow';
  }
  if ([3, 45, 48].includes(code)) {
    return 'cloudy';
  }
  if ([1, 2].includes(code)) {
    return 'partly-cloudy';
  }
  return 'clear';
}

// Малює обертове сонце на Canvas
function drawSun(ctx, cx, cy, radius, angle) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);

  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  const rays = 10;
  for (let i = 0; i < rays; i++) {
    const theta = (i * Math.PI * 2) / rays;
    const x1 = Math.cos(theta) * (radius + 4);
    const y1 = Math.sin(theta) * (radius + 4);
    const x2 = Math.cos(theta) * (radius + 11);
    const y2 = Math.sin(theta) * (radius + 11);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  ctx.fillStyle = '#ffb703';
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Малює хмару на Canvas із плавним горизонтальним зсувом
function drawCloud(ctx, x, y, scale, color = '#f1f7fd') {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(-14, 4, 11, 0, Math.PI * 2);
  ctx.arc(0, -2, 14, 0, Math.PI * 2);
  ctx.arc(15, 4, 10, 0, Math.PI * 2);
  ctx.rect(-14, 4, 29, 11);
  ctx.fill();
  ctx.restore();
}

// Один кадр анімації погоди на Canvas через requestAnimationFrame
function drawWeatherFrame() {
  if (!weatherCanvas) return;
  const ctx = weatherCanvas.getContext('2d');
  if (!ctx) return;

  const w = weatherCanvas.width;
  const h = weatherCanvas.height;
  ctx.clearRect(0, 0, w, h);

  const mode = getWeatherAnimationMode(weatherAnimState.weatherCode);
  weatherAnimState.sunAngle += 0.018;
  weatherAnimState.cloudShift += 0.03;
  const sway = Math.sin(weatherAnimState.cloudShift) * 3.5;

  if (mode === 'clear') {
    drawSun(ctx, w / 2, h / 2, 17, weatherAnimState.sunAngle);
  } else if (mode === 'partly-cloudy') {
    drawSun(ctx, 36, 36, 13, weatherAnimState.sunAngle);
    drawCloud(ctx, 54 + sway, 56, 1.05, '#ffffff');
  } else if (mode === 'cloudy') {
    drawCloud(ctx, 42 + sway * 0.7, 42, 0.9, '#dcebfa');
    drawCloud(ctx, 52 - sway, 56, 1.15, '#ffffff');
  } else if (mode === 'rain') {
    drawCloud(ctx, 48 + sway * 0.6, 34, 1.12, '#e2eef8');
    ctx.save();
    ctx.strokeStyle = '#7cc6fe';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    for (const drop of weatherAnimState.rainDrops) {
      ctx.beginPath();
      ctx.moveTo(drop.x, drop.y);
      ctx.lineTo(drop.x - 2, drop.y + drop.length);
      ctx.stroke();

      drop.y += drop.speed;
      if (drop.y > h - 8) {
        drop.y = 44;
      }
    }
    ctx.restore();
  } else if (mode === 'snow') {
    drawCloud(ctx, 48 + sway * 0.6, 34, 1.12, '#eef6fd');
    ctx.save();
    ctx.fillStyle = '#ffffff';
    for (const flake of weatherAnimState.snowFlakes) {
      flake.phase += 0.05;
      const fx = flake.x + Math.sin(flake.phase) * 3;
      ctx.beginPath();
      ctx.arc(fx, flake.y, 2.2, 0, Math.PI * 2);
      ctx.fill();

      flake.y += flake.speed;
      if (flake.y > h - 8) {
        flake.y = 44;
      }
    }
    ctx.restore();
  }

  if (weatherAnimState.isRunning) {
    weatherAnimState.rafId = requestAnimationFrame(drawWeatherFrame);
  }
}

// Запускає цикл requestAnimationFrame, якщо він ще не активний
function startWeatherAnimation() {
  if (weatherAnimState.rafId !== null) return;
  weatherAnimState.isRunning = true;
  if (toggleCanvasBtn) {
    toggleCanvasBtn.textContent = 'Пауза анімації';
  }
  weatherAnimState.rafId = requestAnimationFrame(drawWeatherFrame);
}

// Коректно зупиняє цикл через cancelAnimationFrame
function stopWeatherAnimation() {
  weatherAnimState.isRunning = false;
  if (weatherAnimState.rafId !== null) {
    cancelAnimationFrame(weatherAnimState.rafId);
    weatherAnimState.rafId = null;
  }
  if (toggleCanvasBtn) {
    toggleCanvasBtn.textContent = 'Запустити анімацію';
  }
}

// Оновлює стан погоди для Canvas та основної картки поточного прогнозу
function updateCurrentWeatherVisuals(cityName, tempC, weatherCode, timeLabel = null) {
  weatherAnimState.weatherCode = Number(weatherCode);
  weatherAnimState.temperature = Number(tempC);

  latestCurrentWeather = {
    city: cityName,
    temperature: weatherAnimState.temperature,
    weatherCode: weatherAnimState.weatherCode,
    time: timeLabel || latestCurrentWeather.time
  };

  try {
    localStorage.setItem(LS_LAST_CITY_KEY, JSON.stringify(latestCurrentWeather));
  } catch (err) {
    console.warn('Не вдалося зберегти останнє місто в localStorage:', err);
  }

  const mapped = mapWeatherCode(weatherAnimState.weatherCode);
  if (currentCityNameEl) {
    currentCityNameEl.textContent = `Місто: ${cityName}`;
  }
  if (currentTempMainEl && !Number.isNaN(weatherAnimState.temperature)) {
    const prefix = weatherAnimState.temperature > 0 ? '+' : '';
    currentTempMainEl.textContent = `${prefix}${weatherAnimState.temperature}°C`;
  }
  if (currentWeatherDescEl && !Number.isNaN(weatherAnimState.temperature)) {
    currentWeatherDescEl.textContent = `${mapped.label} (${describeTemp(weatherAnimState.temperature)})`;
  }
}

// Стрілкова функція переведення температури з градусів Цельсія у градуси Фаренгейта
const toFahrenheit = c => (c * 9) / 5 + 32;

// Стрілкова функція повертає коротку текстову оцінку температури
const describeTemp = temp => (temp < 0 ? 'морозно' : temp < 15 ? 'прохолодно' : 'тепло');

// Формує стабільний ідентифікатор міста для keyPath "id"
function makeCityId(name, lat, lon) {
  const slug = name.trim().toLowerCase().replace(/[^a-zа-яіїєґ0-9]+/gi, '-').replace(/^-|-$/g, '') || 'city';
  return `${slug}-${Number(lat).toFixed(2)}-${Number(lon).toFixed(2)}`;
}

// Зберігає масив міст у localStorage (синхронно через JSON.stringify)
function saveToLocalStorage(cities) {
  try {
    localStorage.setItem(LS_CITIES_KEY, JSON.stringify(cities));
  } catch (error) {
    console.error('Помилка запису в localStorage:', error);
  }
}

// Зчитує масив міст із localStorage з безпечним розбором JSON у try/catch
function loadFromLocalStorage() {
  try {
    const raw = localStorage.getItem(LS_CITIES_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : null;
  } catch (error) {
    console.error('Пошкоджені дані в localStorage:', error);
    return null;
  }
}

// Виводить повідомлення про стан локального сховища / IndexedDB для користувача
function setStorageStatus(message, isError = false) {
  if (!storageStatusEl) return;
  storageStatusEl.textContent = message;
  storageStatusEl.classList.toggle('error', isError);
}

// Відкриває базу даних IndexedDB та створює object store "cities" з keyPath "id" при потребі
function openDB() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB не підтримується у цьому середовищі'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = event => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains(STORE_CITIES)) {
        db.createObjectStore(STORE_CITIES, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Не вдалося відкрити IndexedDB'));
  });
}

// Додає або оновлює запис міста в object store "cities" за допомогою транзакції readwrite та put()
async function putCityItem(city) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_CITIES, 'readwrite');
    tx.objectStore(STORE_CITIES).put(city);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Помилка запису міста в IndexedDB'));
  });
}

// Повертає всі збережені міста з object store "cities" через транзакцію readonly та getAll()
async function getAllCityItems() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_CITIES, 'readonly');
    const request = tx.objectStore(STORE_CITIES).getAll();
    request.onsuccess = () => resolve(request.result || []);
    request.onerror = () => reject(request.error || new Error('Помилка читання міст з IndexedDB'));
  });
}

// Видаляє місто з object store "cities" за його ключем id через транзакцію readwrite та delete()
async function deleteCityItem(id) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_CITIES, 'readwrite');
    tx.objectStore(STORE_CITIES).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Помилка видалення міста з IndexedDB'));
  });
}

// Одноразово переносить дані з localStorage в IndexedDB, якщо сховище порожнє та міграція ще не виконана
async function migrateLocalStorageToIndexedDB() {
  const alreadyMigrated = localStorage.getItem(LS_MIGRATED_KEY) === 'true';
  const existingCities = await getAllCityItems();
  const lsCities = loadFromLocalStorage();

  if (existingCities.length === 0 && !alreadyMigrated) {
    const sourceList = lsCities && lsCities.length > 0 ? lsCities : defaultSavedCities;
    for (const city of sourceList) {
      await putCityItem(city);
    }
    localStorage.setItem(LS_MIGRATED_KEY, 'true');
    saveToLocalStorage(sourceList);
    setStorageStatus('Виконано одноразову міграцію міст із localStorage у IndexedDB ("cities").');
    return;
  }

  if (lsCities && lsCities.length > 0 && !alreadyMigrated) {
    for (const city of lsCities) {
      await putCityItem(city);
    }
    localStorage.setItem(LS_MIGRATED_KEY, 'true');
  }
}

// Перетворює числовий weather_code з Open-Meteo на текстовий опис та шлях до іконки
function mapWeatherCode(code) {
  if (code === null || code === undefined) {
    return { label: 'Немає даних про код погоди', icon: 'assets/img/partly-cloudy.svg' };
  }
  if (Object.prototype.hasOwnProperty.call(WEATHER_CODE_MAP, code)) {
    return WEATHER_CODE_MAP[code];
  }
  return { label: `Погодний код ${code}`, icon: 'assets/img/partly-cloudy.svg' };
}

// Підбирає іконку залежно від опису погоди
function resolveWeatherIcon(description) {
  const text = description.toLowerCase();
  if (text.includes('дощ') || text.includes('мряк') || text.includes('гроз')) {
    return 'assets/img/rain.svg';
  }
  if (text.includes('хмар') || text.includes('туман') || text.includes('сніг')) {
    return text.includes('мінлива') || text.includes('невелика') || text.includes('переважно')
      ? 'assets/img/partly-cloudy.svg'
      : 'assets/img/cloudy.svg';
  }
  return 'assets/img/sunny.svg';
}

// Повторно використовувана функція рендеру картки збереженого міста (з урахуванням Практикуму №7/11/13)
function renderCityCardElement(city, options = {}) {
  const { showDetailLink = true, onDelete = null, onSelectCanvas = null } = options;
  const card = document.createElement('article');
  card.className = 'saved-city-card';
  card.dataset.cityId = city.id;

  const infoWrap = document.createElement('div');

  const titleP = document.createElement('p');
  titleP.className = 'saved-city-title';
  titleP.textContent = city.name;

  const coordsP = document.createElement('p');
  coordsP.className = 'saved-city-coords';
  coordsP.textContent = `Координати: ${Number(city.lat).toFixed(2)}, ${Number(city.lon).toFixed(2)}`;

  const weatherP = document.createElement('p');
  weatherP.className = 'saved-city-weather';
  if (city.temperature !== null && city.temperature !== undefined) {
    const desc = mapWeatherCode(city.weatherCode).label;
    weatherP.textContent = `Останній прогноз: ${city.temperature}°C (${desc}), час: ${city.time || '—'}`;
  } else {
    weatherP.textContent = `Останній прогноз: очікує оновлення (${city.time || '—'})`;
  }

  infoWrap.append(titleP, coordsP, weatherP);

  const actionsDiv = document.createElement('div');
  actionsDiv.className = 'saved-city-actions';

  if (showDetailLink) {
    const detailLink = document.createElement('a');
    detailLink.href = `#/cities/${encodeURIComponent(city.id)}`;
    detailLink.setAttribute('data-link', '');
    detailLink.className = 'spa-link-btn';
    detailLink.textContent = 'Деталі';
    actionsDiv.append(detailLink);
  }

  if (onSelectCanvas) {
    const showBtn = document.createElement('button');
    showBtn.type = 'button';
    showBtn.className = 'secondary-btn';
    showBtn.textContent = 'На Canvas';
    showBtn.addEventListener('click', () => onSelectCanvas(city));
    actionsDiv.append(showBtn);
  }

  if (onDelete) {
    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'delete-city-btn';
    deleteBtn.textContent = 'Видалити';
    deleteBtn.addEventListener('click', () => onDelete(city));
    actionsDiv.append(deleteBtn);
  }

  card.append(infoWrap, actionsDiv);
  return card;
}

// Рендерить список збережених міст із IndexedDB у DOM через повторно використовувану картку
function renderSavedCities(cities) {
  if (!savedCitiesListEl) return;
  savedCitiesListEl.innerHTML = '';

  if (!cities || cities.length === 0) {
    const emptyP = document.createElement('p');
    emptyP.className = 'saved-city-coords';
    emptyP.textContent = 'Список збережених міст порожній. Додайте місто вище.';
    savedCitiesListEl.append(emptyP);
    return;
  }

  cities.forEach(city => {
    const card = renderCityCardElement(city, {
      showDetailLink: true,
      onSelectCanvas: selectedCity => {
        const code = selectedCity.weatherCode !== null && selectedCity.weatherCode !== undefined ? selectedCity.weatherCode : 0;
        const temp = selectedCity.temperature !== null && selectedCity.temperature !== undefined ? selectedCity.temperature : 20;
        updateCurrentWeatherVisuals(selectedCity.name, temp, code, selectedCity.time);
        startWeatherAnimation();
      },
      onDelete: async targetCity => {
        try {
          await deleteCityItem(targetCity.id);
          const updated = await getAllCityItems();
          saveToLocalStorage(updated);
          renderSavedCities(updated);
          setStorageStatus(`Місто «${targetCity.name}» видалено з IndexedDB.`);
          if (getCurrentSpaPath().startsWith('/cities')) {
            renderRouter();
          }
        } catch (error) {
          console.error('Помилка видалення міста:', error);
          setStorageStatus('Не вдалося видалити місто з локального сховища.', true);
        }
      }
    });

    savedCitiesListEl.append(card);
  });
}

// Завантажує та оновлює поточний прогноз для всіх збережених міст із IndexedDB через Open-Meteo
async function syncSavedCitiesWeather() {
  try {
    const cities = await getAllCityItems();
    if (!cities || cities.length === 0) return;

    for (const city of cities) {
      try {
        const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(city.lat)}&longitude=${encodeURIComponent(city.lon)}&current=temperature_2m,weather_code&timezone=auto`;
        const res = await fetch(url);
        if (!res.ok) continue;
        const json = await res.json();
        if (json && json.current) {
          const updatedCity = {
            ...city,
            temperature: json.current.temperature_2m,
            weatherCode: json.current.weather_code,
            time: json.current.time
          };
          await putCityItem(updatedCity);
        }
      } catch (innerErr) {
        console.warn(`Не вдалося оновити погоду для міста ${city.name}:`, innerErr);
      }
    }

    const refreshed = await getAllCityItems();
    saveToLocalStorage(refreshed);
    renderSavedCities(refreshed);
  } catch (error) {
    console.error('Помилка синхронізації міст з IndexedDB:', error);
  }
}

// Ініціалізує IndexedDB, міграцію з localStorage, миттєвий рендер зі сховища та фонове оновлення API
async function seedCitiesFromLocalServerIfEmpty() {
  try {
    const serverCities = await fetchCitiesFromLocalApi();
    for (const srvCity of serverCities) {
      const existing = await getAllCityItems();
      const found = existing.find(c => String(c.id) === String(srvCity.id));
      if (!found) {
        await putCityItem(srvCity);
      }
    }
    return serverCities;
  } catch (err) {
    console.warn('Локальний сервер /api/cities недоступний, використовуємо локальні дані:', err);
    return null;
  }
}

async function initSavedCitiesStorage() {
  try {
    await migrateLocalStorageToIndexedDB();
    await seedCitiesFromLocalServerIfEmpty();
    const storedCities = await getAllCityItems();
    saveToLocalStorage(storedCities);
    renderSavedCities(storedCities);
    setStorageStatus(`Завантажено ${storedCities.length} міст(а) з IndexedDB ("cities").`);
    if (storedCities.length > 0 && storedCities[0].weatherCode !== null) {
      updateCurrentWeatherVisuals(storedCities[0].name, storedCities[0].temperature, storedCities[0].weatherCode, storedCities[0].time);
    }
    await syncSavedCitiesWeather();
    if (getCurrentSpaPath().startsWith('/cities')) {
      renderRouter();
    }
  } catch (error) {
    console.error('IndexedDB недоступна або виникла помилка відкриття:', error);
    const fallbackCities = loadFromLocalStorage() || defaultSavedCities;
    renderSavedCities(fallbackCities);
    setStorageStatus(
      'IndexedDB недоступна у цьому режимі браузера — використано резервні дані localStorage.',
      true
    );
  }
}

// Керує видимістю індикатора завантаження та станом кнопки «Оновити»
function setLoadingState(isLoading) {
  if (loadingStatusEl) {
    loadingStatusEl.hidden = !isLoading;
  }
  if (refreshBtn) {
    refreshBtn.disabled = isLoading;
  }
}

// Відображає зрозуміле повідомлення про помилку користувачу у відповідному елементі
function showApiError(message) {
  if (apiErrorBannerEl) {
    apiErrorBannerEl.textContent = message;
    apiErrorBannerEl.hidden = false;
  }
}

// Ховає банер помилки перед новим запитом
function clearApiError() {
  if (apiErrorBannerEl) {
    apiErrorBannerEl.textContent = '';
    apiErrorBannerEl.hidden = true;
  }
}

// Виводить актуальні значення current.temperature_2m, current.weather_code та current.time з Open-Meteo
function renderCurrentWeatherFromApi(currentData) {
  if (!currentData || !apiCurrentSummaryEl) return;

  const tempValue = currentData.temperature_2m;
  const codeValue = currentData.weather_code;
  const timeValue = currentData.time;
  const mapped = mapWeatherCode(codeValue);

  apiCurrentSummaryEl.innerHTML = '';

  const titleP = document.createElement('p');
  titleP.textContent = `Open-Meteo (Київ): ${tempValue}°C (${mapped.label}, код ${codeValue})`;

  const timeP = document.createElement('p');
  timeP.textContent = `Час оновлення: ${timeValue}`;

  apiCurrentSummaryEl.append(titleP, timeP);
}

// Завантажує поточні дані погоди з Open-Meteo API (https://open-meteo.com/) через async/await і fetch
async function loadData() {
  setLoadingState(true);
  clearApiError();

  try {
    const response = await fetch(OPEN_METEO_URL);
    if (!response.ok) {
      throw new Error(`Помилка HTTP ${response.status} під час запиту до Open-Meteo`);
    }

    const data = await response.json();
    console.log('Відповідь Open-Meteo API:', data);

    if (!data || !data.current) {
      throw new Error('Некоректна структура відповіді Open-Meteo: відсутнє поле current');
    }

    renderCurrentWeatherFromApi(data.current);
    updateCurrentWeatherVisuals('Київ', data.current.temperature_2m, data.current.weather_code, data.current.time);

    const mappedCurrent = mapWeatherCode(data.current.weather_code);
    forecastApp.upsertApiTodayItem(
      Number(data.current.temperature_2m),
      mappedCurrent.label,
      mappedCurrent.icon
    );

    await syncSavedCitiesWeather();
    if (getCurrentSpaPath() === '/') {
      renderRouter();
    }
  } catch (error) {
    console.error('Помилка завантаження погоди з Open-Meteo:', error);
    showApiError('Не вдалося отримати прогноз погоди');
  } finally {
    setLoadingState(false);
  }
}

// =========================================================
// Практична робота №13: Клієнтська маршрутизація (Hash Router)
// =========================================================

// Повертає активний маршрут SPA з location.hash (наприклад, "#/cities/kyiv" -> "/cities/kyiv")
function getCurrentSpaPath() {
  const rawHash = location.hash || '';
  if (!rawHash.startsWith('#/')) {
    return '/';
  }
  return rawHash.slice(1) || '/';
}

// Зіставляє шлях із таблицею маршрутів і витягує параметри на кшталт :id
function matchRoute(path) {
  const pathParts = path.split('/').filter(Boolean);
  for (const route of routes) {
    const routeParts = route.path.split('/').filter(Boolean);
    if (routeParts.length !== pathParts.length) continue;
    const params = {};
    const isMatch = routeParts.every((part, i) => {
      if (part.startsWith(':')) {
        params[part.slice(1)] = decodeURIComponent(pathParts[i]);
        return true;
      }
      return part === pathParts[i];
    });
    if (isMatch) return { view: route.view, params };
  }
  return null;
}

// Допоміжна функція для шапки SPA-контейнера з швидкими переходами між маршрутами
function createSpaHeader(routeLabel, activePath) {
  const bar = document.createElement('div');
  bar.className = 'spa-route-bar';

  const badge = document.createElement('span');
  badge.className = 'spa-route-badge';
  badge.textContent = `Маршрут SPA: ${activePath} (${routeLabel})`;

  const navWrap = document.createElement('div');
  navWrap.className = 'spa-quick-links';

  const links = [
    { href: '#/', label: 'Головна (/)' },
    { href: '#/cities', label: 'Міста (/cities)' },
    { href: '#/cities/kyiv', label: 'Київ (/cities/kyiv)' },
    { href: '#/cities/lviv', label: 'Львів (/cities/lviv)' }
  ];

  links.forEach(item => {
    const a = document.createElement('a');
    a.href = item.href;
    a.setAttribute('data-link', '');
    a.className = 'spa-link-btn';
    a.textContent = item.label;
    navWrap.append(a);
  });

  bar.append(badge, navWrap);
  return bar;
}

// View "/" — поточний прогноз для останнього обраного міста (дані з fetch / localStorage / поточного стану)
async function renderHome(container) {
  container.innerHTML = '';
  container.append(createSpaHeader('Поточний прогноз', '/'));

  let state = latestCurrentWeather;
  try {
    const savedLast = localStorage.getItem(LS_LAST_CITY_KEY);
    if (savedLast) {
      const parsed = JSON.parse(savedLast);
      if (parsed && parsed.city) state = parsed;
    }
  } catch (_) {}

  const mapped = mapWeatherCode(state.weatherCode);
  const box = document.createElement('div');
  box.className = 'spa-detail-card';

  const h2 = document.createElement('h2');
  h2.textContent = `Поточний прогноз: ${state.city}`;

  const tempP = document.createElement('p');
  tempP.className = 'temp-main';
  tempP.style.color = '#0d3b66';
  const sign = Number(state.temperature) > 0 ? '+' : '';
  tempP.textContent = `${sign}${state.temperature}°C`;

  const descP = document.createElement('p');
  descP.textContent = `Стан: ${mapped.label} (код WMO ${state.weatherCode}), оновлено: ${state.time || '—'}`;

  box.append(h2, tempP, descP);
  container.append(box);
}

// View "/cities" — список збережених міст зі сховища "cities" (IndexedDB / localStorage)
async function renderCitiesList(container) {
  container.innerHTML = '';
  container.append(createSpaHeader('Збережені міста', '/cities'));

  const heading = document.createElement('h2');
  heading.textContent = 'Збережені міста (сховище "cities")';
  container.append(heading);

  let cities = [];
  try {
    cities = await getAllCityItems();
  } catch (_) {
    cities = loadFromLocalStorage() || defaultSavedCities;
  }

  if (!cities || cities.length === 0) {
    const emptyMsg = document.createElement('p');
    emptyMsg.textContent = 'У сховищі "cities" поки немає збережених міст.';
    container.append(emptyMsg);
    return;
  }

  const listGrid = document.createElement('div');
  listGrid.className = 'saved-cities-list';

  cities.forEach(city => {
    const card = renderCityCardElement(city, {
      showDetailLink: true,
      onSelectCanvas: selected => {
        const code = selected.weatherCode !== null && selected.weatherCode !== undefined ? selected.weatherCode : 0;
        const temp = selected.temperature !== null && selected.temperature !== undefined ? selected.temperature : 20;
        updateCurrentWeatherVisuals(selected.name, temp, code, selected.time);
        startWeatherAnimation();
        navigateTo('#/');
      }
    });
    listGrid.append(card);
  });

  container.append(listGrid);
}

// View "/cities/:id" — прогноз для конкретного збереженого міста за його координатами з IndexedDB
async function renderCityDetail(container, params) {
  const cityId = params.id;
  container.innerHTML = '';
  container.append(createSpaHeader(`Деталі міста (${cityId})`, `/cities/${cityId}`));

  let cities = [];
  try {
    cities = await getAllCityItems();
  } catch (_) {
    cities = loadFromLocalStorage() || defaultSavedCities;
  }

  const city = (cities || []).find(item => String(item.id) === String(cityId));
  if (!city) {
    const notFound = document.createElement('div');
    notFound.className = 'spa-not-found';
    notFound.innerHTML = `<h2>Місто з ідентифікатором «${escapeHtml(cityId)}» не знайдено</h2><p>Перейдіть до списку збережених міст або на головну сторінку.</p>`;
    const backLink = document.createElement('a');
    backLink.href = '#/cities';
    backLink.setAttribute('data-link', '');
    backLink.className = 'spa-link-btn';
    backLink.textContent = 'До списку міст';
    notFound.append(backLink);
    container.append(notFound);
    return;
  }

  const detailCard = document.createElement('div');
  detailCard.className = 'spa-detail-card';

  const h2 = document.createElement('h2');
  h2.textContent = `${city.name} (ID: ${city.id})`;

  const coordsP = document.createElement('p');
  coordsP.textContent = `Координати: широта ${Number(city.lat).toFixed(2)}, довгота ${Number(city.lon).toFixed(2)}`;

  const statusP = document.createElement('p');
  statusP.textContent = 'Завантаження актуального прогнозу за координатами...';

  detailCard.append(h2, coordsP, statusP);
  container.append(detailCard);

  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(city.lat)}&longitude=${encodeURIComponent(city.lon)}&current=temperature_2m,weather_code&timezone=auto`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (data && data.current) {
      const temp = data.current.temperature_2m;
      const code = data.current.weather_code;
      const time = data.current.time;
      const mapped = mapWeatherCode(code);

      statusP.textContent = `Актуальний прогноз: ${temp}°C (${mapped.label}, код ${code}), час: ${time}`;
      updateCurrentWeatherVisuals(city.name, temp, code, time);
      startWeatherAnimation();

      const updatedCity = { ...city, temperature: temp, weatherCode: code, time };
      await putCityItem(updatedCity);
      const refreshed = await getAllCityItems();
      saveToLocalStorage(refreshed);
      renderSavedCities(refreshed);
    }
  } catch (err) {
    console.warn('Помилка завантаження прогнозу для міста:', err);
    if (city.temperature !== null && city.temperature !== undefined) {
      const mapped = mapWeatherCode(city.weatherCode);
      statusP.textContent = `Офлайн/кеш: ${city.temperature}°C (${mapped.label}), час: ${city.time || '—'}`;
    } else {
      statusP.textContent = 'Не вдалося отримати актуальний прогноз за координатами.';
    }
  }
}

// View 404 — сторінка «Не знайдено» з посиланням на головну
async function renderNotFound(container, path) {
  container.innerHTML = '';
  container.append(createSpaHeader('404 — Не знайдено', path));

  const box = document.createElement('div');
  box.className = 'spa-not-found';

  const h2 = document.createElement('h2');
  h2.textContent = 'Сторінку не знайдено (404)';

  const p = document.createElement('p');
  p.textContent = `Маршрут «${path}» відсутній у таблиці маршрутів застосунку.`;

  const homeLink = document.createElement('a');
  homeLink.href = '#/';
  homeLink.setAttribute('data-link', '');
  homeLink.className = 'spa-link-btn';
  homeLink.textContent = 'Повернутися на головну';

  box.append(h2, p, homeLink);
  container.append(box);
}

// Таблиця маршрутів варіанта 1 ("Погодний дашборд"): головна, список міст та деталі міста за :id
const routes = [
  { path: '/', view: renderHome },
  { path: '/cities', view: renderCitiesList },
  { path: '/cities/:id', view: renderCityDetail }
];

// Підсвічує активне посилання у головному меню відповідно до поточного шляху SPA
function updateActiveNavLinks(activePath) {
  const navLinks = document.querySelectorAll('.main-nav a[data-link]');
  navLinks.forEach(link => {
    const href = link.getAttribute('href') || '';
    const linkPath = href.startsWith('#') ? href.slice(1) : href;
    const isActive =
      (linkPath === '/' && activePath === '/') ||
      (linkPath === '/cities' && activePath === '/cities') ||
      (linkPath.startsWith('/cities/') && activePath.startsWith('/cities/'));
    link.classList.toggle('spa-active', isActive);
  });
}

// Перемикає хеш-маршрут SPA
function navigateTo(hashHref) {
  if (location.hash === hashHref) {
    renderRouter();
  } else {
    location.hash = hashHref;
  }
}

// Головна функція рендеру поточного SPA-маршруту в контейнер #spa-router-view
async function renderRouter() {
  if (!spaRouterViewEl) return;
  const path = getCurrentSpaPath();
  updateActiveNavLinks(path);
  const matched = matchRoute(path);
  if (matched) {
    await matched.view(spaRouterViewEl, matched.params);
  } else {
    await renderNotFound(spaRouterViewEl, path);
  }
}

// Перехоплення кліків по посиланнях з атрибутом data-link для клієнтської навігації
document.addEventListener('click', event => {
  const link = event.target.closest('a[data-link]');
  if (!link) return;
  const href = link.getAttribute('href');
  if (!href || !href.startsWith('#/')) return;
  event.preventDefault();
  navigateTo(href);
});

window.addEventListener('hashchange', renderRouter);
window.addEventListener('DOMContentLoaded', renderRouter);

// Обробляє форму додавання/оновлення міста в IndexedDB ("cities") через put()
if (addCityForm) {
  addCityForm.addEventListener('submit', async event => {
    event.preventDefault();

    const name = savedCityNameInput ? savedCityNameInput.value.trim() : '';
    const lat = savedCityLatInput ? Number(savedCityLatInput.value) : NaN;
    const lon = savedCityLonInput ? Number(savedCityLonInput.value) : NaN;

    if (!name || Number.isNaN(lat) || Number.isNaN(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
      setStorageStatus('Вкажіть коректну назву міста та координати (lat: -90..90, lon: -180..180).', true);
      return;
    }

    const cityObj = {
      id: makeCityId(name, lat, lon),
      name,
      lat,
      lon,
      temperature: null,
      weatherCode: null,
      time: 'очікує синхронізації'
    };

    try {
      await putCityItem(cityObj);
      const updatedCities = await getAllCityItems();
      saveToLocalStorage(updatedCities);
      renderSavedCities(updatedCities);
      setStorageStatus(`Місто «${name}» збережено в IndexedDB.`);
      addCityForm.reset();
      await syncSavedCitiesWeather();
      if (getCurrentSpaPath().startsWith('/cities')) {
        renderRouter();
      }
    } catch (error) {
      console.error('Помилка збереження міста в IndexedDB:', error);
      setStorageStatus('Не вдалося зберегти місто в IndexedDB.', true);
    }
  });
}

if (syncCitiesBtn) {
  syncCitiesBtn.addEventListener('click', async () => {
    await syncSavedCitiesWeather();
    setStorageStatus('Прогноз для збережених міст оновлено.');
    if (getCurrentSpaPath().startsWith('/cities')) {
      renderRouter();
    }
  });
}

// Перевіряє поле tempC на подію input та задає власне повідомлення через setCustomValidity
function validateTempInput() {
  if (!tempInput) return true;
  const raw = tempInput.value.trim();
  if (raw === '') {
    tempInput.setCustomValidity('Вкажіть температуру у градусах Цельсія');
    if (tempErrorEl) tempErrorEl.textContent = 'Вкажіть температуру у градусах Цельсія';
    return false;
  }
  const value = Number(raw);
  if (Number.isNaN(value) || value < -50 || value > 50) {
    const msg = 'Температура поза реалістичним діапазоном';
    tempInput.setCustomValidity(msg);
    if (tempErrorEl) tempErrorEl.textContent = msg;
    return false;
  }
  tempInput.setCustomValidity('');
  if (tempErrorEl) tempErrorEl.textContent = '';
  return true;
}

// Перевіряє обов'язкове поле назви дня та оновлює підказку помилки
function validateDayInput() {
  if (!dayInput) return true;
  const dayVal = dayInput.value.trim();
  if (dayVal === '') {
    dayInput.setCustomValidity('Вкажіть назву дня');
    if (dayErrorEl) dayErrorEl.textContent = 'Поле «День тижня» є обов’язковим';
    return false;
  }
  dayInput.setCustomValidity('');
  if (dayErrorEl) dayErrorEl.textContent = '';
  return true;
}

if (tempInput) {
  tempInput.addEventListener('input', () => {
    validateTempInput();
  });
}

if (dayInput) {
  dayInput.addEventListener('input', () => {
    validateDayInput();
  });
}

// Обробляє надсилання форми та додає новий день у реактивний стан Vue без ручного рендеру карток
if (forecastForm) {
  forecastForm.addEventListener('submit', event => {
    event.preventDefault();

    const isDayValid = validateDayInput();
    const isTempValid = validateTempInput();
    if (!isDayValid || !isTempValid || !forecastForm.checkValidity()) {
      forecastForm.reportValidity();
      return;
    }

    const day = dayInput.value.trim();
    const tempC = Number(tempInput.value.trim());
    const description = descInput && descInput.value.trim() !== ''
      ? descInput.value.trim()
      : describeTemp(tempC);

    forecastApp.addForecastItem(day, tempC, description, resolveWeatherIcon(description));
    console.log(`Додано до прогнозу: ${day}, ${tempC}°C (${toFahrenheit(tempC)}°F)`);

    forecastForm.reset();
    if (dayErrorEl) dayErrorEl.textContent = '';
    if (tempErrorEl) tempErrorEl.textContent = '';
  });
}

// Знаходить день із максимальною tempC серед реактивного списку Vue за кліком на кнопку
if (hottestDayBtn && hottestDayOutput) {
  hottestDayBtn.addEventListener('click', () => {
    if (forecastApp.items.length === 0) {
      hottestDayOutput.textContent = 'Найтепліший день: немає даних у прогнозі.';
      return;
    }

    let hottest = forecastApp.items[0];
    for (const item of forecastApp.items) {
      if (item.tempC > hottest.tempC) {
        hottest = item;
      }
    }

    hottestDayOutput.textContent = `Найтепліший день: ${hottest.day} (${hottest.tempC}°C, ${hottest.description})`;
    console.log(`Найтепліший день: ${hottest.day} (${hottest.tempC}°C)`);
  });
}

if (refreshBtn) {
  refreshBtn.addEventListener('click', () => {
    loadData();
  });
}

// Керування анімацією Canvas (старт/стоп кнопкою або кліком по самому полотну)
if (toggleCanvasBtn) {
  toggleCanvasBtn.addEventListener('click', () => {
    if (weatherAnimState.isRunning) {
      stopWeatherAnimation();
    } else {
      startWeatherAnimation();
    }
  });
}

if (weatherCanvas) {
  weatherCanvas.addEventListener('click', () => {
    const demoCodes = [0, 2, 3, 63, 71];
    const currentIdx = demoCodes.indexOf(weatherAnimState.weatherCode);
    const nextCode = demoCodes[(currentIdx + 1) % demoCodes.length];
    updateCurrentWeatherVisuals('Київ (демо коду ' + nextCode + ')', weatherAnimState.temperature, nextCode);
  });
}

// Зупиняємо анімацію при приховуванні вкладки та відновлюємо при поверненні
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    stopWeatherAnimation();
  } else {
    startWeatherAnimation();
  }
});

window.addEventListener('beforeunload', () => {
  stopWeatherAnimation();
});

startWeatherAnimation();
initSavedCitiesStorage();
loadData();
renderRouter();

// Вивід переведення початкових даних у градуси Фаренгейта для контролю в консолі
for (const item of initialForecast) {
  const tempF = toFahrenheit(item.tempC);
  console.log(`${item.day}: ${item.tempC}°C = ${tempF}°F (${describeTemp(item.tempC)})`);
}
