import express from "express";
import pg from "pg";
import {randomBytes,randomUUID,createHash,scryptSync,timingSafeEqual} from "node:crypto";
import {readFileSync} from "node:fs";
import path from "node:path";
const {Pool}=pg;
const dbURL=process.env.DATABASE_URL;
if(!dbURL)throw Error("Falta DATABASE_URL");
const pool=new Pool({connectionString:dbURL,connectionTimeoutMillis:10000,max:10});
pool.on("error",()=>console.error("Error de conexión PostgreSQL"));
const app=express(), root=path.resolve("site");
const seed=JSON.parse(readFileSync("seed.json","utf8"));
const template=readFileSync(path.join(root,"index.html"),"utf8");
const landingSlots=[
  {
    "id": "logo",
    "group": "Marca",
    "label": "Logo de presentación y encabezado",
    "original": "/assets/logo.jpg",
    "alt": "Logo de OverStreet"
  },
  {
    "id": "hero",
    "group": "Portada",
    "label": "Foto principal de la portada",
    "original": "/assets/retro.jpg",
    "alt": "Pareja con camisetas oversized retro de OverStreet en la calle"
  },
  {
    "id": "category-shirts",
    "group": "Categorías",
    "label": "Camisetas",
    "original": "/assets/lisa.jpg",
    "alt": "Camiseta oversized lisa blanca"
  },
  {
    "id": "category-hats",
    "group": "Categorías",
    "label": "Gorros",
    "original": "/assets/gorro-nyc.jpg",
    "alt": "Gorro NYC negro"
  },
  {
    "id": "category-bags",
    "group": "Categorías",
    "label": "Bags",
    "original": "/assets/bag-jm.jpg",
    "alt": "Bag shoulder JM cruzada"
  },
  {
    "id": "kit",
    "group": "Promociones",
    "label": "Foto del kit completo",
    "original": "/assets/kit.jpg",
    "alt": "Kit de camiseta oversized, gorro five panel y bag shoulder"
  },
  {
    "id": "gallery-1",
    "group": "Galería",
    "label": "Foto 1",
    "original": "/assets/galeria-retro.jpg",
    "alt": "Camiseta oversized retro negra"
  },
  {
    "id": "gallery-2",
    "group": "Galería",
    "label": "Foto 2",
    "original": "/assets/galeria-salmo.jpg",
    "alt": "Camiseta oversized cristiana Salmo 91"
  },
  {
    "id": "gallery-3",
    "group": "Galería",
    "label": "Foto 3",
    "original": "/assets/galeria-premium.jpg",
    "alt": "Camiseta oversized premium estampada en la espalda"
  },
  {
    "id": "gallery-4",
    "group": "Galería",
    "label": "Foto 4",
    "original": "/assets/galeria-cristiana.jpg",
    "alt": "Camiseta oversized cristiana negra"
  },
  {
    "id": "gallery-5",
    "group": "Galería",
    "label": "Foto 5",
    "original": "/assets/galeria-kit.jpg",
    "alt": "Kit de camiseta, gorro y bag shoulder"
  },
  {
    "id": "gallery-6",
    "group": "Galería",
    "label": "Foto 6",
    "original": "/assets/bag-brooklyn.jpg",
    "alt": "Look completo con bag shoulder Brooklyn y gorro NYC"
  }
];
const landingById=new Map(landingSlots.map(slot=>[slot.id,slot]));
const landingPositions=new Set(["original","center","top","bottom","left","right"]);
const json=express.json({limit:"35mb"});
const landingJSON=express.json({limit:"8mb"});
const small=express.json({limit:"16kb"});
const hash=t=>createHash("sha256").update(t).digest("hex");
const makePassword=p=>{const salt=randomBytes(16).toString("hex");return salt+":"+scryptSync(p,salt,64).toString("hex");};
function matches(p,stored){try{const [salt,key]=stored.split(":");const a=scryptSync(p,salt,64),b=Buffer.from(key,"hex");return a.length===b.length&&timingSafeEqual(a,b);}catch{return false;}}
const dummy=makePassword(randomBytes(32).toString("hex"));
const bad=(message,status=400)=>Object.assign(Error(message),{status});
const tx=async fn=>{const c=await pool.connect();try{await c.query("BEGIN");const result=await fn(c);await c.query("COMMIT");return result;}catch(e){await c.query("ROLLBACK");throw e;}finally{c.release();}};
async function init(){await tx(async c=>{
 await c.query("SELECT pg_advisory_xact_lock(183611045)");
 await c.query(`CREATE TABLE IF NOT EXISTS os_products (
 id text PRIMARY KEY,name text NOT NULL,description text NOT NULL,category text NOT NULL CHECK(category IN ('camisetas','gorros','bags')),price numeric(12,2) NOT NULL CHECK(price>=0),original_image text NOT NULL DEFAULT '',position text NOT NULL DEFAULT 'center',active boolean NOT NULL DEFAULT true,sort_order integer NOT NULL DEFAULT 100,created_at timestamptz NOT NULL DEFAULT now());
 CREATE TABLE IF NOT EXISTS os_photos (id uuid PRIMARY KEY,product_id text NOT NULL REFERENCES os_products(id) ON DELETE CASCADE,mime text NOT NULL,bytes bytea NOT NULL,sort_order integer NOT NULL);
 CREATE INDEX IF NOT EXISTS os_photos_product_idx ON os_photos(product_id);
 CREATE TABLE IF NOT EXISTS os_settings(key text PRIMARY KEY,value text NOT NULL);
 CREATE TABLE IF NOT EXISTS os_admins(email text PRIMARY KEY,password_hash text NOT NULL);
 CREATE TABLE IF NOT EXISTS os_sessions(token_hash text PRIMARY KEY,email text NOT NULL REFERENCES os_admins(email) ON DELETE CASCADE,expires_at timestamptz NOT NULL);
 CREATE INDEX IF NOT EXISTS os_sessions_expiry_idx ON os_sessions(expires_at);
 CREATE TABLE IF NOT EXISTS os_landing_photos (
 slot text PRIMARY KEY, version uuid NOT NULL UNIQUE, mime text NOT NULL, bytes bytea NOT NULL,
 alt_text text NOT NULL DEFAULT '', position text NOT NULL DEFAULT 'original', updated_at timestamptz NOT NULL DEFAULT now()
 );`);
 const marker=await c.query("SELECT 1 FROM os_settings WHERE key='catalog_seed_v1'");
 if(!marker.rowCount){for(const [i,p] of seed.entries())await c.query("INSERT INTO os_products(id,name,description,category,price,original_image,position,sort_order) VALUES($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT(id) DO NOTHING",[p.id,p.name,p.desc,p.cat,p.price,p.img,p.pos,i]);await c.query("INSERT INTO os_settings VALUES('catalog_seed_v1','done')");}
 const exists=await c.query("SELECT 1 FROM os_admins LIMIT 1");
 if(!exists.rowCount){const email=(process.env.ADMIN_EMAIL||"").trim().toLowerCase(),password=process.env.ADMIN_PASSWORD||"";if(!email.includes("@")||password.length<10||password.length>256)throw Error("Configura ADMIN_EMAIL y ADMIN_PASSWORD (mínimo 10 caracteres)");await c.query("INSERT INTO os_admins VALUES($1,$2)",[email,makePassword(password)]);}
 await c.query("DELETE FROM os_sessions WHERE expires_at<now()");
 });}
app.disable("x-powered-by");
app.set("trust proxy",1);
app.use((req,res,next)=>{res.set({"X-Content-Type-Options":"nosniff","Referrer-Policy":"strict-origin-when-cross-origin","X-Frame-Options":"DENY"});if(req.path.startsWith("/api/")||req.path.startsWith("/admin"))res.set("Cache-Control","no-store");next();});
const configuredOrigin=(()=>{try{const u=new URL((process.env.SITE_URL||process.env.COOLIFY_URL||"").split(",")[0]);if(["http:","https:"].includes(u.protocol)&&!u.username&&!u.password)return u.origin;}catch{}return "";})();
function origin(req){if(configuredOrigin)return configuredOrigin;const host=req.get("host")||"";return /^[a-zA-Z0-9.-]+(?::[0-9]+)?$/.test(host)?(req.secure?"https":"http")+"://"+host:"";}
const defaultWhatsapp="555599430697";
const whatsapp=/^[1-9][0-9]{6,14}$/.test(process.env.WHATSAPP_NUMBER||"")?process.env.WHATSAPP_NUMBER:defaultWhatsapp;
function htmlEscape(value){return String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);}
function landingURL(row){return "/landing-media/"+row.slot+"/"+row.version;}
async function landingRows(){return (await pool.query("SELECT slot,version,alt_text,position,updated_at FROM os_landing_photos")).rows;}
function renderLanding(source,rows){
 const byId=new Map(rows.map(row=>[row.slot,row]));
 return source.replace(/<img data-landing="([a-z0-9-]+)" src="[^"]+" alt="([^"]*)"([^>]*)>/g,(tag,id,alt,rest)=>{
  const row=byId.get(id);if(!row||!landingById.has(id))return tag;
  const altText=alt===""?"":htmlEscape(row.alt_text||landingById.get(id).alt);
  const style=landingPositions.has(row.position)&&row.position!=="original"?' style="object-position:'+row.position+'"':"";
  return '<img data-landing="'+id+'" src="'+landingURL(row)+'" alt="'+altText+'"'+style+rest+'>';
 });
}
app.get(["/","/index.html"],async(req,res)=>{
 let rows=[];
 try{rows=await landingRows();}catch(e){console.error("No se pudieron cargar las fotos de la landing:",e.code||e.name);}
 const page=renderLanding(template,rows).replaceAll("__SITE_URL__",origin(req)).replaceAll("__WHATSAPP_NUMBER__",whatsapp).replaceAll("https://wa.me/message/SQ7OWMPATMJVP1","https://wa.me/"+whatsapp);
 res.set("Cache-Control","no-cache").type("html").send(page);
});
app.get("/landing-media/:slot/:version",async(req,res)=>{
 if(!landingById.has(req.params.slot)||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(req.params.version))return res.sendStatus(404);
 const r=await pool.query("SELECT mime,bytes FROM os_landing_photos WHERE slot=$1 AND version=$2",[req.params.slot,req.params.version]);if(!r.rowCount)return res.sendStatus(404);
 res.set({"Content-Type":r.rows[0].mime,"Cache-Control":"public, max-age=86400, immutable","Content-Security-Policy":"default-src 'none'"}).send(r.rows[0].bytes);
});
app.get("/healthz",async(req,res)=>{try{await pool.query("SELECT 1");res.type("text").send("ok");}catch{res.status(503).send("database unavailable");}});
const productSQL=`SELECT p.*, COALESCE((SELECT json_agg(f.id ORDER BY f.sort_order,f.id) FROM os_photos f WHERE f.product_id=p.id),'[]'::json) AS photos FROM os_products p`;
function publicProduct(p){const images=p.photos.map(id=>"/media/"+id);if(!images.length&&p.original_image)images.push(p.original_image);return {id:p.id,name:p.name,desc:p.description,cat:p.category,price:Number(p.price),img:images[0]||"/assets/logo.jpg",images,pos:p.position,active:p.active,photoIds:p.photos,originalImage:p.original_image};}
app.get("/api/products",async(req,res)=>{const r=await pool.query(productSQL+" WHERE p.active ORDER BY p.sort_order,p.created_at,p.id");res.json(r.rows.map(publicProduct));});
app.get("/media/:id",async(req,res)=>{if(!/^[0-9a-f-]{36}$/i.test(req.params.id))return res.sendStatus(404);const r=await pool.query("SELECT f.mime,f.bytes FROM os_photos f JOIN os_products p ON p.id=f.product_id WHERE f.id=$1",[req.params.id]);if(!r.rowCount)return res.sendStatus(404);res.set({"Content-Type":r.rows[0].mime,"Cache-Control":"public, max-age=86400","Content-Security-Policy":"default-src 'none'"}).send(r.rows[0].bytes);});
const cookieName="os_session";
function getToken(req){const entry=(req.headers.cookie||"").split(";").map(s=>s.trim()).find(s=>s.startsWith(cookieName+"="));const t=entry?.slice(cookieName.length+1)||"";return /^[a-f0-9]{64}$/.test(t)?t:"";}
const cookieOptions=req=>({httpOnly:true,secure:req.secure||configuredOrigin.startsWith("https:"),sameSite:"strict",path:"/",maxAge:8*3600*1000});
function csrf(req,res,next){if(req.get("x-overstreet-admin")!=="1")return res.status(403).json({error:"Solicitud no permitida"});const o=req.get("origin");if(o&&o!==origin(req))return res.status(403).json({error:"Origen no permitido"});next();}
async function auth(req,res,next){const token=getToken(req);if(!token)return res.status(401).json({error:"Inicia sesión"});const r=await pool.query("SELECT email FROM os_sessions WHERE token_hash=$1 AND expires_at>now()",[hash(token)]);if(!r.rowCount)return res.status(401).json({error:"Sesión vencida"});req.admin=r.rows[0].email;req.sessionHash=hash(token);next();}
const attempts=new Map();
function rate(req,res,next){const now=Date.now();for(const [k,v] of attempts)if(v.until<now)attempts.delete(k);const key=req.ip||"unknown";if(attempts.size>=10000&&!attempts.has(key))return res.status(429).json({error:"Intenta más tarde"});const item=attempts.get(key)||{count:0,until:now+15*60*1000};if(item.count>=8)return res.status(429).json({error:"Demasiados intentos. Espera 15 minutos."});item.count++;attempts.set(key,item);next();}
app.post("/api/admin/login",csrf,rate,small,async(req,res)=>{const email=String(req.body?.email||"").trim().toLowerCase(),password=String(req.body?.password||"");if(password.length>256||email.length>254)throw bad("Credenciales incorrectas",401);const r=await pool.query("SELECT password_hash FROM os_admins WHERE email=$1",[email]);if(!matches(password,r.rows[0]?.password_hash||dummy)||!r.rowCount)throw bad("Credenciales incorrectas",401);attempts.delete(req.ip||"unknown");const token=randomBytes(32).toString("hex");await pool.query("INSERT INTO os_sessions VALUES($1,$2,now()+interval '8 hours')",[hash(token),email]);res.cookie(cookieName,token,cookieOptions(req)).json({email});});
app.get("/api/admin/session",auth,(req,res)=>res.json({email:req.admin}));
app.post("/api/admin/logout",csrf,auth,async(req,res)=>{await pool.query("DELETE FROM os_sessions WHERE token_hash=$1",[req.sessionHash]);const {maxAge,...options}=cookieOptions(req);res.clearCookie(cookieName,options).json({ok:true});});
app.post("/api/admin/password",csrf,auth,small,async(req,res)=>{const current=String(req.body?.current||""),next=String(req.body?.next||"");if(current.length>256||next.length<12||next.length>256)throw bad("La nueva contraseña debe tener entre 12 y 256 caracteres");await tx(async c=>{const r=await c.query("SELECT password_hash FROM os_admins WHERE email=$1 FOR UPDATE",[req.admin]);if(!matches(current,r.rows[0].password_hash))throw bad("Contraseña actual incorrecta");await c.query("UPDATE os_admins SET password_hash=$1 WHERE email=$2",[makePassword(next),req.admin]);await c.query("DELETE FROM os_sessions WHERE email=$1 AND token_hash<>$2",[req.admin,req.sessionHash]);});res.json({ok:true});});
app.get("/api/admin/products",auth,async(req,res)=>{const r=await pool.query(productSQL+" ORDER BY p.sort_order,p.created_at,p.id");res.json(r.rows.map(publicProduct));});
function parsePhoto(value){const m=typeof value==="string"&&value.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);if(!m)throw bad("Solo se admiten imágenes JPEG, PNG o WebP");const bytes=Buffer.from(m[2],"base64");if(!bytes.length||bytes.length>5*1024*1024)throw bad("Cada foto debe pesar como máximo 5 MB");const mime=m[1];const valid=mime==="image/jpeg"?bytes[0]===255&&bytes[1]===216&&bytes[2]===255:mime==="image/png"?bytes.subarray(0,8).equals(Buffer.from("89504e470d0a1a0a","hex")):bytes.toString("ascii",0,4)==="RIFF"&&bytes.toString("ascii",8,12)==="WEBP";if(!valid)throw bad("Archivo de imagen inválido");return {mime,bytes};}
app.get("/api/admin/landing",auth,async(req,res)=>{
 const byId=new Map((await landingRows()).map(row=>[row.slot,row]));
 res.json(landingSlots.map(slot=>{const row=byId.get(slot.id);return {...slot,src:row?landingURL(row):slot.original,custom:!!row,alt:row?.alt_text||slot.alt,position:row?.position||"original",updatedAt:row?.updated_at||null};}));
});
app.put("/api/admin/landing/:slot",csrf,auth,landingJSON,async(req,res)=>{
 const slot=landingById.get(req.params.slot);if(!slot)throw bad("Sección de imagen inexistente",404);
 const f=parsePhoto(req.body?.photo),alt=String(req.body?.alt||"").trim(),position=String(req.body?.position||"original");
 if(alt.length>200||!landingPositions.has(position))throw bad("Revisa el texto alternativo o el encuadre");
 await pool.query("INSERT INTO os_landing_photos(slot,version,mime,bytes,alt_text,position) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(slot) DO UPDATE SET version=EXCLUDED.version,mime=EXCLUDED.mime,bytes=EXCLUDED.bytes,alt_text=EXCLUDED.alt_text,position=EXCLUDED.position,updated_at=now()",[slot.id,randomUUID(),f.mime,f.bytes,alt||slot.alt,position]);
 res.json({ok:true});
});
app.delete("/api/admin/landing/:slot",csrf,auth,async(req,res)=>{
 if(!landingById.has(req.params.slot))throw bad("Sección de imagen inexistente",404);
 await pool.query("DELETE FROM os_landing_photos WHERE slot=$1",[req.params.slot]);res.json({ok:true});
});
function validate(body){const b=body||{},name=String(b.name||"").trim(),description=String(b.desc||"").trim(),category=b.cat,price=Number(b.price);if(!name||name.length>150||description.length>3000||!["camisetas","gorros","bags"].includes(category)||b.price===""||b.price==null||!Number.isFinite(price)||price<0||price>99999999||Math.abs(price*100-Math.round(price*100))>0.00001)throw bad("Revisa nombre, categoría, descripción y precio");const keep=Array.isArray(b.keepPhotos)?b.keepPhotos:[],uploads=Array.isArray(b.uploads)?b.uploads:[];if(keep.length+uploads.length>4||new Set(keep).size!==keep.length||keep.some(id=>typeof id!=="string"||!/^[0-9a-f-]{36}$/i.test(id)))throw bad("Máximo cuatro fotos por producto");return {name,description,category,price,active:b.active===true,keep,uploads:uploads.map(parsePhoto),keepOriginal:b.keepOriginal===true};}
async function saveProduct(req,res){const v=validate(req.body),isNew=req.method==="POST",id=isNew?randomUUID():req.params.id;if(!/^[a-zA-Z0-9-]{1,80}$/.test(id))throw bad("Producto inválido");
 const p=await tx(async c=>{let current;if(isNew){if(v.keep.length)throw bad("Fotos no válidas");await c.query("INSERT INTO os_products(id,name,description,category,price,active) VALUES($1,$2,$3,$4,$5,$6)",[id,v.name,v.description,v.category,v.price,v.active]);}
 else{const r=await c.query("SELECT * FROM os_products WHERE id=$1 FOR UPDATE",[id]);if(!r.rowCount)throw bad("Producto inexistente",404);current=r.rows[0];const existing=await c.query("SELECT id FROM os_photos WHERE product_id=$1",[id]);if(v.keep.some(i=>!existing.rows.some(x=>x.id===i)))throw bad("Fotos no válidas");await c.query("UPDATE os_products SET name=$1,description=$2,category=$3,price=$4,active=$5,original_image=$6,position=$7 WHERE id=$8",[v.name,v.description,v.category,v.price,v.active,v.keepOriginal?current.original_image:"",v.uploads.length?"center":current.position,id]);await c.query("DELETE FROM os_photos WHERE product_id=$1 AND NOT(id=ANY($2::uuid[]))",[id,v.keep]);}
 for(const [i,photoId] of v.keep.entries())await c.query("UPDATE os_photos SET sort_order=$1 WHERE id=$2 AND product_id=$3",[i,photoId,id]);
 for(const [i,f] of v.uploads.entries())await c.query("INSERT INTO os_photos VALUES($1,$2,$3,$4,$5)",[randomUUID(),id,f.mime,f.bytes,v.keep.length+i]);
 const result=await c.query(productSQL+" WHERE p.id=$1",[id]);return publicProduct(result.rows[0]);});res.status(isNew?201:200).json(p);}
app.post("/api/admin/products",csrf,auth,json,saveProduct);
app.put("/api/admin/products/:id",csrf,auth,json,saveProduct);
app.delete("/api/admin/products/:id",csrf,auth,async(req,res)=>{const r=await pool.query("DELETE FROM os_products WHERE id=$1",[req.params.id]);if(!r.rowCount)throw bad("Producto inexistente",404);res.json({ok:true});});
app.get(["/admin","/admin/"],(req,res)=>{res.set({"X-Robots-Tag":"noindex, nofollow","Content-Security-Policy":"default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"}).sendFile(path.join(root,"admin.html"));});
app.use(express.static(root,{index:false,dotfiles:"deny",maxAge:"1h",setHeaders:(res,file)=>{if(file.endsWith("admin.html"))res.set("X-Robots-Tag","noindex, nofollow");}}));
app.use((req,res)=>res.status(404).json({error:"No encontrado"}));
app.use((e,req,res,next)=>{if(res.headersSent)return next(e);const status=e.status&&e.status>=400&&e.status<500?e.status:500;if(status===500)console.error("Error interno:",e.code||e.name);res.status(status).json({error:status===500?"Error interno. Intenta nuevamente.":status===413?"Las imágenes superan el límite permitido":e.message});});
try{await init();app.listen(Number(process.env.PORT||80),"0.0.0.0",()=>console.log("OverStreet listo"));}catch(e){console.error("No se pudo iniciar OverStreet:",e.code||e.message);process.exit(1);}
