(function(){
// 지원 언어: 한국어, 영어, 일본어, 번체 중국어. ?lang= 이 있으면 그것을 따르고, 지원하지 않는 언어는 영어로 연다.
var L=['ko','en','ja','zh-TW'];
function norm(v){if(!v)return null;v=String(v).replace('_','-').toLowerCase();
if(v.indexOf('zh')===0)return /hant|tw|hk|mo/.test(v)?'zh-TW':null;
v=v.slice(0,2);return L.indexOf(v)>-1?v:null}
var l='en';try{var q=new URLSearchParams(location.search).get('lang'),s=localStorage.getItem('hnh-lang'),n=(navigator.languages&&navigator.languages[0])||navigator.language||'';
if(q)l=norm(q)||'en';else l=norm(s)||norm(n)||'en'}catch(e){}
function links(v){document.querySelectorAll('a[data-keep-lang]').forEach(function(a){var h=a.getAttribute('href'),i=h.indexOf('#'),hash=i>-1?h.slice(i):'',p=(i>-1?h.slice(0,i):h).split('?')[0];a.setAttribute('href',p+'?lang='+v+hash)})}
function set(v){l=v;var r=document.documentElement;r.dataset.l=v;r.lang=v;try{localStorage.setItem('hnh-lang',v)}catch(e){}
var el=document.getElementById('lang');if(el)el.value=v;var T=r.getAttribute('data-title-'+v);if(T)document.title=T;links(v)}
set(l);document.addEventListener('DOMContentLoaded',function(){links(l);var el=document.getElementById('lang');if(el){el.value=l;el.addEventListener('change',function(){set(el.value)})}});
})();
