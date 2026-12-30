(()=>{
const box=document.createElement('div');box.className='chat';
box.innerHTML='<div class="card panel" hidden><h2>Ask about course concepts (no stock tips)</h2><div class="msgs"></div><form class="bar"><input class="in" placeholder="Type your question" maxlength="2000" style="flex:1;width:auto"><button class="btn">Send</button></form><div class="err"></div></div><button class="btn open">Ask an instructor</button>';
const q=s=>box.querySelector(s),P=q('.panel'),M=q('.msgs'),I=q('input'),O=q('.open');
const show=a=>{M.textContent='';a.forEach(m=>{const p=document.createElement('p'),s=document.createElement('small');p.className=m.from==='client'?'me':'';p.textContent=m.text;s.textContent=(m.from==='admin'?'Instructor':'You')+' · '+new Date(m.at).toLocaleString('en-IN',{dateStyle:'short',timeStyle:'short'});p.append(s);M.append(p)});if(!a.length)M.textContent='Send your first question. An instructor replies here.';M.scrollTop=M.scrollHeight};
const call=async body=>{const r=await fetch('/api/chat',body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{});const j=await r.json();if(!r.ok)throw new Error(j.error);q('.err').textContent='';show(j)};
const load=()=>call().catch(e=>q('.err').textContent=e.message);
O.onclick=()=>{P.hidden=!P.hidden;O.textContent=P.hidden?'Ask an instructor':'Close chat';if(!P.hidden)load()};
q('form').onsubmit=async e=>{e.preventDefault();const text=I.value.trim();if(!text)return;try{await call({text});I.value=''}catch(x){q('.err').textContent=x.message}};
fetch('/api/session').then(r=>r.json()).then(s=>{if(s.role==='user'){document.body.append(box);setInterval(()=>{if(!P.hidden&&!document.hidden)load()},6000)}});
})();
