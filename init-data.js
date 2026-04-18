import Database from 'better-sqlite3';
import fs from 'fs';

// Create data directory if it doesn't exist
fs.mkdirSync('data', { recursive: true });

// Open database at same path as main app
const db = new Database('./data/app.db');

// Enable WAL mode for performance
db.pragma('journal_mode = WAL');

// Ensure tables exist
db.exec(`
    CREATE TABLE IF NOT EXISTS preferences (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS weather_cache (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        lat REAL NOT NULL,
        lng REAL NOT NULL,
        data_type TEXT NOT NULL,
        data TEXT NOT NULL,
        expiry TEXT NOT NULL,
        created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS locations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        lat REAL NOT NULL,
        lng REAL NOT NULL,
        created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_weather_cache_lookup ON weather_cache(lat, lng, data_type, expiry);
`);

// Check if already seeded
const count = db.prepare('SELECT COUNT(*) as count FROM locations').get();
if (count.count > 0) {
    console.log('Data already seeded, skipping...');
    process.exit(0);
}

// Helper to generate future timestamp for cache expiry
function getExpiry(minutesFromNow = 15) {
    const expiry = new Date(Date.now() + minutesFromNow * 60000);
    return expiry.toISOString().replace('T', ' ').substring(0, 19);
}

// Helper to generate past timestamp
function getPastTimestamp(daysAgo) {
    const date = new Date(Date.now() - daysAgo * 86400000);
    return date.toISOString().replace('T', ' ').substring(0, 19);
}

// Current weather data templates
const currentWeatherData = {
    san_francisco: {
        coord: { lat: 37.7749, lon: -122.4194 },
        weather: [{ id: 801, main: 'Clouds', description: 'few clouds', icon: '02d' }],
        main: { temp: 16.8, feels_like: 15.2, temp_min: 14.1, temp_max: 19.3, pressure: 1015, humidity: 78 },
        wind: { speed: 5.7, deg: 260, gust: 8.9 },
        clouds: { all: 20 },
        visibility: 10000,
        name: 'San Francisco',
        cod: 200
    },
    new_york: {
        coord: { lat: 40.7128, lon: -74.0060 },
        weather: [{ id: 500, main: 'Rain', description: 'light rain', icon: '10d' }],
        main: { temp: 12.3, feels_like: 10.1, temp_min: 10.8, temp_max: 14.7, pressure: 1008, humidity: 85 },
        wind: { speed: 7.2, deg: 180, gust: 11.4 },
        clouds: { all: 75 },
        visibility: 8000,
        name: 'New York',
        cod: 200
    },
    london: {
        coord: { lat: 51.5074, lon: -0.1278 },
        weather: [{ id: 803, main: 'Clouds', description: 'broken clouds', icon: '04d' }],
        main: { temp: 11.5, feels_like: 9.8, temp_min: 9.2, temp_max: 13.1, pressure: 1020, humidity: 82 },
        wind: { speed: 4.3, deg: 220, gust: 7.1 },
        clouds: { all: 68 },
        visibility: 10000,
        name: 'London',
        cod: 200
    },
    tokyo: {
        coord: { lat: 35.6762, lon: 139.6503 },
        weather: [{ id: 800, main: 'Clear', description: 'clear sky', icon: '01d' }],
        main: { temp: 22.4, feels_like: 21.8, temp_min: 19.6, temp_max: 25.1, pressure: 1018, humidity: 55 },
        wind: { speed: 3.1, deg: 90, gust: 5.2 },
        clouds: { all: 0 },
        visibility: 10000,
        name: 'Tokyo',
        cod: 200
    },
    paris: {
        coord: { lat: 48.8566, lon: 2.3522 },
        weather: [{ id: 802, main: 'Clouds', description: 'scattered clouds', icon: '03d' }],
        main: { temp: 14.2, feels_like: 13.1, temp_min: 11.8, temp_max: 16.5, pressure: 1017, humidity: 70 },
        wind: { speed: 5.8, deg: 200, gust: 9.3 },
        clouds: { all: 45 },
        visibility: 10000,
        name: 'Paris',
        cod: 200
    },
    sydney: {
        coord: { lat: -33.8688, lon: 151.2093 },
        weather: [{ id: 801, main: 'Clouds', description: 'few clouds', icon: '02d' }],
        main: { temp: 24.7, feels_like: 24.1, temp_min: 21.3, temp_max: 27.2, pressure: 1012, humidity: 62 },
        wind: { speed: 6.4, deg: 170, gust: 10.1 },
        clouds: { all: 15 },
        visibility: 10000,
        name: 'Sydney',
        cod: 200
    }
};

// Forecast data templates (3-day)
const forecastData = {
    san_francisco: {
        cod: '200',
        city: { name: 'San Francisco', country: 'US' },
        list: [
            { dt: Date.now() / 1000, main: { temp: 16.8, temp_min: 14.1, temp_max: 19.3 }, weather: [{ description: 'few clouds', icon: '02d' }] },
            { dt: Date.now() / 1000 + 86400, main: { temp: 17.2, temp_min: 14.5, temp_max: 20.1 }, weather: [{ description: 'clear sky', icon: '01d' }] },
            { dt: Date.now() / 1000 + 172800, main: { temp: 15.9, temp_min: 13.2, temp_max: 18.7 }, weather: [{ description: 'scattered clouds', icon: '03d' }] }
        ]
    },
    new_york: {
        cod: '200',
        city: { name: 'New York', country: 'US' },
        list: [
            { dt: Date.now() / 1000, main: { temp: 12.3, temp_min: 10.8, temp_max: 14.7 }, weather: [{ description: 'light rain', icon: '10d' }] },
            { dt: Date.now() / 1000 + 86400, main: { temp: 14.1, temp_min: 11.9, temp_max: 16.3 }, weather: [{ description: 'overcast clouds', icon: '04d' }] },
            { dt: Date.now() / 1000 + 172800, main: { temp: 13.5, temp_min: 11.2, temp_max: 15.8 }, weather: [{ description: 'clear sky', icon: '01d' }] }
        ]
    },
    london: {
        cod: '200',
        city: { name: 'London', country: 'GB' },
        list: [
            { dt: Date.now() / 1000, main: { temp: 11.5, temp_min: 9.2, temp_max: 13.1 }, weather: [{ description: 'broken clouds', icon: '04d' }] },
            { dt: Date.now() / 1000 + 86400, main: { temp: 10.8, temp_min: 8.5, temp_max: 12.7 }, weather: [{ description: 'light rain', icon: '10d' }] },
            { dt: Date.now() / 1000 + 172800, main: { temp: 12.1, temp_min: 9.8, temp_max: 14.2 }, weather: [{ description: 'few clouds', icon: '02d' }] }
        ]
    },
    tokyo: {
        cod: '200',
        city: { name: 'Tokyo', country: 'JP' },
        list: [
            { dt: Date.now() / 1000, main: { temp: 22.4, temp_min: 19.6, temp_max: 25.1 }, weather: [{ description: 'clear sky', icon: '01d' }] },
            { dt: Date.now() / 1000 + 86400, main: { temp: 23.1, temp_min: 20.2, temp_max: 26.3 }, weather: [{ description: 'few clouds', icon: '02d' }] },
            { dt: Date.now() / 1000 + 172800, main: { temp: 21.8, temp_min: 18.9, temp_max: 24.7 }, weather: [{ description: 'scattered clouds', icon: '03d' }] }
        ]
    },
    paris: {
        cod: '200',
        city: { name: 'Paris', country: 'FR' },
        list: [
            { dt: Date.now() / 1000, main: { temp: 14.2, temp_min: 11.8, temp_max: 16.5 }, weather: [{ description: 'scattered clouds', icon: '03d' }] },
            { dt: Date.now() / 1000 + 86400, main: { temp: 15.7, temp_min: 12.9, temp_max: 18.1 }, weather: [{ description: 'clear sky', icon: '01d' }] },
            { dt: Date.now() / 1000 + 172800, main: { temp: 13.9, temp_min: 11.3, temp_max: 16.2 }, weather: [{ description: 'broken clouds', icon: '04d' }] }
        ]
    },
    sydney: {
        cod: '200',
        city: { name: 'Sydney', country: 'AU' },
        list: [
            { dt: Date.now() / 1000, main: { temp: 24.7, temp_min: 21.3, temp_max: 27.2 }, weather: [{ description: 'few clouds', icon: '02d' }] },
            { dt: Date.now() / 1000 + 86400, main: { temp: 25.3, temp_min: 22.1, temp_max: 28.4 }, weather: [{ description: 'clear sky', icon: '01d' }] },
            { dt: Date.now() / 1000 + 172800, main: { temp: 23.8, temp_min: 20.5, temp_max: 26.9 }, weather: [{ description: 'scattered clouds', icon: '03d' }] }
        ]
    }
};

// Seed all data in a transaction
const insertAll = db.transaction(() => {
    // Insert preferences
    const insertPref = db.prepare('INSERT INTO preferences (key, value, updated_at) VALUES (?, ?, ?)');
    
    insertPref.run('unit', 'C', getPastTimestamp(0.5));
    insertPref.run('default_location', 'San Francisco', getPastTimestamp(2));
    insertPref.run('theme', 'auto', getPastTimestamp(7));
    insertPref.run('refresh_interval', '15', getPastTimestamp(5));
    insertPref.run('notifications_enabled', 'true', getPastTimestamp(3));
    insertPref.run('last_viewed_city', 'Tokyo', getPastTimestamp(0.1));
    insertPref.run('animation_speed', 'normal', getPastTimestamp(10));
    insertPref.run('particle_density', 'medium', getPastTimestamp(10));

    // Insert saved locations
    const insertLocation = db.prepare('INSERT INTO locations (name, lat, lng, created_at) VALUES (?, ?, ?, ?)');
    
    const locations = [
        { name: 'San Francisco, CA', lat: 37.7749, lng: -122.4194, daysAgo: 28 },
        { name: 'New York, NY', lat: 40.7128, lng: -74.0060, daysAgo: 25 },
        { name: 'London, UK', lat: 51.5074, lng: -0.1278, daysAgo: 21 },
        { name: 'Tokyo, Japan', lat: 35.6762, lng: 139.6503, daysAgo: 18 },
        { name: 'Paris, France', lat: 48.8566, lng: 2.3522, daysAgo: 15 },
        { name: 'Sydney, Australia', lat: -33.8688, lng: 151.2093, daysAgo: 12 },
        { name: 'Toronto, Canada', lat: 43.6532, lng: -79.3832, daysAgo: 9 },
        { name: 'Berlin, Germany', lat: 52.5200, lng: 13.4050, daysAgo: 7 },
        { name: 'Dubai, UAE', lat: 25.2048, lng: 55.2708, daysAgo: 5 },
        { name: 'Singapore', lat: 1.3521, lng: 103.8198, daysAgo: 3 },
        { name: 'Barcelona, Spain', lat: 41.3874, lng: 2.1686, daysAgo: 1 }
    ];

    locations.forEach(loc => {
        insertLocation.run(loc.name, loc.lat, loc.lng, getPastTimestamp(loc.daysAgo));
    });

    // Insert weather cache entries
    const insertCache = db.prepare('INSERT INTO weather_cache (lat, lng, data_type, data, expiry, created_at) VALUES (?, ?, ?, ?, ?, ?)');

    const cacheEntries = [
        // Current weather caches
        { lat: 37.7749, lng: -122.4194, type: 'current', data: currentWeatherData.san_francisco, minutesUntilExpiry: 12, daysAgo: 0.1 },
        { lat: 40.7128, lng: -74.0060, type: 'current', data: currentWeatherData.new_york, minutesUntilExpiry: 14, daysAgo: 0.2 },
        { lat: 51.5074, lng: -0.1278, type: 'current', data: currentWeatherData.london, minutesUntilExpiry: 11, daysAgo: 0.15 },
        { lat: 35.6762, lng: 139.6503, type: 'current', data: currentWeatherData.tokyo, minutesUntilExpiry: 10, daysAgo: 0.05 },
        { lat: 48.8566, lng: 2.3522, type: 'current', data: currentWeatherData.paris, minutesUntilExpiry: 13, daysAgo: 0.3 },
        { lat: -33.8688, lng: 151.2093, type: 'current', data: currentWeatherData.sydney, minutesUntilExpiry: 15, daysAgo: 0.08 },
        
        // Forecast caches
        { lat: 37.7749, lng: -122.4194, type: 'forecast', data: forecastData.san_francisco, minutesUntilExpiry: 12, daysAgo: 0.1 },
        { lat: 40.7128, lng: -74.0060, type: 'forecast', data: forecastData.new_york, minutesUntilExpiry: 14, daysAgo: 0.2 },
        { lat: 51.5074, lng: -0.1278, type: 'forecast', data: forecastData.london, minutesUntilExpiry: 11, daysAgo: 0.15 },
        { lat: 35.6762, lng: 139.6503, type: 'forecast', data: forecastData.tokyo, minutesUntilExpiry: 10, daysAgo: 0.05 },
        { lat: 48.8566, lng: 2.3522, type: 'forecast', data: forecastData.paris, minutesUntilExpiry: 13, daysAgo: 0.3 },
        { lat: -33.8688, lng: 151.2093, type: 'forecast', data: forecastData.sydney, minutesUntilExpiry: 15, daysAgo: 0.08 },

        // Some expired cache entries to show historical usage
        { lat: 37.7749, lng: -122.4194, type: 'current', data: { ...currentWeatherData.san_francisco, main: { ...currentWeatherData.san_francisco.main, temp: 15.2 } }, minutesUntilExpiry: -30, daysAgo: 1 },
        { lat: 40.7128, lng: -74.0060, type: 'current', data: { ...currentWeatherData.new_york, main: { ...currentWeatherData.new_york.main, temp: 10.8 } }, minutesUntilExpiry: -120, daysAgo: 2 },
        { lat: 35.6762, lng: 139.6503, type: 'forecast', data: forecastData.tokyo, minutesUntilExpiry: -60, daysAgo: 1.5 },
        { lat: 51.5074, lng: -0.1278, type: 'current', data: { ...currentWeatherData.london, main: { ...currentWeatherData.london.main, temp: 10.1 } }, minutesUntilExpiry: -180, daysAgo: 3 },
        { lat: 48.8566, lng: 2.3522, type: 'forecast', data: forecastData.paris, minutesUntilExpiry: -90, daysAgo: 2.5 },
        { lat: -33.8688, lng: 151.2093, type: 'current', data: { ...currentWeatherData.sydney, main: { ...currentWeatherData.sydney.main, temp: 23.1 } }, minutesUntilExpiry: -45, daysAgo: 1.2 }
    ];

    cacheEntries.forEach(entry => {
        const lat = parseFloat(entry.lat).toFixed(4);
        const lng = parseFloat(entry.lng).toFixed(4);
        const expiry = getExpiry(entry.minutesUntilExpiry);
        const createdAt = getPastTimestamp(entry.daysAgo);
        insertCache.run(lat, lng, entry.type, JSON.stringify(entry.data), expiry, createdAt);
    });
});

// Execute the transaction
insertAll();

// Get counts for summary
const prefCount = db.prepare('SELECT COUNT(*) as count FROM preferences').get().count;
const locationCount = db.prepare('SELECT COUNT(*) as count FROM locations').get().count;
const cacheCount = db.prepare('SELECT COUNT(*) as count FROM weather_cache').get().count;

console.log(`✓ Atmos weather app seeded successfully!`);
console.log(`  - ${prefCount} preferences`);
console.log(`  - ${locationCount} saved locations`);
console.log(`  - ${cacheCount} weather cache entries (current + forecast)`);
console.log('');
console.log('Default settings: Celsius units, San Francisco as default location');

// Close database connection
db.close();