document.getElementById('reset-weather-data')?.addEventListener('click', async event => {
    if (!confirm('Clear WeatherGPT preferences and anonymous session data? This will not cancel a subscription.')) return;
    const button = event.currentTarget;
    const status = document.getElementById('reset-status');
    button.disabled = true;
    try {
        const response = await fetch('/api/privacy/reset', {
            method: 'POST', headers: {'Content-Type': 'application/json'}, body: '{}'
        });
        if (!response.ok) throw new Error('Reset unavailable. Please retry.');
        for (const key of Object.keys(localStorage)) {
            if (key.startsWith('wg-')) localStorage.removeItem(key);
        }
        status.textContent = 'WeatherGPT session cleared. Return to WeatherGPT to start again.';
    } catch (error) {
        status.textContent = error.message;
    } finally {
        button.disabled = false;
    }
});
