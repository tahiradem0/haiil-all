const http = require('http');
const FormData = require('form-data');

const data = JSON.stringify({username:'admin',password:'admin'}); 

const loginReq = http.request('http://localhost:5000/api/auth/login', {
  method:'POST',
  headers:{'Content-Type':'application/json','Content-Length':data.length}
}, (res) => { 
  const cookie = res.headers['set-cookie'][0].split(';')[0]; 
  
  const form = new FormData();
  form.append('data', JSON.stringify({
    name: "Bread (White) Updated",
    category_id: ""
  }));

  const putReq = http.request('http://localhost:5000/api/foods/da7b18db-c7e1-4d30-980b-c5cd78902213', {
    method: 'PUT',
    headers: {
        'Cookie':cookie,
        ...form.getHeaders()
    }
  }, (r) => { 
    let b=''; 
    r.on('data',c=>b+=c); 
    r.on('end',()=>console.log('PUT Status:',r.statusCode,'\nBody:',b.substring(0, 200))); 
  }); 
  form.pipe(putReq);
}); 
loginReq.write(data); 
loginReq.end();
