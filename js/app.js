'use strict';
const $=id=>document.getElementById(id);
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Jakarta',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let records=[],busy=false;
let pendingFiles=[];
let syncPending=null, lastSynced=0, snapshot=null, syncHealthy=false;
const SYNC_INTERVAL=30000;
function syncStatus(message,state){
  const el=$('syncStatus');
  el.textContent=message; el.dataset.state=state;
}
function syncTime(){return new Intl.DateTimeFormat('id-ID',{timeZone:'Asia/Jakarta',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}).format(new Date());}
function links(files=[]){return files.map(f=>`<div>📎 ${esc(f.name)} ${/^https:\/\/drive\.google\.com\//.test(f.url||'')?`<a href="${esc(f.url)}" target="_blank" rel="noopener noreferrer">Buka dokumen</a>`:''}</div>`).join('');}
function card(x){return `<div class="entry"><h3>${esc(x.title)}</h3><div class="muted">${esc(x.date)}</div><p>${esc(x.description)}</p><p><b>Hasil:</b> ${esc(x.result)}</p><p><b>Kendala:</b> ${esc(x.obstacle)}</p>${links(x.files)}<div class="actions no-print"><button class="btn" data-edit="${esc(x.id)}">Edit</button><button class="btn danger" data-delete="${esc(x.id)}">Hapus</button></div></div>`;}
function period(a,b){return records.filter(x=>a&&b&&a<=b&&x.date>=a&&x.date<=b);}
function reportRows(){return period($('reportStart').value,$('reportEnd').value).slice().reverse();}
let recapPage=1;
function recapRows(){const q=$('recapSearch').value.trim().toLowerCase();return period($('summaryStart').value,$('summaryEnd').value).filter(x=>[x.title,x.description,x.result,x.obstacle].join(' ').toLowerCase().includes(q)).sort((a,b)=>String(b.date).localeCompare(String(a.date))||String(b.updatedAt||'').localeCompare(String(a.updatedAt||'')));}
function displayDate(d){return /^\d{4}-\d{2}-\d{2}$/.test(d)?d.split('-').reverse().join('/'):d;}
function recapMarkup(rows,offset=0){return rows.map((x,i)=>`<tr><td>${offset+i+1}</td><td class="date-cell">${esc(displayDate(x.date))}</td><td><strong>${esc(x.title)}</strong></td><td>${esc(x.description||'—')}</td><td>${esc(x.result||'—')}</td><td>${esc(x.obstacle||'—')}</td><td><button class="btn mini" data-view="${esc(x.id)}" aria-label="Lihat dokumen">📎 ${(x.files||[]).length}</button></td><td class="no-print"><div class="row-actions"><button class="btn mini" data-view="${esc(x.id)}" title="Detail" aria-label="Detail">👁</button><button class="btn mini" data-edit="${esc(x.id)}" title="Edit" aria-label="Edit">✎</button><button class="btn mini danger" data-delete="${esc(x.id)}" title="Hapus" aria-label="Hapus">🗑</button></div></td></tr>`).join('')||'<tr><td colspan="8" class="muted">Tidak ada catatan pada periode atau pencarian ini.</td></tr>';}
function renderRecap(){const rows=recapRows(),size=Number($('recapSize').value),pages=Math.max(1,Math.ceil(rows.length/size));recapPage=Math.min(Math.max(1,recapPage),pages);const start=(recapPage-1)*size;$('recent').innerHTML=recapMarkup(rows.slice(start,start+size),start);$('recapInfo').textContent=`${rows.length?start+1:0}–${Math.min(start+size,rows.length)} dari ${rows.length} kegiatan · Halaman ${recapPage}/${pages}`;$('recapPrev').disabled=recapPage<=1;$('recapNext').disabled=recapPage>=pages;}
function openDetail(id){const x=records.find(v=>v.id===id);if(!x)return;$('recapDetailBody').innerHTML=`<h2>${esc(x.title)}</h2><p class="muted">${esc(displayDate(x.date))}</p><h3>Uraian</h3><p>${esc(x.description||'—')}</p><h3>Hasil</h3><p>${esc(x.result||'—')}</p><h3>Kendala</h3><p>${esc(x.obstacle||'—')}</p><h3>Dokumen (${(x.files||[]).length})</h3>${links(x.files)||'<p>Belum ada lampiran.</p>'}`;$('recapDetail').dataset.recordId=id;if(!$('recapDetail').open)$('recapDetail').showModal();}
function render(){ $('totalCount').textContent=records.length;const a=$('summaryStart').value,b=$('summaryEnd').value;$('monthCount').textContent=period(a,b).length;$('summaryPeriodText').textContent=a<=b?`${a} sampai ${b}`:'Rentang tanggal tidak valid';renderRecap();const q=$('search').value.toLowerCase(),m=$('filterMonth').value;let rows=records.filter(x=>(!m||x.date.startsWith(m))&&[x.title,x.description,x.result,x.obstacle].join(' ').toLowerCase().includes(q));if($('sortOrder').value==='old')rows.reverse();$('archiveList').innerHTML=rows.map(card).join('')||'Tidak ada catatan.';const rr=reportRows();$('reportSummary').textContent=rr.length+' kegiatan';$('reportContent').innerHTML=rr.map(x=>`<div class="entry"><b>${esc(x.date)} — ${esc(x.title)}</b><p>${esc(x.description)}</p><p>Hasil: ${esc(x.result)}</p><p>Kendala: ${esc(x.obstacle)}</p>${links(x.files)}</div>`).join('')||'Tidak ada kegiatan pada periode ini.';}
async function refresh({force=false}={}){
  if(syncPending){
    if(!force)return syncPending;
    try{await syncPending;}catch(_){}
    // A mutation needs a fresh read after any earlier request.
    if(syncPending)return refresh({force:true});
  }
  const task=(async()=>{
    // Polling is silent after the first successful load.
    if(!lastSynced)syncStatus('Memuat data…','loading');
    try{
      const r=await api('list');
      if(!Array.isArray(r.data))throw new Error('Data catatan tidak valid.');
      const next=JSON.stringify(r.data);
      if(snapshot!==next){
        records=r.data;render();snapshot=next;
        if($('recapDetail').open){
          const id=$('recapDetail').dataset.recordId;
          if(records.some(x=>x.id===id))openDetail(id);
          else $('recapDetail').close();
        }
      }
      lastSynced=Date.now();syncHealthy=true;
      syncStatus('Terhubung · '+syncTime()+' WIB','ok');
      $('connection').textContent='Database terhubung · '+records.length+' catatan';
    }catch(e){
      syncHealthy=false;
      syncStatus('Sinkronisasi gagal · '+(lastSynced?'data terakhir dipertahankan':'belum ada data')+' · mencoba kembali otomatis','error');
      $('connection').textContent='Gagal: '+e.message;
      throw e;
    }
  })();
  syncPending=task;
  try{return await task;}finally{if(syncPending===task)syncPending=null;}
}
async function check(){
  if(busy||syncPending)return;
  try{await refresh();}catch(_){}
}
function autoSync(){
  if(document.hidden||busy||syncPending)return;
  if(syncHealthy&&Date.now()-lastSynced<5000)return;
  check();
}
function tab(name){document.querySelectorAll('.tab').forEach(x=>x.classList.toggle('hidden',x.id!==name));document.querySelectorAll('.nav button').forEach(x=>x.classList.toggle('active',x.dataset.tab===name));}
function reset(){ $('entryForm').reset();$('entryId').value='';$('date').value=today();$('formTitle').textContent='Tambah Kegiatan';pendingFiles=[];renderPending();$('existingFiles').textContent='';}
function readFile(f){return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(new Error('Gagal membaca '+f.name));r.readAsDataURL(f);});}
const mimeTypes={pdf:'application/pdf',jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',doc:'application/msword',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',xls:'application/vnd.ms-excel',xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'};
$('entryForm').onsubmit=async e=>{e.preventDefault();if(busy)return;const files=pendingFiles.slice();for(const f of files){if(!mimeTypes[f.name.split('.').pop().toLowerCase()]||!f.size||f.size>10485760){alert('File tidak valid atau lebih dari 10 MB: '+f.name);return;}}busy=true;const btn=e.target.querySelector('[type=submit]');btn.disabled=true;const oldLabel=btn.textContent;btn.textContent='Menyimpan…';setFormLocked(true);try{const data=Object.fromEntries(['id','date','title','description','result','obstacle'].map(k=>[k,$(k==='id'?'entryId':k).value]));const r=await api('save',{data});$('entryId').value=r.id;$('formTitle').textContent='Edit Kegiatan';let failed=[],retry=[];for(const [i,f] of files.entries()){btn.textContent=`Mengunggah ${i+1}/${files.length}…`;try{await api('upload',{id:r.id,file:{name:f.name,type:mimeTypes[f.name.split('.').pop().toLowerCase()],base64:await readFile(f)}});}catch(err){failed.push(f.name+': '+err.message);retry.push(f);}}pendingFiles=retry;renderPending();try{await refresh({force:true});}catch(_){}if(failed.length){$('existingFiles').innerHTML=links(records.find(x=>x.id===r.id)?.files||[]);alert('Catatan tersimpan. Lampiran gagal tetap dalam daftar. Periksa Drive sebelum mencoba ulang jika respons upload terputus:\n'+failed.join('\n'));}else{reset();tab('home');}}catch(err){alert('Operasi belum dapat dikonfirmasi: '+err.message+'. Periksa arsip sebelum mencoba ulang.');}finally{busy=false;setFormLocked(false);btn.disabled=false;btn.textContent=oldLabel;}};
document.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b||busy)return;if(b.dataset.view){openDetail(b.dataset.view);return;}if(b.dataset.tab){tab(b.dataset.tab);return;}if(b.dataset.edit){const x=records.find(v=>v.id===b.dataset.edit);if(!x)return;reset();$('entryId').value=x.id;for(const k of ['date','title','description','result','obstacle'])$(k).value=x[k]||'';$('existingFiles').innerHTML=links(x.files);$('formTitle').textContent='Edit Kegiatan';tab('form');}if(b.dataset.delete&&confirm('Hapus catatan ini beserta seluruh lampirannya? Dokumen akan dipindahkan ke Trash Google Drive.')){busy=true;try{await api('delete',{id:b.dataset.delete});await refresh({force:true});}catch(err){alert(err.message);}finally{busy=false;}}});
function setFormLocked(locked){for(const el of $('entryForm').querySelectorAll('input,textarea,button'))el.disabled=locked;}
function renderPending(){
  const host=$('selectedFiles');host.replaceChildren();
  pendingFiles.forEach((f,i)=>{const row=document.createElement('div');row.className='pending-file';const label=document.createElement('span');label.textContent=f.name+' · '+Math.max(1,Math.round(f.size/1024))+' KB';const b=document.createElement('button');b.type='button';b.className='btn mini danger';b.textContent='Hapus';b.disabled=busy;b.onclick=()=>{if(!busy){pendingFiles.splice(i,1);renderPending();}};row.append(label,b);host.append(row);});
}
function addFiles(input){if(busy)return;const rejected=[];for(const f of input.files){if(!mimeTypes[f.name.split('.').pop().toLowerCase()]||!f.size||f.size>10485760){rejected.push(f.name);continue;}pendingFiles.push(f);}input.value='';renderPending();if(rejected.length)alert('Format tidak didukung atau ukuran lebih dari 10 MB: '+rejected.join(', '));}
$('chooseFiles').onclick=()=>{if(!busy)$('files').click();};
$('takePhoto').onclick=()=>{if(!busy)$('camera').click();};
$('files').onchange=()=>addFiles($('files'));
$('camera').onchange=()=>addFiles($('camera'));
$('resetForm').onclick=()=>{if(!busy)reset();};$('checkConnection').onclick=check;$('syncNow').onclick=check;
for(const id of ['summaryStart','summaryEnd','search','filterMonth','sortOrder','reportStart','reportEnd'])$(id).addEventListener(id==='search'?'input':'change',render);
$('printReport').onclick=()=>window.print();$('exportCsv').onclick=()=>{const rows=[['Tanggal','Judul','Uraian','Hasil','Kendala','Lampiran'],...reportRows().map(x=>[x.date,x.title,x.description,x.result,x.obstacle,(x.files||[]).map(f=>f.name).join('; ')])];const csv='\ufeff'+rows.map(r=>r.map(v=>'"'+String(v??'').replace(/^\s*[=+@-]/,m=>"'"+m).replace(/"/g,'""')+'"').join(';')).join('\r\n');const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='Laporan-Kegiatan.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
$('recapSearch').addEventListener('input',()=>{recapPage=1;renderRecap();});
for(const id of ['recapSize','summaryStart','summaryEnd'])$(id).addEventListener('change',()=>{recapPage=1;renderRecap();});
$('recapPrev').onclick=()=>{recapPage--;renderRecap();};$('recapNext').onclick=()=>{recapPage++;renderRecap();};$('recapClose').onclick=()=>$('recapDetail').close();
$('recapCsv').onclick=()=>{const rows=[['No','Tanggal','Kegiatan','Uraian','Hasil','Kendala','Dokumen'],...recapRows().map((x,i)=>[i+1,x.date,x.title,x.description,x.result,x.obstacle,(x.files||[]).map(f=>f.name).join('; ')])];const csv='\ufeff'+rows.map(r=>r.map(v=>'"'+String(v??'').replace(/^\s*[=+@-]/,m=>"'"+m).replace(/"/g,'""')+'"').join(';')).join('\r\n');const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='Rekapitulasi-Kegiatan.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
$('recapPrint').onclick=()=>{document.body.classList.add('print-recap');$('recent').innerHTML=recapMarkup(recapRows());try{window.print();}finally{document.body.classList.remove('print-recap');renderRecap();}};
reset();$('summaryStart').value=$('reportStart').value=today().slice(0,7)+'-01';$('summaryEnd').value=$('reportEnd').value=today();check();
setInterval(autoSync,SYNC_INTERVAL);
window.addEventListener('focus',autoSync);
window.addEventListener('online',autoSync);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)autoSync();});
