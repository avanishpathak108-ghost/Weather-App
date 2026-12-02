// Sky Cast — live weather via Open-Meteo (no API key)

const GEOCODE_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
const AIR_URL = 'https://air-quality-api.open-meteo.com/v1/air-quality';
const REVERSE_URL = 'https://api.bigdatacloud.net/data/reverse-geocode-client';

const NEARBY_OFFSETS = [
  [1.2, 0.8],
  [-0.9, 1.1],
  [0.5, -1.4]
];

const weatherCodes = {
  0: { condition: 'Clear Sky', icon: '☀' },
  1: { condition: 'Mainly Clear', icon: '☀' },
  2: { condition: 'Partly Cloudy', icon: '⛅' },
  3: { condition: 'Overcast', icon: '☁' },
  45: { condition: 'Fog', icon: '🌫' },
  48: { condition: 'Rime Fog', icon: '🌫' },
  51: { condition: 'Light Drizzle', icon: '🌦' },
  53: { condition: 'Drizzle', icon: '🌦' },
  55: { condition: 'Heavy Drizzle', icon: '🌧' },
  56: { condition: 'Freezing Drizzle', icon: '🌧' },
  57: { condition: 'Freezing Drizzle', icon: '🌧' },
  61: { condition: 'Light Rain', icon: '🌧' },
  63: { condition: 'Rainy', icon: '🌧' },
  65: { condition: 'Heavy Rain', icon: '🌧' },
  66: { condition: 'Freezing Rain', icon: '🌧' },
  67: { condition: 'Freezing Rain', icon: '🌧' },
  71: { condition: 'Light Snow', icon: '❄' },
  73: { condition: 'Snow', icon: '❄' },
  75: { condition: 'Heavy Snow', icon: '❄' },
  77: { condition: 'Snow Grains', icon: '❄' },
  80: { condition: 'Rain Showers', icon: '🌦' },
  81: { condition: 'Rain Showers', icon: '🌧' },
  82: { condition: 'Heavy Showers', icon: '🌧' },
  85: { condition: 'Snow Showers', icon: '❄' },
  86: { condition: 'Heavy Snow Showers', icon: '❄' },
  95: { condition: 'Thunderstorm', icon: '⛈' },
  96: { condition: 'Thunderstorm', icon: '⛈' },
  99: { condition: 'Thunderstorm', icon: '⛈' }
};

let searchRequestId = 0;

function weatherInfo(code) {
  return weatherCodes[code] || { condition: 'Unknown', icon: '☁' };
}

function round(value, digits) {
  if (value == null || Number.isNaN(Number(value))) return '--';
  return Number(value).toFixed(digits);
}

function formatHourLabel(isoString, isNow) {
  if (isNow) return 'Now';
  const date = new Date(isoString);
  let hours = date.getHours();
  const suffix = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  return `${hours} ${suffix}`;
}

function formatClock(isoString) {
  const date = new Date(isoString);
  let hours = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const suffix = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  return `${hours}:${minutes} ${suffix}`;
}

function formatDayLength(seconds) {
  if (seconds == null) return '--';
  const total = Math.round(seconds / 60);
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  return `${hours}h ${minutes}m`;
}

function dayNameFromDate(date, index) {
  if (index === 0) return 'Today';
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  return days[date.getDay()];
}

function monthDay(date) {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${months[date.getMonth()]} ${date.getDate()}`;
}

function longDate(date) {
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  return `${months[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
}

function getCurrentDate() {
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const now = new Date();
  return `${days[now.getDay()]}, ${months[now.getMonth()]} ${now.getDate()}, ${now.getFullYear()}`;
}

function updateDates() {
  const currentDate = getCurrentDate();
  document.querySelectorAll('.current-date').forEach(element => {
    element.textContent = currentDate;
  });
}

function showPage(pageId) {
  document.querySelectorAll('.page').forEach(page => {
    page.classList.toggle('active', page.id === `page-${pageId}`);
  });
  document.querySelectorAll('.nav-item').forEach(item => {
    item.classList.toggle('active', item.dataset.page === pageId);
  });
}

function showSearchMessage(message, type) {
  const searchBar = document.querySelector('.search-bar');
  if (!searchBar) return;

  const existing = document.querySelector('.search-message');
  if (existing) existing.remove();

  const messageDiv = document.createElement('div');
  messageDiv.className = `search-message ${type}`;
  messageDiv.textContent = message;
  searchBar.parentNode.insertBefore(messageDiv, searchBar.nextSibling);

  setTimeout(() => {
    messageDiv.remove();
  }, 5000);
}

function aqiMeta(aqi) {
  if (aqi == null) return { label: '--', advice: 'Air quality data is unavailable right now.' };
  if (aqi <= 50) return { label: 'Good', advice: 'Air quality is satisfactory. Outdoor activity is fine for most people.' };
  if (aqi <= 100) return { label: 'Moderate', advice: 'Unusually sensitive people should consider limiting prolonged outdoor exertion.' };
  if (aqi <= 150) return { label: 'Unhealthy for Sensitive', advice: 'Sensitive groups should reduce prolonged outdoor exertion.' };
  if (aqi <= 200) return { label: 'Unhealthy', advice: 'Sensitive groups should reduce prolonged outdoor exertion.' };
  if (aqi <= 300) return { label: 'Very Unhealthy', advice: 'Avoid outdoor activity. Wear a mask if you must go outside.' };
  return { label: 'Hazardous', advice: 'Stay indoors and keep windows closed. Outdoor exposure is dangerous.' };
}

function uvMeta(uv) {
  if (uv == null) return { label: '--', advice: 'UV data is unavailable.' };
  if (uv <= 2) return { label: 'Low', advice: 'Low UV. Sunglasses are optional today.' };
  if (uv <= 5) return { label: 'Moderate', advice: 'Wear sunscreen if you will be outside for a long time.' };
  if (uv <= 7) return { label: 'High', advice: 'Wear sunscreen and protective clothing when outdoors' };
  if (uv <= 10) return { label: 'Very High', advice: 'Limit midday sun. Use sunscreen and cover up.' };
  return { label: 'Extreme', advice: 'Avoid outdoor exposure during peak sun hours.' };
}

function pollutantStatus(kind, value) {
  if (value == null) return { label: '--', cls: 'good' };
  const limits = {
    pm25: [12, 35],
    pm10: [54, 154],
    o3: [54, 70],
    no2: [53, 100],
    so2: [35, 75],
    co: [4.4, 9.4]
  };
  const [moderate, high] = limits[kind];
  if (value <= moderate) return { label: 'Good', cls: 'good' };
  if (value <= high) return { label: 'Moderate', cls: 'moderate' };
  return { label: 'High', cls: 'high' };
}

function moonAge(date) {
  const synodic = 29.53058867;
  const knownNew = Date.UTC(2000, 0, 6, 18, 14, 0);
  const days = (date.getTime() - knownNew) / 86400000;
  return ((days % synodic) + synodic) % synodic;
}

function moonPhaseName(age) {
  if (age < 1.85) return 'New Moon';
  if (age < 7.38) return 'Waxing Crescent';
  if (age < 9.23) return 'First Quarter';
  if (age < 14.77) return 'Waxing Gibbous';
  if (age < 16.61) return 'Full Moon';
  if (age < 22.15) return 'Waning Gibbous';
  if (age < 23.99) return 'Last Quarter';
  return 'Waning Crescent';
}

function moonIllumination(age) {
  const synodic = 29.53058867;
  return Math.round((1 - Math.cos((2 * Math.PI * age) / synodic)) * 50);
}

function nextPhaseDates(fromDate) {
  const synodic = 29.53058867;
  const targets = [
    { name: 'New Moon', age: 0 },
    { name: 'First Quarter', age: synodic * 0.25 },
    { name: 'Full Moon', age: synodic * 0.5 },
    { name: 'Last Quarter', age: synodic * 0.75 }
  ];
  const currentAge = moonAge(fromDate);
  return targets.map(target => {
    let delta = target.age - currentAge;
    if (delta < -1) delta += synodic;
    if (delta < 0) delta += synodic;
    const date = new Date(fromDate.getTime() + delta * 86400000);
    return { name: target.name, date };
  }).sort((a, b) => a.date - b.date);
}

function moonClock(sunriseIso, age, isRise) {
  const sunrise = new Date(sunriseIso);
  const delayMinutes = age * 50.47;
  const rise = new Date(sunrise.getTime() + delayMinutes * 60000);
  const set = new Date(rise.getTime() + 12.42 * 3600000);
  return formatClock(isRise ? rise.toISOString() : set.toISOString());
}

function moonDistance(age) {
  const synodic = 29.53058867;
  const km = 385000 - 21000 * Math.cos((2 * Math.PI * age) / synodic);
  return `${Math.round(km).toLocaleString()} km`;
}

function currentHourIndex(hourlyTimes) {
  const now = Date.now();
  let index = 0;
  for (let i = 0; i < hourlyTimes.length; i++) {
    if (new Date(hourlyTimes[i]).getTime() <= now) index = i;
  }
  return index;
}

function toPpb(ugm3, molarMass) {
  if (ugm3 == null) return null;
  return (ugm3 * 24.45) / molarMass;
}

function toPpm(ugm3, molarMass) {
  if (ugm3 == null) return null;
  return ((ugm3 * 24.45) / molarMass) / 1000;
}

async function geocodeLocation(query) {
  const url = `${GEOCODE_URL}?name=${encodeURIComponent(query)}&count=1&language=en&format=json`;
  const response = await fetch(url);
  if (!response.ok) throw new Error('Location lookup failed');
  const data = await response.json();
  if (!data.results || !data.results.length) return null;
  const place = data.results[0];
  return {
    name: place.admin1 ? `${place.name}, ${place.country}` : `${place.name}, ${place.country}`,
    lat: place.latitude,
    lon: place.longitude
  };
}

async function fetchForecast(lat, lon) {
  const params = new URLSearchParams({
    latitude: lat,
    longitude: lon,
    current: 'temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,pressure_msl,wind_speed_10m',
    hourly: 'temperature_2m,weather_code,visibility,uv_index',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset,uv_index_max,daylight_duration',
    timezone: 'auto',
    forecast_days: '7',
    wind_speed_unit: 'kmh'
  });
  const response = await fetch(`${FORECAST_URL}?${params}`);
  if (!response.ok) throw new Error('Weather lookup failed');
  return response.json();
}

async function fetchAir(lat, lon) {
  const params = new URLSearchParams({
    latitude: lat,
    longitude: lon,
    current: 'pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone,uv_index,us_aqi'
  });
  const response = await fetch(`${AIR_URL}?${params}`);
  if (!response.ok) throw new Error('Air quality lookup failed');
  return response.json();
}

async function fetchNearby(lat, lon) {
  const points = [];
  for (const [dLat, dLon] of NEARBY_OFFSETS) {
    const nLat = lat + dLat;
    const nLon = lon + dLon;
    try {
      const geoRes = await fetch(`${REVERSE_URL}?latitude=${nLat}&longitude=${nLon}&localityLanguage=en`);
      const geo = geoRes.ok ? await geoRes.json() : {};
      const city = geo.city || geo.locality || geo.principalSubdivision || 'Nearby';
      points.push({ name: city, lat: nLat, lon: nLon });
    } catch (err) {
      points.push({ name: 'Nearby', lat: nLat, lon: nLon });
    }
  }

  const weatherRes = await fetch(`${FORECAST_URL}?latitude=${points.map(p => p.lat).join(',')}&longitude=${points.map(p => p.lon).join(',')}&current=temperature_2m,weather_code&timezone=auto`);
  const weatherJson = await weatherRes.json();
  const list = Array.isArray(weatherJson) ? weatherJson : [weatherJson];

  return points.map((point, i) => {
    const current = list[i] && list[i].current ? list[i].current : {};
    const info = weatherInfo(current.weather_code);
    return {
      name: point.name,
      temp: current.temperature_2m != null ? Math.round(current.temperature_2m) : '--',
      condition: info.condition
    };
  });
}

function updateHourly(container, forecast) {
  if (!container) return;
  const items = container.querySelectorAll('.hourly-item');
  const hourIndex = currentHourIndex(forecast.hourly.time);
  items.forEach((item, i) => {
    const idx = hourIndex + i;
    const time = forecast.hourly.time[idx];
    const temp = forecast.hourly.temperature_2m[idx];
    const info = weatherInfo(forecast.hourly.weather_code[idx]);
    if (!time) return;
    const timeEl = item.querySelector('.hour-time');
    const iconEl = item.querySelector('.hour-icon');
    const tempEl = item.querySelector('.hour-temp');
    if (timeEl) timeEl.textContent = formatHourLabel(time, i === 0);
    if (iconEl) iconEl.textContent = info.icon;
    if (tempEl) tempEl.textContent = `${Math.round(temp)}°`;
  });
}

function updateDailyForecast(forecast) {
  const cards = document.querySelectorAll('#page-forecast .forecast-card');
  cards.forEach((card, i) => {
    if (!forecast.daily.time[i]) return;
    const date = new Date(forecast.daily.time[i] + 'T00:00:00');
    const info = weatherInfo(forecast.daily.weather_code[i]);
    const dayEl = card.querySelector('.forecast-day');
    const iconEl = card.querySelector('.forecast-icon');
    const highEl = card.querySelector('.temp-high');
    const lowEl = card.querySelector('.temp-low');
    const conditionEl = card.querySelector('.forecast-condition');
    const rainEl = card.querySelector('.forecast-rain');
    if (dayEl) dayEl.textContent = dayNameFromDate(date, i);
    if (iconEl) iconEl.textContent = info.icon;
    if (highEl) highEl.textContent = `${Math.round(forecast.daily.temperature_2m_max[i])}°`;
    if (lowEl) lowEl.textContent = `${Math.round(forecast.daily.temperature_2m_min[i])}°`;
    if (conditionEl) conditionEl.textContent = info.condition;
    if (rainEl) rainEl.textContent = `${forecast.daily.precipitation_probability_max[i] ?? 0}%`;
  });
}

function buildNews(placeName, forecast, air) {
  const info = weatherInfo(forecast.current.weather_code);
  const high = Math.round(forecast.daily.temperature_2m_max[0]);
  const low = Math.round(forecast.daily.temperature_2m_min[0]);
  const rain = forecast.daily.precipitation_probability_max[0] ?? 0;
  const aqi = air.current && air.current.us_aqi;
  const uv = forecast.daily.uv_index_max[0];
  const weekendHigh = Math.round(Math.max(...forecast.daily.temperature_2m_max));
  const laterRain = Math.max(...forecast.daily.precipitation_probability_max.slice(1));

  return [
    { title: `${info.condition} in ${placeName.split(',')[0]} with a high of ${high}°C`, time: 'Updated just now' },
    { title: rain >= 50 ? `Rain likely today — ${rain}% chance of precipitation` : `Dry stretch likely today — only ${rain}% chance of rain`, time: 'Today' },
    { title: aqiMeta(aqi).label === '--' ? `Air quality update for ${placeName}` : `Air quality is ${aqiMeta(aqi).label} (AQI ${Math.round(aqi)})`, time: 'Today' },
    { title: `UV index peaks at ${Math.round(uv)} — ${uvMeta(uv).label}`, time: 'Today' },
    { title: laterRain >= 50 ? `Wet weather possible later this week` : `Milder conditions expected through the week, highs near ${weekendHigh}°C`, time: 'This week' },
    { title: `Overnight low around ${low}°C in ${placeName.split(',')[0]}`, time: 'Tonight' }
  ];
}

function updateNews(items) {
  const todayNews = document.querySelector('#page-today .news-item .news-title');
  const todayTime = document.querySelector('#page-today .news-item .news-time');
  if (todayNews && items[0]) todayNews.textContent = items[0].title;
  if (todayTime && items[0]) todayTime.textContent = items[0].time;

  const newsRows = document.querySelectorAll('#page-news .news-item');
  newsRows.forEach((row, i) => {
    const title = row.querySelector('.news-title');
    const time = row.querySelector('.news-time');
    if (items[i] && title) title.textContent = items[i].title;
    if (items[i] && time) time.textContent = items[i].time;
  });
}

function updateAirQuality(air) {
  const current = air.current || {};
  const aqi = current.us_aqi != null ? Math.round(current.us_aqi) : null;
  const meta = aqiMeta(aqi);
  const aqiValue = document.querySelector('.aqi-value');
  const aqiTitle = document.querySelector('.aqi-status h4');
  const aqiText = document.querySelector('.aqi-status p');
  if (aqiValue) aqiValue.textContent = aqi == null ? '--' : aqi;
  if (aqiTitle) aqiTitle.textContent = meta.label;
  if (aqiText) aqiText.textContent = meta.advice;

  const pm25 = current.pm2_5;
  const pm10 = current.pm10;
  const o3 = toPpb(current.ozone, 48);
  const no2 = toPpb(current.nitrogen_dioxide, 46.01);
  const so2 = toPpb(current.sulphur_dioxide, 64.07);
  const co = toPpm(current.carbon_monoxide, 28.01);

  const values = [
    { kind: 'pm25', text: pm25 == null ? '--' : `${Math.round(pm25)} µg/m³` },
    { kind: 'pm10', text: pm10 == null ? '--' : `${Math.round(pm10)} µg/m³` },
    { kind: 'o3', text: o3 == null ? '--' : `${Math.round(o3)} ppb` },
    { kind: 'no2', text: no2 == null ? '--' : `${Math.round(no2)} ppb` },
    { kind: 'so2', text: so2 == null ? '--' : `${Math.round(so2)} ppb` },
    { kind: 'co', text: co == null ? '--' : `${round(co, 1)} ppm` }
  ];

  document.querySelectorAll('.pollutant-card').forEach((card, i) => {
    const row = values[i];
    if (!row) return;
    const valueEl = card.querySelector('.pollutant-value');
    const statusEl = card.querySelector('.pollutant-status');
    const numeric = [pm25, pm10, o3, no2, so2, co][i];
    const status = pollutantStatus(row.kind, numeric);
    if (valueEl) valueEl.textContent = row.text;
    if (statusEl) {
      statusEl.textContent = status.label;
      statusEl.className = `pollutant-status ${status.cls}`;
    }
  });

  const recs = [
    aqi != null && aqi > 100
      ? ['Wear a Mask', 'Use N95 masks when outdoors to reduce exposure to pollutants']
      : ['Outdoor Activity', 'Air is acceptable for most outdoor plans today'],
    aqi != null && aqi > 150
      ? ['Stay Indoors', 'Limit outdoor activities, especially during peak pollution hours']
      : ['Sensitive Groups', 'People with lung or heart conditions should watch how they feel outdoors'],
    aqi != null && aqi > 150
      ? ['Keep Windows Closed', 'Close windows to prevent outdoor air from entering your home']
      : ['Ventilation', 'It is fine to air out indoor spaces if local conditions stay in this range']
  ];
  document.querySelectorAll('.recommendation-card').forEach((card, i) => {
    const title = card.querySelector('.rec-title');
    const text = card.querySelector('.rec-text');
    if (title) title.textContent = recs[i][0];
    if (text) text.textContent = recs[i][1];
  });
}

function updateSunMoon(forecast, air) {
  const sunrise = forecast.daily.sunrise[0];
  const sunset = forecast.daily.sunset[0];
  const daylight = forecast.daily.daylight_duration[0];
  const sunValues = document.querySelectorAll('#page-sun-moon .sun-detail .detail-value');
  if (sunValues[0]) sunValues[0].textContent = formatClock(sunrise);
  if (sunValues[1]) sunValues[1].textContent = formatClock(sunset);
  if (sunValues[2]) sunValues[2].textContent = formatDayLength(daylight);
  if (sunValues[3] && sunrise && sunset) {
    const noon = new Date((new Date(sunrise).getTime() + new Date(sunset).getTime()) / 2);
    sunValues[3].textContent = formatClock(noon.toISOString());
  }

  const now = new Date();
  const age = moonAge(now);
  const phaseName = document.querySelector('.moon-phase .phase-name');
  const phaseDate = document.querySelector('.moon-phase .phase-date');
  if (phaseName) phaseName.textContent = moonPhaseName(age);
  if (phaseDate) phaseDate.textContent = longDate(now);

  const moonValues = document.querySelectorAll('#page-sun-moon .moon-detail .detail-value');
  if (moonValues[0]) moonValues[0].textContent = moonClock(sunrise, age, true);
  if (moonValues[1]) moonValues[1].textContent = moonClock(sunrise, age, false);
  if (moonValues[2]) moonValues[2].textContent = `${moonIllumination(age)}%`;
  if (moonValues[3]) moonValues[3].textContent = moonDistance(age);

  const phases = nextPhaseDates(now);
  document.querySelectorAll('.phase-card').forEach((card, i) => {
    const label = card.querySelector('.phase-label');
    const date = card.querySelector('.phase-date');
    if (phases[i] && label) label.textContent = phases[i].name;
    if (phases[i] && date) date.textContent = monthDay(phases[i].date);
  });

  const hourIndex = currentHourIndex(forecast.hourly.time);
  const uvNow = (air.current && air.current.uv_index) != null
    ? air.current.uv_index
    : forecast.hourly.uv_index[hourIndex];
  const uv = uvNow != null ? uvNow : forecast.daily.uv_index_max[0];
  const uvInfo = uvMeta(uv);
  const uvValue = document.querySelector('.uv-value');
  const uvLabel = document.querySelector('.uv-label');
  const uvParagraphs = document.querySelectorAll('.uv-info p');
  if (uvValue) uvValue.textContent = uv == null ? '--' : Math.round(uv);
  if (uvLabel) uvLabel.textContent = uvInfo.label;
  if (uvParagraphs[0]) uvParagraphs[0].textContent = uvInfo.advice;
  if (uvParagraphs[1]) uvParagraphs[1].textContent = 'Peak UV hours: 10 AM - 4 PM';
}

function updateRadar(lat, lon, nearby) {
  const radarMap = document.querySelector('.radar-map');
  if (radarMap) {
    radarMap.innerHTML = `<iframe title="Weather radar" src="https://www.rainviewer.com/map.html?loc=${lat},${lon},6&oFa=0&oC=0&oU=0&oCS=1&oF=0&oAP=1&c=1&o=83&lm=1&layer=radar&sm=1&sn=1" style="width:100%;height:400px;border:0;border-radius:4px;"></iframe>`;
  }
  document.querySelectorAll('.nearby-card').forEach((card, i) => {
    if (!nearby[i]) return;
    const city = card.querySelector('.nearby-city');
    const temp = card.querySelector('.nearby-temp');
    const condition = card.querySelector('.nearby-condition');
    if (city) city.textContent = nearby[i].name;
    if (temp) temp.textContent = `${nearby[i].temp}°C`;
    if (condition) condition.textContent = nearby[i].condition;
  });
}

function updateWeatherData(place, forecast, air, nearby) {
  const locationName = document.querySelector('.location-name');
  if (locationName) locationName.textContent = place.name;

  const hourIndex = currentHourIndex(forecast.hourly.time);
  const current = forecast.current;
  const info = weatherInfo(current.weather_code);
  const visibilityKm = forecast.hourly.visibility[hourIndex] != null
    ? forecast.hourly.visibility[hourIndex] / 1000
    : null;
  const uv = forecast.daily.uv_index_max[0];

  const tempElement = document.querySelector('.temperature');
  const iconElement = document.querySelector('.weather-icon');
  const conditionElement = document.querySelector('.condition');
  const weatherDetails = document.querySelector('.weather-details');
  const feelsLikeElement = weatherDetails ? weatherDetails.querySelector('.detail-row:nth-child(1) .detail-value') : null;
  const humidityElement = weatherDetails ? weatherDetails.querySelector('.detail-row:nth-child(2) .detail-value') : null;
  const windElement = weatherDetails ? weatherDetails.querySelector('.detail-row:nth-child(3) .detail-value') : null;
  const pressureElement = weatherDetails ? weatherDetails.querySelector('.detail-row:nth-child(4) .detail-value') : null;
  const visibilityElement = weatherDetails ? weatherDetails.querySelector('.detail-row:nth-child(5) .detail-value') : null;
  const uvElement = weatherDetails ? weatherDetails.querySelector('.detail-row:nth-child(6) .detail-value') : null;

  if (tempElement) tempElement.textContent = `${Math.round(current.temperature_2m)}°C`;
  if (iconElement) iconElement.textContent = info.icon;
  if (conditionElement) conditionElement.textContent = info.condition;
  if (feelsLikeElement) feelsLikeElement.textContent = `${Math.round(current.apparent_temperature)}°C`;
  if (humidityElement) humidityElement.textContent = `${Math.round(current.relative_humidity_2m)}%`;
  if (windElement) windElement.textContent = `${Math.round(current.wind_speed_10m)} km/h`;
  if (pressureElement) pressureElement.textContent = `${Math.round(current.pressure_msl)} hPa`;
  if (visibilityElement) visibilityElement.textContent = `${visibilityKm == null ? '--' : Math.round(visibilityKm)} km`;
  if (uvElement) uvElement.textContent = uv == null ? '--' : Math.round(uv);

  updateHourly(document.querySelector('#page-today .hourly-forecast'), forecast);
  updateHourly(document.querySelector('#page-forecast .hourly-forecast'), forecast);
  updateDailyForecast(forecast);
  updateNews(buildNews(place.name, forecast, air));
  updateAirQuality(air);
  updateSunMoon(forecast, air);
  updateRadar(place.lat, place.lon, nearby);
}

async function loadLocation(query, successMessage) {
  const requestId = ++searchRequestId;
  showSearchMessage('Loading weather...', 'success');
  try {
    const place = await geocodeLocation(query);
    if (requestId !== searchRequestId) return;
    if (!place) {
      showSearchMessage('Location not found. Try another city name.', 'error');
      return;
    }

    const [forecast, air] = await Promise.all([
      fetchForecast(place.lat, place.lon),
      fetchAir(place.lat, place.lon)
    ]);
    if (requestId !== searchRequestId) return;

    let nearby = [];
    try {
      nearby = await fetchNearby(place.lat, place.lon);
    } catch (err) {
      nearby = [];
    }
    if (requestId !== searchRequestId) return;

    updateWeatherData(place, forecast, air, nearby);
    showSearchMessage(successMessage || `Location updated to ${place.name}`, 'success');
  } catch (err) {
    if (requestId !== searchRequestId) return;
    showSearchMessage('Could not load weather. Check your connection and try again.', 'error');
  }
}

function handleSearch() {
  const searchInput = document.querySelector('.search-input');
  if (!searchInput) return;
  const searchTerm = searchInput.value.trim();
  if (!searchTerm) {
    showSearchMessage('Enter a city name to search.', 'error');
    return;
  }
  loadLocation(searchTerm);
  searchInput.value = '';
}

document.addEventListener('DOMContentLoaded', function() {
  updateDates();

  document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', function(e) {
      e.preventDefault();
      showPage(this.dataset.page);
    });
  });

  const searchButton = document.querySelector('.search-button');
  if (searchButton) {
    searchButton.addEventListener('click', handleSearch);
  }

  const searchInput = document.querySelector('.search-input');
  if (searchInput) {
    searchInput.addEventListener('keypress', function(e) {
      if (e.key === 'Enter') {
        handleSearch();
      }
    });
  }

  loadLocation('Delhi', 'Showing live weather for Delhi, India');
});
