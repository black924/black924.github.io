// 뭉실이. 앱(안드로이드)과 같은 그림 코드로 움직인다
// 공용 WebGL2 도우미 (안드로이드에서는 OpenGL ES 3.0으로 1:1 대응)
const GLX = {
  get(canvas, o) {
    return canvas.getContext('webgl2', Object.assign({ alpha: false, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false }, o));
  },
  prog(gl, vs, fs) {
    const H = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;\nfloat ss(float a,float b,float x){x=clamp((x-a)/(b-a),0.,1.);return x*x*(3.-2.*x);}\n';
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const sh = gl.createShader(t);
      gl.shaderSource(sh, H + s); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) + s.split('\n').map((l, i) => (i + 3) + ' ' + l).join('\n').slice(0, 9000));
      gl.attachShader(p, sh);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), k = a.name.replace('[0]', ''); u[k] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  },
  tex(gl, w, h, data, int = gl.RGBA8, fmt = gl.RGBA, type = gl.UNSIGNED_BYTE, filt = gl.LINEAR) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, int, w, h, 0, fmt, type, data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filt); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filt);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  },
  fbo(gl, w, h) {
    const t = GLX.tex(gl, w, h, null), f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { t, f, w, h, free() { gl.deleteTexture(t); gl.deleteFramebuffer(f); } };
  },
  rng(s) { return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; },
  hex(h) { return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255); }
};
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
// 시각(0~24)을 키프레임 사이에서 보간
function dayMix(keys, h) {
  let i = keys.length - 1; while (i > 0 && keys[i].h > h) i--;
  const a = keys[i], b = keys[(i + 1) % keys.length], span = (b.h - a.h + 24) % 24 || 24, t = sstep(0, 1, ((h - a.h + 24) % 24) / span), o = {};
  for (const k in a) if (k !== 'h') o[k] = Array.isArray(a[k]) ? mix3(a[k], b[k], t) : mix(a[k], b[k], t);
  return o;
}
// 뭉실 — 화면 가득 앉아 있는 거대한 털뭉치
function Mungsil(canvas, onEvent = () => {}) {
  const gl = GLX.get(canvas); if (!gl) return null;
  const X = GLX.hex, SEG = 5;
  const FURS = {
    cream: ['#fff0d6', '#d98d58', '#f59a9a', '#ffa336'], berry: ['#ffd3de', '#e0658a', '#e8668a', '#ff8440'], soda: ['#cdeefb', '#4f96cf', '#f59ab0', '#46dcff'],
    cloud: ['#d9d2ea', '#6a5a94', '#e796b8', '#ffb04f'], black: ['#09080b', '#020203', '#f08c9c', '#ffa52e'] };
  const hsl = (h, s, l) => [0, 8, 4].map(n => { const k = (n + h / 30) % 12; return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }), lum = c => c[0] * .3 + c[1] * .59 + c[2] * .11;
  // 고른 색(색조 0~360, 진하기와 밝기 0~100)과 무늬로 털옷 한 벌을 만든다
  function dress(fur, mark, mine) {
    let f; if (FURS[fur]) { const [a, b, c, d] = FURS[fur].map(X); f = { tip: a, root: b, pad: c, glow: d }; }
    else { const [h, s, l] = [mine[0], mine[1] / 100, .05 + mine[2] / 100 * .91]; f = { tip: hsl(h, s * (.45 + .55 * l), l), root: hsl((h + (h > 20 && h < 70 ? 350 : 0)) % 360, Math.min(1, s * .85), l * mix(.42, .66, l)), pad: X('#f2949a'), glow: s > .25 && h > 150 && h < 265 ? hsl(h, 1, .64) : X('#ffa336') }; }
    const L = lum(f.tip), dark = L < .45; f.noir = L < .16 ? 1 : 0; f.amber = L < .30 ? 1 : 0;
    const deep = [f.root.map(v => v * .62), f.root.map(v => v * .30)], coal = [X('#37323a'), X('#161318')], white = [X('#fffaf2'), X('#cfbfb8')], ash = [X('#57515a'), X('#262229')], orange = [X('#f3a455'), X('#b9591c')], brown = [X('#5b4038'), X('#2a1915')], silver = [X('#d8cfcc'), X('#85797c')];
    const M = { stripe: [1, f.noir ? ash : dark ? [f.tip.map(v => v * .45), f.root.map(v => v * .45)] : [mix3(f.root, deep[0], .45), deep[0]]], calico: [2, orange, f.noir ? white : coal], cow: [3, f.noir ? white : coal], tuxedo: dark ? [4, white] : [5, [mix3(deep[0], coal[0], .35), mix3(deep[1], coal[1], .35)]], siam: [6, dark ? silver : brown] }[mark] || [0];
    f.mark = M[0]; f.mT = [...(M[1] || deep)[0], ...(M[2] || deep)[0]]; f.mR = [...(M[1] || deep)[1], ...(M[2] || deep)[1]]; f.mG = [M[1], M[2]].map(c => c && lum(c[0]) < .25 ? .55 : 0);
    const d = dark ? 1 : 0; f.ink = { 3: [1, d], 4: [1, 0], 5: [1, 0], 6: [1 - d, 1 - d] }[f.mark] || [d, d]; return f;
  }
  const HAIR = { short: [.60, 0, 1.6, 1.25], normal: [1, 0, 1, 1], long: [1.5, 0, .62, .80], curly: [1.12, 1, 1.3, 1.15] }; // 길이, 곱슬, 탄성, 감쇠
  const SKY = [
    { h: 0, top: X('#1b2250'), bot: X('#5a5a9c'), key: X('#a9b3e8'), amb: X('#6d6790'), rim: X('#a7b6ff'), star: 1, sun: 0 },
    { h: 4.5, top: X('#27306a'), bot: X('#7d6bab'), key: X('#b2b6ea'), amb: X('#7a729f'), rim: X('#c0b6ff'), star: .8, sun: 0 },
    { h: 6.6, top: X('#8fb4ea'), bot: X('#ffd3c2'), key: X('#ffe2cc'), amb: X('#c9b4cc'), rim: X('#ffd9c9'), star: 0, sun: .7 },
    { h: 10, top: X('#6cc3f2'), bot: X('#d6f1fb'), key: X('#fff6e6'), amb: X('#dcd2d6'), rim: X('#ffffff'), star: 0, sun: 1 },
    { h: 15.5, top: X('#6cc3f2'), bot: X('#e6f2f2'), key: X('#fff3de'), amb: X('#dccfd2'), rim: X('#ffffff'), star: 0, sun: 1 },
    { h: 18.2, top: X('#f08a86'), bot: X('#ffd59a'), key: X('#ffd0a0'), amb: X('#c79ab0'), rim: X('#ffdda8'), star: 0, sun: .9 },
    { h: 20.5, top: X('#2b2f6b'), bot: X('#8a6fae'), key: X('#b2b6ea'), amb: X('#7a719e'), rim: X('#c0baff'), star: .8, sun: 0 }
  ];
  const BABY = [['#ffc2ad', '#ef7f68'], ['#fff0a8', '#e9b23e'], ['#c9f3dc', '#58b592'], ['#dccdff', '#8f74d6']].map(p => p.map(X));

  // ───────── 셰이더
  const LOCK_VS = `
  layout(location=0) in vec2 aC;            // t(0..1), side(-1..1)
  layout(location=1) in vec4 a0;            // x,y,angle,len
  layout(location=2) in vec4 a1;            // width,seed,blush,tint
  layout(location=3) in vec3 a2;            // nx,ny,nz
  uniform vec2 uView; uniform float uDrop; uniform float uT; uniform sampler2D uField; uniform vec2 uFMin,uFSize; uniform vec4 uDrag;
  uniform int uPart;                        // 0 몸통 1 귀 2 팔 3 손 4 아기 5 둥지털
  uniform vec4 uX;                          // pos.xy, scale, rot
  uniform vec4 uArm[2];                     // shoulder.xy, paw.xy
  uniform vec3 uBaby[4];                    // pos.xy, 크기
  uniform vec3 uTip,uRoot,uKey,uAmb,uRim,uL; uniform float uBreath,uJig,uBlush,uPat,uGloss; uniform vec2 uTilt,uBC; uniform int uArmI;
  uniform int uMark; uniform vec3 uMarkT[2],uMarkR[2]; uniform vec2 uMarkG; // 무늬 종류, 두 무늬 색의 털끝과 뿌리, 윤기
  uniform float uLen,uCurl;                 // 털 길이, 곱슬한 정도
  uniform vec4 uChg; uniform vec3 uGlowC;   // 충전: 불빛 세기, 배터리 잔량, 충전구 높이, 꽂은 뒤 흐른 시간
  out vec3 vTip,vRootC; out vec2 vUV; flat out float vSeed,vFade;
  vec2 rot(vec2 p,float a){float c=cos(a),s=sin(a);return vec2(c*p.x-s*p.y,s*p.x+c*p.y);}
  float seg(vec2 p,vec2 a,vec2 b){vec2 d=b-a;float h=clamp(dot(p-a,d)/dot(d,d),0.,1.);return length(p-a-d*h);}
  // 팔 하나의 어깨, 팔꿈치, 들린 정도. 든 팔은 옆구리 쪽에서 올라온다
  void joint(vec4 A,out vec2 sh,out vec2 el,out float up){ float sd=A.x<0.?-1.:1., L=length(A.zw-A.xy); up=ss(-.06,.10,A.w-A.y); sh=A.xy+vec2(-sd*.015,-.135)*up; el=(sh+A.zw)*.5+mix(vec2(sd*.02,-.035),vec2(sd*.075,-.03),up)*ss(.85,.2,L); }
  vec2 bz(vec2 a,vec2 b,vec2 c,float t){return mix(mix(a,b,t),mix(b,c,t),t);}
  float spot(vec2 q,vec2 c,vec2 r){ vec2 d=(q-c)/r; return ss(1.10,.90,length(d)+.10*sin(q.x*23.+q.y*11.)+.08*sin(q.y*29.-q.x*9.)); }
  // 털 뿌리의 자리(얼굴 가운데가 원점)에 어떤 무늬가 있는지: x 첫째 색, y 둘째 색
  vec2 marks(vec2 q,float s){ // s: 팔이면 어깨(0)~손(1), 아니면 음수
    float ax=abs(q.x), w=.006*sin(q.y*41.+q.x*17.);
    if(uMark==1){ // 줄무늬: 이마의 M, 볼, 옆구리, 팔
      if(s>=0.) return vec2(ss(.05,.45,sin(s*15.))*ss(1.,.85,s),0.);
      float a=ss(.10,.15,q.y)*ss(.165,.12,ax)*ss(-.05,.45,cos((ax+w)*84.));
      a=max(a,ss(.215,.28,ax)*ss(.16,.10,abs(q.y+.02))*ss(.0,.5,cos((q.y+ax*.5+w)*74.)));
      float b=ss(.10,.40,ax); a=max(a,ss(-.40,-.48,q.y)*step(.02,b)*ss(1.-1.15*b,1.35-1.15*b,cos((q.y+ax*.28+w*2.)*40.)));
      return vec2(a,0.); }
    if(uMark==2) return vec2(max(max(spot(q,vec2(-.27,.20),vec2(.19,.23)),spot(q,vec2(.40,-.62),vec2(.22,.25))),spot(q,vec2(-.30,-1.22),vec2(.25,.17))),
      max(max(spot(q,vec2(.28,.24),vec2(.17,.17)),spot(q,vec2(-.42,-.70),vec2(.21,.22))),spot(q,vec2(.24,-1.16),vec2(.20,.15)))); // 삼색이
    if(uMark==3) return vec2(max(max(max(spot(q,vec2(-.25,.12),vec2(.17,.25)),spot(q,vec2(.33,.27),vec2(.15,.14))),max(spot(q,vec2(.42,-.50),vec2(.19,.17)),spot(q,vec2(-.36,-.80),vec2(.23,.18)))),max(spot(q,vec2(.22,-1.04),vec2(.20,.15)),spot(q,vec2(-.16,-1.36),vec2(.20,.13)))),0.); // 젖소
    float bib=max(max(ss(1.06,.94,length(vec2(q.x/(.052+.11*ss(.20,-.10,q.y)),1.)*vec2(1.,ss(.16,.24,q.y)*1.3))),ss(1.08,.92,length((q-vec2(0.,-.10))/vec2(.17,.11)))),ss(1.06,.94,length((q-vec2(0.,-.72))/vec2(.25,.50))+w));
    if(s>=0.) bib=ss(.60,.78,s);
    if(uMark==4) return vec2(bib,0.);      // 턱시도(짙은 털): 얼굴 가운데, 가슴, 손이 희다
    if(uMark==5) return vec2(1.-bib,0.);   // 턱시도(옅은 털): 나머지가 짙다
    if(uMark==6) return vec2(s>=0.?ss(.25,.80,s):max(ss(.27,.10,length((q-vec2(0.,-.03))*vec2(.95,1.1))),ss(.22,.30,q.y)*ss(.17,.22,ax)),0.); // 샴: 얼굴, 귀, 손끝
    return vec2(0.);
  }
  void main(){
    vec2 root=a0.xy; float ang=a0.z,len=a0.w,wid=a1.x; vec3 N=a2; vec2 dir=vec2(cos(ang),sin(ang)); float ao=1., own=1.; // own: 팔이 몸에서 떨어져 나온 정도. 어깨에서는 0이라 몸털과 똑같이 보인다
    float fieldK=uPart==0&&a1.x>.03?.2:1.; // 속털은 거의 눕지 않고 바탕을 지킨다
    if(uPart==1||uPart==3||uPart==4||uPart==5){ root=rot(root*uX.z,uX.w)+uX.xy; if(uPart!=5){dir=rot(dir,uX.w); N.xy=rot(N.xy,uX.w);} len*=uX.z; wid*=uX.z; fieldK=uPart==5?.7:.35; }
    if(uPart!=4){ float g=a1.x>.03?max(uLen,1.):uLen; len*=g; wid*=uLen<1.?1.+(1.-uLen)*.75:mix(1.,g,.22); }
    if(uPart==2){ // 팔: s(길이방향), lateral
      vec4 A=uArm[uArmI]; float sd=A.x<0.?-1.:1., up; vec2 sh,el; joint(A,sh,el,up);
      float s=a0.x; vec2 c=bz(sh,el,A.zw,s), tg=normalize(mix(el-sh,A.zw-el,s)+1e-4), nn=vec2(-tg.y,tg.x);
      own=ss(.08,.74,s+(fract(a1.y*5.37)-.5)*.18-.14*a0.y*a0.y);
      float r=mix(.092,.072,ss(.0,.6,s)); root=c+nn*a0.y*r;
      vec3 An=normalize(vec3(nn*a0.y*.9,sqrt(max(.05,1.-a0.y*a0.y*.8)))), Bn=normalize(vec3(sd*.43*pow(abs(root.x)/.355,2.),0.,.9));
      N=normalize(mix(Bn,An,own)); dir=normalize(mix(vec2(root.x*.5,-1.)+vec2(cos(a1.y*9.),sin(a1.y*9.))*.3,tg*mix(.75,-.75,up)+nn*a0.y*.8+vec2(0,-.25-.35*up),own)+1e-4);
      len*=mix(1.9,1.,own); fieldK=mix(1.,.4,own); ao*=1.-.22*own*ss(.2,1.,-dot(nn*a0.y,vec2(0,1)));
    }
    vec2 rest=root;
    if(uPart==0||uPart==5){ // 숨쉬기 + 앞뒤 시차
      vec2 q=root-uBC; float bel=exp(-dot(q*vec2(1.6,1.3),q*vec2(1.6,1.3))*2.2);
      if(uPart==0) root+=q/(length(q)+.10)*uBreath*bel*.022+q*uChg.x*uChg.y*bel*.075; root+=uTilt*N.z*.016;
      if(uPart==0) for(int i=0;i<2;i++){ vec4 A=uArm[i]; float up; vec2 sh,el; joint(A,sh,el,up); vec2 m=bz(sh,el,A.zw,.5), q0=rest+vec2(-.004,.024); // 팔 그림자: 어깨 쪽은 몸과 이어져 있으니 지지 않는다
        vec2 ba=m-sh; float h=clamp(dot(q0-sh,ba)/dot(ba,ba),0.,1.), d1=length(q0-sh-ba*h), d2s=min(seg(q0,m,A.zw),length(q0-A.zw)-.02);
        ao*=1.-.34*max(ss(.120,.045,d2s)*ss(-.02,.16,length(q0-mix(sh,m,.4))),ss(.120,.045,d1)*ss(.45,1.,h)); }
      if(uPart==0) for(int i=0;i<4;i++){ float d=length((rest-uBaby[i].xy+vec2(0,.016))*vec2(1.,1.15)); ao*=1.-.42*ss(1.75,.8,d/(.058*max(uBaby[i].z,.02)))*ss(0.,.4,uBaby[i].z); }
    }
    vec2 fuv=(rest-uFMin)/uFSize; vec4 f=texture(uField,fuv); vec2 b=f.rg*fieldK; float poke=f.b*fieldK, lay0=min(length(b),1.); // rg 결의 눕힘, b 손끝 눌림, a 골 깊이(-는 둔덕)
    vec2 px=.011/uFSize; vec2 gr=vec2(texture(uField,fuv+vec2(px.x,0.)).a-f.a,texture(uField,fuv+vec2(0.,px.y)).a-f.a)*fieldK; float pit=f.a*fieldK;
    if(uPart==0||uPart==5){ vec2 q=rest-uDrag.xy; root+=uDrag.zw*exp(-dot(q,q)*17.); } // 살이 손끝을 따라 말랑하게 밀린다
    root.x+=sin(uT*34.+rest.y*9.)*uJig*.006; root.y+=cos(uT*29.+rest.x*7.)*uJig*.003;
    float wn=sin(uT*1.3+rest.x*7.+rest.y*4.+a1.y*1.7)*.5+sin(uT*.8-rest.x*4.+rest.y*9.)*.5;
    vec2 d2=normalize(dir*(1.-.55*lay0)+b*1.75+vec2(wn*.10,0)*(1.-.7*lay0)+uTilt*vec2(.18,.12)*(1.-.6*lay0)+1e-4);
    // 정전기: 충전구(화면 아래)에서 올라온 물결이 지나가면 털이 곤두섰다가 가라앉는다
    float age=uChg.w-length(rest-vec2(0.,uChg.z))/2.6; float pf=age>0.?ss(0.,.07,age)*exp(-age*1.5):0.; pf=max(pf,.07*uChg.x);
    vec2 off=uPart==0||uPart==5?(rest-uBC)*1.5*ss(.75,.35,rest.y-uBC.y):vec2(0.); d2=normalize(mix(d2,normalize(N.xy*1.7+off+vec2(cos(a1.y*9.),sin(a1.y*9.))*.34+1e-4),min(pf*1.1,1.))+1e-4); len*=1.+(.38+.55*(1.-N.z))*pf; wid*=1.-.22*pf; root.x+=sin(uT*70.+a1.y)*pf*.0022;
    float lift=length(b);
    len*=(1.-.26*poke)*(1.+.20*lay0-.14*min(pit,0.));
    vec2 p0=root,p1=root+normalize(dir*.35+d2*.65+N.xy*.35)*len*.48,p2=root+d2*len;
    float t=aC.x; vec2 p=bz(p0,p1,p2,t), tg=normalize(mix(p1-p0,p2-p1,t)+1e-5);
    if(uCurl>0.&&uPart!=4&&a1.x<.03){ float cs=fract(a1.y*7.31)<.5?-1.:1., ph=a1.y*3.7, R=min(len,.115)*.20*uCurl*(1.-.80*ss(.10,.75,lay0)), w0=5.4*cs; vec2 c0=vec2(cos(ph),sin(ph)), c1=vec2(cos(ph+w0*t),sin(ph+w0*t)); p=mix(p0,p,mix(.62,1.,ss(.10,.75,lay0)))+(c1-c0)*R; tg=normalize(tg*len*.62+vec2(-c1.y,c1.x)*w0*R+1e-5); }
    vec2 n=vec2(-tg.y,tg.x);
    p+=n*aC.y*wid*(.55+.45*sin(min(t*1.9,1.)*1.57));
    // 빛
    vec2 ld=uPart==5?(rest.y-uBC.y>.75?vec2(-.3,.8):vec2(0.,-1.)):a1.w>1.5?vec2(-.35,.75):d2; vec3 NN=normalize(vec3(N.xy*1.05+ld*.26+b*.10+gr*1.55,N.z*.95+.10));
    float dif=dot(NN,uL)*.5+.5; dif=mix(dif,dif*dif,.55);
    vec3 lit=uAmb*(.62+.14*NN.y)+uKey*dif*.80;
    float rim=pow(1.-clamp(N.z,0.,1.),2.2);
    vec3 tip=uTip,rt=uRoot; float gloss=uGloss, plain=1.;
    if(uMark>0&&uPart!=4){
      float sd=uArmI==0?-1.:1.; vec2 q=uPart==1?a0.xy*1.12+vec2(sd*.262,.23):uPart==2?vec2(sd*mix(.36,.15,a0.x),mix(-.285,-.385,a0.x)):uPart==3?vec2(sd*.15,-.385)+a0.xy:rest-uBC-vec2(0.,.62);
      vec2 mk=marks(q,uPart==2?a0.x*.9:uPart==3?1.:-1.); if(uPart==2) mk=mix(marks(rest-uBC-vec2(0.,.62),-1.),mk,own); if(uMark==6&&uPart==1) mk.x=1.; plain=1.-max(mk.x,mk.y);
      tip=mix(mix(tip,uMarkT[0],mk.x),uMarkT[1],mk.y); rt=mix(mix(rt,uMarkR[0],mk.x),uMarkR[1],mk.y); gloss=mix(mix(gloss,uMarkG.x,mk.x),uMarkG.y,mk.y);
    }
    vec3 pink=vec3(1.,.50,.50);
    float bl=clamp(a1.z*uBlush*(gloss>uGloss?.62:1.),0.,.85); tip=mix(tip,pink,bl); rt=mix(rt,pink*.82,bl);
    float soft=step(1.5,a1.w), pat=a1.w-2.*soft; pat*=uPat*(plain*.8+.2*step(uGloss,.5)*plain); tip=mix(tip,vec3(1.),pat*.7); rt=mix(rt,tip,pat*.35); if(uPart==5) rt=mix(rt,tip,.62); if(uPart==2) rt=mix(rt,tip,own*(.25+1.7*(1.-own))); if(uPart==3) rt=mix(rt,tip,.45); if(uPart==4) rt=mix(rt,tip,.75*ss(.012,.036,a0.y)); rt=mix(rt,tip,soft*.75);
    // 배 속 등불: 배터리 잔량만큼 커지고, 털 뿌리 쪽에서 새어 나온다
    float gk=uPart==4?0.:uPart==2?mix(1.,.30,own):uPart==3?.30:1.; vec2 gq=(rest-uBC)*vec2(1.,.80); float gr0=length(gq), gR=mix(.17,.66,uChg.y);
    float glow=uChg.x*gk*exp(-gr0*gr0/(gR*gR)*1.35)*(.90+.10*sin(uT*2.1)+.07*sin(gr0*30.-uT*3.4)), front=uChg.w<3.?exp(-age*age*1100.):0.;
    glow=mix(glow,glow*glow*1.1,gloss); // 검은 털은 빛을 많이 먹어서 가운데만 비친다
    vec3 gc=mix(mix(uGlowC,vec3(1.,.42,.40),.35),uGlowC,ss(.05,.45,glow)), gh=mix(uGlowC,mix(uGlowC,vec3(1.,.95,.70),.75),ss(.50,1.,glow));
    tip=mix(tip,mix(gc,gh,.65),glow*.72); rt=mix(rt,gc,min(1.,glow*1.15)); tip=mix(tip,vec3(1.,.88,.36),front*.65);
    float against=uPart==0?max(0.,-dot(b,dir))*.9:0.; against=min(against,1.); tip=mix(tip,mix(rt,tip,.38),against*.36); rt=mix(rt,tip,against*.50); // 역결이면 속털 색이 드러난다
    float lay=dot(ld,normalize(uL.xy+1e-4)); // 결의 방향에 따라 벨벳처럼 밝기가 달라짐
    float shade=1.+lay*(.05+.13*lay0)*(1.+1.1*max(uLen-1.,0.));
    ao*=1.-.42*poke; ao*=1.-.30*clamp(pit,0.,1.)*(1.-.5*lay0)-.34*min(length(gr)*1.3,1.);
    vec3 T3=normalize(vec3(d2,.55-.45*lay0)), Hh=normalize(uL+vec3(0.,0.,1.)); float th=dot(T3,Hh); float sheen=pow(max(0.,1.-th*th),9.)*lay0*(1.-.6*poke); // 빗은 결을 따라 흐르는 윤기
    vTip=tip*lit*shade*mix(.62,1.,ao)*mix(vec3(.94,.80,.86),vec3(1.),ao)+uRim*rim*(.34-.16*gloss)+uKey*tip*sheen*.26;
    vRootC=rt*lit*(.90*ao)*mix(vec3(.95,.80,.86),vec3(1.),ao);
    if(gloss>.01){ // 검은 털은 색 대신 윤기로 결이 보인다
      float gs=pow(max(0.,1.-th*th),5.)*(.13+.95*lay0+(uPart==5?.16:0.))*(1.-.5*poke)*ao*(.45+.75*dif), st=.75+.5*fract(sin(a1.y*37.7)*91.3);
      vTip+=(uKey*vec3(.80,.88,1.)*gs*st*.44+uAmb*(.010+.07*max(0.,dif-.55))+uRim*rim*.16)*gloss; vRootC+=uKey*gs*st*.05*gloss; }
    float dark=clamp(1.22-lit.g,0.,1.), dim=1.-uChg.x*(.17-.10*dark)*(1.-min(glow*1.6,1.)); // 둘레를 살짝 어둡게 해서 낮에도 불빛이 보인다
    vTip=vTip*dim+gh*glow*(.03+.50*dark)+uGlowC*glow*glow*(.04+.42*dark)+vec3(1.,.85,.40)*front*(.12+.5*dark); vRootC=vRootC*dim+gc*glow*(.24+.80*dark)+vec3(1.,.75,.25)*front*.35;
    vUV=vec2(aC.y,t); vSeed=a1.y; vFade=uPart==5||soft>.5?.60:(uPart==2?mix(5.,.12,ss(0.,.60,own)):.10);
    gl_Position=vec4((p-vec2(0.,uDrop))*uView,0.,1.);
  }`;
  const LOCK_FS = `
  in vec3 vTip,vRootC; in vec2 vUV; flat in float vSeed,vFade; out vec4 o;
  float h(float n){return fract(sin(n*91.7+vSeed*47.3)*4375.85);}
  void main(){
    float x=(vUV.x*.5+.5)*4., id=floor(x), fx=fract(x)-.5, t=vUV.y;
    float a=0.; float vr=0.;
    for(int k=-1;k<=1;k++){ float i=id+float(k); if(i<0.||i>3.) continue; float L=.66+.34*h(i+1.); float tt=t/L; if(tt>1.) continue;
      float w=.74*sqrt(1.-tt*tt*.985)*(.6+.4*h(i+7.)); float c=float(k)+(h(i+3.)-.5)*.5*t; float aa=fwidth(x)*.7+.02;
      float q=ss(w+aa,w-aa,abs(fx-c)); if(q>a){a=q;vr=h(i+5.)-.5;} }
    if(a<.02) discard;
    vec3 c=mix(vRootC,vTip,ss(-.18,.72,t)); c*=1.+vr*.13; c+=vTip*.06*ss(.6,1.,t);
    a*=ss(0.,vFade,t)*.96; c=mix(c,.78+.22*(1.-exp(-(c-.78)/.22)),step(.78,c));
    o=vec4(c*a,a);
  }`;
  const QUAD_VS = `layout(location=0) in vec2 aC; uniform vec2 uView; uniform float uDrop; uniform vec4 uBox; uniform float uR; out vec2 vP;
  void main(){ vP=aC*uBox.zw; float c=cos(uR),s=sin(uR); vec2 p=vec2(c*vP.x-s*vP.y,s*vP.x+c*vP.y)+uBox.xy-vec2(0.,uDrop); gl_Position=vec4(p*uView,0.,1.);} `;
  const SKY_FS = `in vec2 vP; out vec4 o; uniform vec3 uTop,uBot,uKey; uniform float uT,uStar,uSun,uH; uniform vec2 uTilt;
  float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  float puff(vec2 p,float s){ // 몽글몽글 구름
    float d=1e3; for(int i=0;i<5;i++){ float k=float(i); vec2 c=vec2((k-2.)*.062,.018*sin(k*2.1+s)); float r=.040+.026*h(vec2(k,s))-.011*abs(k-2.); d=min(d,length(p-c)-r);} float b=-(p.y+.024); float k2=.5+.5*clamp((d-b)/.02,-1.,1.); return mix(b,d,k2)+.02*k2*(1.-k2); }
  void main(){
    float y=clamp((vP.y+.1)/(uH*.5+.1),0.,1.); vec3 c=mix(uBot,uTop,ss(0.,1.,y));
    vec2 q=vP-uTilt*.02;
    vec2 g=q*26.; vec2 id=floor(g); float s=h(id); vec2 sp=fract(g)-.5-(vec2(h(id+3.),h(id+7.))-.5)*.6;
    float sd=abs(sp.x)*abs(sp.y)*90.+length(sp)*7.; c+=uStar*step(.80,s)*ss(1.2,.1,sd)*(.55+.45*sin(uT*2.+s*80.))*vec3(1.,.95,.82);
    vec2 m=q-vec2(.27,uH*.5-.135); float r=length(m);
    vec3 sunC=mix(vec3(1.,.96,.80),vec3(1.,.90,.62),uSun);
    float cres=uStar>.3?ss(.052,.049,r)*ss(.040,.044,length(m-vec2(.024,.016))):ss(.054,.051,r);
    c=mix(c,sunC,cres); c+=sunC*exp(-r*9.)*(.10+.16*uSun);
    for(int i=0;i<4;i++){ float k=float(i); float sp2=.006+.004*k; vec2 cp=vec2(mod(uT*sp2+k*.43+.2,1.7)-.85, uH*.5-.30+.115*sin(k*2.4+.6)); vec2 pp=q-uTilt*(.01+.008*k)-cp; float sc=.75+.25*sin(k*4.); float d=puff(pp/sc,k+2.)*sc;
      float a=ss(.004,-.004,d); vec3 cc=mix(uBot,vec3(1.),.62)*mix(vec3(.80,.82,.95),vec3(1.),ss(-.03,.055,pp.y)); cc=mix(cc,cc*uKey*.75+uTop*.25,uStar*.85); c=mix(c,cc,a*mix(.92,.7,uStar)); }
    o=vec4(c,1.);
  }`;
  const FACE_FS = `in vec2 vP; out vec4 o; uniform int uKind; uniform float uS,uAmber,uOpen,uArc,uMouth,uBub,uPress,uWink; uniform vec2 uGaze; uniform vec3 uLit,uPad; uniform vec2 uInk; // uInk: 감은 눈, 입의 선을 밝게 그릴지
  vec4 C=vec4(0.);
  void put(vec3 c,float a){a=clamp(a,0.,1.);C=vec4(c*a+C.rgb*(1.-a),a+C.a*(1.-a));}
  float A(float d){float w=fwidth(d)+1e-5;return ss(w,-w,d);}
  float el(vec2 p,vec2 r){float k=length(p/r);return (k-1.)*min(r.x,r.y);}
  float arc(vec2 p,float r,float a,float w){p.x=abs(p.x);vec2 e=vec2(sin(a),cos(a))*r;return (dot(p,vec2(e.y,-e.x))>0.?length(p-e):abs(length(p)-r))-w;}
  mat2 R(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
  void eye(vec2 p,float open){
    if(open>.16){ vec2 r=vec2(.0455,.0540*open); float d=el(p,r);
      put(vec3(.98,.95,.92),A(d-mix(.0048,.0072,uAmber))*.95);
      vec3 c=mix(vec3(.42,.22,.20),vec3(.09,.05,.07),ss(-.045,.012,p.y/open)); put(c,A(d));
      if(uAmber>.5){ put(mix(vec3(1.,.86,.38),vec3(.98,.60,.14),ss(-.04,.045,p.y/open)),A(d)); put(vec3(.06,.04,.06),A(el(p-uGaze*.006,r*vec2(.70,.78)))); } // 짙은 털에는 호박색 눈
      vec2 q=p-uGaze*.010;
      put(vec3(1.,.74,.62),A(el(q-vec2(0,-.026*open),vec2(.024,.0125*open)))*.50*(1.-uAmber));
      put(vec3(1.),A(el(q-vec2(-.0135,.0195*open),vec2(.0130,.0150*open))));
      put(vec3(1.),A(el(q-vec2(.0155,-.012*open),vec2(.0060,.0065*open)))*.92);
      put(vec3(1.),A(el(q-vec2(-.0165,-.020*open),vec2(.0032)))*.75);
    } else { vec2 q=p; q.y*=uArc; float d=arc(q-vec2(0,-.024),.034,1.12,.0056); put(vec3(.11,.06,.08),A(d-.0062)*.85*uInk.x); put(mix(vec3(.20,.10,.11),vec3(1.,.92,.82),uInk.x),A(d-.0014*uInk.x)); } // 밝은 선은 어두운 테를 둘러 어떤 무늬 위에서도 보이게
  }
  void main(){
    vec2 p=vP/uS;
    if(uKind==0){
      eye(p-vec2(-.166,.008)-uGaze*.006,uOpen); eye(p-vec2(.166,.008)-uGaze*.006,uOpen*(1.-uWink));
      vec2 m=p-vec2(0.,-.030)-uGaze*.009;
      vec3 ln=mix(vec3(.36,.17,.17),vec3(.96,.82,.74),uInk.y);
      if(uMouth>.04){ vec2 q=m-vec2(0.,-.044-.020*uMouth); float d=max(el(q,vec2(.030+.010*uMouth,.040*uMouth+.004)),q.y-.018*uMouth); put(ln,A(d-.005)); put(vec3(.62,.20,.28),A(d)); float td=max(d+.002,el(q-vec2(0.,-.034*uMouth),vec2(.024,.022*uMouth+.001))); put(vec3(1.,.60,.62),A(td)); }
      float a1=arc((m-vec2(-.0205,-.0235))*vec2(1.,-1.),.0205,1.45,.0040), a2=arc((m-vec2(.0205,-.0235))*vec2(1.,-1.),.0205,1.45,.0040);
      put(ln,A(min(a1,a2))); put(ln,A(max(abs(m.x)-.0038,abs(m.y+.016)-.012)));
      vec2 nq=m; nq.x*=1.+nq.y*14.*-1.; float nd=el(nq,vec2(.0215,.0145)); put(vec3(.90,.45,.46),A(nd)); put(vec3(1.,.84,.82),A(el(m-vec2(-.005,.0055),vec2(.0075,.0032))));
      if(uBub>.01){ vec2 b=p-vec2(.020+.052*uBub,-.040-.018*uBub); float r=.060*uBub+.004; float d=length(b)-r; float ed=ss(-r*.55,0.,d)*A(d); put(vec3(.80,.94,1.),A(d)*.26); put(vec3(.93,.99,1.),ed*.62); put(vec3(1.),A(el(R(-.7)*(b-vec2(-.40,.42)*r),vec2(.22,.10)*r))*.95); }
      C.rgb*=mix(vec3(1.),uLit,uAmber>.5?.25:.55); // 짙은 털의 눈은 밤에도 또렷하게
    } else if(uKind==1){ // 콩알이
      for(int i=0;i<2;i++){ float s=i==0?-1.:1.; vec2 q=p-vec2(s*.0185,.004)-uGaze*.003; if(uOpen>.3){ put(vec3(.16,.08,.10),A(el(q,vec2(.0072,.0090*uOpen)))); put(vec3(1.),A(length(q-vec2(-.0022,.0032))-.0024)); } else put(vec3(.22,.11,.12),A(arc(q-vec2(0.,-.004),.0072,1.2,.0018))); put(vec3(1.,.45,.45),A(el(p-vec2(s*.0300,-.0085),vec2(.0072,.0045)))*.55); }
      put(vec3(.32,.14,.15),A(arc((p-vec2(0.,-.0045)-uGaze*.003)*vec2(1.,-1.),.0055,1.25,.0016)));
      C.rgb*=mix(vec3(1.),uLit,.5);
    } else if(uKind==2){ // 말랑 젤리 발바닥
      float k=uPress; vec2 q=p; float d=1e3; float sq=1.+.16*k;
      vec2 m=q-vec2(0.,-.020); float big=el(m*vec2(1.,1.+.0*m.x),vec2(.040,.030)*sq); big=min(big,min(el(m-vec2(-.021,-.012),vec2(.021,.018)*sq),el(m-vec2(.021,-.012),vec2(.021,.018)*sq)));
      d=big; for(int i=0;i<4;i++){ float f=float(i)-1.5; vec2 c=vec2(f*.0285,.036-abs(f)*abs(f)*.0082); d=min(d,el(R(-f*.22)*(q-c),vec2(.0128,.0170)*sq)); }
      vec3 c=mix(uPad*.86,mix(uPad,vec3(1.),.22),ss(-.05,.06,p.y)); put(uPad*.62,A(d-.0035)*.55*k); put(c,A(d)*k);
      put(vec3(1.),A(el(m-vec2(-.012,.013),vec2(.014,.0055)))*.50*k); for(int i=0;i<4;i++){ float f=float(i)-1.5; vec2 cc=vec2(f*.0285-.003,.043-abs(f)*abs(f)*.0082); put(vec3(1.),A(el(q-cc,vec2(.0042,.0028)))*.6*k);}
      C.rgb*=mix(vec3(1.),uLit,.5);
    }
    if(C.a<.004) discard; o=C;
  }`;
  const PART_VS = `layout(location=0) in vec2 aC; layout(location=1) in vec4 a0; layout(location=2) in vec4 a1; uniform vec2 uView; uniform float uDrop; out vec2 vP; flat out vec4 vI;
  void main(){ float c=cos(a0.w),s=sin(a0.w); vP=aC; vec2 p=aC*a0.z; gl_Position=vec4((vec2(c*p.x-s*p.y,s*p.x+c*p.y)+a0.xy-vec2(0.,uDrop))*uView,0.,1.); vI=a1; }`;
  const PART_FS = `in vec2 vP; flat in vec4 vI; out vec4 o; // kind, alpha, hue, -
  float A(float d){float w=fwidth(d)+1e-5;return ss(w,-w,d);}
  void main(){ vec2 p=vP; vec3 c=vec3(1.); float a=0.; int k=int(vI.x+.5);
    if(k==1){ vec2 q=abs(p); float d=min(max(q.x-.55,abs(q.y-.48)-.11),max(abs((p.x-p.y*1.05)*.69)-.11,q.y-.55)); a=A(d-.04); c=vec3(1.); }
    else if(k==2){ float r=length(p); float an=atan(p.y,p.x); float d=r-(.42+.40*pow(abs(cos(an*3.5)),8.)); a=ss(.12,-.2,d)*.9; c=vec3(1.); }
    else if(k==3){ float r=length(p); a=(ss(.95,.80,r)-ss(.80,.62,r))*.9; c=vec3(1.); }
    else { vec2 q=abs(p); float d=pow(q.x,.55)+pow(q.y,.55); a=ss(1.,.75,d); c=mix(vec3(1.,.95,.7),vec3(1.,.8,.9),vI.z); }
    a*=vI.y; if(a<.003) discard; o=vec4(c*a,a); }`;
  const PHOTO_FS = `in vec2 vP; out vec4 o; uniform sampler2D uTex; uniform vec4 uMap; uniform vec3 uTint; uniform vec2 uTilt; uniform float uLod;
  // 하늘 대신 깔리는 사진. 사진이 끝난 아래쪽은 뒤집어 흐린 사진으로 이어 준다
  void main(){
    vec2 uv=uMap.xy+(vP-uTilt*.02)*uMap.zw; vec3 c=texture(uTex,uv).rgb; float k=ss(-.09,0.,(uv.y-1.)/-uMap.w);
    if(k>0.){ vec2 s=vec2(uMap.z,uMap.w)*.035; vec3 b=vec3(0.); for(int i=0;i<5;i++){ float a=float(i)*1.2566; b+=textureLod(uTex,uv+vec2(cos(a),sin(a))*s,uLod).rgb; } c=mix(c,b*.2,k); }
    o=vec4(c*uTint,1.);
  }`;
  const pPhoto = GLX.prog(gl, QUAD_VS, PHOTO_FS), pLock = GLX.prog(gl, LOCK_VS, LOCK_FS), pSky = GLX.prog(gl, QUAD_VS, SKY_FS), pFace = GLX.prog(gl, QUAD_VS, FACE_FS), pPart = GLX.prog(gl, PART_VS, PART_FS);

  // ───────── 형태
  const PH = { tex: null, iw: 1, ih: 1, x: .5, y: .4, zoom: 1, drop: .24 };
  let H = 2.16, WW = 1, base = 0, headTop, faceY, hc, bc, hr, br, parts = {}, GW = 64, GH = 138, F, fieldTex, fData, FMIN, FSIZE;
  const strip = []; for (let i = 0; i <= SEG; i++) strip.push(i / SEG, -1, i / SEG, 1);
  const stripB = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, stripB); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(strip), gl.STATIC_DRAW);
  const quadB = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quadB); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const quadV = gl.createVertexArray(); gl.bindVertexArray(quadV); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const MAXP = 90, partD = new Float32Array(MAXP * 8), partB = gl.createBuffer(), partV = gl.createVertexArray();
  gl.bindVertexArray(partV); gl.bindBuffer(gl.ARRAY_BUFFER, quadB); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, partB); gl.bufferData(gl.ARRAY_BUFFER, partD, gl.DYNAMIC_DRAW);
  for (const [l, o] of [[1, 0], [2, 16]]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 32, o); gl.vertexAttribDivisor(l, 1); }

  function mkPart(name, list) {
    if (parts[name]) { gl.deleteBuffer(parts[name].b); gl.deleteVertexArray(parts[name].v); }
    const d = new Float32Array(list.length * 11); list.forEach((l, i) => d.set(l, i * 11));
    const v = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(v);
    gl.bindBuffer(gl.ARRAY_BUFFER, stripB); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
    for (const [l, n, o] of [[1, 4, 0], [2, 4, 16], [3, 3, 32]]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 44, o); gl.vertexAttribDivisor(l, 1); }
    parts[name] = { v, b, n: list.length };
  }
  const ell = (x, y, c, r) => { const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], k = Math.hypot(a, b), k1 = Math.hypot(a / r[0], b / r[1]); return k * (k - 1) / (k1 + 1e-6); };
  const sdf = (x, y) => { const a = ell(x, y, hc, hr), b = ell(x, y, bc, br), h = clamp(.5 + .5 * (b - a) / .16); return mix(b, a, h) - .16 * h * (1 - h); };
  function build() {
    const R = GLX.rng(7), gs = (x, s) => Math.exp(-x * x / (2 * s * s));
    headTop = H / 2 - Math.max(.44, H * .235); faceY = headTop - .335; hc = [0, headTop - .335]; hr = [.405, .335]; bc = [0, headTop - 1.22]; br = [.66, .80];
    // 몸통
    const L = [], s = .0112, nose = [0, faceY - .03];
    for (let y = -H / 2 - .06; y < headTop + .03; y += s) for (let x = WW > 1.02 ? -.76 : -.57; x < (WW > 1.02 ? .76 : .57); x += s) {
      const px = x + (R() - .5) * s * 1.5, py = y + (R() - .5) * s * 1.5, d = sdf(px, py); if (d > 0) continue;
      const e = .004, gx = (sdf(px + e, py) - sdf(px - e, py)) / (2 * e), gy = (sdf(px, py + e) - sdf(px, py - e)) / (2 * e), gl_ = Math.hypot(gx, gy) + 1e-5;
      const k = clamp(1 + d / .34), kk = k * k * .98; let nx = gx / gl_ * kk, ny = gy / gl_ * kk;
      // 볼·주둥이 볼록
      for (const [cx, cy, r, a] of [[-.205, faceY - .055, .10, .30], [.205, faceY - .055, .10, .30], [0, faceY - .055, .085, .34]]) { const ux = (px - cx) / r, uy = (py - cy) / r, g = Math.exp(-(ux * ux + uy * uy) * 1.2); nx += ux * g * a; ny += uy * g * a; }
      const nl = Math.hypot(nx, ny); if (nl > .97) { nx *= .97 / nl; ny *= .97 / nl; } const nz = Math.sqrt(Math.max(.02, 1 - nx * nx - ny * ny));
      let ox = px - nose[0], oy = (py - nose[1]); const nd = Math.hypot(ox, oy) + 1e-4; ox /= nd; oy /= nd;
      const down = sstep(.20, .50, nd) * sstep(.10, -.22, py - faceY), edge = sstep(-.09, 0, d);
      let dx = mix(ox, px * .5, down) + gx * edge * .9, dy = mix(oy, -1, down) + gy * edge * .9; dx += (R() - .5) * .42; dy += (R() - .5) * .42;
      const eyeD = Math.min(Math.hypot(px + .166, py - faceY - .008), Math.hypot(px - .166, py - faceY - .008)), muz = Math.hypot(px, (py - faceY + .055) * 1.1);
      let len = mix(.060, .106, sstep(.22, .52, nd)); len *= mix(.46, 1, sstep(.045, .12, eyeD)) * mix(.55, 1, sstep(.04, .13, muz)); if (nd < .05) { dx = (R() - .5); dy = -.6 + (R() - .5) * 1.2; }
      const tuft = gs(px, .05) * sstep(headTop - .07, headTop, py); len *= 1 + tuft * .85; if (tuft > .3) { dx += .5 * Math.sin(py * 60); }
      const cheekT = gs(Math.abs(px) - .37, .05) * gs(py - (faceY - .13), .07); len *= 1 + cheekT * .55;
      const blush = Math.exp(-(((Math.abs(px) - .248) / .058) ** 2 + ((py - faceY + .062) / .036) ** 2));
      const belly = sstep(.36, .20, Math.hypot(px * .95, (py - (faceY - .66)) * .62)) * .9 + sstep(.12, .05, muz) * .7;
      L.push([px, py, Math.atan2(dy, dx), len * (.82 + R() * .36), .0100 * (.75 + R() * .5), R() * 100, blush, belly, nx, ny, nz, nd + R() * .02]);
    }
    for (let y = -H / 2 - .02; y < headTop; y += .034) for (let x = WW > 1.02 ? -.76 : -.56; x < (WW > 1.02 ? .76 : .56); x += .030) { const px = x + (R() - .5) * .016, py = y + (R() - .5) * .016; if (sdf(px, py) > -.05) continue; L.push([px, py + .03, -1.57 + (R() - .5) * .5, .105, .036, R() * 100, 0, 0, 0, 0, 1, 9]); }
    for (let i = 0; i < 460; i++) { const a = R() * 6.283, q = Math.pow(R(), .62) * .066, px = Math.cos(a) * q, py = nose[1] + .030 + Math.sin(a) * q * .85; L.push([px, py, Math.atan2(-1, px * 14) + (R() - .5) * .6, .042 * (.7 + R() * .5), .0104, R() * 100, 0, 2.28, px * 2.4, .05 + (py - nose[1]) * 2, 1, -(1 + py - nose[1])]); }
    L.sort((a, b) => b[11] - a[11]); mkPart('body', L.map(l => l.slice(0, 11)));
    // 귀 (처진 동그란 귀)
    for (const sg of [-1, 1]) {
      const E = [];
      for (let i = 0; i < 900; i++) {
        const a = R() * 6.283, r = Math.sqrt(R()), x = Math.cos(a) * r * .098, y = Math.sin(a) * r * .105 + .06, inn = Math.exp(-((x / .050) ** 2 + ((y - .058) / .056) ** 2) * 1.1);
        E.push([x, y, Math.atan2(Math.sin(a) * r + .45, Math.cos(a) * r + sg * .12) + (R() - .5) * .5, (.030 + .026 * r) * (1 - .35 * inn), .0088, R() * 100, inn * 1.5, 0, Math.cos(a) * r * .9, Math.sin(a) * r * .9, Math.sqrt(1 - r * r * .81), r]);
      }
      for (let i = 0; i < 90; i++) { const a = R() * 6.283, r = Math.sqrt(R()) * .6, x = Math.cos(a) * r * .098, y = Math.sin(a) * r * .105 + .035, inn = Math.exp(-((x / .050) ** 2 + ((y - .045) / .056) ** 2)); E.push([x, y, 1.57, .055, .022, R() * 100, inn * 1.4, 0, 0, .2, .97, 9]); } E.sort((a, b) => b[11] - a[11]); mkPart(sg < 0 ? 'earL' : 'earR', E.map(l => l.slice(0, 11)));
    }
    const A = []; for (let i = 0; i < 950; i++) A.push([R() * .97, R() * 2 - 1, 0, .050 * (.8 + R() * .4), .0098, R() * 100, 0, 0, 0, 0, 1]); A.sort((a, b) => b[0] - a[0]); mkPart('arm', A); mkPart('armUp', A.slice().reverse()); // 든 팔은 털이 아래로 흐르므로 겹치는 순서도 반대
    const ball = (n, rad, len, w, flat) => { const P = [], wy = rad * .98; for (let i = 0; i < n; i++) { const a = R() * 6.283, r = Math.sqrt(R()), x = Math.cos(a) * r * rad, y = Math.sin(a) * r * rad * flat, q = Math.hypot(x, y - wy) + 1e-5; let dx = mix(x / q * 1.1, Math.cos(a), r * r), dy = mix((y - wy) / q, Math.sin(a), r * r); if (q < rad * .22) { dx = R() - .5; dy = -1; } P.push([x, y, Math.atan2(dy, dx) + (R() - .5) * .6, len * (.6 + .5 * r) * (.8 + R() * .4), w, R() * 100, 0, 0, Math.cos(a) * r * .92, Math.sin(a) * r * .92, Math.sqrt(1 - r * r * .84), q + R() * .004]); } return P.sort((a, b) => b[11] - a[11]).map(l => l.slice(0, 11)); };
    mkPart('paw', ball(720, .074, .036, .0088, .92)); mkPart('baby', ball(420, .046, .026, .0068, .94));
    const Nn = []; for (let i = 0; i < 150; i++) { const a = Math.PI * (1.04 + .92 * R()), r = .040 + R() * .036; Nn.push([Math.cos(a) * r * 1.1, Math.sin(a) * r - .012, Math.PI / 2 - Math.cos(a) * .75 + (R() - .5) * .7, .046 * (.55 + R() * .6), .0100, R() * 100, 0, .6, 0, -.12, .98, r]); } Nn.sort((a, b) => b[1] - a[1]); mkPart('nest', Nn.map(l => l.slice(0, 11)));
    // 털 결 필드
    const span = WW > 1.02 ? 1.52 : 1.12; GW = WW > 1.02 ? 86 : 64; GH = Math.round(GW * (H + .12) / span); const z = () => new Float32Array(GW * GH); F = { bx: z(), by: z(), vx: z(), vy: z(), mx: z(), my: z(), pr: z(), pm: z(), pt: z(), lx: z(), ly: z() };
    fData = new Float32Array(GW * GH * 4); FMIN = [-span / 2, -H / 2 - .06]; FSIZE = [span, H + .12];
    if (fieldTex) gl.deleteTexture(fieldTex); fieldTex = GLX.tex(gl, GW, GH, fData, gl.RGBA16F, gl.RGBA, gl.FLOAT);
    babies.forEach((b, i) => { const p = spots[i]; b.x = b.tx = p[0]; b.y = b.ty = faceY + p[1]; });
  }

  // ───────── 배경 사진. 머리 위로 트인 창은 늘 사진으로 꽉 차 있고, 그 안에서 옮기고 키운다
  function photoFit() {
    const m = .03, clear = headTop - S.drop - .10, hw = .5 + m, hh = (H / 2 - clear) / 2 + m, mid = (H / 2 + clear) / 2, a = PH.iw / PH.ih, h = Math.max(2 * hw / a, 2 * hh) * PH.zoom, w = h * a;
    PH.x = clamp(PH.x, hw / w, 1 - hw / w); PH.y = clamp(PH.y, hh / h, 1 - hh / h); return { w, h, mid, map: [PH.x, PH.y + mid / h, 1 / w, -1 / h] };
  }
  // 화면의 한 점(x0, y0)이 (x1, y1)로 옮겨 가고 k배가 되게 한다
  function photoMove(x0, y0, x1, y1, k = 1) {
    if (!PH.tex) return; let f = photoFit(); const u = PH.x + x0 / f.w, v = PH.y - (y0 - f.mid) / f.h; PH.zoom = clamp(PH.zoom * k, 1, 5); f = photoFit(); PH.x = u - x1 / f.w; PH.y = v + (y1 - f.mid) / f.h; photoFit();
  }
  function photo(img) {
    if (PH.tex) { gl.deleteTexture(PH.tex); PH.tex = null; } if (!img) return;
    PH.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, PH.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    PH.iw = img.width; PH.ih = img.height; PH.x = .5; PH.y = .4; PH.zoom = 1;
  }

  // ───────── 상태
  const spots = [[-.30, -.34], [.31, -.42], [-.05, -.60], [.18, -.86], [-.33, -.80], [.02, -.36], [.34, -.70], [-.16, -1.0], [.0, -.98], [-.12, .338], [.15, .33]];
  const babies = [0, 1, 2, 3].map(i => ({ i, x: 0, y: 0, tx: 0, ty: 0, vx: 0, vy: 0, z: 0, vz: 0, sink: 0, st: 'sit', t: 2 + i * 2.3, rot: 0, vr: 0, blink: 1, sc: [1, .92, 1.08, .86][i] }));
  const S = { drop: 0, t: 0, fur: 'cream', mark: 'none', mine: [28, 78, 66], hair: 'normal', beans: 4, wide: 100, bounce: 100, hour: 14, tilt: [0, 0], tiltT: [0, 0], happy: 0, jig: 0, open: 1, blinkT: 2, idle: 0, sleep: 0, wake: 0, mouth: 0, bub: 0, gaze: [0, 0], gz: [0, 0], wink: 0, sneeze: -1, pose: 'rest', poseT: 0, hp: [0, 0], strokes: 0, rub: 0, press: [0, 0], pokeN: 0, ear: [0, 0], earV: [0, 0], lastPurr: 0 };
  const arms = [-1, 1].map(s => ({ s, x: 0, y: 0, vx: 0, vy: 0, sc: 1, rot: 0, press: 0, init: 0 }));
  const P = []; const addP = (k, x, y, r, vx, vy, life, hue = 0, g = 0) => { if (P.length < MAXP) P.push({ k, x, y, r, vx, vy, life, t: 0, hue, g, rot: (Math.random() - .5) * .5, ph: Math.random() * 6 }); };
  const waves = [];
  const CH = { on: false, level: .5, glow: 0, fill: 0, since: 99, shock: 0, full: false }; // 충전
  // ───────── 쓸어넘기기 (핵심)
  const BR = { r: .098, part: .62, grip: .62, K: 125, C: 6.2, spread: 26, memory: 20, squish: .42 }; // 손끝 반경, 가르마, 눕는 힘, 탄성, 감쇠, 이웃 전파, 자국 유지(초)
  function feel() { // 손맛 슬라이더(20~200%, 100이 기본)와 털 길이에 맞춘다
    const n = v => (v - 100) / (v < 100 ? 80 : 100), a = n(S.wide), b = n(S.bounce), h = HAIR[S.hair]; BR.r = .098 * 2 ** (a * .75); BR.K = 125 * h[2] * 2 ** (-b * .5); BR.C = 6.2 * h[3] * 2 ** (-b * 1.35); BR.squish = .42 * 2 ** (b * .8);
  }
  const touch = { on: 0, amt: 0, x: 0, y: 0 }, drag = { x: 0, y: 0, dx: 0, dy: 0, vx: 0, vy: 0, tx: 0, ty: 0 };
  function cells(x, y, r, fn) { const sx = FSIZE[0] / GW, sy = FSIZE[1] / GH, cx = (x - FMIN[0]) / sx - .5, cy = (y - FMIN[1]) / sy - .5, rx = r / sx, ry = r / sy; for (let j = Math.max(0, Math.ceil(cy - ry)); j <= Math.min(GH - 1, cy + ry); j++) for (let i = Math.max(0, Math.ceil(cx - rx)); i <= Math.min(GW - 1, cx + rx); i++) fn(j * GW + i, (i - cx) * sx, (j - cy) * sy); }
  function brush(x, y, tx, ty, k) { // (tx,ty) 쓸어넘기는 방향
    const R = BR.r, nx = -ty, ny = tx;
    cells(x, y, R * 1.75, (c, dx, dy) => {
      const d = Math.hypot(dx, dy) / R, lat = (dx * nx + dy * ny) / R, core = 1 - sstep(.42, 1.08, d), rim = sstep(.80, 1.10, d) * (1 - sstep(1.15, 1.72, d));
      if (core > .002) { // 손끝 아래: 방향대로 눕고, 가장자리는 바깥으로 갈라진다
        const side = clamp(lat * 1.35, -1, 1), p = BR.part * side * Math.abs(side), gx = tx * 1.12 + nx * p, gy = ty * 1.12 + ny * p, q = core * k * BR.grip;
        F.mx[c] += (gx - F.mx[c]) * q; F.my[c] += (gy - F.my[c]) * q; F.pm[c] += (1 - F.pm[c]) * core * k * .30; F.vx[c] += tx * core * k * 5.2; F.vy[c] += ty * core * k * 5.2; }
      if (rim > .002) { F.pm[c] += (-.42 - F.pm[c]) * rim * k * .10; const s = Math.sign(lat) * rim * k; F.vx[c] += nx * s * 1.1; F.vy[c] += ny * s * 1.1; } });
  }
  // ───────── 충전
  function charge(on, level = CH.level, quiet) {
    CH.level = clamp(level);
    if (on && !CH.on) { CH.on = true; CH.fill = 0; CH.full = false; if (!quiet) { wakeUp(); CH.since = 0; CH.shock = 1.1; S.jig = Math.max(S.jig, .9); S.earV[0] -= 14; S.earV[1] += 14; for (const b of babies) if (b.st === 'sit') b.vy += 1.1; onEvent('plug'); } }
    else if (!on && CH.on) { CH.on = false; CH.since = 99; S.jig = Math.max(S.jig, .45); for (let i = 0; i < GW * GH; i++) { F.vx[i] += (Math.random() - .5) * 9; F.vy[i] += (Math.random() - .5) * 9 - 3; } onEvent('unplug'); }
  }
  function stepCharge(dt) {
    CH.since = Math.min(99, CH.since + dt); CH.shock = Math.max(0, CH.shock - dt); CH.glow += ((CH.on ? 1 : 0) - CH.glow) * Math.min(1, dt * (CH.on ? 1.8 : 3)); CH.fill += (CH.level - CH.fill) * Math.min(1, dt * 1.1);
    if (!CH.on) return; const top = mix(-H / 2, headTop, CH.fill);
    if (CH.since > 1.5 && Math.random() < dt * (S.sleep > .5 ? .35 : 1.1)) { const x = (Math.random() - .5) * .8, y = mix(-H / 2 + .1, top, Math.random()); if (sdf(x, y) < -.05) { cells(x, y, .06, (c, dx, dy) => { const d = Math.hypot(dx, dy) + .01; F.vx[c] += dx / d * 5 * (1 - d / .07); F.vy[c] += dy / d * 5 * (1 - d / .07); }); } }
    if (CH.level >= .995 && CH.fill > .95 && !CH.full) { CH.full = true; S.happy = 1.25; S.jig = Math.max(S.jig, .5); for (let i = 0; i < 5; i++) addP(4, (Math.random() - .5) * .6, faceY - .3 + (Math.random() - .5) * .4, .022 + Math.random() * .02, (Math.random() - .5) * .1, .18 + Math.random() * .14, 1.8, Math.random()); onEvent('full'); }
    if (CH.level < .97) CH.full = false;
  }
  function wakeUp() { if (S.sleep > .5) { S.wake = 1; S.bub > .2 && popBubble(); onEvent('wake'); } S.sleep = 0; S.idle = 0; }
  function popBubble() { for (let i = 0; i < 8; i++) addP(4, .08, faceY - .06, .010, Math.cos(i * .785) * .25, Math.sin(i * .785) * .25, .5); S.bub = 0; S.bubHold = 2; }
  function sneeze() { if (S.sneeze >= 0) return; S.sneeze = 0; onEvent('sneeze'); }
  function stroke(x, y, dx, dy, dt) {
    wakeUp(); const l = Math.hypot(dx, dy); if (l < 1e-5) return; const k = Math.min(1, l / .02);
    brush(x, y, dx / l, dy / l, k); touch.x = x; touch.y = y; const sp = dt; drag.x += (x - drag.x) * .5; drag.y += (y - drag.y) * .5; drag.tx = clamp(drag.tx + dx * BR.squish, -.030, .030); drag.ty = clamp(drag.ty + dy * BR.squish, -.030, .030);
    if (sp > 2.2 && Math.random() < l * 2.2) addP(2, x, y, .005 + Math.random() * .006, dx / l * .3 + (Math.random() - .5) * .2, dy / l * .3 + .12, 2.4, 0, -.05);
    S.happy = Math.min(1.3, S.happy + l * .55); S.rub += l; S.strokes += l;
    for (const b of babies) { const ex = b.x - x, ey = b.y - y, d = Math.hypot(ex, ey); if (d < .10 && b.st === 'sit') { b.vx += dx * 9 + ex * 2; b.vy += dy * 9 + ey * 2; b.vr += dx * 30; } }
    S.gz = [clamp(x * 2.2, -1, 1), clamp((y - faceY) * 2, -1, 1)];
  }
  function tap(x, y) {
    wakeUp(); waves.push({ x, y, t: 0, a: 1 });
    S.gz = [clamp(x * 2.2, -1, 1), clamp((y - faceY) * 2, -1, 1)];
    for (const b of babies) if (b.st === 'sit' && Math.hypot(b.x - x, b.y - y) < .075) { b.st = 'dive'; b.t = .9; for (let i = 0; i < 5; i++) addP(4, b.x, b.y + .03, .008, (Math.random() - .5) * .3, .2 + Math.random() * .2, .6, Math.random(), -.5); onEvent('baby'); return; }
    if (Math.hypot(x, (y - faceY + .05)) < .075) return sneeze();
    for (const sg of [-1, 1]) if (Math.hypot(x - sg * .25, y - headTop - .03) < .13) { S.earV[sg < 0 ? 0 : 1] += 9; onEvent('ear'); S.happy = Math.min(1, S.happy + .2); return; }
    if (Math.abs(y - faceY) < .10 && Math.abs(Math.abs(x) - .158) < .07) { S.pose = 'peek'; S.poseT = 0; onEvent('peek'); return; }
    for (const a of arms) if (S.pose === 'rest' && Math.hypot(x - a.x, y - a.y) < .105) return five(x, y);
    S.pokeN++; S.jig = Math.min(1, S.jig + .6); S.mouth = Math.max(S.mouth, .55); S.happy = Math.min(1, S.happy + .16); onEvent('poke');
  }
  function five(x, y) { wakeUp(); S.pose = 'five'; S.poseT = 0; S.hp = [x, y]; S.hpDone = 0; S.happy = Math.min(1.2, S.happy + .5); onEvent('five'); }
  function shake() { wakeUp(); S.jig = 1.2; S.dizzy = 1; for (let i = 0; i < GW * GH; i++) { F.vx[i] += (Math.random() - .5) * 22; F.vy[i] += (Math.random() - .5) * 22 + 6; } S.ruffle = 1.1; for (const b of babies) if (b.i < S.beans) launch(b, 1); for (let i = 0; i < 14; i++) addP(2, (Math.random() - .5) * .8, faceY + (Math.random() - .7) * .7, .010 + Math.random() * .010, (Math.random() - .5) * .5, .2 + Math.random() * .4, 3, 0, -.12); onEvent('shake'); }
  function launch(b, k) { b.st = 'fly'; b.vx = (Math.random() - .5) * .9 * k; b.vy = (1.0 + Math.random() * .6) * k; b.vr = (Math.random() - .5) * 14; b.sink = 0; b.land = b.ty; }

  function step(dt) {
    S.t += dt; S.idle += dt; stepCharge(dt); S.drop += ((PH.tex ? PH.drop : base) - S.drop) * (1 - Math.exp(-dt * 7)); const night = S.day.star > .5;
    for (let k = 0; k < 2; k++) { S.tilt[k] += (S.tiltT[k] - S.tilt[k]) * Math.min(1, dt * 6); S.gaze[k] += (S.gz[k] - S.gaze[k]) * Math.min(1, dt * 7); }
    if (S.idle > (night ? 7 : 15) && S.sleep < 1) { if (S.sleep === 0) onEvent('sleep'); S.sleep = Math.min(1, S.sleep + dt * .6); }
    if (S.idle > 2.5 && !S.sleep && Math.random() < dt * .6) { const b = babies[Math.random() * S.beans | 0]; S.gz = !S.beans || Math.random() < .5 ? [0, 0] : [clamp(b.x * 2.2, -1, 1), clamp((b.y - faceY) * 1.5, -1, 1)]; }
    S.happy = Math.max(0, S.happy - dt * .16); S.rub *= Math.exp(-dt * 1.6); S.jig *= Math.exp(-dt * 3.2);
    if (S.rub > 1.6) { S.jig = Math.max(S.jig, .55); if (S.t - S.lastPurr > 3) { S.lastPurr = S.t; onEvent('giggle'); } } else if (S.happy > .75 && S.t - S.lastPurr > 5) { S.lastPurr = S.t; onEvent('purr'); }
    const giggle = S.rub > 1.2 || S.jig > .35; S.mouth += ((S.sneeze >= 0 ? (S.sneeze < .75 ? .8 : 0) : CH.shock > .2 ? .42 : giggle ? .8 : S.pose === 'five' ? .6 : 0) - S.mouth) * Math.min(1, dt * 9);
    // 눈
    S.blinkT -= dt; if (S.blinkT < -.14) S.blinkT = 1.8 + Math.random() * 3.6; const bl = S.blinkT < 0 ? 0 : 1;
    const joy = S.happy > .62 || giggle || (S.pose === 'five' && S.poseT > .15 && S.poseT < 1.3); let want = S.sleep > .3 || joy ? 0 : bl; if (S.sneeze >= 0) want = S.sneeze < .5 ? .5 : 0; if (S.sleep > 0 && S.sleep <= .3) want = .5;
    if (CH.shock > .15) want = 1.16; S.arc = S.sleep > .3 ? -1 : 1; S.open += (want - S.open) * Math.min(1, dt * 26);
    // 콧물 방울
    S.bubHold = Math.max(0, (S.bubHold || 0) - dt); const br_ = Math.sin(S.t * (S.sleep > .5 ? 1.5 : 2.1)); S.breath = br_ * (1 + S.sleep * .8);
    S.bub += ((S.sleep > .9 && !S.bubHold ? .48 + .42 * br_ : 0) - S.bub) * Math.min(1, dt * 4);
    if (S.sleep > .9 && Math.random() < dt * .6) addP(1, .20, faceY + .13, .013 + Math.random() * .012, .05, .10, 2.6);
    // 재채기
    if (S.sneeze >= 0) { const o = S.sneeze; S.sneeze += dt; if (o < .62 && S.sneeze >= .62) { waves.push({ x: 0, y: faceY - .04, t: 0, a: 5 }); S.jig = .9; babies.forEach(b => b.i < S.beans && launch(b, 1)); for (let i = 0; i < 16; i++) { const a = -1.57 + (Math.random() - .5) * 2.6; addP(2, 0, faceY - .06, .008 + Math.random() * .011, Math.cos(a) * .7 * Math.random(), Math.sin(a) * .5 * Math.random() + .1, 2.6, 0, -.10); } } if (S.sneeze > 1.25) S.sneeze = -1; }
    // 파동
    for (let i = waves.length - 1; i >= 0; i--) { const w = waves[i]; w.t += dt; const r = w.t * 1.15, a = w.a * Math.exp(-w.t * 2.6); if (a < .02) { waves.splice(i, 1); continue; } for (let j = 0; j < GH; j++) { const y = FMIN[1] + (j + .5) / GH * FSIZE[1] - w.y; for (let q = 0; q < GW; q++) { const x = FMIN[0] + (q + .5) / GW * FSIZE[0] - w.x, d = Math.hypot(x, y), e = (d - r) / .07; if (e > 2.5 || e < -2.5) continue; const g = Math.exp(-e * e) * a * dt * 34 / (d + .05) ; const c = j * GW + q; F.vx[c] += x * g; F.vy[c] += y * g; } } }
    // 털 스프링
    S.ruffle = Math.max(0, (S.ruffle || 0) - dt); touch.amt += (touch.on - touch.amt) * Math.min(1, dt * (touch.on ? 16 : 7));
    if (touch.amt > .01) cells(touch.x, touch.y, BR.r * 1.5, (c, dx, dy) => { const d = Math.hypot(dx, dy) / BR.r, a = touch.amt; F.pt[c] = (1 - sstep(.30, .95, d)) * a; const sp = sstep(.12, .62, d) * (1 - sstep(.80, 1.5, d)) * a * .85 / (d * BR.r + .004); F.lx[c] = dx * sp; F.ly[c] = dy * sp; }); // 손끝 둘레로 털이 벌어진다
    if (touch.amt > .01 && CH.glow > .05) cells(touch.x, touch.y, BR.r * 2.7, (c, dx, dy) => { const q = Math.hypot(dx, dy), d = q / BR.r, g = sstep(.95, 1.35, d) * (1 - sstep(1.6, 2.7, d)) * touch.amt * CH.glow * 1.05 / (q + .004); F.lx[c] -= dx * g; F.ly[c] -= dy * g; }); // 충전 중에는 바깥 털이 손끝으로 끌려온다
    { const { bx, by, vx, vy, mx, my, pr, pm, pt, lx, ly } = F, tau = S.ruffle > 0 ? .35 : BR.memory, md = Math.exp(-dt / tau), hd = Math.exp(-dt / (tau * .55)), cd = Math.exp(-dt * BR.C), K = BR.K * dt, D = BR.spread * dt;
      for (let j = 0, c = 0; j < GH; j++) for (let i = 0; i < GW; i++, c++) {
        const l = i ? c - 1 : c, r = i < GW - 1 ? c + 1 : c, u = j ? c - GW : c, d = j < GH - 1 ? c + GW : c; mx[c] *= md; my[c] *= md; pm[c] *= hd;
        vx[c] = (vx[c] + (mx[c] + lx[c] - bx[c]) * K + (bx[l] + bx[r] + bx[u] + bx[d] - 4 * bx[c]) * D) * cd; vy[c] = (vy[c] + (my[c] + ly[c] - by[c]) * K + (by[l] + by[r] + by[u] + by[d] - 4 * by[c]) * D) * cd; }
      for (let c = 0, o = 0; c < GW * GH; c++, o += 4) { bx[c] += vx[c] * dt; by[c] += vy[c] * dt; const m = Math.hypot(bx[c], by[c]); if (m > 1.5) { bx[c] *= 1.5 / m; by[c] *= 1.5 / m; } pr[c] += (pt[c] - pr[c]) * Math.min(1, dt * 18); pt[c] = lx[c] = ly[c] = 0; fData[o] = bx[c]; fData[o + 1] = by[c]; fData[o + 2] = pr[c]; fData[o + 3] = pm[c]; } }
    drag.tx *= Math.exp(-dt * 7); drag.ty *= Math.exp(-dt * 7); drag.vx += ((drag.tx - drag.dx) * 210 - drag.vx * 9) * dt; drag.vy += ((drag.ty - drag.dy) * 210 - drag.vy * 9) * dt; drag.dx += drag.vx * dt; drag.dy += drag.vy * dt;
    // 팔
    S.poseT += dt; if (S.pose === 'five' && S.poseT > 1.7 || S.pose === 'peek' && S.poseT > 2.1) { if (S.pose === 'peek') { S.happy = Math.max(S.happy, .8); } S.pose = 'rest'; }
    for (const a of arms) {
      let tx = a.s * .150, ty = faceY - .385 + S.breath * .006, sc = 1, pr = 0; const use = S.pose === 'five' && (S.hp[0] < 0 ? -1 : 1) === a.s;
      if (S.rub > 1.4 && S.pose === 'rest') { tx = a.s * .062; ty = faceY - .118; sc = .83; }
      if (S.pose === 'peek') { if (S.poseT < 1.25) { tx = a.s * .150; ty = faceY + .02; sc = 1.06; } else { tx = a.s * .34; ty = faceY - .02; sc = 1.1; pr = .9; } }
      if (use && S.poseT < 1.35) { tx = S.hp[0]; ty = S.hp[1]; sc = 1.55; pr = 1; }
      const k = S.pose === 'rest' ? 60 : 150, c = S.pose === 'rest' ? 11 : 15; if (!a.init) { a.x = tx; a.y = ty; a.init = 1; }
      a.vx += ((tx - a.x) * k - a.vx * c) * dt; a.vy += ((ty - a.y) * k - a.vy * c) * dt; a.x += a.vx * dt; a.y += a.vy * dt; a.sc += (sc - a.sc) * Math.min(1, dt * 11); a.press += (pr - a.press) * Math.min(1, dt * 13);
      a.rot = -a.s * .25 * (1 - a.press) + clamp(-a.vx * .25, -.4, .4);
      if (use && !S.hpDone && Math.hypot(a.x - tx, a.y - ty) < .05) { S.hpDone = 1; waves.push({ x: tx, y: ty, t: 0, a: 2.2 }); addP(3, tx, ty, .09, 0, 0, .55); for (let i = 0; i < 5; i++) { const q = i / 5 * 6.283; addP(4, tx + Math.cos(q) * .11, ty + Math.sin(q) * .11, .013 + Math.random() * .010, Math.cos(q) * .28, Math.sin(q) * .28 + .05, 1.0, Math.random()); } onEvent('fiveHit'); }
    }
    for (let k = 0; k < 2; k++) { const tgt = (k ? -1 : 1) * (.18 + S.sleep * .18) + Math.sin(S.t * 1.1 + k) * .03; S.earV[k] += ((tgt - S.ear[k]) * 130 - S.earV[k] * 9 + (k ? -1 : 1) * S.jig * Math.sin(S.t * 40) * 18) * dt; S.ear[k] += S.earV[k] * dt; }
    // 아기들
    for (const b of babies) {
      if (b.i >= S.beans) { b.sink = Math.min(1, b.sink + dt * 5); b.st = 'dive'; b.t = .1; continue; }
      b.t -= dt; b.blink = Math.sin(S.t * .9 + b.i * 2.1) > .985 || S.sleep > .5 || b.st === 'fly' && 0 ? 0 : 1;
      if (b.st === 'sit') { b.sink += (0 - b.sink) * Math.min(1, dt * 9); b.vx += ((b.tx - b.x) * 22 + S.tilt[0] * 1.1) * dt; b.vy += ((b.ty - b.y) * 22 + S.tilt[1] * .6) * dt; b.vx *= Math.exp(-dt * 5); b.vy *= Math.exp(-dt * 5); b.x += b.vx * dt; b.y += b.vy * dt; b.vr += (-b.rot * 60 - b.vr * 7) * dt; b.rot += b.vr * dt; if (b.t < 0) { if (S.sleep > .5 || Math.random() < .35) b.t = 3; else { b.st = 'dive'; b.t = .7 + Math.random(); } } }
      else if (b.st === 'dive') { b.sink = Math.min(1, b.sink + dt * 5); if (b.t < 0) { const free = spots.filter(p => p[1] > -1.0 || H > 2).filter(p => faceY + p[1] > -H / 2 + .12 + S.drop && !babies.some(o => o !== b && o.i < S.beans && Math.hypot(o.tx - p[0], o.ty - faceY - p[1]) < .16)); const p = free[Math.random() * free.length | 0] || spots[b.i]; b.x = b.tx = p[0]; b.y = b.ty = faceY + p[1]; b.st = 'sit'; b.t = 5 + Math.random() * 9; b.vr = (Math.random() - .5) * 9; b.vy = .5; } }
      else { b.vy -= 2.9 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.rot += b.vr * dt; if (Math.abs(b.x) > .44) { b.vx *= -.8; b.x = Math.sign(b.x) * .44; } if (b.vy < 0 && b.y < b.land) { b.st = 'sit'; b.t = 4 + Math.random() * 6; b.tx = clamp(b.x, -.36, .36); b.ty = b.land; while (Math.abs(b.tx) > .01 && sdf(b.tx, b.ty) > -.045) b.tx *= .92; b.rot = ((b.rot + Math.PI) % 6.283 + 6.283) % 6.283 - Math.PI; b.vr = 0; waves.push({ x: b.x, y: b.y, t: 0, a: .8 }); } }
    }
    for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; p.t += dt; if (p.t > p.life) { P.splice(i, 1); continue; } p.vy += p.g * dt; p.vx *= Math.exp(-dt * .8); p.x += (p.vx + Math.sin(p.t * 4 + p.ph) * .03) * dt; p.y += p.vy * dt; if (p.k === 3) p.r += dt * .32; if (p.k === 2) p.rot += dt; }
  }

  let W = 1, HH = 1; const V = [2, 2];
  function resize(w, h) { W = canvas.width = w; HH = canvas.height = h; const n = Math.max(h / w, 1.45), ww = n * w / h; if (Math.abs(n - H) > .004 || WW > 1.02 !== ww > 1.02 || !parts.body) { H = n; WW = ww; build(); } WW = ww; V[0] = 2 / WW; V[1] = 2 / H; }
  function drawPart(n, part, x, extra) { const p = parts[n]; gl.uniform1i(pLock.u.uPart, part); gl.uniform4f(pLock.u.uX, ...(x || [0, 0, 1, 0])); extra && extra(); gl.bindVertexArray(p.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, SEG * 2 + 2, p.n); }
  function face(kind, x, y, w, h, r, o = {}) { const u = pFace.u; gl.useProgram(pFace.p); gl.uniform2fv(u.uView, V); gl.uniform1f(u.uDrop, S.drop); gl.uniform4f(u.uBox, x, y, w, h); gl.uniform1f(u.uR, r); gl.uniform1i(u.uKind, kind); gl.uniform1f(u.uS, o.s || 1); gl.uniform1f(u.uOpen, o.open ?? 1); gl.uniform1f(u.uArc, o.arc ?? 1); gl.uniform1f(u.uMouth, o.mouth || 0); gl.uniform1f(u.uBub, o.bub || 0); gl.uniform1f(u.uPress, o.press || 0); gl.uniform1f(u.uWink, o.wink || 0); gl.uniform1f(u.uAmber, S.f.amber || 0); gl.uniform2fv(u.uInk, S.f.ink); gl.uniform2fv(u.uGaze, o.gaze || [0, 0]); gl.uniform3fv(u.uLit, S.lit); gl.uniform3fv(u.uPad, S.f.pad); gl.bindVertexArray(quadV); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
  function render() {
    const D = S.day, f = S.f; S.lit = D.key.map((v, i) => Math.min(1.1, v * .75 + D.amb[i] * .42));
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, HH); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    if (PH.tex) { const u = pPhoto.u, f = photoFit(); gl.useProgram(pPhoto.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, PH.tex); gl.uniform1i(u.uTex, 0); gl.uniform2fv(u.uView, V); gl.uniform4f(u.uBox, 0, 0, WW / 2, H / 2); gl.uniform1f(u.uR, 0); gl.uniform4fv(u.uMap, f.map); gl.uniform1f(u.uLod, Math.max(0, Math.log2(Math.max(PH.iw, PH.ih) / 40))); gl.uniform3fv(u.uTint, [.28, .24, .10].map(v => 1 - v * D.star)); gl.uniform2fv(u.uTilt, S.tilt); gl.bindVertexArray(quadV); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    else { const u = pSky.u; gl.useProgram(pSky.p); gl.uniform2fv(u.uView, V); gl.uniform4f(u.uBox, 0, 0, WW / 2, H / 2); gl.uniform1f(u.uR, 0); gl.uniform3fv(u.uTop, D.top); gl.uniform3fv(u.uBot, D.bot); gl.uniform3fv(u.uKey, D.key); gl.uniform1f(u.uT, S.t + 40); gl.uniform1f(u.uStar, D.star); gl.uniform1f(u.uSun, D.sun); gl.uniform1f(u.uH, H); gl.uniform2fv(u.uTilt, S.tilt); gl.bindVertexArray(quadV); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, fieldTex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, GW, GH, gl.RGBA, gl.FLOAT, fData);
    const lock = () => { const u = pLock.u; gl.useProgram(pLock.p); gl.uniform2fv(u.uView, V); gl.uniform1f(u.uLen, HAIR[S.hair][0]); gl.uniform1f(u.uCurl, HAIR[S.hair][1]); gl.uniform3fv(u.uMarkT, S.f.mT); gl.uniform3fv(u.uMarkR, S.f.mR); gl.uniform2fv(u.uMarkG, S.f.mG); gl.uniform1f(u.uDrop, S.drop); gl.uniform1f(u.uT, S.t); gl.uniform1i(u.uField, 0); gl.uniform2fv(u.uFMin, FMIN); gl.uniform2fv(u.uFSize, FSIZE); gl.uniform4f(u.uDrag, drag.x, drag.y, drag.dx, drag.dy); gl.uniform3fv(u.uKey, D.key); gl.uniform3fv(u.uAmb, D.amb); gl.uniform3fv(u.uRim, D.rim); const l = [-.42 + S.tilt[0] * .5, .62 + S.tilt[1] * .3, .66], n = Math.hypot(...l); gl.uniform3fv(u.uL, l.map(v => v / n)); gl.uniform1f(u.uBreath, S.breath); gl.uniform4f(u.uChg, CH.glow, CH.fill, S.drop - H / 2, CH.since); gl.uniform3fv(u.uGlowC, S.f.glow); gl.uniform1f(u.uJig, S.jig + (S.happy > .75 ? .10 : 0)); gl.uniform1f(u.uBlush, (.50 + .45 * clamp(S.happy)) * (S.f.noir ? .72 : 1)); gl.uniform2fv(u.uTilt, S.tilt); gl.uniform2f(u.uBC, 0, faceY - .62); const A = []; arms.forEach(a => A.push(a.s * .405, faceY - .275, a.x, a.y)); gl.uniform4fv(u.uArm, A); const B = []; babies.forEach(b => B.push(b.x, b.y, b.st === 'fly' ? .01 : b.sc * (1 - b.sink))); gl.uniform3fv(u.uBaby, B); };
    const furC = (a, b, p = 1) => { const own = a === f.tip && f.noir; if (own) p *= .035; gl.uniform1f(pLock.u.uGloss, own ? 1 : 0); gl.uniform3fv(pLock.u.uTip, a); gl.uniform3fv(pLock.u.uRoot, b); gl.uniform1f(pLock.u.uPat, p); gl.uniform1i(pLock.u.uMark, a === f.tip ? f.mark : 0); };
    lock(); furC(f.tip, f.root);
    const hx = S.tilt[0] * .010, hy = S.tilt[1] * .010;
    const side = i => () => gl.uniform1i(pLock.u.uArmI, i); drawPart('earL', 1, [-.262 + hx * .5, headTop - .105 + hy * .5, 1.12, S.ear[0] + .16], side(0)); drawPart('earR', 1, [.262 + hx * .5, headTop - .105 + hy * .5, 1.12, S.ear[1] - .16], side(1));
    drawPart('body', 0);
    const fd = Math.exp(-((drag.x) ** 2 + (drag.y - faceY) ** 2) * 17); face(0, S.tilt[0] * .017 + Math.sin(S.t * 34 + faceY * 9) * S.jig * .006 + drag.dx * fd, faceY + S.tilt[1] * .015 + S.breath * .003 + drag.dy * fd, .30, .20, 0, { open: S.open, arc: S.arc, mouth: S.mouth, bub: S.bub, gaze: S.gaze });
    const drawArms = front => { // 든 팔은 손이 위, 내린 팔은 소매가 위. 두 손이 모이면 팔을 먼저 다 그려야 한쪽 손이 묻히지 않는다
      const L = [...arms.entries()].filter(([, a]) => (a.press > .3 || a.sc > 1.2) === front), up = a => front || a.y > faceY - .27; if (!L.length) return; lock(); furC(f.tip, f.root, 0);
      const arm = i => drawPart(up(arms[i]) ? 'armUp' : 'arm', 2, null, side(i)), paw = (i, a) => drawPart('paw', 3, [a.x, a.y, a.sc, a.rot], side(i));
      for (const [i, a] of L) if (up(a)) arm(i);
      for (const [i, a] of L) { if (!up(a)) { paw(i, a); arm(i); } }
      for (const [i, a] of L) { if (up(a)) { lock(); furC(f.tip, f.root, 0); paw(i, a); } if (a.press > .03) face(2, a.x, a.y - .004, .12 * a.sc, .12 * a.sc, a.rot, { press: a.press, s: a.sc * 1.12 }); } };
    // 크기를 고려한 발바닥 좌표
    drawArms(false);
    const swell = (x, y) => { const qy = y - faceY + .62, bel = Math.exp(-((x * 1.6) ** 2 + (qy * 1.3) ** 2) * 2.2), k = S.breath * bel * .022 / (Math.hypot(x, qy) + .10) + CH.glow * CH.fill * bel * .075; return [x + x * k, y + qy * k]; };
    const drawBaby = b => { const [wx_, wy_] = b.st === 'fly' ? [b.x, b.y] : swell(b.x, b.y), sc = b.sc * (1 - b.sink * .55), y = wy_ - b.sink * .045; if (b.sink < .97) { lock(); furC(BABY[b.i][0], BABY[b.i][1], 0); drawPart('baby', 4, [wx_, y, sc, b.rot]); face(1, wx_, y, .085, .085, b.rot, { open: b.st === 'fly' ? 1.25 : b.blink, gaze: [S.tilt[0] + S.gaze[0] * .4, S.tilt[1]] }); } const ns = b.sc * (1 - sstep(.55, 1, b.sink)); if (b.st !== 'fly' && ns > .02) { lock(); furC(f.tip, f.root); drawPart('nest', 5, [wx_, wy_ - .004, ns, 0]); } };
    babies.filter(b => b.st !== 'fly').sort((a, b) => b.y - a.y).forEach(drawBaby); drawArms(true); babies.filter(b => b.st === 'fly').forEach(drawBaby);
    if (P.length) { P.forEach((p, i) => { const a = Math.min(1, p.t * 7) * sstep(p.life, p.life * .6, p.t), e = p.k < 3 ? sstep(0, .22, p.t) : 1; partD.set([p.x, p.y, p.r * (p.k === 1 ? .7 + p.t * .3 : e), p.k === 1 ? Math.sin(p.t * 2) * .2 : p.rot, p.k, a, p.hue, 0], i * 8); }); gl.bindBuffer(gl.ARRAY_BUFFER, partB); gl.bufferSubData(gl.ARRAY_BUFFER, 0, partD, 0, P.length * 8); gl.useProgram(pPart.p); gl.uniform2fv(pPart.u.uView, V); gl.uniform1f(pPart.u.uDrop, S.drop); gl.bindVertexArray(partV); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, P.length); }
  }
  let worn = ''; function suit() { const k = [S.fur, S.mark, S.fur === 'mine' ? S.mine : ''].join(); if (k !== worn) { worn = k; S.f = dress(S.fur, S.mark, S.mine); } }
  // ───────── 입력: 화면 픽셀(0..1) → 월드
  const wx = (x, y) => [(x - .5) * WW, (.5 - y) * H + S.drop]; let last = null, lastT = 0;
  return {
    S, CH, BR, PH, dress, photo, photoMove, charge, F: () => F, shaders: { lock: [LOCK_VS, LOCK_FS], sky: [QUAD_VS, SKY_FS], photo: [QUAD_VS, PHOTO_FS], face: [QUAD_VS, FACE_FS], part: [PART_VS, PART_FS] }, resize, babies, arms, five, tap, sneeze, shake, set base(v) { base = v; }, get W() { return WW; }, get H() { return H; }, get headTop() { return headTop; }, get faceY() { return faceY; },
    sim(dt) { S.day = dayMix(SKY, S.hour); suit(); step(dt); },
    frame(dt) { S.day = dayMix(SKY, S.hour); suit(); let d = Math.min(dt, .05), n = d > .02 ? 2 : 1; for (let i = 0; i < n; i++) step(d / n); render(); },
    down(x, y) { last = wx(x, y); lastT = performance.now(); touch.on = 1; touch.x = last[0]; touch.y = last[1]; if (touch.amt < .05) { drag.x = last[0]; drag.y = last[1]; } wakeUp(); }, move(x, y) { const p = wx(x, y), now = performance.now(); if (last) { const sp = Math.hypot(p[0] - last[0], p[1] - last[1]) / Math.max((now - lastT) / 1000, .002); lastT = now; const n = Math.max(1, Math.ceil(Math.hypot(p[0] - last[0], p[1] - last[1]) / .022)), dx = (p[0] - last[0]) / n, dy = (p[1] - last[1]) / n; for (let i = 1; i <= n; i++) stroke(last[0] + dx * i, last[1] + dy * i, dx, dy, sp); } last = p; }, up() { last = null; touch.on = 0; },
    tapAt(x, y) { tap(...wx(x, y)); }, doubleAt(x, y) { five(...wx(x, y)); }, tilt(x, y) { S.tiltT = [x, y]; }, set(k, v) { S[k] = v; feel(); }
  };
}
