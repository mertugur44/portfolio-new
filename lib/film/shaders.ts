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
// Resmin bittiği yerde boya, gittikçe yumuşayıp kararan fırça lekesi olarak sürer.
vec3 beyond(vec2 u, float fade){
  vec2 v = clamp(u, vec2(max(.012,uRect.x+.004),.012), vec2(min(.988,uRect.x+uRect.z-.004),.988));
  vec2 e = abs(u-v)*vec2(16./9.,1.);
  float over = length(e);
  if(over<=0.) return img(u).rgb;
  // kenar piksellerini çekiştirmek çizgi yapar; geniş bir lekenin rengi fırçayla sürülür
  vec2 q = u*vec2(16./9.,1.);
  float a = texture(uDabs, q*1.7).r-.45, b = texture(uDabs, q.yx*3.9+.3).r-.45;
  vec2 pull = v+vec2(a*.05,0.)+sign(v-u)*vec2(0.,.03+abs(b)*.05)*step(1e-5,abs(v-u));
  vec3 wide = textureLod(uTex, (clamp(pull,vec2(uRect.x,0.),uRect.xy+uRect.zw)-uRect.xy)/uRect.zw, log2(uTexPx.y*.035)).rgb;
  wide *= 1.+a*.55+b*.35;
  vec2 mir = v+(v-u)*.8;
  vec3 near = textureLod(uTex, (mir-uRect.xy)/uRect.zw, max(0.,log2(uTexPx.y/uSize.y))+over*30.).rgb;
  vec3 c = mix(near, wide, smoothstep(0.,.05,over+(a+b)*.02));
  return c*exp(-over*fade);
}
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
  // resmin yıpranmış kenarı görünmesin diye biraz içeriden katlanır
  vec2 s = .035+.93*fold((uSkyFocus + (p-uAnchor)/uSkySize - .035)/.93);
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

/** Ekranı saran altın çerçeve: köşeler sabit kalır, kenarlar ekranın oranına göre uzar. */
export const FRAME = HEAD + `
uniform sampler2D uTex, uDabs;
uniform vec2 uHalf;        // çerçevenin yarı ölçüsü (piksel, büyütülmemiş)
uniform float uUnit;       // resim yüksekliğinin ekrandaki karşılığı
uniform float uZoom, uTurn, uSweep, uGlow;
const float A = 16./9., C = .2205;   // C: köşe süsünün boyu
float slice(float x, float size, float full){
  // x: 0..size (ekran), dönüş: 0..full (resim)
  if(x<C) return x;
  if(x>size-C) return full-(size-x);
  return C+(x-C)/(size-2.*C)*(full-2.*C);
}
void main(){
  vec2 p = (P()-uRes*.5)/uZoom;
  vec2 q = uTurn>.5 ? vec2(p.y,-p.x) : p;
  vec2 hf = uTurn>.5 ? uHalf.yx : uHalf;
  vec2 x = (q+hf)/uUnit, size = 2.*hf/uUnit;
  vec2 u = vec2(slice(x.x,size.x,A)/A, slice(x.y,size.y,1.));
  // dilimlerin ek yerinde türev sıçrar; katmanı elle seç
  float lod = max(0., log2(float(textureSize(uTex,0).y)/(uUnit*uZoom)));
  vec4 t = textureLod(uTex, clamp(u,.0006,.9994), lod);
  if(t.a<=0.) discard;
  vec3 gold = t.rgb;
  float L = luma(gold);
  vec2 w = p/uRes.y;
  float sweep = exp(-pow((w.x*.62-w.y*.42-uSweep)*3.4,2.));
  gold *= .74+.34*exp(-dot(w-vec2(-.1,-.5),w-vec2(-.1,-.5))*.9)+sweep*.5;
  gold += vec3(1.,.80,.46)*pow(L,3.)*sweep*1.0;
  o = vec4(gold*uGlow,t.a);
}`;

export const NEWTON = HEAD + PLANE + `
uniform sampler2D uIdeaTex;
uniform vec4 uIdeaRect;
uniform float uIdea, uDim, uTall;
void main(){
  vec2 u = deepUv(flatUv(P()));
  vec3 c = beyond(u, u.y<.5?1.5:9.);
  vec2 h = (u-uIdeaRect.xy)/uIdeaRect.zw;
  if(uIdea>0. && h.x>0. && h.y>0. && h.x<1. && h.y<1.){
    vec4 t = texture(uIdeaTex,h);
    c = mix(c, t.rgb/max(t.a,.001), t.a*uIdea);
  }
  c = bristle(c,u);
  c *= 1.12;
  // dikey ekranda toprak, resim bitmeden gölgeye girer
  c *= 1.-uTall*.9*smoothstep(.905,1.02,u.y);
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

/** Elma. Yaklaştıkça kabuk kararır, yalnız parlak noktası kalır. */
export const APPLE = HEAD + `
uniform sampler2D uApple, uDabs;
uniform vec2 uCenter;
uniform float uPx, uRot, uLight, uGloom, uAlpha;
void main(){
  vec2 p = P();
  float cs = cos(uRot), sn = sin(uRot);
  vec2 a = mat2(cs,-sn,sn,cs)*(p-uCenter)/uPx + .5;
  if(a.x<=0.||a.y<=0.||a.x>=1.||a.y>=1.) discard;
  vec4 t = texture(uApple,a);
  vec3 skin = t.rgb;
  skin *= mix(vec3(.72,.62,.62), vec3(1.), uLight);
  float mag = uPx/float(textureSize(uApple,0).x);
  float det = texture(uDabs, a*4.1).r*.6+texture(uDabs, a.yx*9.7+.3).r*.4;
  skin *= 1.+(det-.45)*.42*smoothstep(1.,2.6,mag);
  // göz parlaklığa alışır: ışığın çevresinden uzaklaştıkça kabuk önce kararır
  float r = length((a-vec2(.6839,.3844))*vec2(1.,1.15));
  float dark = 1.-uGloom*smoothstep(.02,.30,r+uGloom*.16);
  skin *= dark;
  o = vec4(skin,t.a)*uAlpha;
}`;


/**
 * Yelpaze gibi açılan tozlu huzme. q: kaynağa göre konum, d: yön, len: boy, w: baştaki ve sondaki yarı en.
 * x: ışık miktarı, y: yol boyunca konum (0..1), z: eksenden uzaklık (1 = huzmenin kenarı).
 */
const CONE = `
vec3 cone(sampler2D strokes, sampler2D dabs, vec2 q, vec2 d, float len, vec2 w, float front, float seed, float unit){
  float s = dot(q,d)/len;
  float y = q.x*d.y-q.y*d.x;
  float half_ = mix(w.x, w.y, max(s,0.));
  float k = y/half_;
  if(s<-.02 || s>front+.02 || abs(k)>1.7) return vec3(0.,s,k);
  float along = s*len/unit;
  float a = texture(strokes, vec2(k*.10+seed, along*.22-uTime*.010)).r;
  float b = texture(strokes, vec2(k*.23+seed*1.7+.4, along*.41-uTime*.017)).r;
  // havada yavaşça sürüklenen toz bulutu
  float g = textureLod(dabs, q/unit*.85-vec2(uTime*.011,-uTime*.004)+seed, 2.).r;
  float h = textureLod(dabs, q.yx/unit*1.9+vec2(uTime*.013,uTime*.006)+seed, 2.).r;
  float ak = abs(k)+(g-.45)*.22;
  float soft = 1.-smoothstep(.30,1.35,ak);
  float v = soft*(.30+.75*a*a+.40*b*b)*(.50+.75*g+.45*h);
  // uç düz kesilmez, tozun içinde dağılır
  float edge = front-(k*k*.035+(g-.45)*.05)*min(1.,front*3.);
  v *= 1.-smoothstep(edge-.09*min(1.,front*2.5)-.004, edge+.004, s);
  return vec3(v*smoothstep(-.008,.004,s), s, k);
}`;

/** Atölye: karanlık oda. Huzme nereye değerse orası aydınlanır, dışı karanlık kalır. */
export const WORKSHOP = HEAD + PLANE + CONE + `
uniform sampler2D uStrokes;
uniform vec2 uA, uB, uTip;   // delik, prizmanın sol yüzü, ışığın o anki ucu (piksel)
uniform vec2 uPrism, uWide;  // prizma; huzmenin baştaki ve sondaki yarı eni
uniform float uUnit, uFront, uAmb, uPrismOn, uFlash;
void main(){
  vec2 p = P();
  vec2 u = deepUv(flatUv(p));
  vec3 c = bristle(beyond(u,9.),u);
  float base = luma(c);
  vec2 ab = uB-uA; float len = length(ab); vec2 d = ab/len;
  vec2 q = p-uA;
  vec3 f = cone(uStrokes, uDabs, q, d, len, uWide, uFront, .31, uUnit);
  float s = f.y, on = smoothstep(0.,.05,uFront);
  float sc = clamp(s,0.,uFront);
  float wide = mix(uWide.x,uWide.y,sc);
  // huzmenin içi ve hemen çevresi
  float out_ = max(length(q-ab*sc)-wide*.72, 0.)/uUnit;
  float inside = exp(-out_*out_*420.);
  // aydınlanan toz ve eşyalar ışığı aşağıya, masaya döker
  float spill = exp(-out_*7.5)*(.30+.70*sc);
  float below = smoothstep(-.02,.10,(p.y-(uA.y+ab.y*sc))/uUnit);
  float reach = 1.-smoothstep(uFront-.02,uFront+.16,s);
  float lit = uAmb + on*(inside*mix(1.5,2.2,sc)*(1.-smoothstep(uFront-.07,uFront+.02,s)) + spill*(.42+.75*below)*reach);
  vec2 g = (p-uPrism)/uUnit;
  float r2 = dot(g,g);
  float pr = uPrismOn*exp(-r2*60.);
  lit += pr*1.3 + uFlash*(1.2*exp(-r2*14.)+.35*exp(-r2*2.));
  c *= lit*mix(vec3(.80,.90,1.12), vec3(1.07,1.01,.92), sat(lit*.8));
  // karanlık sıva da ışığı tutar: huzmenin içinde duvarın dokusu ortaya çıkar
  c += vec3(1.,.95,.84)*inside*on*(1.-smoothstep(uFront-.07,uFront+.02,s))*(.012+.17*pow(base,.6))*(.35+.65*sc);
  // camın kendi kenarları ışığı yakalar
  c += vec3(.85,.93,1.)*pow(base,1.6)*pr*(1.6+1.5*uFlash);
  // havadaki huzme: başta yoğun, açıldıkça saydam
  float dens = f.x*mix(1.2,.66,pow(sat(s),.6))*on;
  c += vec3(.90,.94,1.)*dens*(1.-min(c,vec3(1.))*.55);
  // ilerleyen uç: önce kıvılcım, sonra geniş ve yumuşak bir parıltı
  float w = mix(uWide.x,uWide.y,uFront)/uUnit;
  vec2 t = (p-uTip)/uUnit+d*w*.9;
  vec2 tk = vec2(dot(t,d), t.x*d.y-t.y*d.x);
  float glow = exp(-dot(tk/vec2(w*.8+.012,w*.9+.004),tk/vec2(w*.8+.012,w*.9+.004)));
  c += vec3(.86,.92,1.)*glow*mix(.75,.05,smoothstep(0.,.32,uFront))*on*(1.-uPrismOn);
  // prizma bir an parlar
  c += vec3(1.,.98,.95)*uFlash*(exp(-r2*170.)*.42+exp(-sqrt(r2)*9.)*.30);
  // çok aydınlanan yer yanıp düzleşmez
  vec3 hi = max(c-.6,0.);
  c = min(c,vec3(.6))+.4*(1.-exp(-hi/.55));
  o = vec4(c,1.);
}`;

/** Parlak delik / elmanın parlak noktası: aynı ışık, iki sahnede ortak. */
export const GLOW = HEAD + `
uniform vec2 uAt, uCore;     // merkez ve çekirdeğin yarı ölçüsü, piksel
uniform float uPow, uHalo;
uniform vec3 uTint;
void main(){
  vec2 d = P()-uAt;
  float r = length(d/uCore);
  float core = 1.-smoothstep(.62,1.18,r);
  float near = exp(-max(r-.7,0.)*1.15)*.55;
  float far = exp(-length(d)/uHalo*2.4);
  float a = core*uPow;
  vec3 c = vec3(1.,.985,.95)*core*uPow + uTint*(near*uPow*.8+far*uPow*.34);
  o = vec4(c, a);
}`;


/** Karanlık oda ve tuval. Odadaki tek ışık, tuvale vuran altı renkli lekedir. */
export const ROOM = HEAD + PLANE + `
uniform sampler2D uStrokes;
uniform vec4 uCanvas;             // tuval yüzeyi, resim koordinatı
uniform float uAmb, uTall, uShine;
uniform vec3 uLightC[6], uToneA[6], uToneB[6];
uniform vec4 uSpot[6];            // merkez ve yarı ölçüler; birim tuvalin boyu
uniform vec2 uTurn[6];
uniform float uHit[6], uOpen[6], uFlash[6], uGain[6];
void main(){
  const float ASP = 2.03;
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
  vec3 raw = img(fold(u)).rgb*exp(-max(off,0.)*3.);
  float base = luma(raw);
  raw = bristle(raw,u);
  vec2 k = (u-uCanvas.xy)/(uCanvas.zw-uCanvas.xy);
  vec2 kk = vec2(k.x*ASP,k.y);
  float on = step(0.,k.x)*step(k.x,1.)*step(0.,k.y)*step(k.y,1.)*smoothstep(.44,.60,base);
  float rim = smoothstep(.36,.56,base)*(1.-on)*step(-.03,k.x)*step(k.x,1.03)*step(-.03,k.y)*step(k.y,1.03);

  // oda: her leke bir lambadır, yakınını çok, uzağı az aydınlatır
  vec3 room = vec3(uAmb)*vec3(.55,.68,1.);
  for(int i=0;i<6;i++){
    if(uHit[i]<=0.) continue;
    vec2 v = kk-uSpot[i].xy;
    float near = exp(-length(v)*1.15);
    room += mix(vec3(.72),uLightC[i],.62)*uGain[i]*uHit[i]*(.62+1.5*near)*(1.+1.3*uFlash[i]+.12*uShine);
  }
  vec3 c = raw*room*dark*(1.-.62*rim);

  if(on>0.){
    // keten: dokusu lekelerin altından görünür
    vec3 flat_ = textureLod(uTex, (u-uRect.xy)/uRect.zw, 3.).rgb;
    vec2 rimd = min(kk,vec2(ASP,1.)-kk);
    float weave = 1.+(clamp(base/max(luma(flat_),.05), .94, 1.06)-1.)*4.*smoothstep(.02,.06,min(rimd.x,rimd.y));
    // atkı ve çözgü iplikleri; kalın bantlar çıkarılır, yoksa kumaş ekose gibi durur
    vec2 wa = vec2(kk.x*3.1, kk.y*1.7), we = vec2(kk.y*3.1+.3, kk.x*1.7);
    float yarn = texture(uStrokes,wa).r-textureLod(uStrokes,wa,5.5).r+texture(uStrokes,we).r-textureLod(uStrokes,we,5.5).r;
    weave *= 1.+clamp(yarn,-.6,.6)*.30;
    float warp1 = textureLod(uDabs, kk*.31+.11, 3.).r, warp2 = textureLod(uDabs, kk.yx*.37+.53, 3.).r;
    float n = textureLod(uDabs, kk*.83+.27, 1.5).r;
    vec2 bend = vec2(warp1-.45, warp2-.45)*.34;
    vec3 sum = vec3(0.); float w = 0., hot = 0.;
    for(int i=0;i<6;i++){
      if(uHit[i]<=0.) continue;
      // kıvrım lekenin ortasında sıfırlanır; ad hep ışığın içinde kalır
      vec2 o_ = uSpot[i].xy;
      vec2 at0 = vec2(textureLod(uDabs, o_*.31+.11, 3.).r-.45, textureLod(uDabs, o_.yx*.37+.53, 3.).r-.45)*.34;
      vec2 v = kk-o_+bend-at0;
      v = vec2(uTurn[i].x*v.x+uTurn[i].y*v.y, -uTurn[i].y*v.x+uTurn[i].x*v.y);
      float e = length(v/uSpot[i].zw)/mix(.16,1.,uOpen[i]);
      // ışığın cam içinden taşıdığı ince damarlar
      float st = textureLod(uStrokes, vec2(v.y*.62+float(i)*.37, v.x*.16+.2), 3.).r;
      e += ((n-.45)*.42+(st-.55)*.16)*smoothstep(.1,.7,e);
      float m = (1.-smoothstep(.58,1.5,e))*uHit[i];
      m *= mix(m,1.,.35);
      float core = exp(-e*e*1.7);
      vec3 col = mix(uToneA[i], uToneB[i], sat(core*1.15+(st-.55)*.55+(n-.45)*.35));
      col *= 1.+.16*(st-.55);
      col += uLightC[i]*(.02*core+uFlash[i]*(.22+.6*core)+uShine*.035*core);
      sum += col*m; w += m; hot += core*uHit[i];
    }
    // üst üste binen renkler toplanıp patlamaz, birbirine karışır
    vec3 paint = sum/max(w,1.);
    vec3 linen = raw*(vec3(uAmb)*vec3(.95,1.05,1.3) + room*vec3(.23,.205,.175));
    vec3 lit = paint*weave*.76 + linen*mix(1.,weave,.6)*(1.-.6*sat(w));
    c = mix(c, lit, on);
  }
  o = vec4(c,1.);
}`;

/** Tek renkli huzme: prizmadan çıkar, karanlıkta açılarak ilerler. */
export const BEAM = HEAD + CONE + `
uniform sampler2D uStrokes, uDabs;
uniform vec2 uO, uTo, uWide;   // kaynak, vardığı yer, yarı enler
uniform vec4 uCloth;           // tuvalin ekrandaki kutusu
uniform float uFront, uPow, uSeed, uUnit, uRest;
uniform vec3 uColor;
void main(){
  vec2 p = P();
  vec2 ab = uTo-uO; float len = length(ab);
  vec3 f = cone(uStrokes, uDabs, p-uO, ab/len, len, uWide, uFront, uSeed, uUnit);
  if(f.x<=0.) discard;
  float v = f.x*mix(1.5,.62,sat(f.y))*uPow;
  // tuvale varınca huzmenin ucu lekenin içinde erir; duran huzme yazının önünü örtmez
  v *= 1.-smoothstep(.80,1.,f.y)*step(.999,uFront)*.8;
  vec2 c0 = min(p-uCloth.xy,uCloth.zw-p);
  v *= 1.-uRest*.93*smoothstep(-.10,.10,min(c0.x,c0.y)/max(1.,uCloth.w-uCloth.y));
  vec3 c = uColor*v + mix(uColor,vec3(1.),.6)*pow(v,2.4)*.22;
  o = vec4(c, sat(v*.25));
}`;

export const VIGNETTE = HEAD + `
uniform float uK, uBlack;
void main(){
  vec2 q = gl_FragCoord.xy/uRes-.5;
  float v = smoothstep(.30,.86,length(q*vec2(1.,.92)));
  o = vec4(0.,0.,0.,1.-(1.-v*uK)*(1.-uBlack));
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
