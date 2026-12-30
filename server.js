const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const WORKER=globalThis.navigator?.userAgent==='Cloudflare-Workers',ROOT=typeof __dirname==='string'?__dirname:'/';
try{for(const l of fs.readFileSync(path.join(ROOT,'.env'),'utf8').split(/\r?\n/)){const m=/^([A-Z_]+)=(.*)$/.exec(l);if(m&&process.env[m[1]]===undefined)process.env[m[1]]=m[2].trim()}}catch{}
const{MongoClient}=require('mongodb');let nodemailer;try{nodemailer=require('nodemailer')}catch{}
const PROD=process.env.NODE_ENV==='production',PORT=process.env.PORT||3000,MONGO=process.env.MONGODB_URI||'mongodb://127.0.0.1:27017/marketpulse';
const ADMINS=String(process.env.ADMIN_EMAILS||'').toLowerCase().split(',').map(x=>x.trim()).filter(Boolean),ADMIN_PASS=process.env.ADMIN_PASSWORD||'';
const H={'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124 Safari/537.36'};
const cache=new Map();
async function cached(k,ttl,fn){const c=cache.get(k);if(c&&Date.now()-c.t<ttl)return c.v;const v=await fn();cache.set(k,{t:Date.now(),v});return v}
const get=async(u,h={})=>{const one=async x=>{const r=await fetch(x,{headers:{...H,...h},signal:AbortSignal.timeout(12000)});if(!r.ok)throw new Error('HTTP '+r.status);return r};try{return await one(u)}catch(e){if(u.includes('query1.finance.yahoo.com'))return one(u.replace('query1','query2'));throw e}};
const sha=s=>crypto.createHash('sha256').update(String(s)).digest(),hx=s=>sha(s).toString('hex');
const eq=(a,b)=>crypto.timingSafeEqual(sha(a),sha(b)),rnd=n=>crypto.randomBytes(n).toString('hex');
const hashPw=(p,s=rnd(16))=>s+':'+crypto.scryptSync(p,s,64).toString('hex');
const checkPw=(p,h)=>{const[s,x]=String(h||':').split(':');return eq(x||'',crypto.scryptSync(p,s||'',64).toString('hex'))};
const now=()=>new Date(),FAR=new Date('2999-01-01'),E=/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const expired=u=>u.role!=='admin'&&u.expiresAt<=now(),dl=u=>Math.ceil((u.expiresAt-now())/864e5);
const addM=(d,m)=>{const x=new Date(d);x.setMonth(x.getMonth()+m);return x};
const status=u=>!u.active?'disabled':expired(u)?'expired':!u.passHash?'pending':'active';
const cookies=req=>Object.fromEntries((req.headers.cookie||'').split('; ').filter(Boolean).map(c=>{const i=c.indexOf('=');return[c.slice(0,i),c.slice(i+1)]}));
const SAMESITE=({strict:'Strict',lax:'Lax',none:'None'})[String(process.env.COOKIE_SAMESITE||'lax').toLowerCase()]||'Lax';
const ckv=(req,k,v,age)=>`${k}=${v}; HttpOnly; SameSite=${SAMESITE}; Path=/${process.env.COOKIE_DOMAIN?'; Domain='+process.env.COOKIE_DOMAIN:''}${age!=null?'; Max-Age='+age:''}${(SAMESITE==='None'||req.headers['x-forwarded-proto']==='https'||process.env.COOKIE_SECURE==='1')?'; Secure':''}`;
const rl=new Map(),limit=(k,max,ms)=>{const n=Date.now(),r=rl.get(k)||{c:0,t:n};if(n-r.t>ms){r.c=0;r.t=n}r.c++;rl.set(k,r);return r.c<=max};
if(!WORKER)setInterval(()=>{for(const[k,r]of rl)if(Date.now()-r.t>36e5)rl.delete(k)},6e5).unref();
const clientIp=req=>WORKER?String(req.headers['cf-connecting-ip']||'local'):(process.env.TRUST_PROXY==='1'&&String(req.headers['x-forwarded-for']||'').split(',').pop().trim())||req.socket.remoteAddress;
let U,DB;
async function mail(to,code){const t=process.env.SMTP_HOST&&process.env.SMTP_USER&&nodemailer&&nodemailer.createTransport({host:process.env.SMTP_HOST,port:+process.env.SMTP_PORT||587,secure:process.env.SMTP_PORT==='465',auth:{user:process.env.SMTP_USER,pass:process.env.SMTP_PASS}});
 if(!t){if(PROD)throw new Error('Email is not configured');console.log(`[DEV] OTP for ${to}: ${code}`);return false}
 await t.sendMail({from:process.env.SMTP_FROM||process.env.SMTP_USER,to,subject:'Your MMXEV verification code',text:`Your verification code is ${code}. It expires in 10 minutes. If you did not request it, ignore this email.`});return true}
async function me(req){const t=cookies(req).sid;if(!t)return{};if(!U)return{why:'db'};const u=await U.findOne({'session.h':hx(t)});if(!u)return{why:'session'};
 if(!u.active)return{why:'disabled'};if(u.session.exp<now())return{why:'session'};if(expired(u))return{why:'expired'};
 if(now()-u.session.seen>15e3){u.session.seen=now();U.updateOne({_id:u._id},{$set:{'session.seen':u.session.seen}}).catch(()=>{})}return{u}}
const endSess=async req=>{const t=cookies(req).sid;if(t&&U)await U.updateOne({'session.h':hx(t)},{$unset:{session:''}})};
const clr=req=>ckv(req,'sid','',0);

async function auth(req,res,p,ip){const b=await body(req),email=String(b.email||'').trim().toLowerCase(),C=cookies(req);
 if(!U)return json(res,503,{error:'The login service is starting or the database is not connected. Please try again shortly.'});
 if(!limit('a'+ip,60,6e5))return json(res,429,{error:'Too many requests. Please wait a few minutes.'});
 const u=email&&await U.findOne({email});
 const bad=!u||!u.active?'This email is not registered or has been disabled. Please contact your administrator.':expired(u)?`Your subscription expired on ${u.expiresAt.toDateString()}. Please contact your administrator to renew.`:null;
 if(bad)return json(res,403,{error:bad});
 if(p==='/api/auth/email')return json(res,200,{next:u.passHash?'password':'otp'});
 if(p==='/api/auth/otp-send'){if(u.passHash)return json(res,400,{error:'Password already created. Please sign in.'});
  if(u.otp&&now()-u.otp.sent<6e4)return json(res,429,{error:'Please wait a minute before requesting another code.'});
  const code=String(crypto.randomInt(1e5,1e6));await U.updateOne({email},{$set:{otp:{h:hx(code+email),exp:new Date(Date.now()+6e5),tries:0,sent:now()}}});
  try{const sent=await mail(email,code);return json(res,200,{ok:true,dev:!sent})}catch{return json(res,502,{error:'Could not send the email. Please contact your administrator.'})}}
 if(p==='/api/auth/otp-verify'){const o=u.otp;if(!o||o.exp<now())return json(res,400,{error:'Code expired. Request a new one.'});if(o.tries>=5)return json(res,429,{error:'Too many wrong attempts. Request a new code.'});
  if(!eq(hx(String(b.otp||'').trim()+email),o.h)){await U.updateOne({email},{$inc:{'otp.tries':1}});return json(res,400,{error:'Incorrect code.'})}
  const tok=rnd(24);await U.updateOne({email},{$set:{'otp.v':hx(tok),'otp.vexp':new Date(Date.now()+9e5)}});return json(res,200,{token:tok})}
 if(p==='/api/auth/password'){const o=u.otp;if(u.passHash||!o||!o.v||o.vexp<now()||!eq(hx(String(b.token||'')),o.v))return json(res,400,{error:'Verification expired. Please start again.'});
  const pw=String(b.password||'');if(pw.length<8||!/[A-Za-z]/.test(pw)||!/\d/.test(pw))return json(res,400,{error:'Password must be at least 8 characters with letters and numbers.'});
  if(pw!==b.confirm)return json(res,400,{error:'Passwords do not match.'});await U.updateOne({email},{$set:{passHash:hashPw(pw)},$unset:{otp:''}});return json(res,200,{ok:true})}
 if(p==='/api/auth/login'){if(!limit(`l${ip}${email}`,8,9e5))return json(res,429,{error:'Too many attempts. Try again in 15 minutes.'});
  if(!u.passHash)return json(res,400,{error:'Please verify your email to create a password first.'});
  if(!checkPw(String(b.password||''),u.passHash))return json(res,401,{error:'Incorrect password.'});
  const did=C.did||rnd(12);
  if(u.role!=='admin'&&u.session&&u.session.exp>now()&&now()-u.session.seen<12e4&&u.session.did!==did)return json(res,409,{error:'This account is already signed in on another device. Sign out there first, or close it and try again in about two minutes.'});
  const tok=rnd(32),rem=!!b.remember;await U.updateOne({email},{$set:{session:{h:hx(tok),did,seen:now(),remember:rem,exp:new Date(Date.now()+(rem?7*864e5:12*36e5))}}});
  await DB.collection('logins').insertOne({email,at:now(),device:String(req.headers['user-agent']||'').slice(0,200)});
  res.setHeader('Set-Cookie',[ckv(req,'sid',tok,rem?7*86400:undefined),ckv(req,'did',did,31536e3)]);return json(res,200,{ok:true,next:u.role==='admin'?'/admin':u.privacyAcceptedAt?'/':'/privacy'})}
 json(res,404,{error:'Not found'})}

async function admin(req,res,p,who){
 if(await PAY.admin(req,res,p))return;
 if(await X.admin(req,res,p,who))return;
 if(p==='/api/admin/users'&&req.method==='GET'){const a=await U.find({role:'user'}).sort({createdAt:-1}).toArray();
  return json(res,200,a.map(u=>({email:u.email,name:u.name,status:status(u),startsAt:u.startsAt,expiresAt:u.expiresAt,daysLeft:dl(u),online:!!u.session&&now()-u.session.seen<12e4,privacy:!!u.privacyAcceptedAt})))}
 if(req.method!=='POST')return json(res,405,{error:'Method not allowed'});
 const b=await body(req),email=String(b.email||'').trim().toLowerCase();
 if(p==='/api/admin/users'){if(!E.test(email))return json(res,400,{error:'Enter a valid email address.'});
  const m=+b.months,exp=b.date?new Date(b.date+'T23:59:59'):addM(now(),m);if(!(exp>now())||(!b.date&&!(m>=1&&m<=120)))return json(res,400,{error:'Choose a plan length (1–120 months) or a future expiry date.'});
  if(b.password&&String(b.password).length<8)return json(res,400,{error:'Password must be at least 8 characters.'});
  try{await U.insertOne({email,name:String(b.name||'').trim().slice(0,80),role:'user',active:true,passHash:b.password?hashPw(String(b.password)):null,createdAt:now(),startsAt:now(),expiresAt:exp,privacyAcceptedAt:null})}
  catch(e){return json(res,e.code===11000?409:500,{error:e.code===11000?'This email already exists.':'Could not add user.'})}return json(res,200,{ok:true})}
 if(p==='/api/admin/action'){const u=await U.findOne({email,role:'user'});if(!u)return json(res,404,{error:'User not found.'});let set,uns;
  switch(b.action){
   case'extend':{const m=+b.months;if(!(m>=1&&m<=120))return json(res,400,{error:'Invalid months.'});set={expiresAt:addM(u.expiresAt>now()?u.expiresAt:now(),m)};break}
   case'setdate':{const d=new Date(b.date+'T23:59:59');if(isNaN(d))return json(res,400,{error:'Invalid date.'});set={expiresAt:d};break}
   case'disable':set={active:false};uns={session:''};break;case'enable':set={active:true};break;
   case'logout':uns={session:''};break;case'reset':set={passHash:null};uns={session:'',otp:''};break;
   case'delete':await U.deleteOne({_id:u._id});await DB.collection('messages').deleteMany({email});return json(res,200,{ok:true});
   default:return json(res,400,{error:'Unknown action.'})}
  const upd={};if(set)upd.$set=set;if(uns)upd.$unset=uns;await U.updateOne({_id:u._id},upd);return json(res,200,{ok:true})}
 json(res,404,{error:'Not found'})}

const json=(res,c,o)=>{res.writeHead(c,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(o))};
const body=req=>new Promise(r=>{let b='',big=false;req.on('data',d=>{if(big)return;b+=d;if(b.length>1e4){big=true;b=''}});req.on('error',()=>r({}));req.on('end',()=>{try{const o=big?{}:JSON.parse(b);r(o&&typeof o==='object'?o:{})}catch{r({})}})});


/* ---------- Index history for education: only data older than 31 days (SEBI 30-day lag) ---------- */
const SITE_IDX={SENSEX:'^BSESN','NIFTY 50':'^NSEI','BANK NIFTY':'^NSEBANK','NIFTY IT':'^CNXIT'},TFN={'1W':5,'1M':22,'3M':66,'6M':130};
const history=s=>cached('h'+s,36e5,async()=>{const j=await(await get(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(SITE_IDX[s])}?range=1y&interval=1d`)).json();const x=j.chart.result[0],q=x.indicators.quote[0];
 return x.timestamp.map((t,i)=>({time:t,open:q.open[i],high:q.high[i],low:q.low[i],close:q.close[i]})).filter(c=>c.close!=null&&c.open!=null)});
const lagged=async s=>(await history(s)).filter(c=>c.time*1000<Date.now()-31*864e5);
async function siteApi(req,res,p,u){
 if(p==='/api/site/market'){const quotes={};let asOf=0;for(const k of Object.keys(SITE_IDX)){const[a,c]=(await lagged(k)).slice(-2);asOf=Math.max(asOf,c.time*1000);quotes[k]={price:c.close,prev:a.close,chg:c.close-a.close,pct:(c.close-a.close)/a.close*100,t:c.time}}
  return json(res,200,{updated:Date.now(),asOf,open:false,quotes})}
 if(p==='/api/site/chart'){const s=u.searchParams.get('s'),n=TFN[u.searchParams.get('tf')];if(!SITE_IDX[s]||!n)return json(res,400,{error:'bad request'});return json(res,200,{bars:(await lagged(s)).slice(-n)})}
 json(res,404,{error:'Not found'})}
async function init(){const c=new MongoClient(MONGO,{serverSelectionTimeoutMS:8000});await c.connect();U=c.db().collection('users');
 await U.createIndex({email:1},{unique:true});await U.createIndex({'session.h':1},{sparse:true});
 DB=c.db();
 for(const[n,k,o]of[['logins',{email:1,at:-1}],['logins',{at:-1}],['messages',{email:1,at:-1}],['leads',{at:-1}],['orders',{h:1}],['payotps',{email:1},{unique:true}],['payotps',{exp:1},{expireAfterSeconds:0}]])await DB.collection(n).createIndex(k,o||{});
 if(ADMIN_PASS&&ADMIN_PASS.length<10)console.warn('WARNING: ADMIN_PASSWORD is weak. Use 10 or more characters.');
 if(PROD&&ADMIN_PASS.length<10)console.warn('Production: admin accounts were not created or updated.');
 else if(!ADMIN_PASS)console.warn('ADMIN_PASSWORD is not set: admins were not created');
 else for(const email of ADMINS){const a=await U.findOne({email});
  if(!a)await U.insertOne({email,name:'Administrator',role:'admin',active:true,passHash:hashPw(ADMIN_PASS),createdAt:now(),startsAt:now(),expiresAt:FAR,privacyAcceptedAt:now()});
  else await U.updateOne({email},{$set:{role:'admin',active:true,expiresAt:FAR,privacyAcceptedAt:a.privacyAcceptedAt||now(),...(checkPw(ADMIN_PASS,a.passHash)?{}:{passHash:hashPw(ADMIN_PASS)})}})}}

const ORIGINS=String(process.env.FRONTEND_ORIGIN||'').split(',').map(x=>x.trim().replace(/\/+$/,'')).filter(Boolean);
const LOCAL=/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i;
const allowed=o=>!!o&&(ORIGINS.includes(o)||(process.env.ALLOW_LOCALHOST!=='0'&&LOCAL.test(o)));
const X=require('./features.js')({db:()=>U&&DB,json,body,limit});
const PAY=require('./pay.js')({db:()=>U&&DB,json,body,limit,hashPw,hx,eq,mail,cookies,ckv,addM});
/* ---------- website (public/) ---------- */
const PUB=path.join(ROOT,'public'),TYPES={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.ico':'image/x-icon','.xml':'application/xml','.txt':'text/plain'};
function site(res,p){let f;try{f=path.join(PUB,decodeURIComponent(p))}catch{f=PUB}
 const send=(file,code)=>{res.writeHead(code,{'Content-Type':TYPES[path.extname(file)]||'application/octet-stream','X-Content-Type-Options':'nosniff','X-Frame-Options':'SAMEORIGIN'});res.end(fs.readFileSync(file))};
 const hit=(f===PUB||f.startsWith(PUB+path.sep))&&!/[\\/][._]/.test(f.slice(PUB.length))&&[f,f+'.html',path.join(f,'index.html')].find(x=>{try{return fs.statSync(x).isFile()}catch{return false}});
 hit?send(hit,200):send(path.join(PUB,'404.html'),404)}
const DASH=require('./dash.js')({db:()=>DB,json});
const server=http.createServer(async(req,res)=>{let u;try{u=new URL('http://x'+(req.url.startsWith('/')?req.url:'/'))}catch{res.writeHead(400);return res.end()}
 const p=u.pathname,ip=clientIp(req);
 res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');res.setHeader('X-Content-Type-Options','nosniff');if(PROD)res.setHeader('Strict-Transport-Security','max-age=31536000');
 if(p==='/logout'){res.writeHead(302,{Location:'/login'});return res.end()}
 if((req.method==='GET'||req.method==='HEAD')&&!p.startsWith('/api/')){try{return site(res,p)}catch(e){console.error(e.message);res.writeHead(500);return res.end()}}
 try{
 if(+req.headers['content-length']>1e4)return json(res,413,{error:'Request too large'});
 const og=req.headers.origin;
 if(og&&og.replace(/^https?:\/\//,'')!==req.headers.host){if(allowed(og)){res.setHeader('Access-Control-Allow-Origin',og);res.setHeader('Access-Control-Allow-Credentials','true');res.setHeader('Vary','Origin');res.setHeader('Access-Control-Allow-Headers','Content-Type');res.setHeader('Access-Control-Allow-Methods','GET,POST,OPTIONS');res.setHeader('Access-Control-Max-Age','600')}
  else if(req.method!=='GET'&&req.method!=='HEAD'&&req.method!=='OPTIONS')return json(res,403,{error:'Origin not allowed'})}
 if(req.method==='OPTIONS'){res.writeHead(allowed(og)?204:403);return res.end()}
 if(await PAY.pub(req,res,p,ip))return;
 if(await X.pub(req,res,p,ip))return;
 if(p==='/'||p==='/api/health')return json(res,200,{ok:true,service:'mmxev-api',db:!!U});
 if(p==='/api/logout'){await endSess(req);res.setHeader('Set-Cookie',clr(req));return json(res,200,{ok:true})}
 if(p.startsWith('/api/site/')){if(!limit('s'+ip,240,6e4))return json(res,429,{error:'Too many requests'});return await siteApi(req,res,p,u)}

 if(req.method==='POST'&&p.startsWith('/api/auth/'))return await auth(req,res,p,ip);
 const{u:usr,why}=await me(req);
 if(p==='/api/session')return json(res,200,{authed:!!(usr&&usr.privacyAcceptedAt),needsPrivacy:!!(usr&&!usr.privacyAcceptedAt),role:usr?usr.role:null,db:!!U});
 if(!usr)return json(res,401,{error:'Please sign in',reason:why});
 if(p==='/api/me')return json(res,200,{user:{email:usr.email,name:usr.name,role:usr.role,expiresAt:usr.expiresAt,daysLeft:dl(usr)},privacy:!!usr.privacyAcceptedAt});
 if(p==='/api/privacy'&&req.method==='POST'){const b=await body(req);if(b.accept===true){await U.updateOne({_id:usr._id},{$set:{privacyAcceptedAt:now()}});return json(res,200,{ok:true})}
  await endSess(req);res.setHeader('Set-Cookie',clr(req));return json(res,200,{ok:true,declined:true})}
 if(!usr.privacyAcceptedAt)return json(res,403,{error:'Privacy policy not accepted',reason:'privacy'});
 if(await DASH(req,res,p,usr))return;
 if(await X.member(req,res,p,usr))return;
 if(p.startsWith('/api/admin/')){if(usr.role!=='admin')return json(res,403,{error:'Admins only'});return await admin(req,res,p,usr)}
 if(p==='/api/learn'){if(req.method==='POST'){const id=String((await body(req)).module||'');if(!/^m[1-6]$/.test(id))return json(res,400,{error:'Unknown module'});await U.updateOne({_id:usr._id},{$addToSet:{completed:id}});usr.completed=[...new Set([...(usr.completed||[]),id])]}return json(res,200,{completed:usr.completed||[]})}
 res.writeHead(404);res.end('Not found');
 }catch(e){console.error(e.message);if(!res.headersSent)json(res,500,{error:'Something went wrong. Please try again.'})}});
if(!WORKER)for(const s of['SIGINT','SIGTERM'])process.on(s,()=>{server.close(()=>process.exit(0));setTimeout(()=>process.exit(0),3000).unref()});
process.on('unhandledRejection',e=>console.error('Unhandled:',e&&e.message));
server.listen(PORT,()=>console.log(`API running on port ${PORT} (allowed frontend origins: ${ORIGINS.join(', ')||'none - set FRONTEND_ORIGIN'})`));
let starting;
module.exports.ready=()=>starting||(starting=init().catch(e=>{starting=U=undefined;throw e}));
if(!WORKER)(function boot(){init().then(()=>console.log('MongoDB connected, login is ready')).catch(e=>{console.error('\nCould not connect to MongoDB at '+MONGO.replace(/\/\/[^@/]*@/,'//***@')+'\n'+e.message+'\nThe website is running; login will work once MongoDB is reachable (retrying every 10s). Set MONGODB_URI if needed.');U=undefined;setTimeout(boot,1e4)})})();
