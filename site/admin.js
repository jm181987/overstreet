"use strict";
const $=id=>document.getElementById(id);
let products=[],editing=null,keepPhotos=[],keepOriginal=false,uploads=[];
const notify=message=>{$("message").textContent=message||"";};
const money=n=>"$"+Number(n).toLocaleString("es-UY",{maximumFractionDigits:2});
function button(text,cls,action){const b=document.createElement("button");b.type="button";b.textContent=text;b.className=cls;b.addEventListener("click",action);return b;}
function element(tag,text,cls){const el=document.createElement(tag);if(text!=null)el.textContent=text;if(cls)el.className=cls;return el;}
async function api(url,method="GET",data){const options={method,credentials:"same-origin",headers:{"x-overstreet-admin":"1"}};if(data!==undefined){options.headers["Content-Type"]="application/json";options.body=JSON.stringify(data);}const r=await fetch(url,options);let result;try{result=await r.json();}catch{throw Error("El servidor no respondió correctamente");}if(!r.ok){if(r.status===401&&url!=="/api/admin/login")showLogin();throw Error(result.error||"Error de conexión");}return result;}
function showLogin(){$("login").hidden=false;$("dashboard").hidden=true;$("logout").hidden=true;products=[];reset();$("landing-list").replaceChildren();setModule("products");}
function showDashboard(session){$("login").hidden=true;$("dashboard").hidden=false;$("logout").hidden=false;$("account").textContent=session.email;}
async function load(){products=await api("/api/admin/products");render();}
function render(){$("total").textContent=products.length;$("active-count").textContent=products.filter(p=>p.active).length;$("inactive-count").textContent=products.filter(p=>!p.active).length;const list=$("products"),query=$("search").value.toLowerCase().trim();list.replaceChildren();for(const p of products.filter(p=>(p.name+" "+p.cat).toLowerCase().includes(query))){const row=element("article",null,"product"),img=element("img");img.src=p.img;img.alt="";const info=element("div");info.append(element("strong",p.name),element("p",p.cat+" · "+money(p.price)),element("span",p.active?"Publicado":"Oculto",p.active?"status":"status off"));const actions=element("div",null,"actions");actions.append(button("Editar","secondary",()=>edit(p)),button("Eliminar","danger",async()=>{if(!confirm("¿Eliminar "+p.name+"? Esta acción no se puede deshacer."))return;try{await api("/api/admin/products/"+encodeURIComponent(p.id),"DELETE");if(editing===p.id)reset();await load();notify("Producto eliminado.");}catch(e){notify(e.message);}}));row.append(img,info,actions);list.append(row);}if(!list.children.length)list.append(element("p","No se encontraron productos."));}
function reset(){editing=null;keepPhotos=[];keepOriginal=false;uploads=[];$("product-form").reset();$("active").checked=true;$("editor-title").textContent="Nuevo producto";renderPhotos();}
function edit(p){reset();editing=p.id;keepPhotos=p.photoIds.slice();keepOriginal=!!p.originalImage;$("name").value=p.name;$("cat").value=p.cat;$("desc").value=p.desc;$("price").value=p.price;$("active").checked=p.active;$("editor-title").textContent="Editar producto";renderPhotos();$("editor").scrollIntoView({behavior:"smooth",block:"start"});}
function renderPhotos(){const box=$("photos");box.replaceChildren();const p=products.find(x=>x.id===editing);function photo(src,remove){const item=element("div",null,"photo"),img=element("img");img.src=src;img.alt="Foto del producto";item.append(img,button("Quitar","secondary",remove));box.append(item);}keepPhotos.forEach(id=>photo("/media/"+id,()=>{keepPhotos=keepPhotos.filter(x=>x!==id);renderPhotos();}));if(p&&keepOriginal&&p.originalImage&&!keepPhotos.length&&!uploads.length)photo(p.originalImage,()=>{keepOriginal=false;renderPhotos();});uploads.forEach((src,i)=>photo(src,()=>{uploads.splice(i,1);renderPhotos();}));}
$("files").addEventListener("change",async()=>{try{const files=Array.from($("files").files);if(files.length+keepPhotos.length+uploads.length>4)throw Error("Máximo cuatro fotos. Quita alguna antes de agregar más.");const loaded=[];for(const f of files){if(!["image/jpeg","image/png","image/webp"].includes(f.type)||f.size>5*1024*1024)throw Error("Selecciona imágenes JPEG, PNG o WebP de hasta 5 MB.");loaded.push(await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(Error("No se pudo leer la foto"));r.readAsDataURL(f);}));}uploads.push(...loaded);renderPhotos();notify("");}catch(e){notify(e.message);}finally{$("files").value="";}});
$("product-form").addEventListener("submit",async e=>{e.preventDefault();$("save").disabled=true;try{const body={name:$("name").value,cat:$("cat").value,desc:$("desc").value,price:$("price").value,active:$("active").checked,keepPhotos,keepOriginal,uploads};await api("/api/admin/products"+(editing?"/"+encodeURIComponent(editing):""),editing?"PUT":"POST",body);reset();await load();notify("Producto guardado. El catálogo ya está actualizado.");}catch(e){notify(e.message);}finally{$("save").disabled=false;}});
$("new").addEventListener("click",()=>{reset();$("editor").scrollIntoView({behavior:"smooth"});$("name").focus();});$("cancel").addEventListener("click",reset);$("search").addEventListener("input",render);
$("login-form").addEventListener("submit",async e=>{e.preventDefault();const b=e.submitter;b.disabled=true;try{const s=await api("/api/admin/login","POST",{email:$("email").value,password:$("password").value});$("password").value="";showDashboard(s);await load();notify("");}catch(e){notify(e.message);}finally{b.disabled=false;}});
$("logout").addEventListener("click",async()=>{try{await api("/api/admin/logout","POST");showLogin();notify("Sesión cerrada.");}catch(e){notify(e.message);}});
$("password-form").addEventListener("submit",async e=>{e.preventDefault();try{await api("/api/admin/password","POST",{current:$("current").value,next:$("next-password").value});e.target.reset();notify("Contraseña actualizada.");}catch(e){notify(e.message);}});
function setModule(module){
 const landing=module==="landing";$("products-module").hidden=landing;$("landing-module").hidden=!landing;$("tab-products").setAttribute("aria-pressed",String(!landing));$("tab-landing").setAttribute("aria-pressed",String(landing));
}
$("tab-products").addEventListener("click",()=>setModule("products"));
$("tab-landing").addEventListener("click",async()=>{setModule("landing");await loadLanding();});
async function loadLanding(){
 const list=$("landing-list");list.textContent="Cargando imágenes…";
 try{const slots=await api("/api/admin/landing");list.replaceChildren();const groups=new Map();
 for(const slot of slots){if(!groups.has(slot.group)){const section=element("section"),heading=element("h2",slot.group,"landing-group"),grid=element("div",null,"landing-grid");section.append(heading,grid);list.append(section);groups.set(slot.group,grid);}groups.get(slot.group).append(landingCard(slot));}
 }catch(e){list.textContent=e.message;}
}
function landingCard(slot){
 const card=element("article",null,"landing-card");card.dataset.slot=slot.id;
 const title=element("h3",slot.label),status=element("span",slot.custom?"Personalizada":"Original",slot.custom?"status":"status off");
 const preview=element("img",null,"landing-preview");preview.src=slot.src;preview.alt=slot.alt;preview.loading="lazy";preview.style.objectPosition=slot.position==="original"?"center":slot.position;
 const file=element("input");file.type="file";file.accept="image/jpeg,image/png,image/webp";file.id="landing-file-"+slot.id;
 const fl=element("label","Reemplazar imagen");fl.htmlFor=file.id;
 const alt=element("input");alt.type="text";alt.maxLength=200;alt.value=slot.alt;alt.id="landing-alt-"+slot.id;
 const al=element("label","Texto alternativo (accesibilidad)");al.htmlFor=alt.id;
 const position=element("select");position.id="landing-position-"+slot.id;
 for(const [value,label] of [["original","Encuadre original"],["center","Centro"],["top","Arriba"],["bottom","Abajo"],["left","Izquierda"],["right","Derecha"]]){const o=element("option",label);o.value=value;position.append(o);}position.value=slot.position;
 const pl=element("label","Encuadre");pl.htmlFor=position.id;
 const error=element("p",null,"landing-error");error.setAttribute("role","status");
 let selected="",reading=false;
 const actions=element("div",null,"actions");
 const save=button("Guardar foto","",async()=>{if(reading)return;if(!selected){error.textContent="Seleccioná una foto nueva para guardar.";return;}save.disabled=true;restore.disabled=true;file.disabled=true;error.textContent="";
 try{await api("/api/admin/landing/"+slot.id,"PUT",{photo:selected,alt:alt.value,position:position.value});notify("Foto actualizada: "+slot.label);await loadLanding();}catch(e){error.textContent=e.message;save.disabled=false;restore.disabled=!slot.custom;file.disabled=false;}});
 const restore=button("Restaurar original","secondary",async()=>{if(!confirm("¿Restaurar la imagen original de "+slot.label+"?"))return;save.disabled=true;restore.disabled=true;file.disabled=true;try{await api("/api/admin/landing/"+slot.id,"DELETE");notify("Foto original restaurada: "+slot.label);await loadLanding();}catch(e){error.textContent=e.message;save.disabled=!selected;restore.disabled=false;file.disabled=false;}});
 save.disabled=true;restore.disabled=!slot.custom;actions.append(save,restore);
 position.addEventListener("change",()=>{preview.style.objectPosition=position.value==="original"?"center":position.value;});
 file.addEventListener("change",async()=>{selected="";save.disabled=true;error.textContent="";preview.src=slot.src;const f=file.files[0];if(!f)return;reading=true;file.disabled=true;try{if(!["image/jpeg","image/png","image/webp"].includes(f.type)||f.size>5*1024*1024||!f.size)throw Error("Selecciona una imagen JPEG, PNG o WebP de hasta 5 MB.");selected=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error("No se pudo leer la imagen"));reader.readAsDataURL(f);});await new Promise((resolve,reject)=>{const img=new Image();img.onload=resolve;img.onerror=()=>reject(Error("El archivo no es una imagen válida"));img.src=selected;});preview.src=selected;save.disabled=false;}catch(e){selected="";file.value="";error.textContent=e.message;}finally{reading=false;file.disabled=false;}});
 card.append(title,status,preview,fl,file,al,alt,pl,position,actions,error);return card;
}
(async()=>{try{const s=await api("/api/admin/session");showDashboard(s);await load();}catch(e){showLogin();if(e.message!=="Inicia sesión"&&e.message!=="Sesión vencida")notify(e.message);}})();
