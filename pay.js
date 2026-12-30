// Plan purchase via the UPI gateway, account creation, password reset, support tickets, login Excel
const crypto=require('crypto'),QRCode=require('qrcode'),ExcelJS=require('exceljs');
const PLANS={monthly:{name:'Monthly',amount:'3500.00',months:1},quarterly:{name:'Quarterly',amount:'7000.00',months:3},yearly:{name:'Yearly',amount:'20000.00',months:12}};
module.exports=({db,json,body,limit,hashPw,hx,eq,mail,cookies,ckv,addM})=>{
const col=n=>db().collection(n),str=(v,n)=>String(v??'').trim().slice(0,n),now=()=>new Date();
const PAID=['SUCCESS','OBSERVED_SUCCESS','RECONCILED'],OPEN=['ACTIVE','QUEUED','PROCESSING','MANUAL_REVIEW'];
class Fail extends Error{constructor(c,m){super(m);this.code=c}}
const need=(ok,c,m)=>{if(!ok)throw new Fail(c,m)};
async function gateway(p,b){const r=await fetch((process.env.GATEWAY_URL||'http://localhost:6100')+p,{method:b?'POST':'GET',signal:AbortSignal.timeout(10000),
  headers:{Authorization:'Bearer '+process.env.GATEWAY_ADMIN_TOKEN,'X-Merchant-Id':process.env.MERCHANT_ID||'demo-store','Content-Type':'application/json'},body:b&&JSON.stringify(b)}).catch(()=>{throw new Fail(502,'Payments are unavailable right now. Please try again shortly.')});
 const j=await r.json().catch(()=>({}));need(r.ok,502,j.error||'Payments are unavailable right now.');return j}
const current=async req=>{const s=cookies(req).oid;return s?col('orders').findOne({h:hx(s)}):null};
async function state(o){const plans=PLANS;if(!o)return{plans,status:'NONE'};
 const s=o.paid?{status:'SUCCESS'}:await gateway(`/api/v1/checkout/${o.paymentId}/state`),paid=PAID.includes(s.status);
 if(paid&&!o.paid){o.paid=true;await col('orders').updateOne({_id:o._id},{$set:{paid:true,paidAt:now()}})}
 return{plans,plan:o.plan,orderId:o.orderId,status:paid?'PAID':s.status,used:!!o.email,upi:s.upiUri||null,qr:s.upiUri?await QRCode.toDataURL(s.upiUri,{width:480,margin:1}):null}}
async function handle(req,res,p,ip){
 const post=req.method==='POST',b=post?await body(req):{},email=str(b.email,120).toLowerCase(),o=await current(req);
 if(p==='/api/pay/order')return state(o);
 need(post,405,'Method not allowed');
 if(p==='/api/pay/buy'){const plan=PLANS[b.plan];need(plan,400,'Choose a plan.');
  if(o){const s=await state(o);if((OPEN.includes(s.status)&&o.plan===b.plan)||(s.status==='PAID'&&!o.email))return s}
  need(limit('buy'+ip,6,6e5),429,'Too many attempts. Please wait a few minutes.');
  const orderId='MM'+Date.now()+crypto.randomInt(100,999),secret=crypto.randomBytes(32).toString('hex');
  const g=await gateway('/api/v1/payments',{orderId,amount:plan.amount,autoActivate:true});
  const n={h:hx(secret),orderId,paymentId:g.paymentId,plan:b.plan,amount:plan.amount,paid:false,email:null,at:now()};
  await col('orders').insertOne(n);res.setHeader('Set-Cookie',ckv(req,'oid',secret,30*86400));return state(n)}
 if(p==='/api/pay/ticket'){need(limit('tk'+ip,5,36e5),429,'Too many requests. Try later.');
  const t={contact:str(b.contact,120),utr:str(b.utr,30),issue:str(b.issue,1000),orderId:o?o.orderId:'',at:now(),resolvedAt:null};
  need(t.contact&&t.issue,400,'Enter your email or mobile and what happened.');await col('tickets').insertOne(t);
  return{message:'Received. We will resolve it within 24 hours.'}}
 need(/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email),400,'Enter a valid email address.');
 const u=await col('users').findOne({email}),rec=await col('payotps').findOne({email});
 if(p==='/api/pay/otp'){const purpose=b.purpose==='reset'?'reset':'buy';
  need(limit('otp'+ip,8,9e5),429,'Too many requests. Try again in 15 minutes.');
  if(purpose==='buy'){need(o&&!o.email&&(await state(o)).status==='PAID',403,'Complete a payment first.');need(!u||(u.role!=='admin'&&u.active),403,'This email cannot be used. Contact support.')}
  need(!rec||now()-rec.sent>6e4,429,'Wait a minute before asking for another code.');
  const code=String(crypto.randomInt(1e5,1e6));
  await col('payotps').updateOne({email},{$set:{h:hx(code+email),purpose,tries:0,sent:now(),exp:new Date(Date.now()+6e5),token:null}},{upsert:true});
  if(purpose==='buy'||(u&&u.role==='user'))await mail(email,code);
  return{message:purpose==='reset'?'If the account exists, a code has been sent.':'Code sent. Check your inbox.'}}
 need(rec&&rec.exp>now(),400,'Code expired. Request a new one.');
 if(p==='/api/pay/verify'){need(rec.tries<5,429,'Too many wrong attempts. Request a new code.');await col('payotps').updateOne({email},{$inc:{tries:1}});
  need(eq(hx(str(b.otp,6)+email),rec.h),400,'Incorrect code.');const token=crypto.randomBytes(24).toString('hex');
  await col('payotps').updateOne({email},{$set:{token:hx(token),exp:new Date(Date.now()+9e5)}});return{token}}
 if(p==='/api/pay/password'){need(rec.token&&eq(hx(String(b.token||'')),rec.token),400,'Verification expired. Start again.');
  const pw=String(b.password||'');need(pw.length>=8&&pw.length<=128&&/[A-Za-z]/.test(pw)&&/\d/.test(pw),400,'Use 8 or more characters with letters and numbers.');
  if(rec.purpose==='reset'){need(u&&u.role==='user',400,'Account not found.');await col('users').updateOne({email},{$set:{passHash:hashPw(pw)},$unset:{session:'',otp:''}})}
  else{need(o&&o.paid&&(!u||(u.role!=='admin'&&u.active)),403,'This email cannot be used. Contact support.');
   const c=await col('orders').updateOne({_id:o._id,email:null},{$set:{email}});need(c.modifiedCount,403,'This payment is already used.');
   const from=u&&u.expiresAt>now()?u.expiresAt:now();
   await col('users').updateOne({email},{$set:{passHash:hashPw(pw),expiresAt:addM(from,PLANS[o.plan].months)},$setOnInsert:{name:'',role:'user',active:true,createdAt:now(),startsAt:now(),privacyAcceptedAt:null},$unset:{session:''}},{upsert:true})}
  await col('payotps').deleteOne({email});return{ok:true}}
 throw new Fail(404,'Not found')}
return{
async pub(req,res,p,ip){if(!p.startsWith('/api/pay/'))return false;
 try{need(db(),503,'Database not connected. Try again shortly.');json(res,200,await handle(req,res,p,ip))}
 catch(e){if(!(e instanceof Fail))console.error(e.message);json(res,e.code&&e instanceof Fail?e.code:500,{error:e instanceof Fail?e.message:'Something went wrong. Please try again.'})}
 return true},
async admin(req,res,p){
 if(p==='/api/admin/payments'){json(res,200,{orders:await col('orders').find({paid:true},{projection:{h:0}}).sort({at:-1}).limit(200).toArray(),tickets:await col('tickets').find().sort({resolvedAt:1,at:1}).limit(200).toArray()});return true}
 if(p==='/api/admin/ticket'&&req.method==='POST'){const{ObjectId}=require('mongodb'),b=await body(req);if(ObjectId.isValid(b.id))await col('tickets').updateOne({_id:new ObjectId(b.id)},{$set:{resolvedAt:now()}});json(res,200,{ok:true});return true}
 if(p!=='/api/admin/excel')return false;
 const wb=new ExcelJS.Workbook(),t=d=>d?new Date(d).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'}):'';
 const sheet=(n,h,rows)=>{const ws=wb.addWorksheet(n);ws.addRow(h).font={bold:true};ws.addRows(rows);ws.columns.forEach(c=>c.width=26)};
 sheet('Logins',['Email','Time (IST)','Device'],(await col('logins').find().sort({at:-1}).limit(20000).toArray()).map(x=>[x.email,t(x.at),x.device]));
 sheet('Payments',['Order','Plan','Amount','Email','Paid at'],(await col('orders').find({paid:true}).toArray()).map(x=>[x.orderId,x.plan,x.amount,x.email||'',t(x.paidAt)]));
 sheet('Support',['Contact','UTR','Issue','Order','Raised','Resolved'],(await col('tickets').find().toArray()).map(x=>[x.contact,x.utr,x.issue,x.orderId,t(x.at),t(x.resolvedAt)]));
 res.writeHead(200,{'Content-Type':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','Content-Disposition':'attachment; filename="mmxev-logins.xlsx"','Cache-Control':'no-store'});
 res.end(Buffer.from(await wb.xlsx.writeBuffer()));return true}}};
