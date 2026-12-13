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

// Вибираємо контейнер прогнозу та елемент підсумку середньої температури
const forecastSection = document.querySelector('#forecast');
const cardsContainer = document.querySelector('#forecast-cards');
const avgTempEl = document.querySelector('#avg-temp');

// Видаляємо статичну картку-заглушку з HTML, щоб згенерувати список динамічно
const staticPlaceholderCard = cardsContainer.querySelector('.card');
if (staticPlaceholderCard) {
  staticPlaceholderCard.remove();
}

// Стрілкова функція переведення температури з градусів Цельсія у градуси Фаренгейта
const toFahrenheit = c => c * 9 / 5 + 32;

// Стрілкова функція повертає коротку текстову оцінку температури
const describeTemp = temp => (temp < 0 ? 'морозно' : temp < 15 ? 'прохолодно' : 'тепло');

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
      console.log(`${item.day}: ${item.tempC}°C — морозно`);
    } else {
      console.log(`${item.day}: ${item.tempC}°C`);
    }

    const dayHeading = document.createElement('h3');
    dayHeading.textContent = item.day;

    const iconImg = document.createElement('img');
    iconImg.classList.add('weather-icon');
    iconImg.src = item.icon;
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

  const avgTemp = (sumTemp / forecastList.length).toFixed(1);
  if (avgTempEl) {
    avgTempEl.textContent = `Середня температура за період: ${avgTemp}°C`;
  }

  console.log(`Кількість днів у прогнозі: ${forecastList.length}, морозних днів: ${frostDaysCount}, середня температура: ${avgTemp}°C`);
}

renderForecast(weeklyForecast);

// Застосовуємо стрілкову функцію toFahrenheit до кожного дня та виводимо у консоль
for (const item of weeklyForecast) {
  const tempF = toFahrenheit(item.tempC);
  console.log(`${item.day}: ${item.tempC}°C = ${tempF}°F (${describeTemp(item.tempC)})`);
}
