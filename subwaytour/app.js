(function(){
// 지원 언어: 한국어, 영어. ?lang= 이 있으면 그것을 따르고, 지원하지 않는 언어는 영어로 연다.
// 홈페이지와 hnh-lang 을 함께 쓰므로, 일본어 같은 다른 선택을 덮어쓰지 않게 직접 바꿨을 때만 저장한다.
var L=['ko','en'],l='en';
function norm(v){if(!v)return null;v=String(v).slice(0,2).toLowerCase();return L.indexOf(v)>-1?v:'en'}
try{var q=new URLSearchParams(location.search).get('lang'),s=localStorage.getItem('hnh-lang'),n=(navigator.languages&&navigator.languages[0])||navigator.language||'';
l=norm(q)||norm(s)||norm(n)||'en'}catch(e){}
function links(v){document.querySelectorAll('a[data-keep-lang]').forEach(function(a){var h=a.getAttribute('href'),i=h.indexOf('#'),hash=i>-1?h.slice(i):'',p=(i>-1?h.slice(0,i):h).split('?')[0];a.setAttribute('href',p+'?lang='+v+hash)})}
function set(v,save){l=v;var r=document.documentElement;r.dataset.l=v;r.lang=v;if(save)try{localStorage.setItem('hnh-lang',v)}catch(e){}
var el=document.getElementById('lang');if(el)el.value=v;var T=r.getAttribute('data-title-'+v);if(T)document.title=T;links(v);document.dispatchEvent(new Event('langchange'))}
set(l);document.addEventListener('DOMContentLoaded',function(){set(l);var el=document.getElementById('lang');if(el)el.addEventListener('change',function(){set(el.value,true)})});
})();
