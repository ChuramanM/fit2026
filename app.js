(function () {
  const $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem('fc_'+k)) ?? d; } catch (e) { return d; } };
  const save = (k, v) => { try { localStorage.setItem('fc_'+k, JSON.stringify(v)); } catch (e) { alert('This browser is not saving data (private mode?).'); } };
  const today = () => { const d = new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); };
  const localDate = d => d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  let profile = load('profile', null), days = load('days', []), done = load('done', {}), tab = profile ? 'today' : 'profile', msg = '';

  function mergeDays(incoming) {
    const map = new Map(days.map(d => [d.date, d]));
    incoming.forEach(d => map.set(d.date, {...map.get(d.date), ...d}));
    days = [...map.values()].sort((a,b) => a.date.localeCompare(b.date)).slice(-60);
    save('days', days);
  }

  // Plans and gates use the latest recorded weight, not only the one typed in Profile.
  const current = () => { const w = [...days].reverse().find(d => d.weight && d.date <= today()); return w ? {...profile, weight:w.weight} : profile; };

  const views = {
    today() {
      if (!profile) return '<div class="c">Fill in <b>Profile</b> first.</div>';
      // Only the last 14 calendar days count, so old data cannot drive advice.
      const cut = localDate(new Date(Date.now() - 14*864e5));
      const recent = days.filter(d => d.date > cut && d.date <= today());
      const tips = Coach.suggestions(recent, current()), d = done[today()] || [];
      const stat = (k, label, dp) => { const v = Coach.avg(recent.slice(-7), k); return '<div>'+label+': <b>'+(v ? v.toLocaleString('en-US',{maximumFractionDigits:dp}) : 'no data')+'</b></div>'; };
      return '<div class="c"><h2>Today’s 3 actions</h2>' + tips.map(t => '<label><input type="checkbox" data-tip="'+esc(t.id)+'" '+(d.includes(t.id)?'checked':'')+'> <b>'+esc(t.title)+'</b><br><span class="m">'+esc(t.why)+'</span></label>').join('') +
        '</div><div class="c"><h2>Recent averages (up to 7 entries)</h2>' + stat('steps','Steps',0) + stat('sleepH','Sleep (h)',1) + stat('restHR','Resting heart rate',0) + stat('activeMin','Active minutes',0) + stat('weight','Weight (kg)',1) +
        (recent.length ? '' : '<p class="m">No recent data. Use the Data tab.</p>') + '</div>';
    },
    meals() {
      if (!profile) return '<div class="c">Fill in <b>Profile</b> first.</div>';
      const me = current(), a = Coach.assess(me);
      if (a.status !== 'ok') return '<div class="c">'+esc(a.reason)+'</div>';
      const plan = Coach.mealPlan(me);
      if (!plan) return '<div class="c">No suitable plan for your needs and allergies. Please see a dietitian.</div>';
      const ai = (profile.allergies || []).length ? '' : '<div class="c"><h2>More ideas from Google Gemini</h2>';
      return '<div class="c">Daily estimate <b>~'+a.target+' kcal</b>. <span class="m">Based on '+esc(me.weight)+' kg. Calories and portions are approximate. Check labels on stock, sauces, tins and wraps for allergens; only the listed allergy types are filtered. “Portion” scales the listed amounts.</span></div>' +
        plan.map((p,i) => '<div class="c"><h2>Day '+(i+1)+' · ~'+p.total+' kcal · portion ×'+p.portion+'</h2>' + p.meals.map(m => '<p><b>'+m.time+' · '+m.slot+':</b> '+esc(m.name)+'<br><span class="m">'+esc(m.how)+'</span></p>').join('') + '</div>').join('')  +
        (ai && ai + '<p class="m">Free tier: Google may use and review what is sent. Only your diet type and the style you type are sent, never your measurements or Fitbit data. Do not type personal details. AI ideas are not allergy-checked.</p>' +
        '<label>Gemini API key (free, from Google AI Studio)<input id="gkey" type="password" autocomplete="off" value="'+esc(load('gkey',''))+'"></label><label>Style, e.g. South African, Emirati, Thai<input id="style" maxlength="40"></label><button data-act="ai">Get 3 ideas</button><div id="ai" style="white-space:pre-wrap"></div></div>');
    },
    data() {
      return '<div class="c"><h2>Sync from Fitbit (Google Health)</h2><p class="m">Needs the one-time setup in README.</p><button data-act="sync">Connect and sync</button><p>'+esc(msg)+'</p></div>' +
        '<form class="c" id="manual"><h2>Or type today in</h2>' +
        [['date','Date','date'],['steps','Steps','number',0,100000],['sleepH','Sleep hours','number',0,20],['restHR','Resting heart rate','number',30,150],['activeMin','Active minutes','number',0,1000],['weight','Weight kg','number',35,300]]
          .map(([k,l,t,lo,hi]) => '<label>'+l+'<input name="'+k+'" type="'+t+'" step="any" '+(k==='date'?'required max="'+today()+'" value="'+today()+'"':'min="'+lo+'" max="'+hi+'"')+'></label>').join('') +
        '<button>Save day</button></form><div class="c"><button data-act="delday">Delete a day</button><button data-act="wipe">Delete all my data</button></div>';
    },
    profile() {
      const p = profile || {allergies:[]};
      const num = (k,l) => '<label>'+l+'<input name="'+k+'" type="number" step="any" required value="'+esc(p[k] ?? '')+'"></label>';
      const sel = (k,l,o) => '<label>'+l+'<select name="'+k+'">'+o.map(v => '<option '+(p[k]===v?'selected':'')+'>'+v+'</option>').join('')+'</select></label>';
      return '<form class="c" id="prof"><h2>Your profile</h2><p class="m">Stays on this phone.</p>' + num('age','Age') + sel('sex','Sex (for calorie formula)',['female','male']) + num('height','Height cm') + num('weight','Weight kg') + num('goal','Goal weight kg') + sel('diet','Diet (no pork or alcohol in any plan)',['any','vegetarian','vegan']) +
        '<p>Allergies</p>' + Coach.ALLERGENS.map(a => '<label class="chk"><input type="checkbox" name="al" value="'+a+'" '+(p.allergies.includes(a)?'checked':'')+'> '+a+'</label>').join('') +
        '<label><input type="checkbox" name="medical" '+(p.medical?'checked':'')+'> I am pregnant or breastfeeding, or have diabetes, heart or kidney disease, a current or past eating disorder, or take medicine that affects weight or blood sugar</label><button>Save</button></form>';
    }
  };

  function render() {
    $('#app').innerHTML = views[tab]();
    $('#nav').innerHTML = Object.keys(views).map(k => '<button data-tab="'+k+'" class="'+(k===tab?'on':'')+'">'+k[0].toUpperCase()+k.slice(1)+'</button>').join('');
  }

  async function ideas() {
    const key = $('#gkey').value.trim(), out = $('#ai');
    if (!key) { out.textContent = 'Enter your key first.'; return; }
    save('gkey', key); out.textContent = 'Asking…';
    const style = $('#style').value.trim().slice(0,40) || 'simple';
    const input = 'Give 3 healthy dinner ideas, '+(profile.diet==='any'?'no pork':profile.diet)+', no alcohol, '+style+' style. One short line each. Plain text.';
    try {
      const r = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {method:'POST', headers:{'x-goog-api-key':key,'Content-Type':'application/json'}, body:JSON.stringify({model:'gemini-3.8-flash', input, store:false})});
      const j = await r.json();
      if (!r.ok) throw new Error(j.error?.message || 'HTTP '+r.status);
      const text = (j.steps || []).flatMap(s => s.content || []).map(c => c.text || '').join('').trim();
      out.textContent = text || 'No text returned.';
    } catch (e) { out.textContent = 'Gemini failed: ' + e.message; }
  }

  document.addEventListener('click', async e => {
    const t = e.target.closest('[data-tab],[data-act]');
    if (!t) return;
    if (t.dataset.tab) { tab = t.dataset.tab; render(); }
    else if (t.dataset.act === 'ai') ideas();
    else if (t.dataset.act === 'delday') {
      const d = prompt('Date to delete (YYYY-MM-DD)', today());
      if (d) { days = days.filter(x => x.date !== d); save('days', days); msg = 'Deleted ' + d; render(); }
    } else if (t.dataset.act === 'wipe') {
      if (confirm('Delete profile, data and keys from this phone?')) { Object.keys(localStorage).filter(k => k.startsWith('fc_')).forEach(k => localStorage.removeItem(k)); location.reload(); }
    } else if (t.dataset.act === 'sync') {
      msg = 'Connecting…'; render();
      try { const got = await Health.sync(); mergeDays(got.days); msg = 'Synced '+got.days.length+' days.' + (got.errors.length ? ' Not loaded: '+got.errors.join('; ') : ''); }
      catch (err) { msg = 'Sync failed: ' + err.message; }
      render();
    }
  });
  document.addEventListener('change', e => {
    const tip = e.target.dataset.tip; if (!tip) return;
    const s = new Set(done[today()] || []); e.target.checked ? s.add(tip) : s.delete(tip);
    done[today()] = [...s]; save('done', done);
  });
  document.addEventListener('submit', e => {
    e.preventDefault();
    const f = new FormData(e.target);
    if (e.target.id === 'prof') {
      const p = Object.fromEntries(f); p.allergies = f.getAll('al'); p.medical = f.has('medical'); delete p.al;
      const a = Coach.assess(p);
      if (a.status === 'blocked') { profile = null; save('profile', null); alert(a.reason); render(); return; }
      if (a.status === 'invalid') { alert(a.reason); return; }
      // A newly typed weight replaces today's recorded one.
      days.forEach(x => { if (x.date === today()) delete x.weight; }); mergeDays([{date:today(), weight:Number(p.weight)}]);
      profile = p; save('profile', p); tab = 'today';
    } else {
      const d = {date: f.get('date')};
      for (const [k,v] of f) if (k !== 'date' && v !== '') d[k] = Number(v);
      mergeDays([d]); tab = 'today';
    }
    render();
  });
  render();
})();
