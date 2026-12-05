async function api(action, payload) {
  const options = {credentials:'omit', redirect:'follow', cache:'no-store'};
  let url = API_URL;
  if (payload !== undefined) Object.assign(options,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({action,...payload})});
  else url += '?action='+encodeURIComponent(action)+'&_ts='+Date.now();
  const controller=new AbortController();
  options.signal=controller.signal;
  const timer=setTimeout(()=>controller.abort(),payload===undefined?20000:120000);
  try {
  const res = await fetch(url, options);
  if (!res.ok) throw new Error('HTTP '+res.status);
  let data; try { data = await res.json(); } catch { throw new Error('Respons bukan JSON. Periksa deployment Anyone.'); }
  if (!data.success) throw new Error(data.message || 'Operasi gagal');
  return data;
  } finally {clearTimeout(timer);}
}
