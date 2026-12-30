(()=>{
// Each module: title, lesson, questions [question, options, index of correct option]
const M=[
['m1','Market fundamentals','A share is part-ownership of a company. Exchanges match buy and sell orders. An index tracks a group of shares.',[['What does a share represent?',['A loan to a company','Part-ownership of a company','A fixed deposit'],1],['What does a market index measure?',['A group of shares','One bank account','Only new listings'],0]]],
['m2','Technical analysis','Technical analysis studies past price and volume. A moving average smooths prices. No indicator can predict the future with certainty.',[['A moving average is used to',['Guarantee profit','Smooth past price data','Set company tax'],1],['Past chart patterns',['Always repeat','Cannot assure future results','Are company audits'],1]]],
['m3','Fundamental analysis','It studies a business through its balance sheet, profit and loss statement and cash flows.',[['Which statement shows assets and liabilities?',['Balance sheet','Order book','Tick chart'],0],['Earnings per share is',['Profit divided by number of shares','Share price times two','Total debt'],0]]],
['m4','Candlestick patterns','A candle shows the open, high, low and close for a period. The body spans open to close.',[['How many prices does one candle show?',['Two','Three','Four'],2],['A doji forms when',['Open and close are nearly equal','Volume is zero','The market is closed'],0]]],
['m5','Risk management','Diversification spreads exposure. Higher expected return usually comes with higher risk. Losses are possible.',[['Diversification mainly helps to',['Remove all risk','Reduce concentration risk','Fix returns'],1],['After a 50% fall, what rise restores the starting value?',['50%','75%','100%'],2]]],
['m6','Financial literacy','Compounding earns returns on earlier returns. Inflation reduces what money can buy.',[['Inflation means',['Prices generally rise over time','Savings always double','Taxes end'],0],['₹1,000 at 10% compounded yearly for 2 years becomes',['₹1,200','₹1,210','₹1,100'],1]]]];
const $=s=>document.querySelector(s),el=(tag,text,cls)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e};
let done=[];
const call=async body=>{const r=await fetch('/api/learn',body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{});const j=await r.json();if(r.status===401||r.status===403){location=j.reason==='privacy'?'/privacy':'/login';throw 0}if(!r.ok)throw new Error(j.error);return j.completed};
const draw=()=>{document.dispatchEvent(new CustomEvent('mm-progress',{detail:done}));$('#prog').textContent=`${done.length} of ${M.length} modules completed`;$('#mods').textContent='';
 M.forEach(([id,title,lesson,qs])=>{const card=el('div','','card'),form=el('form'),result=el('p');card.append(el('h2',title+(done.includes(id)?' ✓':'')),el('p',lesson),form);
  qs.forEach(([q,opts],n)=>{const f=el('fieldset');f.append(el('legend',q));opts.forEach((o,i)=>{const l=el('label','','chk'),r=el('input');r.type='radio';r.name=id+n;r.value=i;r.required=true;l.append(r,o);f.append(l)});form.append(f)});
  form.append(el('button','Check answers','btn'),result);
  form.onsubmit=async e=>{e.preventDefault();const score=qs.filter((q,n)=>+form.elements[id+n].value===q[2]).length;if(score<qs.length){result.textContent=`${score} of ${qs.length} correct. Read the lesson and try again.`;return}
   try{done=await call({module:id});draw()}catch(x){result.textContent=x.message||''}};
  $('#mods').append(card)})};
call().then(d=>{done=d;draw()}).catch(e=>{if(e)$('#prog').textContent=e.message});
fetch('/api/me').then(r=>r.json()).then(j=>{$('#adm').hidden=j.user?.role!=='admin'});
})();
