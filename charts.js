// Small single-series SVG charts over the last 14 calendar days. Gaps mean no data.
(function (g) {
  const fmt = (v, dp) => v.toLocaleString('en-US', {maximumFractionDigits: dp});
  const iso = d => d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  const dates = () => Array.from({length:14}, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 13 + i); return d; });

  // c: {key,label,unit,type:'bar'|'line',dp,ref,refLabel}
  function chart(c, days) {
    const byDate = new Map(days.map(d => [d.date, d])), ds = dates();
    const vals = ds.map(d => { const v = byDate.get(iso(d))?.[c.key]; return typeof v === 'number' && (v > 0 || (c.key === 'activeMin' && v === 0)) ? v : null; });
    const have = vals.filter(v => v !== null);
    const head = v => '<div class="ch"><span>'+c.label+'</span><b>'+v+'</b></div>';
    if (!have.length) return '<div class="c">'+head('–')+'<p class="m">No data in the last 14 days.</p></div>';
    const avg = have.slice(-7).reduce((a,b) => a+b, 0) / Math.min(have.length, 7);
    const all = c.ref ? have.concat(c.ref) : have;
    let lo = 0, hi = Math.max(...all) * 1.1 || 1;
    if (c.type === 'line') { const mn = Math.min(...all), mx = Math.max(...all), pad = Math.max((mx-mn)*0.15, 1); lo = mn-pad; hi = mx+pad; }
    const W = 320, H = 130, L = 40, R = 6, T = 8, B = 20, step = (W-L-R)/14;
    const x = i => L + step*i + step/2, y = v => T + (H-T-B) * (1 - (v-lo)/(hi-lo));
    let s = '';
    [lo, (lo+hi)/2, hi].forEach(t => s += '<line class="grid" x1="'+L+'" x2="'+(W-R)+'" y1="'+y(t)+'" y2="'+y(t)+'"/><text x="'+(L-5)+'" y="'+(y(t)+4)+'" text-anchor="end">'+fmt(t, t >= 1000 ? 0 : c.dp)+'</text>');
    if (c.type === 'bar') vals.forEach((v,i) => {
      if (v === null) return;
      const w = step-3, h = Math.max(y(lo)-y(v), 1), r = Math.min(4, h, w/2), bx = x(i)-w/2, by = y(lo)-h;
      s += '<path class="bar" d="M'+bx+','+y(lo)+'V'+(by+r)+'Q'+bx+','+by+' '+(bx+r)+','+by+'H'+(bx+w-r)+'Q'+(bx+w)+','+by+' '+(bx+w)+','+(by+r)+'V'+y(lo)+'Z"/>';
    });
    else {
      let path = '', pen = 'M';
      vals.forEach((v,i) => { if (v === null) { pen = 'M'; return; } path += pen+x(i)+','+y(v); pen = 'L'; });
      s += '<path class="line" d="'+path+'"/>';
      vals.forEach((v,i) => { if (v !== null) s += '<circle class="dot" cx="'+x(i)+'" cy="'+y(v)+'" r="4"/>'; });
    }
    if (c.ref) s += '<line class="ref" x1="'+L+'" x2="'+(W-R)+'" y1="'+y(c.ref)+'" y2="'+y(c.ref)+'"/>';
    [0,7,13].forEach(i => s += '<text x="'+x(i)+'" y="'+(H-4)+'" text-anchor="'+(i===13?'end':'middle')+'">'+ds[i].getDate()+'/'+(ds[i].getMonth()+1)+'</text>');
    vals.forEach((v,i) => s += '<rect class="hit" x="'+(L+step*i)+'" y="0" width="'+step+'" height="'+(H-B)+'" data-tipv="'+ds[i].getDate()+'/'+(ds[i].getMonth()+1)+': '+(v === null ? 'no data' : fmt(v,c.dp)+' '+c.unit)+'"/>');
    const rows = ds.map((d,i) => vals[i] === null ? '' : '<tr><td>'+d.getDate()+'/'+(d.getMonth()+1)+'</td><td>'+fmt(vals[i],c.dp)+'</td></tr>').join('');
    return '<div class="c">'+head(fmt(avg,c.dp)+' <small>'+c.unit+' avg</small>')+
      '<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+c.label+', last 14 days">'+s+'</svg>'+
      '<p class="m tip">'+(c.refLabel ? 'Dashed line: '+c.refLabel+'. ' : '')+'Tap the chart for a day.</p><details><summary>Table</summary><table>'+rows+'</table></details></div>';
  }

  function all(days, profile) {
    const goal = Number(profile?.goal) || 0;
    return [
      {key:'steps',label:'Steps',unit:'steps',type:'bar',dp:0},
      {key:'sleepH',label:'Sleep',unit:'h',type:'bar',dp:1,ref:7,refLabel:'7 h'},
      {key:'activeMin',label:'Active minutes',unit:'min',type:'bar',dp:0},
      {key:'restHR',label:'Resting heart rate',unit:'bpm',type:'line',dp:0},
      {key:'weight',label:'Weight',unit:'kg',type:'line',dp:1,ref:goal,refLabel:goal ? 'your goal, '+goal+' kg' : ''}
    ].map(c => chart(c, days)).join('');
  }
  g.Charts = {all};
})(this);
