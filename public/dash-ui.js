window.UI=(()=>{
const e=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),date=d=>d?new Date(d).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'}):'—',key=d=>new Date(+d+198e5).toISOString().slice(0,10);
return{e,date,key,
 kpi:(l,v,pc)=>`<div class="card kpi"><div class="mu">${l}</div><div class="big">${v}</div>${pc==null?'':`<div class="meter"><i style="width:${pc}%"></i></div>`}</div>`,
 bars:list=>{const max=Math.max(1,...list.map(x=>x[1]));return`<div class="bars">${list.map(([l,v])=>`<div title="${l}: ${v}"><small>${v||''}</small><i style="height:${v/max*75}%"></i><span>${l}</span></div>`).join('')}</div>`},
 rows:list=>{const max=Math.max(1,...list.map(x=>x[1]));return list.map(([l,v])=>`<div style="margin-bottom:12px"><div class="li" style="border:0;padding:0"><span>${e(l)}</span><span>${v}</span></div><div class="meter"><i style="width:${v/max*100}%"></i></div></div>`).join('')},
 calendar:counts=>{const n=new Date(),y=n.getFullYear(),m=n.getMonth();let h=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(d=>`<b>${d}</b>`).join('')+'<span></span>'.repeat(new Date(y,m,1).getDay());
  for(let d=1;d<=new Date(y,m+1,0).getDate();d++){const c=counts[`${y}-${String(m+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`];h+=`<div class="${c?'on':''}">${d}${c?`<small>${c===true?'✓':c}</small>`:''}</div>`}
  return`<h2>${n.toLocaleString('en-IN',{month:'long',year:'numeric'})}</h2><div class="cal">${h}</div>`}}})();
