// Google Health API v4, read-only. Built from Google's docs; NOT yet tested against a live account.
(function (g) {
  const BASE = 'https://health.googleapis.com/v4/users/me/dataTypes/';
  const SCOPES = ['activity_and_fitness','sleep','health_metrics_and_measurements']
    .map(s => 'https://www.googleapis.com/auth/googlehealth.' + s + '.readonly').join(' ');
  const iso = d => d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  const civil = d => ({date:{year:d.getFullYear(), month:d.getMonth()+1, day:d.getDate()}});
  const key = c => c.year+'-'+String(c.month).padStart(2,'0')+'-'+String(c.day).padStart(2,'0');

  function getToken() {
    return new Promise((ok, fail) => {
      if (!g.FITCOACH_CLIENT_ID) return fail(new Error('No Google client ID in config.js (see README).'));
      if (!g.google?.accounts?.oauth2) return fail(new Error('Google sign-in is still loading or blocked. Try again.'));
      g.google.accounts.oauth2.initTokenClient({client_id:g.FITCOACH_CLIENT_ID, scope:SCOPES,
        callback: r => r.access_token ? ok(r.access_token) : fail(new Error(r.error || 'No token')),
        error_callback: e => fail(new Error(e.message || e.type || 'Sign-in closed'))
      }).requestAccessToken();
    });
  }

  async function call(token, path, opts = {}) {
    const r = await fetch(BASE + path, {...opts, headers:{Authorization:'Bearer '+token, ...(opts.body && {'Content-Type':'application/json'})}});
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error?.message || 'HTTP '+r.status);
    return j;
  }

  async function list(token, type, filter) {
    let all = [], page = '';
    for (let i = 0; i < 10; i++) {
      const q = new URLSearchParams({filter, pageSize:'25', ...(page && {pageToken:page})});
      const j = await call(token, type+'/dataPoints?'+q);
      all = all.concat(j.dataPoints || []);
      if (!(page = j.nextPageToken)) break;
    }
    return all;
  }

  // token is optional so tests can inject one.
  async function sync(token) {
    token = token || await getToken();
    const end = new Date(); end.setDate(end.getDate()+1);
    const start = new Date(); start.setDate(start.getDate()-13);
    const byDate = {}, errors = [];
    const row = d => byDate[d] || (byDate[d] = {date:d});
    const roll = async type => (await call(token, type+'/dataPoints:dailyRollUp', {method:'POST',
      body: JSON.stringify({range:{start:civil(start), end:civil(end)}, windowSizeDays:1})})).rollupDataPoints || [];
    const jobs = {
      // Today is partial, so it is left out of steps and active minutes.
      steps: async () => (await roll('steps')).forEach(p => { const d = key(p.civilStartTime.date); if (d < iso(new Date())) row(d).steps = Number(p.steps?.countSum || 0); }),
      'active minutes': async () => (await roll('active-minutes')).forEach(p => {
        const d = key(p.civilStartTime.date); if (d >= iso(new Date())) return;
        row(d).activeMin = (p.activeMinutes?.activeMinutesRollupByActivityLevel || []).filter(x => x.activityLevel !== 'LIGHT').reduce((t,x) => t + Number(x.activeMinutesSum || 0), 0); }),
      weight: async () => (await roll('weight')).forEach(p => { const gm = Number(p.weight?.weightGramsAvg); if (gm) row(key(p.civilStartTime.date)).weight = Math.round(gm/100)/10; }),
      'resting heart rate': async () => (await list(token, 'daily-resting-heart-rate', 'daily_resting_heart_rate.date >= "'+iso(start)+'" AND daily_resting_heart_rate.date < "'+iso(end)+'"'))
        .forEach(p => { const x = p.dailyRestingHeartRate; if (x?.date) row(key(x.date)).restHR = Number(x.beatsPerMinute); }),
      sleep: async () => {
        const total = {};
        (await list(token, 'sleep', 'sleep.interval.civil_end_time >= "'+iso(start)+'" AND sleep.interval.civil_end_time < "'+iso(end)+'"')).forEach(p => {
          const s = p.sleep, mins = Number(s?.summary?.minutesAsleep); if (!mins) return;
          const c = s.interval.civilEndTime, d = c?.date ? key(c.date) : iso(new Date(s.interval.endTime));
          total[d] = (total[d] || 0) + mins;
        });
        Object.entries(total).forEach(([d,m]) => row(d).sleepH = Math.round(m/6)/10);
      }
    };
    await Promise.all(Object.entries(jobs).map(([n, job]) => job().catch(e => errors.push(n+' ('+e.message+')'))));
    const days = Object.values(byDate).sort((a,b) => a.date.localeCompare(b.date));
    if (!days.length) throw new Error(errors.join('; ') || 'No data returned.');
    return {days, errors};
  }

  if (typeof module !== 'undefined') module.exports = {sync}; else g.Health = {sync};
})(typeof window !== 'undefined' ? window : globalThis);
