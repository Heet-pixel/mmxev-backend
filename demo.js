// npm run demo         adds 28 sample students (marked demo:true)
// npm run demo:remove  deletes every sample record
const fs=require('fs'),path=require('path'),crypto=require('crypto'),{MongoClient}=require('mongodb');
try{for(const l of fs.readFileSync(path.join(__dirname,'.env'),'utf8').split(/\r?\n/)){const m=/^([A-Z_]+)=(.*)$/.exec(l);if(m&&!process.env[m[1]])process.env[m[1]]=m[2].trim()}}catch{}
const names='Aarav Shah,Diya Patel,Vivaan Mehta,Anaya Joshi,Aditya Trivedi,Isha Desai,Arjun Rao,Kavya Nair,Reyansh Gupta,Myra Kapoor,Krish Bhatt,Saanvi Iyer,Dhruv Parikh,Riya Sharma,Kabir Malhotra,Aisha Khan,Yash Solanki,Nisha Verma,Harsh Pandya,Pooja Chauhan,Manav Sinha,Tanvi Kulkarni,Rohan Das,Meera Pillai,Neel Gandhi,Sneha Reddy,Om Thakkar,Priya Menon'.split(',');
const cities=['Ahmedabad','Surat','Vadodara','Rajkot','Mumbai','Pune','Gandhinagar'],courses=['Market fundamentals','Technical analysis','Fundamental analysis','Candlestick patterns','Risk management','Financial literacy'],plans=[['monthly',3500,1],['quarterly',7000,3],['yearly',20000,12]];
(async()=>{if(!process.env.MONGODB_URI)throw new Error('Set MONGODB_URI in .env first');
 const c=new MongoClient(process.env.MONGODB_URI);await c.connect();const db=c.db();
 for(const n of['users','orders','logins','leads'])await db.collection(n).deleteMany({demo:true});
 if(process.argv[2]!=='remove'){const pw=crypto.randomBytes(6).toString('base64url')+'7a',salt=crypto.randomBytes(16).toString('hex'),hash=salt+':'+crypto.scryptSync(pw,salt,64).toString('hex'),ago=d=>new Date(Date.now()-d*864e5);
  for(let i=0;i<names.length;i++){const email=`demo${i+1}@example.com`,[plan,amount,months]=plans[i%3],start=ago(3+(i*13)%170),exp=new Date(start);exp.setMonth(exp.getMonth()+months);
   if(i===0)exp.setTime(Date.now()+75*864e5);
   await db.collection('users').insertOne({email,name:names[i],phone:'+91 00000 '+String(10000+i),city:cities[i%cities.length],course:courses[i%6],plan,role:'user',active:true,demo:true,createdAt:start,startsAt:start,expiresAt:exp,privacyAcceptedAt:start,completed:['m1','m2','m3','m4','m5','m6'].slice(0,i===0?3:(i*5)%7),...(i===0?{passHash:hash}:{})});
   await db.collection('orders').insertOne({demo:true,orderId:'DEMO'+i,h:'demo'+i,email,plan,amount:amount+'.00',paid:true,at:start,paidAt:start});
   const days=[...Array(60).keys()].filter(d=>(d*7+i*3)%(3+i%5)===0);if(days.length)await db.collection('logins').insertMany(days.map(d=>({demo:true,email,at:ago(d),device:'Demo'})))}
  console.log('Added 28 demo students. Student login: demo1@example.com  password: '+pw)}
 else console.log('Demo data removed');
 await c.close()})().catch(e=>{console.error(e.message);process.exit(1)});
