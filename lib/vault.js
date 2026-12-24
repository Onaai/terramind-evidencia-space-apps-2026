import {get,put,del,list} from '@vercel/blob';
export async function read(key){
 const r=await get(key,{access:'private',useCache:false});
 if(!r)return null;
 if(r.statusCode!==200)throw Error('read');
 return {...await new Response(r.stream).json(),_etag:r.blob.etag};
}
export async function write(key,data){
 const {_etag,...payload}=data;
 return put(key,JSON.stringify(payload),{access:'private',addRandomSuffix:false,contentType:'application/json',...(_etag?{ifMatch:_etag}:{})});
}
export async function recent(prefix){
 const {blobs}=await list({prefix,limit:100});
 const result=[];
 for(let i=0;i<blobs.length;i+=10)result.push(...await Promise.all(blobs.slice(i,i+10).map(b=>read(b.pathname))));
 return result.filter(Boolean).sort((a,b)=>b.created.localeCompare(a.created));
}
export const remove=(key,etag)=>del(key,{ifMatch:etag});