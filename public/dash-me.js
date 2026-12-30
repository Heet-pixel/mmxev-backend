(()=>{
const{e,date,key,kpi,bars,calendar}=UI,$=s=>document.querySelector(s);let me,done;
function draw(){if(!me)return;const c=(done||me.completed).length,pc=Math.round(c/6*100),days=new Set(me.days);let streak=0,t=Date.now();if(!days.has(key(t)))t-=864e5;while(days.has(key(t))){streak++;t-=864e5}
 $('#hello').textContent='Welcome, '+me.name;
 $('#kpis').innerHTML=`<div class="card"><div class="mu">Course progress</div><div class="ring" style="--v:${pc}">${pc}%</div></div>${kpi('Modules completed',c+' / 6',pc)}${kpi('Study streak',streak+(streak===1?' day':' days'))}${kpi('Days of access left',me.expiresAt?Math.max(0,me.daysLeft):'—')}`;
 $('#cal').innerHTML=calendar(Object.fromEntries(me.days.map(d=>[d,true])));
 $('#weeks').innerHTML=bars([7,6,5,4,3,2,1,0].map(w=>['W'+(8-w),me.days.filter(d=>Math.floor((Date.now()-new Date(d))/6048e5)===w).length]));
 $('#me').innerHTML=[['Name',me.name],['Email',me.email],['Phone',me.phone||'—'],['City',me.city||'—'],['Plan',me.plan||'—'],['Access until',me.expiresAt?date(me.expiresAt):'—']].map(([k,v])=>`<div class="li"><span class="mu">${k}</span><span>${e(v)}</span></div>`).join('')}
document.addEventListener('mm-progress',ev=>{done=ev.detail;draw()});
fetch('/api/dash/me').then(r=>r.ok?r.json():null).then(j=>{me=j;draw()});
fetch('/api/site/chart?s=NIFTY%2050&tf=3M').then(r=>r.json()).then(j=>{if(!j.bars?.length)throw 0;const c=LightweightCharts.createChart($('#idx'),{autoSize:true,layout:{background:{color:'transparent'},textColor:'#9aa3b8'},grid:{vertLines:{visible:false},horzLines:{color:'rgba(128,128,128,.15)'}}});c.addAreaSeries({lineColor:'#2f95ff',topColor:'rgba(47,149,255,.4)',bottomColor:'rgba(47,149,255,0)'}).setData(j.bars.map(b=>({time:b.time,value:b.close})));c.timeScale().fitContent()}).catch(()=>$('#idx').textContent='Index data is unavailable right now.');
})();
