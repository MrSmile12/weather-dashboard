// Перевірка підключення зовнішнього скрипта до сторінки
console.log('script.js підключено');

// Дані варіанта 1: масив об'єктів прогнозу на 7 днів
const weeklyForecast = [
  { day: 'Пт', temp: 19 },
  { day: 'Сб', temp: 18 },
  { day: 'Нд', temp: -2 },
  { day: 'Пн', temp: 20 },
  { day: 'Вт', temp: 22 },
  { day: 'Ср', temp: 20 },
  { day: 'Чт', temp: -1 }
];

// Обробляє масив прогнозу циклом for...of, позначає морозні дні (< 0) та виводить підсумок у консоль
function analyzeForecast(forecastList) {
  let sumTemp = 0;
  let frostDaysCount = 0;

  for (const item of forecastList) {
    sumTemp += item.temp;
    if (item.temp < 0) {
      frostDaysCount++;
      console.log(`${item.day}: ${item.temp}°C — морозно`);
    } else {
      console.log(`${item.day}: ${item.temp}°C`);
    }
  }

  const avgTemp = (sumTemp / forecastList.length).toFixed(1);
  console.log(`Кількість днів у прогнозі: ${forecastList.length}, морозних днів: ${frostDaysCount}, середня температура: ${avgTemp}°C`);
}

// Стрілкова функція переведення температури з градусів Цельсія у градуси Фаренгейта
const toFahrenheit = c => c * 9 / 5 + 32;

// Стрілкова функція повертає коротку текстову оцінку температури
const describeTemp = temp => (temp < 0 ? 'морозно' : temp < 15 ? 'прохолодно' : 'тепло');

analyzeForecast(weeklyForecast);

// Застосовуємо стрілкову функцію toFahrenheit до кожного дня
for (const item of weeklyForecast) {
  const tempF = toFahrenheit(item.temp);
  console.log(`${item.day}: ${item.temp}°C = ${tempF}°F (${describeTemp(item.temp)})`);
}
