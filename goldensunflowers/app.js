(function(){var L=['ko','en','ja','zh-Hant','zh-Hans','th'],l='ko';
function pick(v){v=(v||'').toLowerCase();if(!v)return'';if(v.indexOf('zh')===0)return/hant|tw|hk|mo/.test(v)?'zh-Hant':'zh-Hans';v=v.slice(0,2);return L.indexOf(v)>-1?v:''}
try{l=pick(new URLSearchParams(location.search).get('lang'))||pick(localStorage.getItem('hnh-lang'))||pick((navigator.languages&&navigator.languages[0])||navigator.language)||'en'}catch(e){}
function set(v,keep){l=v;var r=document.documentElement;r.dataset.l=v;r.lang=v;if(keep)try{localStorage.setItem('hnh-lang',v)}catch(e){}
var el=document.getElementById('lang');if(el)el.value=v;var T=r.getAttribute('data-title-'+v.toLowerCase());if(T)document.title=T}
set(l);document.addEventListener('DOMContentLoaded',function(){var el=document.getElementById('lang');if(el){el.value=l;el.addEventListener('change',function(){set(el.value,true)})}});
})();
