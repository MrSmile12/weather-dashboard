// Обрано Vue 3 (глобальна CDN-збірка без збірки та Node.js): реактивність через data()/computed
// та компоненти з props дозволяють оновлювати картки прогнозу без ручних DOM-маніпуляцій.
console.log('script.js підключено (Vue 3)');

// Ендпоінт публічного Open-Meteo API для поточної погоди в Києві (без ключа)
const OPEN_METEO_URL = 'https://api.open-meteo.com/v1/forecast?latitude=50.45&longitude=30.52&current=temperature_2m,weather_code&timezone=auto';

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

// Елементи форми, кнопки та блоку Open-Meteo
const forecastForm = document.querySelector('#forecast-form');
const dayInput = document.querySelector('#day-input');
const tempInput = document.querySelector('#temp-input');
const descInput = document.querySelector('#desc-input');
const dayErrorEl = document.querySelector('#day-error');
const tempErrorEl = document.querySelector('#temp-error');
const hottestDayBtn = document.querySelector('#hottest-day-btn');
const hottestDayOutput = document.querySelector('#hottest-day-output');
const refreshBtn = document.querySelector('#refresh-weather-btn');
const loadingStatusEl = document.querySelector('#loading-status');
const apiErrorBannerEl = document.querySelector('#api-error-banner');
const apiCurrentSummaryEl = document.querySelector('#api-current-summary');

// Стрілкова функція переведення температури з градусів Цельсія у градуси Фаренгейта
const toFahrenheit = c => (c * 9) / 5 + 32;

// Стрілкова функція повертає коротку текстову оцінку температури
const describeTemp = temp => (temp < 0 ? 'морозно' : temp < 15 ? 'прохолодно' : 'тепло');

// Перетворює числовий weather_code з Open-Meteo на текстовий опис та шлях до іконки
function mapWeatherCode(code) {
  if (Object.prototype.hasOwnProperty.call(WEATHER_CODE_MAP, code)) {
    return WEATHER_CODE_MAP[code];
  }
  return { label: `Погодний код ${code}`, icon: 'assets/img/partly-cloudy.svg' };
}

// Підбирає іконку залежно від температури та опису погоди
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
    const mappedCurrent = mapWeatherCode(data.current.weather_code);
    forecastApp.upsertApiTodayItem(
      Number(data.current.temperature_2m),
      mappedCurrent.label,
      mappedCurrent.icon
    );
  } catch (error) {
    console.error('Помилка завантаження погоди з Open-Meteo:', error);
    showApiError('Не вдалося отримати прогноз погоди');
  } finally {
    setLoadingState(false);
  }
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

loadData();

// Вивід переведення початкових даних у градуси Фаренгейта для контролю в консолі
for (const item of initialForecast) {
  const tempF = toFahrenheit(item.tempC);
  console.log(`${item.day}: ${item.tempC}°C = ${tempF}°F (${describeTemp(item.tempC)})`);
}
