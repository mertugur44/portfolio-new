/** Bütün çizim tek bir tam ekran üçgenle yapılır; p, sol üstten piksel konumudur. */
export const VERT = `#version 300 es
void main(){ vec2 v = vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position = vec4(v*2.-1.,0.,1.); }`;

const HEAD = `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform float uTime;
out vec4 o;
vec2 P(){ return vec2(gl_FragCoord.x, uRes.y-gl_FragCoord.y); }
float sat(float x){ return clamp(x,0.,1.); }
float luma(vec3 c){ return dot(c, vec3(.299,.587,.114)); }
`;

/** Resim düzlemi. Derinlik haritası sayesinde yakın nesneler uzaktakilerden hızlı büyür. */
const PLANE = `
uniform sampler2D uTex, uDepth, uDabs;
uniform vec4 uRect;      // dokunun, resmin tamamı içindeki yeri
uniform vec2 uFocus, uAnchor, uSize, uShift, uTexPx;
uniform float uDolly, uD0;
vec2 fold(vec2 u){ u = abs(u); return mix(u, 2.-u, step(1., u)); }
vec2 flatUv(vec2 p){ return uFocus + (p-uAnchor)/uSize; }
vec2 deepUv(vec2 f){
  vec2 u = f;
  for(int i=0;i<4;i++){
    float d = texture(uDepth, u).r - uD0;
    u = uFocus + (f-uFocus-uShift*d)/(1.+uDolly*d);
  }
  return u;
}
vec4 img(vec2 u){ return texture(uTex, (u-uRect.xy)/uRect.zw); }
// Resim kendi pikselinden fazla büyüyünce bulanıklık yerine fırça dokusu görünür.
vec3 bristle(vec3 c, vec2 u){
  float mag = uSize.y/uTexPx.y;
  float k = smoothstep(.9, 2.6, mag);
  if(k<=0.) return c;
  vec2 q = u*vec2(16./9.,1.);
  float a = texture(uDabs, q*5.3).r, b = texture(uDabs, q.yx*11.7+.37).r;
  float g = (a-.45)*.6+(b-.45)*.5;
  return c*(1.+g*.34*k) + g*.012*k;
}
`;

export const EARTH = HEAD + PLANE + `
uniform vec2 uSkyFocus, uSkySize;
uniform vec4 uClip;     // çerçevenin içi, piksel
uniform float uFrame;   // çerçeve gölgesinin gücü
uniform float uHaze, uAlpha;
void main(){
  vec2 p = P();
  vec2 e = max(uClip.xy-p, p-uClip.zw);
  float inside = 1.-smoothstep(-1., .5, max(e.x,e.y));
  if(inside<=0.) discard;
  vec2 g = flatUv(p);
  vec2 s = fold(uSkyFocus + (p-uAnchor)/uSkySize);
  s = clamp(s, vec2(.012), vec2(.988));
  vec3 sky = img(s).rgb;
  vec2 q = (g-vec2(.5002,.5007))/vec2(.2122,.3737);
  float r = length(q);
  float w = 1.-smoothstep(1.0, 1.17, r);
  vec3 c = sky;
  if(w>0.) c = mix(sky, bristle(img(clamp(g,.02,.98)).rgb, g), w);
  // atmosfer: güneş tarafında ince altın ışık
  float limb = exp(-abs(r-1.01)*22.)*sat(dot(normalize(q+1e-4), normalize(vec2(.85,-.5)))+.15);
  c += vec3(1.,.72,.36)*limb*.16;
  // çerçevenin tabloya düşen iç gölgesi
  vec2 dn = min(p-uClip.xy, uClip.zw-p);
  float sh = sat(min(dn.x, dn.y*.7)/(uClip.w-uClip.y)*16.);
  c *= mix(1., mix(.25,1.,smoothstep(0.,1.,sh)), uFrame);
  c = mix(c, vec3(.78,.76,.70), uHaze*(.55+.45*luma(c)));
  o = vec4(c,1.)*inside*uAlpha;
}`;

/** Karanlık duvar ve altın çerçeve. */
export const FRAME = HEAD + `
uniform sampler2D uTex, uDabs;
uniform vec2 uCenter, uSize;  // yatay çerçevenin ölçüsü
uniform float uTurn, uSweep, uGlow;
void main(){
  vec2 p = P()-uCenter;
  vec2 f = uTurn>.5 ? vec2(p.y,-p.x) : p;
  vec2 u = f/uSize+.5;
  float asp = uRes.x/uRes.y;
  // duvar: tablo lambasının sıcak halesi
  vec2 w = p/uSize.y;
  float pool = exp(-dot(w*vec2(.62,.8)-vec2(0.,-.18), w*vec2(.62,.8)-vec2(0.,-.18))*1.5);
  float tx = texture(uDabs, p/uSize.y*.9+.2).r;
  vec3 wall = vec3(.020,.017,.016) + vec3(.185,.128,.076)*pool*(.62+.5*tx);
  // çerçevenin duvara düşen gölgesi
  vec2 b = abs(p-vec2(0.,uSize.y*.035)) - (uTurn>.5?uSize.yx:uSize)*.485;
  float sd = length(max(b,0.))+min(max(b.x,b.y),0.);
  wall *= 1.-.82*exp(-max(sd,0.)/uSize.y*17.);
  vec4 t = texture(uTex, u);
  vec2 lim = step(vec2(0.),u)*step(u,vec2(1.));
  t *= lim.x*lim.y;
  vec3 gold = t.rgb;
  float L = luma(gold);
  // kaydırdıkça altının üzerinden geçen ışık
  float band = (p.x*.86-p.y*.5)/uSize.x;
  float sweep = exp(-pow((band-uSweep)*4.2,2.));
  gold *= .60+.30*exp(-dot(w-vec2(.0,-.55),w-vec2(.0,-.55))*.55)+sweep*.62;
  gold += vec3(1.,.80,.46)*pow(L,3.)*sweep*1.15;
  vec3 c = wall*(1.-t.a)+gold;
  vec2 q = abs(u-vec2(.5,.4995));
  float hole = step(q.x,.3745)*step(q.y,.285)*(1.-t.a);
  o = vec4(c*uGlow,1.)*(1.-hole);
  o.a = 1.-hole;
}`;

export const NEWTON = HEAD + PLANE + `
uniform sampler2D uHead;
uniform vec4 uHeadRect;
uniform float uIdea, uDim;
void main(){
  vec2 u = deepUv(flatUv(P()));
  vec3 c = img(u).rgb;
  vec2 h = (u-uHeadRect.xy)/uHeadRect.zw;
  if(uIdea>0. && h.x>0. && h.y>0. && h.x<1. && h.y<1.){
    vec4 t = texture(uHead,h);
    c = mix(c, t.rgb/max(t.a,.001), t.a*uIdea);
  }
  c = bristle(c,u);
  c *= 1.06;
  o = vec4(c*(1.-uDim),1.);
}`;

/** Boyanmış bulut kümeleri ve ekranı bir anlığına dolduran bulut duvarı. */
export const CLOUD = HEAD + `
uniform sampler2D uTex;
uniform vec2 uCenter, uSize;
uniform float uFlip, uAlpha, uNight;
vec3 tone(vec3 c, float n){
  float l = luma(c);
  vec3 dusk = mix(vec3(.050,.066,.112), vec3(.50,.47,.45), smoothstep(.1,1.,l));
  dusk += vec3(.20,.12,.03)*smoothstep(.72,1.,l);
  c = mix(c, vec3(l)*vec3(.96,.99,1.10), .42*(1.-smoothstep(.25,.75,l)));
  return mix(c, dusk, n);
}
void main(){
  vec2 u = (P()-uCenter)/uSize+.5;
  if(u.x<0.||u.y<0.||u.x>1.||u.y>1.) discard;
  u.x = mix(u.x,1.-u.x,uFlip);
  vec4 t = texture(uTex,u);
  if(t.a<.004) discard;
  o = vec4(tone(t.rgb/t.a,uNight),1.)*t.a*uAlpha;
}`;

export const WALL = HEAD + `
uniform sampler2D uTex;
uniform vec2 uSize;
uniform float uCover, uNight, uSpin;
vec3 tone(vec3 c, float n){
  float l = luma(c);
  vec3 dusk = mix(vec3(.050,.066,.112), vec3(.50,.47,.45), smoothstep(.1,1.,l));
  dusk += vec3(.20,.12,.03)*smoothstep(.72,1.,l);
  c = mix(c, vec3(l)*vec3(.96,.99,1.10), .42*(1.-smoothstep(.25,.75,l)));
  return mix(c, dusk, n);
}
void main(){
  vec2 p = P()-uRes*.5;
  vec2 u = p/uSize+.5+vec2(uSpin,0.);
  u = abs(u); u = mix(u,2.-u,step(1.,u));
  vec4 t = texture(uTex,u);
  float rad = length(p/uRes.y)*.62;
  float v = t.a*.75+rad;
  float th = mix(1.55,-.25,uCover);
  float a = smoothstep(th, th+.22, v);
  if(a<=0.) discard;
  vec3 c = tone(t.rgb, uNight);
  // incelen kenar ışığı geçirir
  c += vec3(.16,.13,.09)*(1.-a)*(1.-uNight*.6);
  o = vec4(c,1.)*a;
}`;

/** Elma. Parlak noktasında atölye belirir ve büyüyerek ekranı alır. */
export const APPLE = HEAD + PLANE + `
uniform sampler2D uApple, uStrokes;
uniform vec2 uCenter;
uniform float uPx, uRot, uLight, uWin, uWinR, uBulge, uOpen;
const vec2 HI = vec2(.6839,.3844);
void main(){
  vec2 p = P();
  float cs = cos(uRot), sn = sin(uRot);
  vec2 a = mat2(cs,-sn,sn,cs)*(p-uCenter)/uPx + .5;
  vec4 t = vec4(0.);
  if(a.x>0.&&a.y>0.&&a.x<1.&&a.y<1.) t = texture(uApple,a);
  vec3 skin = t.rgb;
  float L = luma(skin);
  skin *= mix(vec3(.50,.40,.40), vec3(1.), uLight);
  float mag = uPx/float(textureSize(uApple,0).x);
  float det = texture(uDabs, a*4.1).r*.6+texture(uDabs, a.yx*9.7+.3).r*.4;
  skin *= 1.+(det-.45)*.42*smoothstep(1.,2.6,mag);
  vec4 c = vec4(skin, t.a);
  if(uWin>0.){
    vec2 q = p-uAnchor;
    float r = length(q*mix(vec2(.80,1.18),vec2(.9,1.),uOpen))/uWinR;
    // parlaklığın boyalı şekli maskeyi yönlendirir, daire gibi durmaz
    float gloss = smoothstep(.34,.72,L)*(1.-uOpen);
    float e = r + (det-.45)*.22 - gloss*.22;
    float m = (1.-smoothstep(.62, 1.08, e))*uWin;
    float rr = length(q)/uWinR;
    vec2 f = uFocus + q*(1.+uBulge*rr*rr)/uSize;
    vec2 u = deepUv(f);
    float off = max(max(-u.x,u.x-1.),max(-u.y,u.y-1.));
    // odanın resim dışında kalan kenarları karanlığa karışır
    vec3 w = bristle(img(fold(u)).rgb,u)*exp(-max(off,0.)*13.);
    vec2 ed = min(u,1.-u);
    w *= mix(1., smoothstep(-.02,.10,min(ed.x,ed.y)), (1.-smoothstep(.9,1.,uOpen))*.8);
    w *= mix(smoothstep(.004,.035,min(ed.x,ed.y)), 1., smoothstep(.985,1.,uOpen));
    // yansıma: önce kabuğun üstüne düşen parlak bir ışık, içeri girdikçe odanın kendisi
    float in1 = smoothstep(.0,.8,uOpen);
    vec3 refl = pow(w, vec3(.70))*vec3(1.30,.98,.90);
    vec3 sheen = 1.-(1.-c.rgb*mix(.75,.30+.25*gloss,m))*(1.-refl);      // ekran karışımı: kenarda kabuk görünür
    c.rgb = mix(c.rgb, mix(sheen, w, in1), m);
    c.a = max(c.a, m);
    // reflenin çevresinde kabuğun parlak halkası
    float ring = exp(-pow((e-1.)*3.2,2.))*uWin*(1.-smoothstep(.2,.95,uOpen))*c.a;
    c.rgb += vec3(.50,.27,.24)*ring*.38*(.6+.8*det);
  }
  o = c;
}`;

/** Elmanın önünde kalan yapraklar. */
export const SPRITE = HEAD + `
uniform sampler2D uTex;
uniform vec2 uCenter, uSize;
uniform float uGain;
void main(){
  vec2 u = (P()-uCenter)/uSize+.5;
  if(u.x<0.||u.y<0.||u.x>1.||u.y>1.) discard;
  vec4 t = texture(uTex,u);
  o = vec4(t.rgb*uGain,t.a);
}`;

export const WORKSHOP = HEAD + PLANE + `
uniform sampler2D uStrokes;
uniform vec2 uA, uB;         // huzmenin iki ucu, piksel
uniform float uW0, uW1;      // uçlardaki yarı genişlik
uniform float uBeam, uDim;
void main(){
  vec2 p = P();
  vec2 u = deepUv(flatUv(p));
  float off = max(max(-u.x,u.x-1.),max(-u.y,u.y-1.));
  vec3 c = bristle(img(fold(u)).rgb,u)*exp(-max(off,0.)*5.)*(1.-uDim);
  vec2 ab = uB-uA; float len = length(ab); vec2 d = ab/len;
  vec2 q = p-uA;
  float s = dot(q,d)/len;
  float y = (q.x*d.y-q.y*d.x);
  float w = mix(uW0,uW1,sat(s));
  float k = y/w;
  if(s>-.02 && s<1.06 && abs(k)<5.){
    float ends = smoothstep(-.015,.02,s)*(1.-smoothstep(.97,1.05,s));
    float a = texture(uStrokes, vec2(k*.055+.31, s*.9-uTime*.020)).r;
    float b = texture(uStrokes, vec2(k*.13+.77, s*1.7-uTime*.034)).r;
    float body = exp(-k*k*1.3);
    float halo = exp(-abs(k)*1.15);
    float breathe = .9+.1*sin(uTime*.7)+.05*sin(uTime*1.9+s*5.);
    vec3 L = vec3(.80,.89,1.)*body*(a*a*.55+b*b*.35)*breathe + vec3(.30,.40,.56)*halo*(.12+.10*a);
    c += L*ends*uBeam*(1.-c*.55);
  }
  // prizmanın içinde toplanan ışık
  vec2 g = (p-uB)/uW1;
  c += vec3(.75,.86,1.)*exp(-dot(g*vec2(.33,.62),g*vec2(.33,.62)))*uBeam*(.22+.05*sin(uTime*1.3));
  o = vec4(c,1.);
}`;

/**
 * Prizmanın içi: üçgen kesitli cam tünel. Işık yüzeylerde fırça izi gibi uzar.
 * uSplit arttıkça yedi rengin her biri kendi yönüne kayar; sıfırken toplamları beyazdır.
 */
export const LIGHT = HEAD + `
uniform sampler2D uStrokes, uDabs;
uniform vec2 uVp, uDir;
uniform vec2 uQuad[4];       // prizmanın ekrandaki köşeleri
uniform float uEnter;        // prizmadan taşma, vh; <0 iken içeride
uniform float uExit;         // uçtaki açıklığın iç yarıçapı
uniform float uTravel, uSplit, uTurn, uPower, uCore;
uniform vec3 uSpec[7];
float sdQuad(vec2 p){
  float d = -1e9;
  for(int i=0;i<4;i++){
    vec2 a = uQuad[i], b = uQuad[(i+1)&3], e = normalize(b-a);
    d = max(d, dot(p-a, vec2(e.y,-e.x)));
  }
  return d;
}
vec3 tri(vec2 q){           // m, yüz boyunca konum, yüz no
  vec3 r = vec3(-1e9,0.,0.);
  for(int i=0;i<3;i++){
    float a = uTurn+float(i)*2.0943951;
    vec2 n = vec2(cos(a),sin(a));
    float m = dot(q,n);
    if(m>r.x) r = vec3(m, dot(q,vec2(-n.y,n.x))/max(m,1e-4), float(i));
  }
  return r;
}
void main(){
  vec2 p = P();
  vec2 q = (p-uVp)/uRes.y;
  float dab = texture(uDabs, p/uRes.y*1.3).r;
  float alpha = 1., rimL = 0., solid = 1.;
  if(uEnter<3.){
    float sd = sdQuad(p)/uRes.y;
    float ra = atan(q.y,q.x)*.15915;
    float rays = texture(uStrokes, vec2(ra*2., .2+uTravel*.4)).r*.6 + texture(uStrokes, vec2(ra*5.+.3, .7)).r*.4;
    float en = max(uEnter,0.);
    float soft = .035+1.05*en;
    sd -= (rays-.42)*en*1.0;
    alpha *= 1.-smoothstep(uEnter-soft, uEnter+.002+soft*.55, sd);
    alpha *= alpha;
    // önce sahnenin üstüne düşen saf ışık, sonra içine girilen ortam
    solid = smoothstep(.02,.55,uEnter);
    alpha *= smoothstep(-.09,.03,uEnter);
    // camın içinden geçerken kenar parlar
    rimL = exp(-abs(sd)*70.)*smoothstep(-.09,-.02,uEnter)*(1.-smoothstep(0.,.10,uEnter));
  }
  vec3 t0 = tri(q);
  float hole = 0.;
  if(uExit>0.){
    float edge = t0.x + (texture(uStrokes, vec2(t0.y*.09+t0.z*.33, .5)).r-.5)*.42*uExit;
    hole = 1.-smoothstep(uExit*.42, uExit*1.30, edge);
    hole *= hole;
  }
  if(alpha<=0.) discard;
  vec3 sum = vec3(0.);
  for(int i=0;i<7;i++){
    vec2 qi = q - uDir*(float(i)-3.)/3.*uSplit;
    vec3 t = tri(qi);
    float m = max(t.x,.004);
    float a = texture(uStrokes, vec2(t.y*.118+t.z*.37, .16/m+uTravel)).r;
    float b = texture(uStrokes, vec2(t.y*.36+t.z*.21+.13, .30/m+uTravel*1.7)).r;
    float r = length(qi);
    float ray = pow(a,1.7)*.72+pow(b,3.)*mix(.48,.16,sat(uSplit*3.));
    ray *= mix(.36,1.,exp(-r*1.25));
    float core = exp(-r*mix(8.5,5.,sat(uSplit*2.)))*1.15*uCore;
    sum += uSpec[i]*(ray+core);
  }
  // camın kendisi: soğuk, koyu yüzeyler ve kenar çizgileri
  float g = texture(uStrokes, vec2(t0.y*.07+t0.z*.41+.5, .10/max(t0.x,.01)+uTravel*.6)).r;
  float face = t0.z<.5?1.:(t0.z<1.5?.62:.38);
  vec3 glass = mix(vec3(.030,.042,.062), vec3(.17,.225,.29), g*face);
  float crease = smoothstep(1.60,1.72,abs(t0.y));
  vec3 c = glass*(.75+.25*uPower) + sum*uPower + sum*crease*.5;
  // parlak yerler krem beyaza yaklaşır, yanıp düz beyaza dönmez
  c += vec3(.55,.68,.82)*rimL*.9;
  c = 1.-exp(-c*1.28);
  // ayrılma ilerledikçe renkler doygunlaşır
  float grey = luma(c);
  c = max(mix(vec3(grey), c, 1.+uSplit*2.6), 0.);
  c = mix(c, c*c*(3.-2.*c), .55);
  c *= .93+.14*dab;
  // açıklığın kenarında ışık taşması
  float spill = uExit>0. ? exp(-abs(t0.x-uExit)/(.05+uExit*.35))*.55 : 0.;
  c += sum*spill*.35;
  float A = alpha*(1.-hole);
  c *= mix(.62+.5*smoothstep(.25,.9,luma(c)), 1., solid);
  vec3 veil = sum*hole*(1.-hole*.72)*alpha*.62*uPower;
  o = vec4(c*A+veil, A*mix(.12+.75*luma(c),1.,solid));
}`;

export const ROOM = HEAD + PLANE + `
#define MAXB 7
uniform sampler2D uStrokes;
uniform vec4 uCanvas;             // tuval yüzeyi, resim koordinatı
uniform float uAmb, uTall;
uniform int uCount;
uniform vec3 uLightC[MAXB], uPigA[MAXB], uPigB[MAXB];
uniform vec4 uSlot[MAXB];
uniform vec2 uTerr[MAXB];
uniform float uHit[MAXB], uPaint[MAXB];
void main(){
  vec2 f = flatUv(P());
  float dark = 1.;
  if(uTall>.5){
    // dikey ekranda oda yukarı ve aşağı doğru karanlığa uzar
    float over = max(-f.y, (f.y-1.)*1.7+.05);
    if(f.y<.075) f.y = .075-.06*(1.-exp((f.y-.075)/.06));
    if(f.y>.93) f.y = .93+.055*(1.-exp((.93-f.y)/.055));
    dark = mix(1., .035, smoothstep(-.12,.20,over));
  }
  vec2 u = deepUv(f);
  float off = max(max(-u.x,u.x-1.),max(-u.y,u.y-1.));
  vec3 c = img(fold(u)).rgb*exp(-max(off,0.)*3.);
  float base = luma(c);
  c = bristle(c,u);
  // ışık vurmadan önce oda loş ve serin
  c = mix(c*vec3(.50,.55,.66), c, uAmb)*dark;
  vec2 k = (u-uCanvas.xy)/(uCanvas.zw-uCanvas.xy);
  float on = step(0.,k.x)*step(k.x,1.)*step(0.,k.y)*step(k.y,1.)*smoothstep(.44,.60,base);
  const float ASP = 2.03;
  vec2 kk = vec2(k.x*ASP,k.y);
  float n1 = texture(uDabs, kk*.62+.11).r;
  float n2 = texture(uDabs, kk.yx*1.7+.43).r;
  float n3 = texture(uStrokes, vec2(kk.y*.9+kk.x*.16, kk.x*.33)).r;
  float rough = n1*.5+n2*.2+n3*.3;
  vec2 cd = max(abs(u-(uCanvas.xy+uCanvas.zw)*.5)-(uCanvas.zw-uCanvas.xy)*.5,0.)*vec2(16./9.,1.);
  float away = length(cd);
  for(int i=0;i<MAXB;i++){
    if(i>=uCount) break;
    vec4 s = uSlot[i];
    vec2 ctr = (s.xy+s.zw)*.5, hf = (s.zw-s.xy)*.5;
    vec2 dv = max(abs(k-ctr)-hf,0.)*vec2(ASP,1.);
    float d = length(dv);
    // huzmenin tuvaldeki aydınlığı
    float spot = exp(-d*d*26.)*uHit[i]*smoothstep(.05,.75,.55+(rough-.5)*1.6-d*1.2+.2);
    if(on>0.){
      float go = smoothstep(0.,.05,uPaint[i]);
      float front = uPaint[i]*1.72 - .46 - length((k-ctr)*vec2(ASP,1.)) - (rough-.5)*mix(1.45,.62,smoothstep(0.,.42,uPaint[i])) + .22*go;
      vec2 b2 = min(k,1.-k)*vec2(ASP,1.);
      float bord = min(b2.x,b2.y)+(n1-.5)*.075+(n3-.5)*.05;
      vec2 tr = uTerr[i];
      float side = min(tr.x<=0.?1.:(k.x-tr.x)*ASP, tr.y>=1.?1.:(tr.y-k.x)*ASP)+(rough-.5)*.05;
      float cov = smoothstep(0.,.035,front)*smoothstep(.018,.042,bord)*smoothstep(-.01,.01,side)*go;
      float relief = (n2-texture(uDabs,(kk.yx*1.7+.43)+vec2(.006,-.006)).r);
      float n4 = texture(uStrokes, vec2(kk.y*2.3+kk.x*.42+.31, kk.x*.8)).r;
      vec3 pig = mix(uPigA[i],uPigB[i], sat(n3*.62+n4*.42+(n1-.5)*.95-.12));
      pig *= .62+.50*base;
      pig += (relief*.24+(n4-.5)*.07)*vec3(1.,.72,.62);
      pig *= 1.-.16*(1.-smoothstep(.02,.12,front));      // ıslak kenar daha koyu
      c = mix(c, pig*mix(.72,1.,uHit[i]), cov*on);
      // ince, saydam ilk leke
      float stain = smoothstep(-.20,.02,front)*(1.-cov)*smoothstep(.0,.04,bord)*go;
      c = mix(c, c*mix(vec3(1.),uPigB[i]*1.25,.55), stain*on);
      c = mix(c, c*mix(vec3(1.),uLightC[i],.80)*1.12, spot*on*(1.-cov)*(.55+.5*n3));
      c += uLightC[i]*spot*on*cov*(.03+.09*n3*n3);
    }
    // odaya yansıyan renk
    c += uLightC[i]*base*exp(-away*5.5)*(1.-on)*(.20*uHit[i]+.34*uPaint[i]);
  }
  o = vec4(c,1.);
}`;

/**
 * Odadan geçen huzme: tepesi ekranın dışında, tabanı tuvalde duran bir piramit.
 * Her pikselde ışığın içinden geçilen kalınlık hesaplanır; yelpaze kendiliğinden genişler.
 */
export const BEAM = HEAD + `
uniform sampler2D uStrokes;
uniform vec2 uO;
uniform vec4 uTarget;    // tuvalde vurduğu dikdörtgen, piksel
uniform float uFront, uPow, uSeed;
uniform vec3 uColor;
void main(){
  vec2 p = P();
  vec2 d = p-uO;
  vec2 a = (uTarget.xy-uO)/d, b = (uTarget.zw-uO)/d;
  vec2 lo = min(a,b), hi = max(a,b);
  float n = max(lo.x,lo.y), f = min(hi.x,hi.y);
  if(f<n || f<1.) discard;
  float s0 = 1./f, s1 = min(min(1.,1./n), uFront);
  float th = s1-s0;
  if(th<=0.) discard;
  float ang = atan(d.y,d.x), dist = length(d)/uRes.y;
  float k1 = texture(uStrokes, vec2(ang*1.9+uSeed, dist*.22-uTime*.016)).r;
  float k2 = texture(uStrokes, vec2(ang*5.3+uSeed*2., dist*.34-uTime*.027)).r;
  float body = 1.-exp(-th*5.2);
  float tip = uFront>=1. ? 1. : smoothstep(0.,.34,uFront-s0);
  float fall = mix(1.35,.62,sat(s1));
  float v = body*(.30+.62*k1*k1+.34*k2*k2)*fall*tip*uPow;
  vec3 c = uColor*v + vec3(1.,.62,.50)*pow(v,2.6)*.32;
  o = vec4(c, v*.30);
}`;

export const VIGNETTE = HEAD + `
uniform float uK;
void main(){
  vec2 q = gl_FragCoord.xy/uRes-.5;
  float v = smoothstep(.30,.86,length(q*vec2(1.,.92)));
  o = vec4(0.,0.,0.,v*uK);
}`;

export const COPY = HEAD + `
uniform sampler2D uTex; uniform float uAlpha;
void main(){ o = vec4(texture(uTex, gl_FragCoord.xy/uRes).rgb,1.)*uAlpha; }`;

export const DUST_VERT = `#version 300 es
layout(location=0) in vec4 aP;   // x, y, boy, parlaklık
layout(location=1) in vec3 aC;
uniform vec2 uRes;
out vec4 vC;
void main(){
  gl_Position = vec4(aP.x/uRes.x*2.-1., 1.-aP.y/uRes.y*2., 0., 1.);
  gl_PointSize = aP.z;
  vC = vec4(aC, aP.w);
}`;
export const DUST_FRAG = `#version 300 es
precision mediump float;
in vec4 vC; out vec4 o;
void main(){
  vec2 q = gl_PointCoord*2.-1.;
  float a = exp(-dot(q,q)*3.2)-.04;
  if(a<=0.) discard;
  o = vec4(vC.rgb*a*vC.a, 0.);
}`;
