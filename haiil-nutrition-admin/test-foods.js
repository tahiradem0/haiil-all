const request = require('http').request;

const data = JSON.stringify({
  username: 'admin',
  password: 'admin'
});

const req = request('http://localhost:5000/api/auth/login', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Content-Length': data.length
  }
}, (res) => {
  let cookies = res.headers['set-cookie'];
  console.log('Cookies:', cookies);
  
  if (cookies) {
    const cookie = cookies[0].split(';')[0];
    const getReq = request('http://localhost:5000/api/foods', {
      method: 'GET',
      headers: {
        'Cookie': cookie
      }
    }, (getRes) => {
      let body = '';
      getRes.on('data', chunk => body += chunk);
      getRes.on('end', () => console.log('GET /api/foods response:', body));
    });
    getReq.end();
  }
});

req.write(data);
req.end();
