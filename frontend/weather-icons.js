const WeatherIcons = {
    mapCode(code) {
        if (!code) return 'clear-sun';
        const num = parseInt(code);
        if (isNaN(num)) return 'clear-sun';
        
        const first = Math.floor(num / 100);
        switch (first) {
            case 2: return 'thunder';
            case 3: return 'cloudy';
            case 5: return 'rain';
            case 6: return 'snow';
            case 7: return 'fog';
            case 8:
                if (num === 800) return 'clear-sun';
                return num === 801 ? 'partly-cloudy' : 'cloudy';
            default: return 'clear-sun';
        }
    },

    get(condition) {
        const key = this.mapCode(condition) || condition;
        const svgStart = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" class="w-full h-full drop-shadow-lg">`;
        const svgEnd = `</svg>`;
        const styles = this.getStyles();

        let content = '';
        switch (key) {
            case 'clear-sun': content = this.getSunContent(); break;
            case 'partly-cloudy': content = this.getPartlyCloudyContent(); break;
            case 'cloudy': content = this.getCloudyContent(); break;
            case 'rain': content = this.getRainContent(); break;
            case 'thunder': content = this.getThunderContent(); break;
            case 'snow': content = this.getSnowContent(); break;
            case 'fog': content = this.getFogContent(); break;
            default: content = this.getSunContent();
        }

        return `${svgStart}${styles}${content}${svgEnd}`;
    },

    getStyles() {
        return `
            <style>
                .wi-ray { transform-origin: 32px 32px; animation: wi-rotate 12s linear infinite; }
                .wi-core { transform-origin: 32px 32px; animation: wi-pulse 3s ease-in-out infinite; }
                .wi-cloud { animation: wi-float 4s ease-in-out infinite alternate; }
                .wi-drop { opacity: 0; animation: wi-fall 0.9s linear infinite; }
                .wi-bolt { opacity: 0; animation: wi-flash 3s infinite; }
                .wi-flake { opacity: 0; animation: wi-fall 2.5s linear infinite; }
                .wi-fog-line { animation: wi-drift 3s ease-in-out infinite alternate; }
                
                @keyframes wi-rotate { 100% { transform: rotate(360deg); } }
                @keyframes wi-pulse { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.08); } }
                @keyframes wi-float { from { transform: translateX(-2px); } to { transform: translateX(4px); } }
                @keyframes wi-fall { 0% { transform: translateY(-8px); opacity: 0; } 15% { opacity: 1; } 90% { opacity: 1; } 100% { transform: translateY(12px); opacity: 0; } }
                @keyframes wi-flash { 0%, 88%, 100% { opacity: 0; } 89%, 93% { opacity: 1; } 94% { opacity: 1; } }
                @keyframes wi-drift { from { transform: translateX(-5px); } to { transform: translateX(5px); } }
            </style>
        `;
    },

    getSunContent() {
        return `
            <g class="wi-ray">
                <g fill="none" stroke="white" stroke-width="3" stroke-linecap="round">
                    <line x1="32" y1="10" x2="32" y2="2" />
                    <line x1="32" y1="54" x2="32" y2="62" />
                    <line x1="54" y1="32" x2="62" y2="32" />
                    <line x1="10" y1="32" x2="2" y2="32" />
                    <line x1="47.55" y1="16.45" x2="52.8" y2="11.2" />
                    <line x1="16.45" y1="47.55" x2="11.2" y2="52.8" />
                    <line x1="47.55" y1="47.55" x2="52.8" y2="52.8" />
                    <line x1="16.45" y1="16.45" x2="11.2" y2="11.2" />
                </g>
            </g>
            <circle class="wi-core" cx="32" cy="32" r="10" fill="white" />
        `;
    },

    getPartlyCloudyContent() {
        return `
            <g class="wi-ray" opacity="0.9">
                <g fill="none" stroke="white" stroke-width="2.5" stroke-linecap="round">
                    <line x1="24" y1="14" x2="24" y2="6" />
                    <line x1="24" y1="48" x2="24" y2="56" />
                    <line x1="44" y1="31" x2="52" y2="31" />
                    <line x1="4" y1="31" x2="12" y2="31" />
                    <line x1="39.55" y1="15.45" x2="44.8" y2="10.2" />
                    <line x1="8.45" y1="46.55" x2="3.2" y2="51.8" />
                </g>
            </g>
            <circle class="wi-core" cx="24" cy="31" r="7" fill="white" />
            <path class="wi-cloud" d="M46,44H22c-4.4,0-8-3.6-8-8s3.6-8,8-8c0.4,0,0.8,0,1.2,0.1c1.3-3.7,4.8-6.3,8.9-6.3c4.2,0,7.8,2.7,9,6.6
                c0.7-0.2,1.5-0.3,2.3-0.3c3.9,0,7,3.1,7,7S49.9,44,46,44z" fill="white" />
        `;
    },

    getCloudyContent() {
        return `
            <path class="wi-cloud" style="animation-delay: 0s" d="M44,48H24c-3.3,0-6-2.7-6-6s2.7-6,6-6c0.3,0,0.6,0,0.9,0.1c1-2.8,3.6-4.7,6.7-4.7
                c3.1,0,5.9,2,6.8,5c0.5-0.1,1.1-0.2,1.7-0.2c2.9,0,5.3,2.4,5.3,5.3S46.9,48,44,48z" fill="white" opacity="0.7" />
            <path class="wi-cloud" style="animation-delay: -2s" d="M48,42H28c-3.3,0-6-2.7-6-6s2.7-6,6-6c0.3,0,0.6,0,0.9,0.1c1-2.8,3.6-4.7,6.7-4.7
                c3.1,0,5.9,2,6.8,5c0.5-0.1,1.1-0.2,1.7-0.2c2.9,0,5.3,2.4,5.3,5.3S50.9,42,48,42z" fill="white" />
        `;
    },

    getRainContent() {
        return `
            <path d="M46,40H24c-3.3,0-6-2.7-6-6s2.7-6,6-6c0.3,0,0.6,0,0.9,0.1c1-2.8,3.6-4.7,6.7-4.7
                c3.1,0,5.9,2,6.8,5c0.5-0.1,1.1-0.2,1.7-0.2c2.9,0,5.3,2.4,5.3,5.3S46.9,40,44,40z" fill="white" />
            <g stroke="white" stroke-width="2" stroke-linecap="round">
                <line class="wi-drop" style="animation-delay: 0s" x1="28" y1="42" x2="26" y2="50" />
                <line class="wi-drop" style="animation-delay: 0.5s" x1="36" y1="44" x2="34" y2="52" />
                <line class="wi-drop" style="animation-delay: 0.25s" x1="44" y1="42" x2="42" y2="50" />
            </g>
        `;
    },

    getThunderContent() {
        return `
            <path d="M46,38H24c-3.3,0-6-2.7-6-6s2.7-6,6-6c0.3,0,0.6,0,0.9,0.1c1-2.8,3.6-4.7,6.7-4.7
                c3.1,0,5.9,2,6.8,5c0.5-0.1,1.1-0.2,1.7-0.2c2.9,0,5.3,2.4,5.3,5.3S46.9,38,44,38z" fill="white" />
            <polygon class="wi-bolt" points="34,40 30,48 34,48 32,56 42,46 38,46 40,40" fill="#FDE047" />
        `;
    },

    getSnowContent() {
        return `
            <path d="M46,38H24c-3.3,0-6-2.7-6-6s2.7-6,6-6c0.3,0,0.6,0,0.9,0.1c1-2.8,3.6-4.7,6.7-4.7
                c3.1,0,5.9,2,6.8,5c0.5-0.1,1.1-0.2,1.7-0.2c2.9,0,5.3,2.4,5.3,5.3S46.9,38,44,38z" fill="white" />
            <g fill="white">
                <circle class="wi-flake" style="animation-delay: 0s" cx="28" cy="44" r="2" />
                <circle class="wi-flake" style="animation-delay: 0.8s" cx="36" cy="50" r="1.5" />
                <circle class="wi-flake" style="animation-delay: 0.4s" cx="44" cy="44" r="2" />
            </g>
        `;
    },

    getFogContent() {
        return `
            <g stroke="white" stroke-width="3" stroke-linecap="round" fill="none" opacity="0.8">
                <line class="wi-fog-line" style="animation-delay: 0s" x1="12" y1="28" x2="52" y2="28" />
                <line class="wi-fog-line" style="animation-delay: -1s" x1="8" y1="36" x2="56" y2="36" />
                <line class="wi-fog-line" style="animation-delay: -2s" x1="12" y1="44" x2="52" y2="44" />
            </g>
        `;
    }
};

export default WeatherIcons;