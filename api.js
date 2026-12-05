// Apps Script API transport and CRUD methods.
function validUrl(url){return /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(url);}
async function rpc(name,...args){if(!validUrl(apiUrl)||!apiKey)throw new Error('Masuk dengan Google terlebih dahulu.');const r=await fetch(apiUrl,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({token:apiKey,action:name,args}),redirect:'follow',credentials:'omit'});if(!r.ok)throw new Error('HTTP '+r.status);let result;try{result=await r.json();}catch(e){throw new Error('Respons bukan JSON. Periksa deployment Web App dan akses Anyone.');}if(!result.ok)throw new Error(result.error||'Operasi gagal');return result.data;}

function all(){return rpc('listEntries')}
function put(v){return rpc('saveEntry',v)}
function del(id){return rpc('deleteEntry',id)}
