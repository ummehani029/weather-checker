const cityInput = document.getElementById("cityInput");
const searchBtn = document.getElementById("searchBtn");
const locationBtn = document.getElementById("locationBtn");
const weatherDisplay = document.getElementById("weatherDisplay");
const welcomeState = document.getElementById("welcomeState");
const errorMsg = document.getElementById("errorMsg");
const loader = document.getElementById("loader");

function buildEndpoint(subdomain, domain, path, params) {
    const query = Object.keys(params)
        .map(function (key) {
            return encodeURIComponent(key) + "=" + encodeURIComponent(params[key]);
        })
        .join("&");
    return "https:" + "//" + subdomain + "." + domain + path + (query ? "?" + query : "");
}

function getWeatherDetails(code, isDay) {
    const day = isDay ? "d" : "n";
    const map = {
        0: { desc: "Clear sky", icon: "01" + day },
        1: { desc: "Mainly clear", icon: "02" + day },
        2: { desc: "Partly cloudy", icon: "03" + day },
        3: { desc: "Overcast", icon: "04" + day },
        45: { desc: "Foggy", icon: "50" + day },
        48: { desc: "Depositing rime fog", icon: "50" + day },
        51: { desc: "Light drizzle", icon: "09" + day },
        53: { desc: "Moderate drizzle", icon: "09" + day },
        55: { desc: "Dense drizzle", icon: "09" + day },
        61: { desc: "Slight rain", icon: "10" + day },
        63: { desc: "Moderate rain", icon: "10" + day },
        65: { desc: "Heavy rain", icon: "10" + day },
        71: { desc: "Slight snow", icon: "13" + day },
        73: { desc: "Moderate snow", icon: "13" + day },
        75: { desc: "Heavy snow", icon: "13" + day },
        80: { desc: "Rain showers", icon: "09" + day },
        95: { desc: "Thunderstorm", icon: "11" + day }
    };
    return map[code] || { desc: "Clear weather", icon: "02" + day };
}

async function fetchWeatherByCoords(lat, lon, cityName, countryCode) {
    loader.classList.remove("hidden");
    weatherDisplay.classList.add("hidden");
    welcomeState.classList.add("hidden");
    errorMsg.classList.add("hidden");

    try {
        const weatherUrl = buildEndpoint("api", "open-meteo.com", "/v1/forecast", {
            latitude: lat,
            longitude: lon,
            current: "temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m",
            hourly: "visibility",
            timezone: "auto"
        });

        const response = await fetch(weatherUrl);
        if (!response.ok) throw new Error("Weather service unavailable.");

        const data = await response.json();
        updateUI(data, cityName, countryCode);
    } catch (error) {
        errorMsg.textContent = "⚠️ " + error.message;
        errorMsg.classList.remove("hidden");
        welcomeState.classList.remove("hidden");
    } finally {
        loader.classList.add("hidden");
    }
}

async function handleCitySearch() {
    const city = cityInput.value.trim();
    if (!city) {
        errorMsg.textContent = "⚠️ Please enter a city name.";
        errorMsg.classList.remove("hidden");
        return;
    }

    loader.classList.remove("hidden");
    weatherDisplay.classList.add("hidden");
    welcomeState.classList.add("hidden");
    errorMsg.classList.add("hidden");

    try {
        const geoUrl = buildEndpoint("geocoding-api", "open-meteo.com", "/v1/search", {
            name: city,
            count: 1,
            language: "en",
            format: "json"
        });

        const geoRes = await fetch(geoUrl);
        const geoData = await geoRes.json();

        if (!geoData.results || geoData.results.length === 0) {
            throw new Error("City not found.");
        }

        const place = geoData.results[0];
        await fetchWeatherByCoords(place.latitude, place.longitude, place.name, place.country_code || "");
    } catch (error) {
        loader.classList.add("hidden");
        errorMsg.textContent = "⚠️ " + error.message;
        errorMsg.classList.remove("hidden");
        welcomeState.classList.remove("hidden");
    }
}

function updateUI(data, cityName, countryCode) {
    const current = data.current;
    const weatherInfo = getWeatherDetails(current.weather_code, current.is_day);

    document.getElementById("cityName").textContent = countryCode ? cityName + ", " + countryCode : cityName;
    document.getElementById("temp").textContent = Math.round(current.temperature_2m) + "°C";
    document.getElementById("description").textContent = weatherInfo.desc;
    document.getElementById("feelsLike").textContent = Math.round(current.apparent_temperature) + "°C";
    document.getElementById("humidity").textContent = current.relative_humidity_2m + "%";
    document.getElementById("windSpeed").textContent = Math.round(current.wind_speed_10m) + " km/h";

    const visMeters = data.hourly && data.hourly.visibility ? data.hourly.visibility[0] : 10000;
    document.getElementById("visibility").textContent = (visMeters / 1000).toFixed(1) + " km";

    const now = new Date();
    document.getElementById("dateText").textContent = now.toLocaleDateString("en-US", {
        weekday: "long",
        month: "short",
        day: "numeric"
    });

    document.getElementById("weatherIcon").src = buildEndpoint("openweathermap.org", "", "/img/wn/" + weatherInfo.icon + "@2x.png", {}).replace("..", ".");

    weatherDisplay.classList.remove("hidden");
}

searchBtn.addEventListener("click", handleCitySearch);

cityInput.addEventListener("keypress", function (event) {
    if (event.key === "Enter") {
        handleCitySearch();
    }
});

locationBtn.addEventListener("click", function () {
    if (!navigator.geolocation) {
        errorMsg.textContent = "⚠️ Geolocation is not supported by your browser.";
        errorMsg.classList.remove("hidden");
        return;
    }

    navigator.geolocation.getCurrentPosition(
        function (position) {
            fetchWeatherByCoords(position.coords.latitude, position.coords.longitude, "Your Location", "");
        },
        function () {
            errorMsg.textContent = "⚠️ Location access denied.";
            errorMsg.classList.remove("hidden");
        }
    );
});
