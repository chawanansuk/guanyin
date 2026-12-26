import {simplified} from './han-map.js';
const toggle=document.querySelector('[data-hans]');
const originals=new WeakMap();
let active=false;
const pref='putuo:script';
function convert(node){
 if(node.nodeType===3){
  if(!node.parentElement||node.parentElement.closest('script,style,textarea,[translate=no]'))return;
  const raw=node.nodeValue;
  if(!active){
   const saved=originals.get(node);
   if(saved&&saved.next===raw)node.nodeValue=saved.raw;
   originals.delete(node);return;
  }
  const next=simplified(raw);
  if(next!==raw){originals.set(node,{raw,next});node.nodeValue=next}
  return;
 }
 if(node.nodeType!==1)return;
 for(const attr of ['aria-label','title','placeholder','alt']){
  if(!node.hasAttribute(attr))continue;
  const a=node.getAttributeNode(attr);
  const old=originals.get(a);
  if(active){
   const raw=a.value,next=simplified(raw);
   if(next!==raw){originals.set(a,{raw,next});a.value=next}
  }else if(old){if(a.value===old.next)a.value=old.raw;originals.delete(a)}
 }
 for(const child of node.childNodes)convert(child);
}
const observer=new MutationObserver(changes=>{
 for(const item of changes){
  if(item.type==='childList')item.addedNodes.forEach(convert);
  else convert(item.target);
 }
});
function apply(on){
 observer.disconnect();active=on;
 document.documentElement.lang=on?'zh-Hans':'zh-Hant';
 toggle.setAttribute('aria-pressed',String(on));
 toggle.querySelector('b').textContent=on?'繁體':'简体';
 convert(document.body);convert(document.querySelector('title'));
 if(on)observer.observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['aria-label','title','placeholder','alt']});
}
toggle.onclick=()=>{apply(!active);try{localStorage.setItem(pref,active?'cn':'tw')}catch{}};
let initial=false;try{initial=localStorage.getItem(pref)==='cn'}catch{}
if(initial)apply(true);
window.addEventListener('storage',e=>{if(e.key===pref)apply(e.newValue==='cn')});
