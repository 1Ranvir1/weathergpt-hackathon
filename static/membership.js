const WeatherMembership = (() => {
  let access = {enabled:true, premium:false, remaining:null, canSubscribe:false};
  function apply(next) {
    const changed = access.premium !== next.premium;
    access = next;
    document.body.classList.toggle('weather-locked', access.enabled && !access.premium);
    const note = document.getElementById('weather-allowance');
    if (note) note.textContent = access.enabled && !access.premium
      ? (access.remaining === null ? 'Checking daily allowance…' : access.remaining + ' of 2 free questions left today')
      : '';
    document.querySelectorAll('[data-billing]').forEach(link => {
      const memberOnly = link.dataset.billing === 'manage';
      link.hidden = !access.canSubscribe || !navigator.userAgent.includes('EmberHome/')
        || (memberOnly ? !access.premium : access.premium);
    });
    if (changed && typeof locationChoice !== 'undefined' && locationChoice) loadWeather();
    if (changed) window.dispatchEvent(new Event('weather-membership-changed'));
  }
  async function refresh() {
    try {
      const response = await fetch('/api/membership', {cache:'no-store'});
      if (response.ok) apply(await response.json());
    } catch (_) {}
  }
  function install() {
    const rail = document.querySelector('.composer-rail');
    const quota = document.createElement('div');
    quota.className = 'weather-quota';
    quota.innerHTML = '<span id="weather-allowance" aria-live="polite"></span> <a data-billing="subscribe" href="/app-membership/subscribe" hidden>Membership</a><a data-billing="manage" href="/app-membership/manage" hidden>Manage membership</a>';
    rail?.prepend(quota);
    for (const [selector,title] of [['.week-screen','Weekly forecast'],['.windy-screen','Weather map']]) {
      const card = document.createElement('div');
      card.className = 'weather-plan';
      card.innerHTML = '<h2></h2><p>Unlock this page and ask more weather questions with Ember Weather membership.</p>'
        + '<a data-billing="subscribe" href="/app-membership/subscribe" hidden>View membership</a><a data-billing="restore" href="/app-membership/restore" hidden>Restore purchases</a>';
      card.querySelector('h2').textContent = title;
      document.querySelector(selector)?.prepend(card);
    }
    apply(access);
    refresh();
  }
  document.addEventListener('DOMContentLoaded', install);
  document.addEventListener('visibilitychange', () => {if (!document.hidden) refresh();});
  setInterval(()=>{if(!document.hidden)refresh();}, 60000);
  return {apply, refresh, premium:()=>access.premium};
})();
