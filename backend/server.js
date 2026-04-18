import express from 'express';
import cors from 'cors';
import { getPreference, setPreference, getCachedWeather, setCachedWeather } from './db.js';

const app = express();
const PORT = process.env.PORT || 3000;
const OPENWEATHER_API_KEY = process.env.OPENWEATHER_API_KEY || '';

app.use(cors());
app.use(express.json());
app.use(express.static('frontend'));

app.use((req, res, next) => {
    const timestamp = new Date().toISOString();
    console.log(`[${timestamp}] ${req.method} ${req.path}`);
    next();
});

app.get('/api/weather/current', async (req, res) => {
    try {
        const { lat, lng } = req.query;
        if (!lat || !lng) {
            return res.status(400).json({ success: false, error: 'lat and lng parameters required' });
        }

        const cached = getCachedWeather(lat, lng, 'current');
        if (cached) {
            return res.json({ success: true, data: cached, cached: true });
        }

        const url = `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lng}&appid=${OPENWEATHER_API_KEY}&units=metric`;
        const response = await fetch(url);
        
        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            return res.status(response.status).json({ 
                success: false, 
                error: errorData.message || 'Weather API request failed' 
            });
        }
        
        const data = await response.json();
        setCachedWeather(lat, lng, 'current', data, 15);
        
        res.json({ success: true, data: data });
    } catch (err) {
        console.error('Error fetching current weather:', err);
        res.status(500).json({ success: false, error: 'Failed to fetch current weather' });
    }
});

app.get('/api/weather/forecast', async (req, res) => {
    try {
        const { lat, lng, days = 3 } = req.query;
        if (!lat || !lng) {
            return res.status(400).json({ success: false, error: 'lat and lng parameters required' });
        }

        const numDays = Math.min(Math.max(parseInt(days), 1), 5);
        const cacheKey = `forecast_${numDays}`;
        const cnt = numDays * 8;

        const cached = getCachedWeather(lat, lng, cacheKey);
        if (cached) {
            return res.json({ success: true, data: cached, cached: true });
        }

        const url = `https://api.openweathermap.org/data/2.5/forecast?lat=${lat}&lon=${lng}&appid=${OPENWEATHER_API_KEY}&units=metric&cnt=${cnt}`;
        const response = await fetch(url);
        
        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            return res.status(response.status).json({ 
                success: false, 
                error: errorData.message || 'Weather API request failed' 
            });
        }
        
        const data = await response.json();
        setCachedWeather(lat, lng, cacheKey, data, 15);
        
        res.json({ success: true, data: data });
    } catch (err) {
        console.error('Error fetching forecast:', err);
        res.status(500).json({ success: false, error: 'Failed to fetch forecast' });
    }
});

app.get('/api/preferences', (req, res) => {
    try {
        const unit = getPreference('unit') || 'C';
        const location = getPreference('default_location');
        const parsedLocation = location ? JSON.parse(location) : null;
        res.json({ success: true, data: { unit, location: parsedLocation } });
    } catch (err) {
        console.error('Error getting preferences:', err);
        res.status(500).json({ success: false, error: 'Failed to get preferences' });
    }
});

app.post('/api/preferences', (req, res) => {
    try {
        const { unit, location } = req.body;
        
        if (unit !== undefined) {
            if (unit !== 'C' && unit !== 'F') {
                return res.status(400).json({ success: false, error: 'unit must be C or F' });
            }
            setPreference('unit', unit);
        }
        
        if (location !== undefined) {
            if (location === null) {
                setPreference('default_location', '');
            } else {
                setPreference('default_location', JSON.stringify(location));
            }
        }
        
        res.json({ success: true, data: { unit, location } });
    } catch (err) {
        console.error('Error setting preferences:', err);
        res.status(500).json({ success: false, error: 'Failed to set preferences' });
    }
});

app.use((err, req, res, next) => {
    console.error('Unhandled error:', err);
    res.status(500).json({ success: false, error: 'Internal server error' });
});

app.use((req, res) => {
    res.status(404).json({ success: false, error: 'Route not found' });
});

app.listen(PORT, () => {
    console.log(`Atmos server running on http://localhost:${PORT}`);
});