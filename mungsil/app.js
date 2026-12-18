(function(){
// 지원 언어: 한국어, 영어, 일본어, 중국어 간체·번체. ?lang= 이 있으면 그것을 따르고, 지원하지 않는 언어는 영어로 연다.
// 홈페이지와 hnh-lang 을 함께 쓰므로, 다른 페이지의 선택을 덮어쓰지 않게 직접 바꿨을 때만 저장한다.
var L=['ko','en','ja','zh-Hans','zh-Hant'],l='en';
function norm(v){if(!v)return null;v=String(v).toLowerCase();
if(v.slice(0,2)==='zh')return /hant|tw|hk|mo/.test(v)?'zh-Hant':'zh-Hans';
v=v.slice(0,2);return L.indexOf(v)>-1?v:'en'}
try{var q=new URLSearchParams(location.search).get('lang'),s=localStorage.getItem('hnh-lang'),n=(navigator.languages&&navigator.languages[0])||navigator.language||'';
l=norm(q)||norm(s)||norm(n)||'en'}catch(e){}
function links(v){document.querySelectorAll('a[data-keep-lang]').forEach(function(a){var h=a.getAttribute('href'),i=h.indexOf('#'),hash=i>-1?h.slice(i):'',p=(i>-1?h.slice(0,i):h).split('?')[0];a.setAttribute('href',p+'?lang='+v+hash)})}
function set(v,save){l=v;var r=document.documentElement;r.dataset.l=v;r.lang=v;if(save)try{localStorage.setItem('hnh-lang',v)}catch(e){}
var el=document.getElementById('lang');if(el)el.value=v;var T=r.getAttribute('data-title-'+v);if(T)document.title=T;links(v)}
set(l);

// 털로 된 가장자리. 판 색(--panel)으로 털 다발을 그린다. 앱의 설정 판과 같은 모양이다.
function fringe(c){var d=Math.min(devicePixelRatio||1,2),w=c.clientWidth,h=c.clientHeight;if(!w)return;c.width=w*d;c.height=h*d;var g=c.getContext('2d'),R=7,rnd=function(){R=(R*16807)%2147483647;return R/2147483647};
g.scale(d,d);g.fillStyle=getComputedStyle(c).color;for(var x=-8;x<w+8;x+=2.6){var t=h*(.38+.62*rnd()),b=3.2+rnd()*2.6,s=(rnd()-.5)*15;g.beginPath();g.moveTo(x-b,h+1);g.quadraticCurveTo(x-b*.5+s*.3,h-t*.6,x+s,h-t);g.quadraticCurveTo(x+b*.6+s*.3,h-t*.5,x+b,h+1);g.fill()}}
window.drawFringes=function(){document.querySelectorAll('canvas.fringe').forEach(fringe)};
document.addEventListener('DOMContentLoaded',function(){set(l);var el=document.getElementById('lang');if(el)el.addEventListener('change',function(){set(el.value,true)});drawFringes();var w=innerWidth;addEventListener('resize',function(){if(innerWidth!==w){w=innerWidth;drawFringes()}})});
})();
