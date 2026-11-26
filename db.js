(function(){
var C=window.AF_CFG||{},ON=!!(C.url&&C.key),B=ON?C.url.replace(/\/$/,''):'';
var sess=function(){try{return JSON.parse(localStorage.getItem('af_sb')||'null')}catch(e){return null}};
var tok=function(){var s=sess();return s&&s.exp>Date.now()?s.token:null};
var hd=function(t,x){return Object.assign({apikey:C.key,Authorization:'Bearer '+(t||C.key),'Content-Type':'application/json'},x||{})};
var rq=async function(p,o){o=o||{};var r=await fetch(B+p,{method:o.method||'GET',headers:hd(o.t,o.h),body:o.body});if(!r.ok)throw new Error(p+' '+r.status);return r.status===204?null:r.json().catch(function(){return null})};
var up=function(path,rows,t){return rq(path,{method:'POST',t:t,h:{Prefer:'resolution=merge-duplicates,return=minimal'},body:JSON.stringify(rows)})};
var DB=window.DB={on:ON,have:{},pulled:false,snap:{},
 get can(){return ON&&!!tok()},
 signIn:async function(email,pw){if(!ON)return false;try{var r=await fetch(B+'/auth/v1/token?grant_type=password',{method:'POST',headers:hd(),body:JSON.stringify({email:email,password:pw})});if(!r.ok)return false;var d=await r.json();localStorage.setItem('af_sb',JSON.stringify({token:d.access_token,exp:Date.now()+(d.expires_in-60)*1000}));return true}catch(e){return false}},
 signOut:function(){try{localStorage.removeItem('af_sb')}catch(e){}},
 pull:async function(){var rows=await rq('/rest/v1/kv?select=key,value&key=in.(af_p,af_landing)');DB.have={};(rows||[]).forEach(function(r){DB.have[r.key]=1;try{localStorage.setItem(r.key,JSON.stringify(r.value))}catch(e){}});DB.pulled=true},
 put:function(k,v){return up('/rest/v1/kv?on_conflict=key',[{key:k,value:v,updated_at:new Date().toISOString()}],tok())},
 orders:async function(){var rs=await rq('/rest/v1/orders?select=data&order=created_at.desc&limit=300',{t:tok()});return (rs||[]).map(function(r){return r.data})},
 orderSync:function(list){var rows=list.slice(0,300).filter(function(o){var j=JSON.stringify(o);if(DB.snap[o.id]===j)return false;DB.snap[o.id]=j;return true}).map(function(o){return {id:o.id,status:o.status,data:o}});return rows.length?up('/rest/v1/orders?on_conflict=id',rows,tok()):Promise.resolve()},
 orderIn:function(o){return rq('/rest/v1/orders',{method:'POST',h:{Prefer:'return=minimal'},body:JSON.stringify({id:o.id,status:'Pending',data:o})})},
 track:function(ids){return rq('/rest/v1/rpc/order_status',{method:'POST',body:JSON.stringify({ids:ids})})},
 cancel:function(id){return rq('/rest/v1/rpc/cancel_order',{method:'POST',body:JSON.stringify({oid:id})})},
 upload:async function(blob,name){var r=await fetch(B+'/storage/v1/object/site/'+name,{method:'POST',headers:{apikey:C.key,Authorization:'Bearer '+tok(),'Content-Type':blob.type||'image/webp','x-upsert':'true'},body:blob});if(!r.ok)throw new Error('upload '+r.status);return B+'/storage/v1/object/public/site/'+name}
};
window.AF_READY=ON?Promise.race([DB.pull(),new Promise(function(r){setTimeout(r,3000)})]).catch(function(){}):Promise.resolve();
})();
