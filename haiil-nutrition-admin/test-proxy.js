const http = require('http');
const data = JSON.stringify({username:'admin',password:'admin'}); 

// 1. Login to backend directly to get cookie
const loginReq = http.request('http://localhost:5000/api/auth/login', {
  method:'POST',
  headers:{'Content-Type':'application/json','Content-Length':data.length}
}, (res) => { 
  const cookie = res.headers['set-cookie'][0].split(';')[0]; 
  
  // 2. Fetch through Vite Proxy (port 3002)
  const getReq = http.request('http://localhost:3002/api/foods/da7b18db-c7e1-4d30-980b-c5cd78902213', {
    headers:{'Cookie':cookie}
  }, (r) => { 
    let b=''; 
    r.on('data',c=>b+=c); 
    r.on('end',()=>console.log('Proxy Status:',r.statusCode,'\nBody:',b)); 
  }); 
  getReq.end(); 
}); 
loginReq.write(data); 
loginReq.end();
