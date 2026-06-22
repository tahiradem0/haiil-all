const http = require('http');
const data = JSON.stringify({username:'admin',password:'admin'}); 

const loginReq = http.request('http://localhost:5000/api/auth/login', {
  method:'POST',
  headers:{'Content-Type':'application/json','Content-Length':data.length}
}, (res) => { 
  const cookie = res.headers['set-cookie'][0].split(';')[0]; 
  
  const payload = JSON.stringify({
    data: {
      name: "Bread (White) Updated",
      macronutrients: { calories_kcal: 266 }
    }
  });

  const putReq = http.request('http://localhost:5000/api/foods/da7b18db-c7e1-4d30-980b-c5cd78902213', {
    method: 'PUT',
    headers:{
        'Cookie':cookie,
        'Content-Type': 'application/json',
        'Content-Length': payload.length
    }
  }, (r) => { 
    let b=''; 
    r.on('data',c=>b+=c); 
    r.on('end',()=>console.log('PUT Status:',r.statusCode,'\nBody:',b)); 
  }); 
  putReq.write(payload);
  putReq.end(); 
}); 
loginReq.write(data); 
loginReq.end();
