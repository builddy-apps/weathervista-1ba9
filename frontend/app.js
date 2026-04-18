const app = {
    state: {
        lat: null,
        lng: null,
        locationName: null,
        weatherData: null,
        forecastData: null,
        unit: localStorage.getItem('unit') || 'celsius',
        loading: false,
        refreshInterval: null
    },

    init() {
        this.els = {
            locationName: document.getElementById('location-name'),
            unitToggle: document.getElementById('unit-toggle'),
            currentTemp: document.getElementById('current-temp'),
            weatherDesc: document.getElementById('weather-desc'),
            feelsLike: document.getElementById('feels-like'),
            humidity: document.getElementById('humidity'),
            wind: document.getElementById('wind'),
            highLow: document.getElementById('high-low'),
            iconContainer: document.getElementById('weather-icon-container'),
            forecastContainer: document.getElementById('forecast-container'),
            loadingState: document.getElementById('loading-state'),
            weatherDisplay: document.getElementById('weather-display'),
            errorState: document.getElementById('error-state'),
            errorMessage: document.getElementById('error-message'),
            searchModal: document.getElementById('search-modal'),
            cityInput: document.getElementById('city-input'),
            gradientBg: document.getElementById('gradient-bg'),
            loadingDetail: document.getElementById('loading-detail')
        };

        this.els.unitToggle.addEventListener('click', () => this.toggleUnit());
        this.els.searchBtn.addEventListener('click', () => this.searchCity());
        this.els.cityInput.addEventListener('keypress', (e) => e.key === 'Enter' && this.searchCity());
        document.getElementById('location-btn').addEventListener('click', () => this.openSearch());
        document.getElementById('retry-btn').addEventListener('click', () => this.retry());

        this.loadPreferences();
        this.detectTimeOfDay();
        this.requestLocation();
        this.startAutoRefresh();
    },

    async loadPreferences() {
        try {
            const res = await fetch('/api/preferences');
            if (res.ok) {
                const data = await res.json();
                if (data.success && data.data.unit) {
                    this.state.unit = data.data.unit;
                    localStorage.setItem('unit', this.state.unit);
                }
            }
        } catch (err) { console.error('Preferences load failed:', err); }
        this.updateUnitDisplay();
    },

    updateUnitDisplay() {
        this.els.unitToggle.textContent = this.state.unit === 'celsius' ? '°C' : '°F';
        if (this.state.weatherData) this.renderCurrentWeather();
        if (this.state.forecastData) this.renderForecast();
    },

    async toggleUnit() {
        this.state.unit = this.state.unit === 'celsius' ? 'fahrenheit' : 'celsius';
        localStorage.setItem('unit', this.state.unit);
        this.updateUnitDisplay();
        try {
            await fetch('/api/preferences', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ unit: this.state.unit })
            });
        } catch (err) { console.error('Preferences save failed:', err); }
    },

    requestLocation() {
        if (!navigator.geolocation) return this.showError('Geolocation not supported by your browser.');

        this.els.loadingDetail.textContent = 'Requesting your location...';
        this.showLoading();

        navigator.geolocation.getCurrentPosition(
            (pos) => {
                this.state.lat = pos.coords.latitude;
                this.state.lng = pos.coords.longitude;
                this.state.locationName = 'Your Location';
                this.fetchWeather();
            },
            () => this.showError('Location access denied. Please search for a city manually.'),
            { timeout: 10000, enableHighAccuracy: true }
        );
    },

    async fetchWeather() {
        if (!this.state.lat || !this.state.lng) return this.showError('No location available.');

        this.els.loadingDetail.textContent = 'Fetching weather data...';

        try {
            const [currentRes, forecastRes] = await Promise.all([
                fetch(`/api/weather/current?lat=${this.state.lat}&lng=${this.state.lng}`),
                fetch(`/api/weather/forecast?lat=${this.state.lat}&lng=${this.state.lng}&days=3`)
            ]);

            if (!currentRes.ok || !forecastRes.ok) throw new Error('Weather API request failed');

            const currentData = await currentRes.json();
            const forecastData = await forecastRes.json();

            if (!currentData.success || !forecastData.success) {
                throw new Error(currentData.error || forecastData.error || 'Weather data unavailable');
            }

            this.state.weatherData = currentData.data;
            this.state.forecastData = forecastData.data;
            this.state.locationName = currentData.data.name || this.state.locationName;

            this.renderCurrentWeather();
            this.renderForecast();
            this.showWeatherDisplay();
        } catch (err) {
            console.error('Weather fetch error:', err);
            this.showError(err.message || 'Unable to fetch weather data. Please try again.');
        }
    },

    async searchCity() {
        const city = this.els.cityInput.value.trim();
        if (!city) return;

        this.closeSearch();
        this.els.loadingDetail.textContent = `Finding "${city}"...`;
        this.showLoading();

        try {
            const geoRes = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1`);
            const geoData = await geoRes.json();

            if (!geoData.results?.length) throw new Error(`City "${city}" not found.`);

            const loc = geoData.results[0];
            this.state.lat = loc.latitude;
            this.state.lng = loc.longitude;
            this.state.locationName = [loc.name, loc.admin1, loc.country].filter(Boolean).join(', ');
            await this.fetchWeather();
        } catch (err) {
            console.error('Search error:', err);
            this.showError(err.message || 'Failed to search for city.');
        }
    },

    renderCurrentWeather() {
        const data = this.state.weatherData;
        if (!data) return;

        const temp = this.convertTemp(data.main.temp);
        const feelsLike = this.convertTemp(data.main.feels_like);
        const condition = data.weather[0].main.toLowerCase();
        const windSpeed = Math.round(data.wind.speed * 3.6);

        this.els.locationName.textContent = this.state.locationName;
        this.els.weatherDesc.textContent = data.weather[0].description;
        this.els.feelsLike.textContent = `Feels like ${feelsLike}°`;
        this.els.humidity.textContent = `${data.main.humidity}%`;
        this.els.wind.textContent = `${windSpeed} km/h`;

        const dailyMax = this.state.forecastData?.list?.[0]?.main?.temp_max;
        const dailyMin = this.state.forecastData?.list?.[0]?.main?.temp_min;
        if (dailyMax && dailyMin) this.els.highLow.textContent = `${this.convertTemp(dailyMax)}° / ${this.convertTemp(dailyMin)}°`;

        this.animateNumber(this.els.currentTemp, temp);
        this.updateBackground(condition);
        if (window.createWeatherIcon) this.els.iconContainer.innerHTML = window.createWeatherIcon(condition);
        if (window.particleSystem) window.particleSystem.setWeatherCondition(condition);
    },

    renderForecast() {
        const data = this.state.forecastData;
        if (!data?.list) return;

        const dailyData = this.groupByDay(data.list);
        this.els.forecastContainer.innerHTML = '';

        Object.values(dailyData).slice(0, 3).forEach((day, i) => {
            const high = Math.max(...day.map(d => d.main.temp_max));
            const low = Math.min(...day.map(d => d.main.temp_min));
            const date = new Date(day[0].dt * 1000);
            const dayName = i === 0 ? 'Today' : date.toLocaleDateString('en-US', { weekday: 'long' });

            const card = document.createElement('div');
            card.className = 'glass-card forecast-card rounded-2xl p-5 stagger-enter';
            card.style.animationDelay = `${i * 0.1}s`;
            card.innerHTML = `
                <div class="flex items-center justify-between">
                    <div>
                        <p class="font-bold text-lg">${dayName}</p>
                        <p class="text-sm opacity-70">${date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</p>
                    </div>
                    <div class="text-right">
                        <p class="text-2xl font-bold">${this.convertTemp(high)}°</p>
                        <p class="text-sm opacity-70">${this.convertTemp(low)}°</p>
                    </div>
                </div>`;
            this.els.forecastContainer.appendChild(card);
        });
    },

    groupByDay(list) {
        return list.reduce((days, item) => {
            const date = new Date(item.dt * 1000).toDateString();
            (days[date] = days[date] || []).push(item);
            return days;
        }, {});
    },

    convertTemp(celsius) {
        return Math.round(this.state.unit === 'fahrenheit' ? (celsius * 9/5) + 32 : celsius);
    },

    animateNumber(el, value) {
        el.classList.remove('updating');
        void el.offsetWidth;
        el.textContent = value;
        el.classList.add('updating');
    },

    updateBackground(condition) {
        const hour = new Date().getHours();
        let bgClass = hour >= 5 && hour < 8 ? 'bg-dawn' : hour >= 8 && hour < 17 ? 'bg-day' : hour >= 17 && hour < 20 ? 'bg-sunset' : 'bg-night';
        
        if (['rain', 'drizzle', 'thunderstorm'].includes(condition)) {
            this.els.gradientBg.className = 'fixed inset-0 bg-slate-700 dark:from-slate-900 dark:to-slate-800 transition-all duration-1000';
        } else {
            this.els.gradientBg.className = `fixed inset-0 ${bgClass} transition-all duration-1000`;
        }
    },

    detectTimeOfDay() {
        this.updateBackground('clear');
    },

    showLoading() {
        this.els.loadingState.classList.remove('hidden');
        this.els.weatherDisplay.classList.add('hidden');
        this.els.errorState.classList.add('hidden');
    },

    showWeatherDisplay() {
        this.els.loadingState.classList.add('hidden');
        this.els.weatherDisplay.classList.remove('hidden');
        this.els.errorState.classList.add('hidden');
    },

    showError(msg) {
        this.els.loadingState.classList.add('hidden');
        this.els.weatherDisplay.classList.add('hidden');
        this.els.errorState.classList.remove('hidden');
        this.els.errorMessage.textContent = msg;
    },

    retry() {
        this.state.lat && this.state.lng ? this.fetchWeather() : this.requestLocation();
    },

    openSearch() {
        this.els.searchModal.classList.remove('hidden');
        this.els.cityInput.focus();
    },

    closeSearch() {
        this.els.searchModal.classList.add('hidden');
        this.els.cityInput.value = '';
    },

    startAutoRefresh() {
        if (this.state.refreshInterval) clearInterval(this.state.refreshInterval);
        this.state.refreshInterval = setInterval(() => {
            if (this.state.lat && this.state.lng) this.fetchWeather();
        }, 15 * 60 * 1000);
    }
};

document.addEventListener('DOMContentLoaded', () => app.init());