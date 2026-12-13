// Перевірка підключення зовнішнього скрипта до сторінки
console.log('script.js підключено');

// Дані варіанта 1: масив об'єктів прогнозу на 7 днів із температурою та описом
const weeklyForecast = [
  { day: 'Пт', tempC: 19, description: 'Мінлива хмарність', icon: 'assets/img/partly-cloudy.svg' },
  { day: 'Сб', tempC: 18, description: 'Хмарно', icon: 'assets/img/cloudy.svg' },
  { day: 'Нд', tempC: -2, description: 'Мороз та короткочасний дощ', icon: 'assets/img/rain.svg' },
  { day: 'Пн', tempC: 20, description: 'Сонячно', icon: 'assets/img/sunny.svg' },
  { day: 'Вт', tempC: 22, description: 'Ясно', icon: 'assets/img/sunny.svg' },
  { day: 'Ср', tempC: 20, description: 'Невелика хмарність', icon: 'assets/img/partly-cloudy.svg' },
  { day: 'Чт', tempC: -1, description: 'Легкий мороз, сонячно', icon: 'assets/img/sunny.svg' }
];

// Вибираємо контейнер прогнозу, підсумок та елементи форми і кнопки варіанта 1
const forecastSection = document.querySelector('#forecast');
const cardsContainer = document.querySelector('#forecast-cards');
const avgTempEl = document.querySelector('#avg-temp');
const forecastForm = document.querySelector('#forecast-form');
const dayInput = document.querySelector('#day-input');
const tempInput = document.querySelector('#temp-input');
const descInput = document.querySelector('#desc-input');
const dayErrorEl = document.querySelector('#day-error');
const tempErrorEl = document.querySelector('#temp-error');
const hottestDayBtn = document.querySelector('#hottest-day-btn');
const hottestDayOutput = document.querySelector('#hottest-day-output');

// Видаляємо статичну картку-заглушку з HTML, щоб згенерувати список динамічно
const staticPlaceholderCard = cardsContainer.querySelector('.card');
if (staticPlaceholderCard) {
  staticPlaceholderCard.remove();
}

// Стрілкова функція переведення температури з градусів Цельсія у градуси Фаренгейта
const toFahrenheit = c => c * 9 / 5 + 32;

// Стрілкова функція повертає коротку текстову оцінку температури
const describeTemp = temp => (temp < 0 ? 'морозно' : temp < 15 ? 'прохолодно' : 'тепло');

// Підбирає іконку залежно від температури та опису погоди
function resolveWeatherIcon(tempC, description) {
  const text = description.toLowerCase();
  if (text.includes('дощ')) {
    return 'assets/img/rain.svg';
  }
  if (text.includes('хмар')) {
    return text.includes('мінлива') || text.includes('невелика')
      ? 'assets/img/partly-cloudy.svg'
      : 'assets/img/cloudy.svg';
  }
  if (tempC <= 0) {
    return 'assets/img/sunny.svg';
  }
  return 'assets/img/sunny.svg';
}

// Будує картки прогнозу з масиву в DOM та оновлює підсумкову середню температуру в p#avg-temp
function renderForecast(forecastList) {
  cardsContainer.innerHTML = '';

  let sumTemp = 0;
  let frostDaysCount = 0;

  forecastList.forEach(item => {
    sumTemp += item.tempC;

    const card = document.createElement('article');
    card.classList.add('card', 'forecast-card');
    card.dataset.day = item.day;
    card.dataset.tempC = String(item.tempC);

    if (item.tempC < 0) {
      card.classList.add('cold');
      frostDaysCount++;
    }

    const dayHeading = document.createElement('h3');
    dayHeading.textContent = item.day;

    const iconImg = document.createElement('img');
    iconImg.classList.add('weather-icon');
    iconImg.src = item.icon || resolveWeatherIcon(item.tempC, item.description);
    iconImg.setAttribute('alt', `${item.day}: ${item.description}`);

    const tempP = document.createElement('p');
    tempP.classList.add('forecast-temp');
    tempP.textContent = `${item.tempC}°C`;

    const descP = document.createElement('p');
    descP.classList.add('forecast-desc');
    descP.textContent = item.description;

    card.append(dayHeading, iconImg, tempP, descP);
    cardsContainer.append(card);
  });

  const avgTemp = forecastList.length > 0 ? (sumTemp / forecastList.length).toFixed(1) : '0.0';
  if (avgTempEl) {
    avgTempEl.textContent = `Середня температура за період: ${avgTemp}°C`;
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

// Обробляє подію input для поля tempC у реальному часі
if (tempInput) {
  tempInput.addEventListener('input', () => {
    validateTempInput();
  });
}

// Очищає помилку назви дня під час введення
if (dayInput) {
  dayInput.addEventListener('input', () => {
    validateDayInput();
  });
}

// Обробляє надсилання форми без перезавантаження сторінки, додає запис і перемальовує список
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

    const newEntry = {
      day,
      tempC,
      description,
      icon: resolveWeatherIcon(tempC, description)
    };

    weeklyForecast.push(newEntry);
    renderForecast(weeklyForecast);
    console.log(`Додано до прогнозу: ${day}, ${tempC}°C (${toFahrenheit(tempC)}°F)`);

    forecastForm.reset();
    if (dayErrorEl) dayErrorEl.textContent = '';
    if (tempErrorEl) tempErrorEl.textContent = '';
  });
}

// Знаходить день із максимальною tempC та виводить його в окремий елемент за кліком на кнопку
if (hottestDayBtn && hottestDayOutput) {
  hottestDayBtn.addEventListener('click', () => {
    if (weeklyForecast.length === 0) {
      hottestDayOutput.textContent = 'Найтепліший день: немає даних у прогнозі.';
      return;
    }

    let hottest = weeklyForecast[0];
    for (const item of weeklyForecast) {
      if (item.tempC > hottest.tempC) {
        hottest = item;
      }
    }

    hottestDayOutput.textContent = `Найтепліший день: ${hottest.day} (${hottest.tempC}°C, ${hottest.description})`;
    console.log(`Найтепліший день: ${hottest.day} (${hottest.tempC}°C)`);
  });
}

renderForecast(weeklyForecast);

// Застосовуємо стрілкову функцію toFahrenheit до кожного дня та виводимо у консоль
for (const item of weeklyForecast) {
  const tempF = toFahrenheit(item.tempC);
  console.log(`${item.day}: ${item.tempC}°C = ${tempF}°F (${describeTemp(item.tempC)})`);
}
