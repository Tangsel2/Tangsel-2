const D=window.TANGSEL_DATA;
const $=id=>document.getElementById(id);
const nf=n=>Number(n||0).toLocaleString('id-ID');
const rp=n=>'Rp '+nf(n);
const compact=n=>'Rp'+(n/1e9).toLocaleString('id-ID',{maximumFractionDigits:2})+' M';
const pct=(a,b)=>a?((b-a)/a*100):0;
const signed=n=>(n>0?'+':'')+n.toLocaleString('id-ID',{maximumFractionDigits:1,minimumFractionDigits:1})+'%';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const colors=['#1688ff','#16dfa0','#ff9c36','#9561f5','#ff6b37','#6f8fff','#f35bc4','#b78c70','#19d6b4','#b8bd68','#ffb52e','#4199ff','#7956ed','#d85fc4'];
let charts={}; let currentBrandTab='deviceBrands'; let selectedStore=null;
function makeChart(id,type,data,options){if(charts[id])charts[id].destroy();charts[id]=new Chart($(id),{type,data,options:{responsive:true,maintainAspectRatio:false,...options}});return charts[id]}
Chart.defaults.color='#b9cce5';Chart.defaults.font.family='Inter,Arial,sans-serif';
const gridColor='rgba(96,145,195,.16)';
function getTotals(){return {qty:66621,value:182567676707,estQty:59664,estValue:157111831274,targetQty:66227,targetValue:174394132715}}
function renderDashboard(){
 const t=getTotals();$('kpiQty').textContent=nf(t.qty);$('kpiGrowth').textContent=signed(pct(t.qty,t.estQty));$('kpiAch').textContent=(t.value/t.targetValue*100).toLocaleString('id-ID',{maximumFractionDigits:1})+'%';$('kpiValue').textContent=compact(t.value);
 const periods=[['Acv 2025',66621,182567676707],['Acv 2026',54433,143337643327],['Est Acv 2026',59664,157111831274],['11%',65653,17282301440],['Target 2027',66227,174394132715]];
 makeChart('trendChart','line',{labels:periods.map(x=>x[0]),datasets:[{label:'Qty',data:periods.map(x=>x[1]),borderColor:'#1688ff',backgroundColor:'#1688ff',yAxisID:'y',tension:.35,pointRadius:4,borderWidth:3},{label:'Value Rp M',data:periods.map(x=>x[2]/1e9),borderColor:'#16dfa0',backgroundColor:'#16dfa0',yAxisID:'y1',tension:.35,pointRadius:4,borderWidth:3}]},{plugins:{legend:{display:false}},scales:{x:{grid:{color:gridColor}},y:{beginAtZero:true,grid:{color:gridColor},ticks:{callback:v=>nf(v/1000)+'K'}},y1:{position:'right',grid:{drawOnChartArea:false},ticks:{callback:v=>v+'M'}}}});
 makeChart('categoryChart','bar',{labels:D.categories.map(x=>x.name),datasets:[{data:D.categories.map(x=>x.acv25Value),backgroundColor:colors,borderRadius:5,barThickness:14}]},{indexAxis:'y',plugins:{legend:{display:false},tooltip:{callbacks:{label:c=>rp(c.raw)}}},scales:{x:{grid:{color:gridColor},ticks:{callback:v=>(v/1e9).toFixed(0)+'B'}},y:{grid:{display:false}}}});
 makeChart('brandDonut','doughnut',{labels:D.deviceBrands.map(x=>x.name),datasets:[{data:D.deviceBrands.map(x=>x.acv25Value),backgroundColor:colors,borderWidth:0,hoverOffset:4}]},{cutout:'67%',plugins:{legend:{display:false}}});
 const ranked=[...D.deviceBrands].sort((a,b)=>b.acv25Value-a.acv25Value);
 $('brandLegend').innerHTML=ranked.slice(0,8).map(b=>`<div class="legend-row"><i class="swatch" style="background:${colors[D.deviceBrands.indexOf(b)]}"></i><span class="legend-name">${esc(b.name)}</span><b>${(b.acv25Value/t.value*100).toFixed(1)}%</b></div>`).join('');
 $('brandRanking').innerHTML=ranked.slice(0,5).map((b,i)=>`<div class="rank-row"><div class="rank-number">${i+1}</div><div class="rank-main"><div class="rank-name">${esc(b.name)}</div><div class="rank-track"><div class="rank-fill" style="width:${b.acv25Value/ranked[0].acv25Value*100}%"></div></div></div><div class="rank-percent">${(b.acv25Value/t.value*100).toFixed(1)}%</div></div>`).join('');
 $('dashboardSummary').innerHTML=periods.map(p=>`<tr><td>${p[0]}</td><td>${nf(p[1])}</td><td>${rp(p[2])}</td></tr>`).join('');
 $('insightList').innerHTML=[
 `Total penjualan Acv 2025 mencapai <b>Rp182,57 miliar</b>.`,
 `Kategori dengan value Acv 2025 tertinggi adalah <b>${esc([...D.categories].sort((a,b)=>b.acv25Value-a.acv25Value)[0].name)}</b>.`,
 `Brand dengan value Acv 2025 tertinggi adalah <b>${esc(ranked[0].name)}</b>.`,
 `Target 2027 ditetapkan sebesar <b>Rp174,39 miliar</b>.`
 ].map(x=>`<li><span>✓</span><div>${x}</div></li>`).join('');
}
function categoryRows(){return D.categories.map(c=>`<tr><td>${esc(c.name)}</td><td>${nf(c.acv25Qty)}</td><td>${rp(c.acv25Value)}</td><td>${nf(c.est26Qty)}</td><td>${rp(c.est26Value)}</td><td>${nf(c.target27Qty)}</td><td>${rp(c.target27Value)}</td><td>${rp(c.est26Value-c.acv25Value)}</td><td>${signed(pct(c.acv25Value,c.est26Value))}</td></tr>`).join('')}
function renderCategory(){
 $('categoryTable').innerHTML=categoryRows();
 makeChart('categoryCompareChart','bar',{labels:D.categories.map(x=>x.name),datasets:[{label:'Acv 2025',data:D.categories.map(x=>x.acv25Value/1e9),backgroundColor:'#1688ff'},{label:'Est Acv 2026',data:D.categories.map(x=>x.est26Value/1e9),backgroundColor:'#16dfa0'},{label:'Target 2027',data:D.categories.map(x=>x.target27Value/1e9),backgroundColor:'#9561f5'}]},{plugins:{legend:{labels:{usePointStyle:true,boxWidth:8}}},scales:{x:{grid:{display:false}},y:{beginAtZero:true,grid:{color:gridColor},ticks:{callback:v=>v+'B'}}}});
}
function renderStores(filter=''){
 const list=D.stores.filter(s=>s.name.toLowerCase().includes(filter.toLowerCase()));
 $('storeTable').innerHTML=list.map(s=>`<tr data-store="${esc(s.name)}"><td>${esc(s.name)}</td><td>${nf(s.acv25Qty)}</td><td>${rp(s.acv25Value)}</td><td>${nf(s.est26Qty)}</td><td>${rp(s.est26Value)}</td><td>${nf(s.target27Qty)}</td><td>${rp(s.target27Value)}</td></tr>`).join('');
 document.querySelectorAll('#storeTable tr').forEach(tr=>tr.addEventListener('click',()=>showStore(D.stores.find(s=>s.name===tr.dataset.store))));
}
function showStore(s){
 if(!s)return;selectedStore=s;
 $('storeDetail').innerHTML=`<div class="detail-head"><div><h3>${esc(s.name)}</h3><p>Rincian performa berdasarkan periode laporan</p></div><span class="data-status">Detail Store</span></div><div class="detail-stats"><div class="detail-stat"><small>ACV 2025</small><b>${nf(s.acv25Qty)} Qty</b><br><b>${rp(s.acv25Value)}</b></div><div class="detail-stat"><small>EST ACV 2026</small><b>${nf(s.est26Qty)} Qty</b><br><b>${rp(s.est26Value)}</b><small>Growth Value: ${signed(pct(s.acv25Value,s.est26Value))}</small></div><div class="detail-stat"><small>TARGET 2027</small><b>${nf(s.target27Qty)} Qty</b><br><b>${rp(s.target27Value)}</b><small>Target vs Est: ${signed(pct(s.est26Value,s.target27Value))}</small></div></div>`;
}
function renderBrand(tab=currentBrandTab){
 currentBrandTab=tab;const data=D[tab]||[];const title=tab==='deviceBrands'?'Merek Perangkat':tab==='channels'?'Channel Penjualan':'Segment Produk';
 $('brandTableTitle').textContent='Perbandingan '+title;
 $('brandTable').innerHTML=data.map(b=>`<tr><td>${esc(b.name)}</td><td>${nf(b.acv25Qty)}</td><td>${rp(b.acv25Value)}</td><td>${nf(b.est26Qty)}</td><td>${rp(b.est26Value)}</td><td>${nf(b.target27Qty)}</td><td>${rp(b.target27Value)}</td><td>${signed(pct(b.acv25Value,b.est26Value))}</td></tr>`).join('');
 document.querySelectorAll('.subtab').forEach(x=>x.classList.toggle('active',x.dataset.brandtab===tab));
 const top=[...data].sort((a,b)=>b.acv25Value-a.acv25Value).slice(0,Math.min(10,data.length));
 makeChart('brandCompareChart','bar',{labels:top.map(x=>x.name),datasets:[{label:'Acv 2025',data:top.map(x=>x.acv25Value/1e9),backgroundColor:'#1688ff'},{label:'Est Acv 2026',data:top.map(x=>x.est26Value/1e9),backgroundColor:'#16dfa0'},{label:'Target 2027',data:top.map(x=>x.target27Value/1e9),backgroundColor:'#9561f5'}]},{plugins:{legend:{labels:{usePointStyle:true,boxWidth:8}}},scales:{x:{grid:{display:false}},y:{beginAtZero:true,grid:{color:gridColor},ticks:{callback:v=>v+'B'}}}});
}
function renderReport(){
 const t=getTotals();$('reportKpis').innerHTML=[['Total Store',D.stores.length],['Total Category',D.categories.length],['Merek Perangkat',D.deviceBrands.length],['Total Value Acv 2025',compact(t.value)]].map(x=>`<div class="report-kpi"><small>${x[0]}</small><b>${x[1]}</b></div>`).join('');
 const periods=[['Acv 2025',66621,182567676707],['Acv 2026',54433,143337643327],['Est Acv 2026',59664,157111831274],['11%',65653,17282301440],['Target 2027',66227,174394132715]];
 $('reportSummary').innerHTML=periods.map(p=>`<tr><td>${p[0]}</td><td>${nf(p[1])}</td><td>${rp(p[2])}</td></tr>`).join('');
 $('reportCategories').innerHTML=D.categories.map(c=>`<tr><td>${esc(c.name)}</td><td>${nf(c.acv25Qty)}</td><td>${rp(c.acv25Value)}</td><td>${nf(c.est26Qty)}</td><td>${rp(c.est26Value)}</td><td>${nf(c.target27Qty)}</td><td>${rp(c.target27Value)}</td></tr>`).join('');
 $('reportBrands').innerHTML=D.deviceBrands.map(b=>`<tr><td>${esc(b.name)}</td><td>${nf(b.acv25Qty)}</td><td>${rp(b.acv25Value)}</td><td>${nf(b.est26Qty)}</td><td>${rp(b.est26Value)}</td><td>${nf(b.target27Qty)}</td><td>${rp(b.target27Value)}</td></tr>`).join('');
 $('reportChannels').innerHTML=D.channels.map(b=>`<tr><td>${esc(b.name)}</td><td>${nf(b.acv25Qty)}</td><td>${rp(b.acv25Value)}</td><td>${nf(b.est26Qty)}</td><td>${rp(b.est26Value)}</td><td>${nf(b.target27Qty)}</td><td>${rp(b.target27Value)}</td></tr>`).join('');
 $('reportSegments').innerHTML=D.segments.map(b=>`<tr><td>${esc(b.name)}</td><td>${nf(b.acv25Qty)}</td><td>${rp(b.acv25Value)}</td><td>${nf(b.est26Qty)}</td><td>${rp(b.est26Value)}</td><td>${nf(b.target27Qty)}</td><td>${rp(b.target27Value)}</td></tr>`).join('');
 $('reportStores').innerHTML=D.stores.map(s=>`<tr><td>${esc(s.name)}</td><td>${nf(s.acv25Qty)}</td><td>${rp(s.acv25Value)}</td><td>${nf(s.est26Qty)}</td><td>${rp(s.est26Value)}</td><td>${nf(s.target27Qty)}</td><td>${rp(s.target27Value)}</td></tr>`).join('');
}
const titles={dashboard:'Sales Dashboard',store:'Store Performance',category:'Category Performance',brand:'Brand Performance',report:'Report Lengkap',upload:'Upload Data Excel'};
function go(view){document.querySelectorAll('.view').forEach(v=>v.classList.toggle('active',v.id==='view-'+view));document.querySelectorAll('.nav-link').forEach(b=>b.classList.toggle('active',b.dataset.view===view));$('pageTitle').textContent=titles[view]||'Sales Dashboard';if(view==='store')renderStores($('storeSearch').value);if(view==='category')renderCategory();if(view==='brand')renderBrand(currentBrandTab);if(view==='report')renderReport();window.scrollTo({top:0,behavior:'smooth'});}
document.querySelectorAll('.nav-link').forEach(b=>b.addEventListener('click',()=>go(b.dataset.view)));
document.querySelectorAll('.subtab').forEach(b=>b.addEventListener('click',()=>renderBrand(b.dataset.brandtab)));
$('storeSearch').addEventListener('input',e=>renderStores(e.target.value));
$('topUpload').addEventListener('click',()=>go('upload'));
$('printReport').addEventListener('click',()=>window.print());
$('closeModal').addEventListener('click',()=>$('storeModal').classList.remove('show'));
$('excelFile').addEventListener('change',e=>{$('fileName').textContent=e.target.files[0]?.name||'Belum ada file dipilih';$('importBtn').disabled=!e.target.files.length;$('uploadMessage').textContent='';$('uploadMessage').className='upload-message';});
function norm(s){return String(s||'').toLowerCase().replace(/[^a-z0-9]/g,'')}
function findCol(headers,keys){for(const h of headers){const n=norm(h);if(keys.some(k=>n===norm(k)||n.includes(norm(k))))return h;}return null}
function parseSheet(wb,names,kind){
 const sn=wb.SheetNames.find(n=>names.includes(norm(n)));if(!sn)return null;
 const rows=XLSX.utils.sheet_to_json(wb.Sheets[sn],{defval:0});if(!rows.length)return [];
 const headers=Object.keys(rows[0]);
 const nameCol=findCol(headers,kind==='stores'?['Store Name','Store']:kind==='categories'?['Category','Kategori']:['Brand','Merek','Nama']);
 const cols={
 acv25Qty:findCol(headers,['Acv 2025 Qty','2025 Qty','Acv25Qty']),
 acv25Value:findCol(headers,['Acv 2025 Value','2025 Value','Acv25Value']),
 est26Qty:findCol(headers,['Est Acv 2026 Qty','Est 2026 Qty','Est26Qty']),
 est26Value:findCol(headers,['Est Acv 2026 Value','Est 2026 Value','Est26Value']),
 target27Qty:findCol(headers,['Target 2027 Qty','Target27Qty']),
 target27Value:findCol(headers,['Target 2027 Value','Target27Value'])
 };
 if(!nameCol||Object.values(cols).some(v=>!v))throw new Error(`Kolom sheet "${sn}" belum sesuai. Periksa nama kolom template.`);
 return rows.filter(r=>r[nameCol]).map(r=>({name:String(r[nameCol]),...Object.fromEntries(Object.entries(cols).map(([k,c])=>[k,Number(String(r[c]).replace(/[^\d.-]/g,''))||0]))}));
}
$('importBtn').addEventListener('click',async()=>{
 const file=$('excelFile').files[0];if(!file)return;
 try{
  const wb=XLSX.read(await file.arrayBuffer(),{type:'array'});
  const st=parseSheet(wb,['store','stores','perstore'],'stores');
  const ca=parseSheet(wb,['category','categories','kategori'],'categories');
  const br=parseSheet(wb,['brand','brands','merek'],'deviceBrands');
  const ch=parseSheet(wb,['channel','channels'],'channels');
  const sg=parseSheet(wb,['segment','segments'],'segments');
  if(!st&&!ca&&!br)throw new Error('Sheet Store, Category, atau Brand tidak ditemukan. Upload template dengan nama sheet tersebut.');
  if(st)D.stores=st;if(ca)D.categories=ca;if(br)D.deviceBrands=br;if(ch)D.channels=ch;if(sg)D.segments=sg;
  renderDashboard();renderStores();renderCategory();renderBrand(currentBrandTab);renderReport();
  $('dataStatus').textContent='Data berhasil diimpor · '+file.name;
  $('uploadMessage').textContent='Berhasil! Data Excel sudah dimuat ke seluruh menu dashboard.';
  $('uploadMessage').className='upload-message';
  go('dashboard');
 }catch(err){$('uploadMessage').textContent=err.message;$('uploadMessage').className='upload-message error';}
});
renderDashboard();renderStores();renderCategory();renderBrand();renderReport();
