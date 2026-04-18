class Particle {
    constructor(w, h) {
        this.w = w;
        this.h = h;
        this.init(true);
    }

    init(randomY = false) {
        this.active = false;
        this.x = Math.random() * this.w;
        this.y = randomY ? Math.random() * this.h : -20;
        this.z = Math.random();
        this.splash = 0;
        this.life = 1;

        if (window.currentWeather === 'rain' || window.currentWeather === 'drizzle' || window.currentWeather === 'thunderstorm') {
            this.active = true;
            this.type = 'rain';
            this.vy = 12 + this.z * 6;
            this.vx = -1.5;
            this.len = 15 + this.z * 10;
            this.opacity = 0.3 + this.z * 0.3;
        } else if (window.currentWeather === 'snow') {
            this.active = true;
            this.type = 'snow';
            this.vy = 1 + this.z * 1.5;
            this.size = 2 + this.z * 3;
            this.phase = Math.random() * Math.PI * 2;
            this.oscillationSpeed = 0.02 + this.z * 0.02;
            this.opacity = 0.6 + this.z * 0.4;
        }
    }

    update() {
        if (!this.active) {
            if (this.life > 0) this.life -= 0.05;
            return;
        }

        if (this.type === 'rain') {
            this.y += this.vy;
            this.x += this.vx;
            if (this.y > this.h) {
                if (this.z > 0.6) this.splash = 8;
                this.y = -20;
                this.x = Math.random() * (this.w * 1.5) - (this.w * 0.25);
            }
        } else if (this.type === 'snow') {
            this.y += this.vy;
            this.x += Math.sin(this.y * 0.01 + this.phase) * (0.5 + this.z);
            if (this.y > this.h) {
                this.y = -10;
                this.x = Math.random() * this.w;
            }
        }

        if (this.splash > 0) this.splash--;
    }

    draw(ctx) {
        if (!this.active && this.life <= 0) return;

        ctx.globalAlpha = this.life * this.opacity;
        ctx.beginPath();

        if (this.type === 'rain') {
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = 1 + this.z;
            ctx.moveTo(this.x, this.y);
            ctx.lineTo(this.x + this.vx, this.y + this.len);
            ctx.stroke();

            if (this.splash > 0) {
                ctx.fillStyle = `rgba(255,255,255,${this.splash / 12})`;
                ctx.beginPath();
                ctx.ellipse(this.x, this.h - 2, 4 + this.z * 4, 1 + this.z, 0, 0, Math.PI * 2);
                ctx.fill();
            }
        } else if (this.type === 'snow') {
            ctx.fillStyle = '#fff';
            ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.globalAlpha = 1;
    }
}

(function() {
    const canvas = document.getElementById('weather-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    
    let w, h;
    window.currentWeather = 'clear';
    const particles = [];
    const POOL_SIZE = 200;
    const sunRays = [];
    const fogLayers = [];

    function resize() {
        w = canvas.width = window.innerWidth;
        h = canvas.height = window.innerHeight;
        particles.forEach(p => { p.w = w; p.h = h; });
    }
    window.addEventListener('resize', resize);
    resize();

    for (let i = 0; i < POOL_SIZE; i++) particles.push(new Particle(w, h));

    function initSun() {
        sunRays.length = 0;
        for (let i = 0; i < 6; i++) {
            sunRays.push({
                angle: (i / 6) * Math.PI * 2,
                speed: 0.0003 + Math.random() * 0.0005,
                width: 0.5 + Math.random() * 0.5
            });
        }
    }

    function initFog() {
        fogLayers.length = 0;
        for (let i = 0; i < 5; i++) {
            fogLayers.push({
                x: Math.random() * w,
                y: h * (0.2 + i * 0.18),
                w: w * (0.4 + Math.random() * 0.4),
                speed: 0.1 + Math.random() * 0.2,
                opacity: 0.1 + Math.random() * 0.15
            });
        }
    }

    function drawSun() {
        const cx = w * 0.8;
        const cy = h * 0.1;
        
        sunRays.forEach(ray => {
            ray.angle += ray.speed;
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(ray.angle);
            
            const grad = ctx.createLinearGradient(0, 0, 0, h);
            grad.addColorStop(0, `rgba(255,255,220,${0.15 * ray.width})`);
            grad.addColorStop(0.6, 'rgba(255,255,220,0)');
            
            ctx.fillStyle = grad;
            ctx.fillRect(-h, 0, h * 2, 100 * ray.width);
            ctx.restore();
        });
    }

    function drawFog() {
        fogLayers.forEach(layer => {
            layer.x += layer.speed;
            if (layer.x > w) layer.x = -layer.w;
            
            ctx.fillStyle = `rgba(255,255,255,${layer.opacity})`;
            ctx.beginPath();
            ctx.ellipse(layer.x + layer.w/2, layer.y, layer.w/2, 40, 0, 0, Math.PI * 2);
            ctx.fill();
        });
    }

    function setWeatherCondition(condition) {
        const c = (condition || '').toLowerCase();
        const prevWeather = window.currentWeather;
        
        if (c.includes('rain') || c.includes('drizzle') || c.includes('thunder')) window.currentWeather = 'thunderstorm';
        else if (c.includes('snow')) window.currentWeather = 'snow';
        else if (c.includes('fog') || c.includes('mist')) window.currentWeather = 'fog';
        else if (c.includes('cloud')) window.currentWeather = 'clouds';
        else window.currentWeather = 'clear';

        if (window.currentWeather !== prevWeather) {
            if (window.currentWeather === 'clear' || window.currentWeather === 'clouds') initSun();
            if (window.currentWeather === 'fog') initFog();
            
            particles.forEach(p => {
                if (p.active && window.currentWeather !== p.type) p.active = false;
                else if (!p.active && (window.currentWeather === 'rain' || window.currentWeather === 'snow')) p.init(Math.random() > 0.8);
                else if (!p.active) p.life = 0;
            });
        }
    }

    function loop() {
        ctx.clearRect(0, 0, w, h);

        if (window.currentWeather === 'clear' || window.currentWeather === 'clouds') drawSun();
        if (window.currentWeather === 'fog') drawFog();

        let activeCount = 0;
        particles.forEach(p => {
            p.update();
            p.draw(ctx);
            if (p.active) activeCount++;
        });

        // Gradual spawn control
        if (activeCount < POOL_SIZE && (window.currentWeather === 'rain' || window.currentWeather === 'snow')) {
            for (let i = 0; i < 2; i++) {
                const p = particles.find(p => !p.active && p.life <= 0);
                if (p) p.init();
            }
        }

        requestAnimationFrame(loop);
    }

    window.particleSystem = { setWeatherCondition };
    loop();
})();