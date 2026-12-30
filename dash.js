// Data for the admin and student dashboards
module.exports=({db,json})=>async(req,res,p,u)=>{
 if(p!=='/api/dash/admin'&&p!=='/api/dash/me')return false;
 const col=n=>db().collection(n),since=new Date(Date.now()-90*864e5),day=d=>new Date(+new Date(d)+198e5).toISOString().slice(0,10);
 const view=x=>({name:x.name||x.email.split('@')[0],email:x.email,phone:x.phone||'',city:x.city||'',course:x.course||'',plan:x.plan||'',active:x.active!==false,completed:x.completed||[],startsAt:x.startsAt,expiresAt:x.expiresAt,daysLeft:x.expiresAt?Math.ceil((x.expiresAt-Date.now())/864e5):0,demo:!!x.demo});
 if(p==='/api/dash/me'){const logins=await col('logins').find({email:u.email,at:{$gt:since}}).toArray();json(res,200,{...view(u),days:[...new Set(logins.map(l=>day(l.at)))]});return true}
 if(u.role!=='admin'){json(res,403,{error:'Admins only'});return true}
 const[users,orders,logins,newLeads]=await Promise.all([col('users').find({role:'user'}).toArray(),col('orders').find({paid:true},{projection:{h:0}}).toArray(),col('logins').find({at:{$gt:since}}).sort({at:-1}).limit(5000).toArray(),col('leads').countDocuments({status:'new'})]);
 json(res,200,{students:users.map(view),newLeads,orders:orders.map(o=>({amount:+o.amount,plan:o.plan,at:o.paidAt||o.at,demo:!!o.demo})),logins:logins.map(l=>({email:l.email,at:l.at,day:day(l.at)}))});return true};
