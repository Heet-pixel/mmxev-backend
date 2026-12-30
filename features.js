// Enquiries ("Start your journey"), website traffic and client <-> admin chat
module.exports=({db,json,body,limit})=>{
const col=n=>db().collection(n),str=(v,n)=>String(v??'').trim().slice(0,n),now=()=>new Date();
const day=d=>new Date(+d+19800000).toISOString().slice(0,10); // IST date
const {ObjectId}=require('mongodb');
const thread=email=>col('messages').find({email}).sort({at:-1}).limit(200).toArray().then(a=>a.reverse().map(m=>({from:m.from,by:m.by,text:m.text,at:m.at})));
const send=(email,from,by,text)=>col('messages').insertOne({email,from,by,text,at:now(),read:false});
const ready=res=>db()?true:(json(res,503,{error:'Database not connected. Try again shortly.'}),false);
return{
async pub(req,res,p,ip){
 if(req.method!=='POST'||(p!=='/api/leads'&&p!=='/api/track'))return false;
 if(!ready(res))return true;
 if(!limit(p+ip,p==='/api/leads'?5:120,6e5)){json(res,429,{error:'Too many requests'});return true}
 const b=await body(req);
 if(p==='/api/track'){const page=str(b.page,60).replace(/[.$]/g,'_')||'/';
  await col('traffic').updateOne({_id:day(now())},{$inc:{views:1,['pages.'+page]:1,visitors:b.fresh===true?1:0}},{upsert:true});json(res,200,{ok:true});return true}
 const l={name:str(b.name,80),mobile:str(b.mobile,20),email:str(b.email,120),interest:str(b.interest,120),status:'new',at:now()};
 if(!l.name||!/^\d{10,15}$/.test(l.mobile.replace(/\D/g,''))||!l.interest){json(res,400,{error:'Name, mobile number and interest are required.'});return true}
 await col('leads').insertOne(l);json(res,200,{ok:true});return true},
async member(req,res,p,u){
 if(p!=='/api/chat'||u.role==='admin')return false;
 if(req.method==='POST'){const text=str((await body(req)).text,2000);
  if(!text||!limit('c'+u.email,30,6e4)){json(res,400,{error:'Message is empty or sent too fast.'});return true}
  await send(u.email,'client',u.name||u.email,text)}
 else await col('messages').updateMany({email:u.email,from:'admin'},{$set:{read:true}});
 json(res,200,await thread(u.email));return true},
async admin(req,res,p,me){
 const q=new URL(req.url,'http://x').searchParams,post=req.method==='POST';
 if(p==='/api/admin/stats'){const days=await col('traffic').find().sort({_id:-1}).limit(14).toArray();
  json(res,200,{days:days.reverse(),today:day(now()),clients:await col('users').countDocuments({role:'user'}),
   online:await col('users').countDocuments({role:'user','session.seen':{$gt:new Date(Date.now()-12e4)}}),
   newLeads:await col('leads').countDocuments({status:'new'}),unread:await col('messages').countDocuments({from:'client',read:false})});return true}
 if(p==='/api/admin/leads'){json(res,200,await col('leads').find().sort({at:-1}).limit(500).toArray());return true}
 if(p==='/api/admin/lead'&&post){const b=await body(req);if(!ObjectId.isValid(b.id)){json(res,400,{error:'Invalid enquiry.'});return true}
  const f={_id:new ObjectId(b.id)};if(b.action==='delete')await col('leads').deleteOne(f);else await col('leads').updateOne(f,{$set:{status:b.action==='contacted'?'contacted':'new'}});
  json(res,200,{ok:true});return true}
 if(p==='/api/admin/chats'){json(res,200,await col('messages').aggregate([{$sort:{at:1}},{$group:{_id:'$email',last:{$last:'$text'},at:{$last:'$at'},unread:{$sum:{$cond:[{$and:[{$eq:['$from','client']},{$eq:['$read',false]}]},1,0]}}}},{$sort:{at:-1}}]).toArray());return true}
 if(p==='/api/admin/chat'){const b=post?await body(req):{},email=str(post?b.email:q.get('email'),120).toLowerCase(),text=str(b.text,2000);
  if(post){if(!text){json(res,400,{error:'Write a message first.'});return true}
   const to=(await col('users').find({role:'user',email}).toArray()).map(x=>x.email);
   if(!to.length){json(res,404,{error:'No client found.'});return true}
   for(const e of to)await send(e,'admin',me.email,text);}
  await col('messages').updateMany({email,from:'client'},{$set:{read:true}});json(res,200,await thread(email));return true}
 return false}}};
