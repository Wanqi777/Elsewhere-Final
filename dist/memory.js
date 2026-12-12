'use strict';
// This edition remembers the windows themselves. No collectible props.
const MEMORY_KEY = 'elsewhere-final-arrangement-v2';
let restoring = false;
function saveWorld() {
  if(restoring)return;
  try { localStorage.setItem(MEMORY_KEY, JSON.stringify(state.windows.map(pane=>({rect:layouts.get(pane),hidden:pane.hidden})))); }
  catch (_) { announce('This browser cannot save your arrangement. You can still fold a copy.'); }
}
try {
  const record=JSON.parse(localStorage.getItem(MEMORY_KEY)||'null');
  if(Array.isArray(record)&&record.length<=5) {
    restoring=true;
    layer.replaceChildren(); state.windows=[];state.count=0;$('#windowDock').replaceChildren();
    record.forEach((entry,index)=>{
      const r=entry.rect;
      if(!r||!['x','y','w','h'].every(k=>Number.isFinite(r[k])))return;
      const pane=createWindow({x:r.x*stage.clientWidth,y:r.y*stage.clientHeight,w:r.w*stage.clientWidth,h:r.h*stage.clientHeight},false);
      if(entry.hidden)tuckWindow(Number(pane.dataset.index));
    });
    restoring=false;
  }
} catch (_) { restoring=false; }
new MutationObserver(saveWorld).observe(layer,{childList:true});
['pointerup','keyup','click'].forEach(type=>document.addEventListener(type,saveWorld));
const resetOriginal=$('#resetRoom').onclick;
$('#resetRoom').onclick=event=>{if(confirm('Begin again? This clears your saved arrangement.')){resetOriginal?.(event);saveWorld();}};

// Preview and export share the same document.
let foldPreview=null;
async function foldPlace(){
  if(foldPreview)return;
  const images={};
  await Promise.all(sceneOrder.map(async key=>{
    const blob=await (await fetch(scenes[key].image)).blob();
    images[key]=await new Promise(resolve=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.readAsDataURL(blob);});
  }));
  const windows=state.windows.map(pane=>({rect:layouts.get(pane),scene:pane.dataset.scene}));
  const html=buildFoldDocument(windows,images);
  const preview=document.createElement('dialog');preview.className='fold-preview';
  preview.setAttribute('aria-label','Your folded Elsewhere keepsake');
  preview.innerHTML='<nav><button type="button" class="fold-close">Back to the forest</button><button type="button" class="fold-save">Keep this fold</button></nav><iframe title="Interactive folded keepsake"></iframe>';
  document.body.append(preview);foldPreview=preview;
  preview.querySelector('iframe').srcdoc=html;
  const close=()=>{preview.close();preview.remove();foldPreview=null;$('#keepMoment').focus();};
  preview.querySelector('.fold-close').onclick=close;
  preview.addEventListener('cancel',event=>{event.preventDefault();close();});
  preview.querySelector('.fold-save').onclick=()=>{
    const url=URL.createObjectURL(new Blob([html],{type:'text/html'}));
    const a=document.createElement('a');a.href=url;a.download='a-fold-of-elsewhere.html';a.click();
    setTimeout(()=>URL.revokeObjectURL(url),5000);
    announce('Your interactive fold is saved. Open the HTML file to unfold it again.');
  };
  preview.showModal();
}
$('#keepMoment').onclick=()=>foldPlace().catch(()=>feedback('Could not fold this place. Please try again.'));
