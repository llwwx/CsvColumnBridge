
"use strict";
const need=(condition,message)=>{if(!condition)throw Error(message)};
const finite=x=>typeof x==="number"&&Number.isFinite(x);
const int=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
const str=x=>typeof x==="string"&&x.trim().length>0;
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const sum=a=>a.reduce((s,x)=>s+x,0);
const esc=x=>String(x).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const result=(summary,details,artifact=null)=>({schema_version:1,summary,details,artifact});
function table(headers,rows,heat=null){return '<div class="scroll"><table><thead><tr>'+headers.map(h=>'<th scope="col">'+esc(h)+'</th>').join("")+'</tr></thead><tbody>'+rows.map((r,i)=>'<tr>'+r.map((v,j)=>'<td'+(heat&&heat[i]?.[j]!==null?' style="background:rgba(71,202,180,'+Math.max(0,Math.min(.75,heat[i][j]*.75))+')"':'')+'>'+esc(v===null?"—":v)+'</td>').join("")+'</tr>').join("")+'</tbody></table></div>';}
function bars(rows,scale){return '<div class="barlist">'+rows.slice(0,100).map(r=>'<div class="barrow"><span>'+esc(r.label)+'</span><div class="track"><i style="left:'+100*r.start/scale+'%;width:'+100*(r.end-r.start)/scale+'%"></i></div><b>'+esc(r.value)+'</b></div>').join("")+'</div>';}

function parseCSV(s){
 need(typeof s==="string"&&s.length<=2000000,"CSV size");s=s.replace(/^\uFEFF/,"");let rr=[],row=[],v="",q=false,closed=false;
 function field(){row.push(v);v="";closed=false;}function line(){field();rr.push(row);row=[];}
 for(let i=0;i<s.length;i++){const c=s[i];if(q){if(c==='"'){if(s[i+1]==='"'){v+='"';i++;}else{q=false;closed=true;}}else v+=c;continue;}
 if(c===","){field();continue;}if(c==="\r"||c==="\n"){if(c==="\r"&&s[i+1]==="\n")i++;line();continue;}
 need(!closed,"Unexpected character after quote");if(c==='"'){need(v==="","Unexpected quote");q=true;}else v+=c;}
 need(!q,"Unclosed quoted field");if(v!==""||row.length||closed)line();return rr;}
 function csvOut(rows){return rows.map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(",")).join("\r\n")+"\r\n";}
function analyze(d,mode="safe"){
 const rr=parseCSV(d.csv);need(rr.length>0&&rr.length<=50001&&["safe","raw"].includes(mode)&&typeof d.skip_invalid==="boolean","Invalid policy or CSV rows");
 const h=rr.shift(),maps=d.mappings;need(h.every(str)&&new Set(h).size===h.length&&Array.isArray(maps)&&maps.length>0&&maps.every(m=>h.includes(m.source)&&str(m.target)&&["text","integer","number"].includes(m.type))&&new Set(maps.map(m=>m.target)).size===maps.length,"Invalid headers/mapping");
 const output=[],errors=[];const protect=v=>mode==="safe"&&/^[\s]*[=+@-]|^[\t\r]/.test(v)?"'"+v:v;
 for(let i=0;i<rr.length;i++){const r=rr[i];try{need(r.length===h.length,"Column count");output.push(maps.map(m=>{let v=r[h.indexOf(m.source)];if(m.type==="text")return protect(v);need(v.trim()!==""&&/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(v.trim()),"Invalid number: "+m.source);const n=Number(v);need(finite(n)&&(m.type!=="integer"||Number.isSafeInteger(n)),"Invalid numeric value");return n;}));}catch(e){errors.push({record:i+2,reason:e.message});}}
 const headers=maps.map(m=>protect(m.target)),canExport=d.skip_invalid||!errors.length;
 return result({records:rr.length,valid:output.length,invalid:errors.length,export_ready:canExport},{headers,rows:output,errors},canExport?{name:"mapped.csv",type:"text/csv",content:csvOut([headers,...output])}:null);
}
function render(r){return table(r.details.headers,r.details.rows.slice(0,30))+table(["Record","Validation error"],r.details.errors.slice(0,30).map(x=>[x.record,x.reason]));}

if(typeof module!=="undefined")module.exports={analyze,render,parseCSV,csvOut};
