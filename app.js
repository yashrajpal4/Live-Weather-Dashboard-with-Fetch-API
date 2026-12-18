const API = {
  geocode: "https://geocoding-api.open-meteo.com/v1/search",
  forecast: "https://api.open-meteo.com/v1/forecast"
};

const weatherLabels = {
  0: ["Clear sky", "Clear"], 1: ["Mainly clear", "Clear"], 2: ["Partly cloudy", "Cloudy"], 3: ["Overcast", "Cloudy"],
  45: ["Foggy", "Fog"], 48: ["Rime fog", "Fog"], 51: ["Light drizzle", "Rain"], 53: ["Drizzle", "Rain"], 55: ["Heavy drizzle", "Rain"],
  56: ["Freezing drizzle", "Rain"], 57: ["Heavy freezing drizzle", "Rain"], 61: ["Light rain", "Rain"], 63: ["Rain", "Rain"], 65: ["Heavy rain", "Rain"],
  66: ["Freezing rain", "Rain"], 67: ["Heavy freezing rain", "Rain"], 71: ["Light snow", "Snow"], 73: ["Snow", "Snow"], 75: ["Heavy snow", "Snow"],
  77: ["Snow grains", "Snow"], 80: ["Light showers", "Showers"], 81: ["Rain showers", "Showers"], 82: ["Heavy showers", "Showers"],
  85: ["Snow showers", "Snow"], 86: ["Heavy snow showers", "Snow"], 95: ["Thunderstorm", "Storm"], 96: ["Thunderstorm with hail", "Storm"], 99: ["Thunderstorm with hail", "Storm"]
};

const form = document.querySelector("#weather-form");
const input = document.querySelector("#city-input");
const button = document.querySelector("#search-button");
const status = document.querySelector("#status");
const content = document.querySelector(".weather-content");
const currentCard = document.querySelector("#current-card");
const forecastSection = document.querySelector("#forecast-section");
const forecastGrid = document.querySelector("#forecast-grid");
const welcomeCard = document.querySelector("#welcome-card");
const timezone = document.querySelector("#timezone");

function weatherInfo(code) { return weatherLabels[code] || ["Changing skies", "Weather"]; }
function formatDay(date, options = { weekday: "short" }) { return new Date(`${date}T12:00:00`).toLocaleDateString(undefined, options); }
function setStatus(message, type = "") { status.textContent = message; status.className = `status ${type}`; }
function setLoading(isLoading) {
  button.disabled = isLoading;
  input.disabled = isLoading;
  content.setAttribute("aria-busy", String(isLoading));
  button.innerHTML = isLoading ? '<span class="spinner" aria-hidden="true"></span> Loading' : 'Search <span aria-hidden="true">→</span>';
}

async function findCity(name) {
  const response = await fetch(`${API.geocode}?name=${encodeURIComponent(name)}&count=1&language=en&format=json`);
  if (!response.ok) throw new Error("The city search service is not responding.");
  const data = await response.json();
  if (!data.results?.length) throw new Error("City not found. Try a nearby city or check the spelling.");
  const city = data.results[0];
  return { name: city.name, country: city.country, admin: city.admin1, lat: city.latitude, lon: city.longitude };
}

async function getWeather(lat, lon) {
  const params = new URLSearchParams({ latitude: lat, longitude: lon, current: "temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m", daily: "weather_code,temperature_2m_max,temperature_2m_min", forecast_days: "5", timezone: "auto" });
  const response = await fetch(`${API.forecast}?${params}`);
  if (!response.ok) throw new Error("Could not load the forecast right now.");
  return response.json();
}

function renderWeather(city, weather) {
  const [currentLabel, currentGroup] = weatherInfo(weather.current.weather_code);
  const unit = weather.current_units.temperature_2m || "°C";
  currentCard.innerHTML = `<div class="location-line"><div><p class="eyebrow">CURRENT CONDITIONS</p><h2>${city.name}</h2><p class="location-meta">${city.admin ? `${city.admin}, ` : ""}${city.country}</p></div><span class="condition-chip">${currentGroup}</span></div><div class="current-reading"><div class="weather-symbol" aria-hidden="true">${symbolFor(currentGroup)}</div><div><div class="temperature">${Math.round(weather.current.temperature_2m)}<sup>${unit}</sup></div><p class="condition-name">${currentLabel}</p></div></div><div class="metric-row"><div><span>Feels like</span><strong>${Math.round(weather.current.apparent_temperature)}${unit}</strong></div><div><span>Humidity</span><strong>${weather.current.relative_humidity_2m}%</strong></div><div><span>Wind</span><strong>${Math.round(weather.current.wind_speed_10m)} ${weather.current_units.wind_speed_10m}</strong></div></div>`;
  forecastGrid.innerHTML = weather.daily.time.map((date, index) => { const [label, group] = weatherInfo(weather.daily.weather_code[index]); return `<article class="forecast-card ${index === 0 ? "today" : ""}"><p class="forecast-day">${index === 0 ? "Today" : formatDay(date)}</p><div class="forecast-symbol" aria-hidden="true">${symbolFor(group)}</div><p class="forecast-label">${label}</p><div class="high-low"><strong>${Math.round(weather.daily.temperature_2m_max[index])}°</strong><span>${Math.round(weather.daily.temperature_2m_min[index])}°</span></div></article>`; }).join("");
  timezone.textContent = weather.timezone.replaceAll("_", " ");
  currentCard.hidden = false; forecastSection.hidden = false; welcomeCard.hidden = true;
}

function symbolFor(group) { return ({ Clear: "☼", Cloudy: "☁", Fog: "≋", Rain: "♢", Showers: "♢", Snow: "❄", Storm: "ϟ", Weather: "☼" })[group] || "☼"; }

async function searchCity(name) {
  const trimmed = name.trim();
  if (!trimmed) { setStatus("Type a city name to start your search.", "error"); input.focus(); return; }
  setLoading(true); setStatus("Looking up the latest conditions...", "loading");
  try {
    const city = await findCity(trimmed);
    const weather = await getWeather(city.lat, city.lon);
    renderWeather(city, weather); localStorage.setItem("skyline-last-city", city.name); input.value = city.name;
    setStatus(`Showing the latest forecast for ${city.name}.`, "success");
  } catch (error) {
    setStatus(error instanceof TypeError ? "Network problem. Check your connection and try again." : error.message, "error");
  } finally { setLoading(false); }
}

form.addEventListener("submit", (event) => { event.preventDefault(); searchCity(input.value); });
const lastCity = localStorage.getItem("skyline-last-city");
if (lastCity) { input.value = lastCity; searchCity(lastCity); }
