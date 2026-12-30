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
uniform float uHaze, uAlpha, uOff;   // uOff: sergi kapanınca tablonun kararması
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
  // sergi ışığı tablonun üst yarısına da vurur
  c *= 1.+uFrame*.30*exp(-pow((p.y-uClip.y)/(uClip.w-uClip.y)*1.5,2.));
  c = mix(c, vec3(.78,.76,.70), uHaze*(.55+.45*luma(c)));
  c *= 1.-uOff;
  o = vec4(c,1.)*inside*uAlpha;
}`;

/** Ekranı saran altın çerçeve: köşeler sabit kalır, kenarlar ekranın oranına göre uzar. */
export const FRAME = HEAD + `
uniform sampler2D uTex, uDabs;
uniform vec2 uCenter;      // çerçevenin ekrandaki ortası
uniform vec2 uHalf;        // çerçevenin yarı ölçüsü (piksel, büyütülmemiş)
uniform float uUnit;       // resim yüksekliğinin ekrandaki karşılığı
uniform float uZoom, uTurn, uSweep, uGlow, uSpot;
const float A = 16./9., C = .2205;   // C: köşe süsünün boyu
float slice(float x, float size, float full){
  // x: 0..size (ekran), dönüş: 0..full (resim)
  if(x<C) return x;
  if(x>size-C) return full-(size-x);
  return C+(x-C)/(size-2.*C)*(full-2.*C);
}
void main(){
  vec2 p = (P()-uCenter)/uZoom;
  vec2 rim = abs(p)-uHalf;
  if(max(rim.x,rim.y)>=0.) discard;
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
  // yukarıdaki sergi lambası: üst kenar parlar, alt kenar gölgede kalır
  float down = p.y/uHalf.y*.5+.5, side = p.x/uHalf.x;
  gold *= mix(1., mix(1.42,.70,smoothstep(0.,.95,down))*(1.-.22*side*side), uSpot);
  o = vec4(gold*uGlow,t.a);
}`;

/** Müze duvarı: koyu sıva, yukarıdan sergi ışığı, çerçevenin gölgesi. */
export const MUSEUM = HEAD + `
uniform sampler2D uDabs, uStrokes;
uniform vec2 uCenter, uHalf;   // çerçevenin ortası ve yarı ölçüsü (büyütülmemiş)
uniform float uZoom, uUnit, uGlow;
uniform vec4 uPool;            // kapanışta plakanın üstündeki zayıf ışık: yer, yarıçap, güç
float box(vec2 p, vec2 b){ vec2 q = abs(p)-b; return length(max(q,0.))+min(max(q.x,q.y),0.); }
void main(){
  vec2 p = (P()-uCenter)/uZoom, q = p/uUnit, hf = uHalf/uUnit;
  float a = texture(uDabs, q*.55+.2).r-.45, b = texture(uDabs, q.yx*2.3+.6).r-.45;
  float g = textureLod(uStrokes, q*vec2(.9,.5), 1.).r-textureLod(uStrokes, q*vec2(.9,.5), 6.).r;
  // koyu şişe yeşili duvar; sıvanın mala izleri ışıkta seçilir
  vec3 wall = vec3(.170,.172,.150)*(1.+a*.50+b*.30+g*.16);
  // lambanın duvarda açtığı yelpaze
  vec2 l = (q-vec2(0.,-hf.y-.10))/vec2(hf.x*.95,1.);
  float fan = exp(-dot(l,l)*1.15);
  float hot = exp(-dot(l*vec2(1.5,3.2),l*vec2(1.5,3.2)));
  vec3 c = wall*(vec3(.40,.43,.46)+vec3(1.,.77,.53)*(1.45*fan+1.5*hot));
  // çerçeve duvardan ayrı durur: ışık yukarıda, gölge aşağıda
  float d = box(q-vec2(0.,.016), hf), d2 = box(q-vec2(0.,.05), hf-.02);
  c *= 1.-.80*exp(-max(d,0.)*70.);
  c *= 1.-.55*exp(-pow(max(d2,0.)*19.,2.));
  c *= uGlow;
  if(uPool.w>0.){
    vec2 k = (P()-uPool.xy)/uPool.z*vec2(.72,1.25);
    c += wall*vec3(1.,.80,.56)*uPool.w*exp(-dot(k,k)*1.6);
  }
  o = vec4(c,1.);
}`;

/** Pirinç isim plakası: eskimiş metal, kazınmış yazı, iki vida ve duvara düşen gölge. */
export const PLAQUE = HEAD + `
uniform sampler2D uText, uDabs, uStrokes;
uniform vec2 uAt, uSize;    // orta ve ölçü, piksel
uniform float uGlow, uTilt; // uTilt: sağ vidası düşünce sol vidadan sarkma açısı
float box(vec2 p, vec2 b, float r){ vec2 q = abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
void main(){
  float H = uSize.y;
  vec2 p0 = (P()-uAt)/H, hs = uSize*.5/H;
  vec2 pin = vec2(-hs.x+.20,0.), dn = vec2(sin(uTilt),cos(uTilt));
  vec2 p = pin+vec2(dn.y*(p0.x-pin.x)+dn.x*(p0.y-pin.y), dn.y*(p0.y-pin.y)-dn.x*(p0.x-pin.x));
  float px = 1./H;
  float d = box(p,hs,.05);
  float sh = max(box(p-dn*.055,hs,.08),0.), far = max(box(p-dn*.12,hs,.1),0.);
  float shade = 1.-(1.-.78*exp(-sh*sh*260.))*(1.-.45*exp(-far*far*34.));
  float on = 1.-smoothstep(-px*.7,px*.7,d);
  vec2 uv = p/(2.*hs)+.5;
  // yatay fırçalanmış pirinç
  float grain = textureLod(uStrokes, vec2(p.y*1.1+.3,p.x*.07), 0.).r-.43;
  float n1 = textureLod(uDabs, p*.23+.17, 4.5).r-.45, n2 = textureLod(uDabs, p.yx*.9+.4, 2.5).r-.45;
  float sheen = .30*exp(-pow((uv.x-.40+uv.y*.16)*3.6,2.))+.12*exp(-pow((uv.x-.86+uv.y*.1)*7.,2.));
  float lum = mix(1.06,.80,uv.y)+sheen+grain*.26+n1*.30;
  vec3 c = vec3(.70,.525,.255)*lum;
  // yılların kararması: kenarlarda ve vida diplerinde birikir
  float edge = exp(d*9.);
  vec2 s = vec2(abs(p.x)-hs.x+.20, p.y);
  float rs = length(s);
  float pat = sat(edge*.95+exp(-max(rs-.06,0.)*22.)*.55+n1*1.5+n2*.7-.02);
  c = mix(c, vec3(.150,.105,.050), pat*.72);
  c = mix(c, vec3(.20,.29,.22), smoothstep(.12,.40,n1+edge*.22)*.25);
  // kenara çekilmiş ince oyuk çizgi
  float line = box(p,hs-.095,.03);
  c *= 1.-.55*exp(-pow(line/.010,2.));
  c += vec3(1.,.80,.48)*.16*exp(-pow((box(p-vec2(0.,.013),hs-.095,.03))/.009,2.));
  // pahlı kenar: üstü ışığı tutar, altı gölgede
  float bevel = smoothstep(-.045,-.012,d);
  float up = smoothstep(hs.y-.05,hs.y-.01,-p.y)-smoothstep(hs.y-.05,hs.y-.01,p.y);
  c *= 1.+bevel*up*.75;
  // vidalar
  float disc = 1.-smoothstep(.052-px,.052+px,rs);
  vec2 sn = s/.052;
  vec3 screw = vec3(.58,.43,.21)*(1.-sn.y*.45);
  vec2 slot = mat2(.82,-.57,.57,.82)*vec2(p.x<0.?s.x:-s.x,s.y);
  screw *= 1.-.8*(1.-smoothstep(.007,.007+px*1.5,abs(slot.y)));
  c *= 1.-.6*(1.-disc)*exp(-pow(max(length(s-vec2(0.,.012))-.05,0.)*45.,2.));
  if(uTilt!=0. && p.x>0.){ screw = vec3(.022,.016,.012)*(1.+sn.y*1.6); disc = 1.-smoothstep(.034-px,.034+px,rs); }
  c = mix(c,screw,disc);
  // kazınmış yazı: içi koyu, alt dudağı ışıklı
  float e = max(px,.010);
  float t = texture(uText,uv).r;
  float above = texture(uText,uv-vec2(0.,e)).r, below = texture(uText,uv+vec2(0.,e)).r;
  c += vec3(1.,.84,.54)*.42*sat(above-t);
  c *= 1.-.25*sat(below-t);
  c = mix(c, vec3(.070,.042,.016)*(1.+.8*sat(t-above)*0.+.6*sat(t-below)), t*.95);
  o = vec4(c*on*uGlow, max(on, shade*(1.-on)));
  if(uTilt!=0.){
    // plakanın yıllarca durduğu yer duvarda soluk bir iz bırakmıştır
    float d0 = box(p0,hs,.05), rest = 1.-on;
    float mark = 1.-smoothstep(-.03,.02,d0), rimd = exp(-abs(d0)*34.);
    float peg = 1.-smoothstep(.026,.036,length(p0-vec2(hs.x-.20,0.)));
    o.rgb += vec3(.82,.76,.62)*mark*(.030+.018*n1)*(1.-shade)*rest*uGlow;
    o.a = max(o.a, rest*max(rimd*.26, peg*.92));
    o.rgb *= 1.-peg*rest;
  }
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
uniform float uPx, uRot, uLight, uGloom, uAlpha, uMoon;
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
  // gözlemevinde ay ışığı yukarıdan vurur, altı masanın gölgesinde kalır
  skin *= mix(vec3(1.), mix(vec3(1.24,1.20,1.22), vec3(.34,.33,.44), smoothstep(.12,.98,a.y+(.5-a.x)*.22)), uMoon);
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
uniform float uAsp;               // tuvalin ekrandaki eni / boyu
uniform float uStretch;           // dikey ekranda tuval yukarı ve aşağı uzar
uniform vec3 uLightC[6], uToneA[6], uToneB[6];
uniform vec4 uSpot[6];            // merkez ve yarı ölçüler; birim tuvalin boyu
uniform vec2 uTurn[6];
uniform float uHit[6], uOpen[6], uFlash[6], uGain[6];
void main(){
  float ASP = uAsp;
  vec2 f = flatUv(P());
  // yalnız bez uzar; sehpa ve oda kendi oranında kalır
  float mid = (uCanvas.y+uCanvas.w)*.5, hc = (uCanvas.w-uCanvas.y)*.5, dy = f.y-mid;
  f.y = mid+(abs(dy)<hc*uStretch ? dy/uStretch : dy-sign(dy)*hc*(uStretch-1.));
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
  float on = step(0.,k.x)*step(k.x,1.)*step(0.,k.y)*step(k.y,1.);
  // bezin üstüne taşan tek şey tahta mandaldır; gölgesi bezin parçası sayılır
  on *= 1.-step(.4742,u.x)*step(u.x,.5257)*step(u.y,.2509);
  float strip = max(1.-smoothstep(.002,.005,k.y), smoothstep(.985,.995,k.y));
  on *= mix(1., smoothstep(.44,.60,base), strip);
  float rim = smoothstep(.36,.56,base)*(1.-on)*step(-.03,k.x)*step(k.x,1.03)*step(-.006,k.y)*step(k.y,1.03);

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
    float weave = 1.+(clamp(base/max(luma(flat_),.05), .94, 1.06)-1.)*1.5*smoothstep(.02,.06,min(rimd.x,rimd.y));
    // atkı ve çözgü iplikleri; kalın bantlar çıkarılır, yoksa kumaş ekose gibi durur
    vec2 wk = kk*uStretch;
    vec2 wa = vec2(wk.x*3.1, wk.y*1.7), we = vec2(wk.y*3.1+.3, wk.x*1.7);
    float yarn = texture(uStrokes,wa).r-textureLod(uStrokes,wa,5.5).r+texture(uStrokes,we).r-textureLod(uStrokes,we,5.5).r;
    weave *= 1.+clamp(yarn,-.6,.6)*.07;
    // mandalın gölgesi yumuşak bir karartı olarak kalır
    weave *= mix(.55,1.,smoothstep(.30,.72,base/max(luma(flat_),.4)));
    float warp1 = textureLod(uDabs, kk*.31+.11, 3.).r, warp2 = textureLod(uDabs, kk.yx*.37+.53, 3.).r;
    // boyanın kıl izleri: iki yönde sürülmüş, yer yer kalın
    float br = textureLod(uDabs, wk*vec2(.95,1.35)+warp1*.5, .5).r*.6+textureLod(uDabs, wk.yx*2.3+warp2*.4, .5).r*.4-.45;
    float glaze = textureLod(uDabs, kk*.46+.71, 2.5).r-.45;
    float n = textureLod(uDabs, kk*.83+.27, 1.5).r;
    vec2 bend = vec2(warp1-.45, warp2-.45)*.34;
    vec3 sum = vec3(0.); float w = 0., bare = 1., heart = 0.;
    for(int i=0;i<6;i++){
      if(uHit[i]<=0.) continue;
      // kıvrım lekenin ortasında sıfırlanır; ad hep ışığın içinde kalır
      vec2 o_ = uSpot[i].xy;
      vec2 at0 = vec2(textureLod(uDabs, o_*.31+.11, 3.).r-.45, textureLod(uDabs, o_.yx*.37+.53, 3.).r-.45)*.34;
      vec2 v = kk-o_;
      v += (bend-at0)*mix(1.,.4,uTall)*smoothstep(.25,1.1,length(v/uSpot[i].zw));
      v = vec2(uTurn[i].x*v.x+uTurn[i].y*v.y, -uTurn[i].y*v.x+uTurn[i].x*v.y);
      float e = length(v/uSpot[i].zw)/mix(.16,1.,uOpen[i]);
      // ışığın cam içinden taşıdığı ince damarlar
      float st = textureLod(uStrokes, vec2(v.y*.62+float(i)*.37, v.x*.16+.2), 3.).r;
      e += ((n-.45)*.42+(st-.55)*.16)*smoothstep(.3,.9,e);
      // son ışıktan sonra lekeler birbirine kavuşur
      float m = (1.-smoothstep(.72+.30*uShine,1.42+.85*uShine,e))*uHit[i];
      float core = exp(-e*e*1.1);
      vec3 col = mix(uToneA[i], uToneB[i], sat(core*1.12+(st-.55)*.60+(n-.45)*.40));
      col *= 1.+.22*(st-.55);
      col += uLightC[i]*(.02*core+uFlash[i]*(.22+.6*core));
      // her yerde en yakın renk ağır basar, yalnız sınırlarda karışırlar
      float g = m*exp(-e*e*2.6)+1e-5*m;
      sum += col*g; w += g; heart = max(heart, core*uHit[i]); bare *= 1.-m;
    }
    vec3 paint = sum/max(w,1e-6);
    float cover = 1.-bare;
    // sonda bütün bez, soldan gelen ışığı içine almış gibi ısınır
    float sun = exp(-dot(k-vec2(.34,.40),k-vec2(.34,.40))*1.5);
    // yazının çevresi sakin, uzağı daha koyu ve daha fırçalı
    paint *= mix(.56,1.,smoothstep(.04,.42,heart))*(1.+br*mix(1.05,.24,heart)+glaze*mix(.8,.1,heart));
    paint *= 1.+uShine*(vec3(.24,.15,.02)*sun-.05);
    paint += uShine*vec3(.035,.018,.002)*sun*(1.+br*2.);
    vec3 linen = raw*(vec3(uAmb)*vec3(.95,1.05,1.3) + room*mix(vec3(.23,.205,.175),vec3(.36,.27,.17),uShine));
    vec3 lit = mix(linen*mix(1.,weave,.6), paint*weave*.92, cover);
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

/** Ay ışığındaki gözlemevi. Gezegenler odaya kendi renklerini, yazılar yumuşak bir gölge bırakır. */
export const OBSERVATORY = HEAD + PLANE + `
uniform float uAmb, uTall, uUnit, uBeamW, uFruit;
uniform vec4 uBeam;               // huzmenin çıktığı yer ve elmanın masaya değdiği nokta
uniform vec4 uLamp[6];            // x, y, yarıçap, güç
uniform vec3 uLight[6];
uniform vec4 uNote[6];            // yazıların ortası ve yarı ölçüsü
uniform float uShade[6];
void main(){
  vec2 p = P();
  vec2 u = deepUv(flatUv(p));
  float off = max(max(-u.x,u.x-1.),max(-u.y,u.y-1.));
  vec3 raw = bristle(img(fold(u)).rgb,u)*exp(-max(off,0.)*4.);
  float base = luma(raw);
  // oda loş ve serin, yalnız ay ışığının değdiği yer aydınlık
  vec3 c = raw*vec3(.80,.86,1.02)*uAmb;
  // yarıktan masaya inen huzme
  vec2 ax = uBeam.zw-uBeam.xy;
  float s = (p.y-uBeam.y)/ax.y;
  float x = (p.x-mix(uBeam.x,uBeam.z,s))/uBeamW;
  float w = mix(.085,.215,sat(s));
  float g = textureLod(uDabs, p/uUnit*vec2(.55,.32)+vec2(uTime*.006,-uTime*.009), 2.5).r;
  float shaft = (1.-smoothstep(w*.25,w,abs(x)))*smoothstep(-.12,.12,s)*(1.-smoothstep(.92,1.22,s));
  c += vec3(.46,.58,.86)*shaft*(.045+.11*g)*uAmb;
  c += raw*shaft*vec3(.55,.62,.75)*.62;
  // elmanın çevresindeki masa: ışık havuzu ve elmanın gölgesi
  vec2 t = (p-uBeam.zw)/uFruit;
  c += raw*vec3(.95,1.0,1.1)*exp(-dot(t*vec2(.42,1.5),t*vec2(.42,1.5)))*.62;
  // yakından bakınca göz ışığa alışır: masa beyaza patlamaz
  c *= mix(1.,.40,smoothstep(.12,1.0,uFruit/uUnit));
  vec2 g1 = (t-vec2(-.01,-.045))*vec2(2.9,14.), g2 = (t-vec2(-.20,-.05))*vec2(1.5,8.);
  c *= (1.-.92*exp(-dot(g1,g1)))*(1.-.55*exp(-dot(g2,g2)));
  for(int i=0;i<6;i++){
    if(uLamp[i].w<=0.) continue;
    float d = max(length(p-uLamp[i].xy)-uLamp[i].z,0.)/uUnit;
    c += (raw*1.5+.012)*uLight[i]*uLamp[i].w*exp(-d*d*60.)*.55;
  }
  float shade = 0.;
  for(int i=0;i<6;i++){
    if(uShade[i]<=0.) continue;
    vec2 q = max(abs(p-uNote[i].xy)-uNote[i].zw*vec2(.85,.6),0.)/uUnit;
    shade = max(shade, uShade[i]*exp(-dot(q,q)*330.));
  }
  c *= 1.-.80*shade;
  o = vec4(c,1.);
}`;

/** Havada dönen eşya. */
export const THING = HEAD + `
uniform sampler2D uTex;
uniform vec4 uRect, uTurn;        // dokudaki kutu; açının cos/sin'i, yana dönüşün cos/sin'i
uniform vec2 uAt, uMoon;
uniform float uScale, uLit, uAlpha;
void main(){
  vec2 q = (P()-uAt)/uScale;
  vec2 dir = q/max(length(q),1e-4);
  q = vec2(uTurn.x*q.x+uTurn.y*q.y, -uTurn.y*q.x+uTurn.x*q.y);
  // yana dönen karton: enine daralır, bir kenarı uzaklaşır
  float k = 1.+q.x*uTurn.w*1.1;
  q = vec2(q.x/uTurn.z, q.y)*k;
  vec2 uv = q*vec2(9./16.,1.);
  if(abs(uv.x)>uRect.z*.5||abs(uv.y)>uRect.w*.5) discard;
  vec4 t = texture(uTex, uRect.xy+uRect.zw*.5+uv);
  if(t.a<.004) discard;
  float side = dot(dir,uMoon)*smoothstep(0.,uRect.w*.5,length(q));
  float lit = uLit*(1.+.34*side);
  vec3 c = t.rgb*mix(vec3(.52,.62,.92), vec3(1.0,.98,.95), sat(lit*.95))*lit;
  c += t.rgb*vec3(.5,.62,.9)*max(side,0.)*.16*uLit;
  o = vec4(c,t.a)*uAlpha;
}`;

/** Gezegen: renk bulutunun içinden belirir, yüzeyi ağır ağır döner. */
export const PLANET = HEAD + `
uniform sampler2D uTex, uDabs;
uniform vec3 uSrc, uGlow;         // dokudaki merkez ve yarıçap; çevresine yaydığı renk
uniform vec2 uAt;
uniform float uR, uRing, uSpin, uRoll, uForm, uAlpha;
void main(){
  vec2 d = (P()-uAt)/uR;
  float r = length(d);
  float cs = cos(uRoll), sn = sin(uRoll);
  vec2 q = vec2(cs*d.x+sn*d.y, -sn*d.x+cs*d.y);
  float a = 1.-smoothstep(1.-1.6/uR,1.,r);
  if(uRing<.5 && r<1.){
    float z = sqrt(1.-r*r);
    vec3 n = vec3(q.x*cos(uSpin)+z*sin(uSpin), q.y, z*cos(uSpin)-q.x*sin(uSpin));
    if(n.z<0.) n.xy = normalize(n.xy);
    q = n.xy;
  }
  vec4 t = vec4(0.);
  if(uRing>.5 ? max(abs(q.x)-1.82,abs(q.y)-1.02)<0. : r<1.)
    t = textureLod(uTex, uSrc.xy+q*uSrc.z*.975*vec2(9./16.,1.), max(0.,log2(uSrc.z*float(textureSize(uTex,0).y)/uR)-.35));
  if(uRing<.5) t = vec4(t.rgb/max(t.a,.5),1.)*a;
  vec3 c = t.rgb*1.12;
  // küre duygusu: yukarı sağdan ay ışığı, kenarda ince bir atmosfer
  if(r<1.) c *= mix(.72,1.12,sat(.55-.5*dot(d,normalize(vec2(-.45,.8)))));
  float rim = smoothstep(.72,1.,r)*step(r,1.);
  c += uGlow*rim*.20*t.a*sat(.4+dot(d,vec2(.45,-.8)));
  // boya bulutundan yavaşça yüzeye dönüşme
  float n = textureLod(uDabs, d*.33+.2, 1.).r;
  float form = smoothstep(n-.10,n+.22,uForm*1.35-.12);
  c = mix(c+uGlow*t.a*.5, c, form)*form;
  float alpha = t.a*form;
  float halo = exp(-max(r-1.,0.)*3.4)*(1.-smoothstep(1.7,2.15,r))*(1.-t.a)*uForm;
  c += uGlow*halo*.26;
  o = vec4(c,alpha)*uAlpha;
}`;

/** Boya ve ışık bulutu: bulut kümelerinin fırça dokusu, tuvaldeki rengin tonlarıyla. */
export const PUFF = HEAD + `
uniform sampler2D uTex, uDabs;
uniform vec2 uAt, uSize, uTurn, uDir;
uniform vec3 uToneA, uToneB, uLight;
uniform float uAlpha, uThin, uBlur, uHot;
void main(){
  vec2 p = P()-uAt;
  vec2 q = vec2(uTurn.x*p.x+uTurn.y*p.y, -uTurn.y*p.x+uTurn.x*p.y)/uSize;
  if(abs(q.x)>.5||abs(q.y)>.5) discard;
  // merkezden dışa savrulurken kendi yönünde iz bırakır
  vec2 v = vec2(uTurn.x*uDir.x+uTurn.y*uDir.y, -uTurn.y*uDir.x+uTurn.x*uDir.y)*uBlur;
  vec4 t = texture(uTex,q+.5);
  if(uBlur>.004) t = (t*1.4+texture(uTex,q+.5-v)*1.1+texture(uTex,q+.5-v*2.)*.8+texture(uTex,q+.5-v*3.2)*.5)/3.8;
  float n = textureLod(uDabs,q*.8+.3,1.).r;
  // kenarı boya gibi dağılır, kesik bir çizgi bırakmaz
  float soft = 1.-smoothstep(.20,.50,length(q)+(n-.5)*.30);
  float l = luma(t.rgb)/max(t.a,.02);
  float a = t.a*soft;
  a = smoothstep(uThin*.85, uThin*.85+.75, a*(.62+.55*n+.25*l));
  if(a<.004) discard;
  // yakında iri fırça izleri görünür
  float stroke = textureLod(uDabs,q*2.1+.6,0.).r;
  float m = l*.95+(n-.45)*.34+(stroke-.45)*.42;
  vec3 c = mix(uToneA*.55, uToneB*1.04, smoothstep(.08,.78,m));
  c += (uLight*.34+.05)*pow(sat(m),3.5);
  // patlamanın kalbine bakan yüzü ışık alır, arkası kendi renginde koyulaşır
  float face = clamp(dot(p,-uDir)/uSize.y*2.2,-1.,1.);
  c *= 1.+uHot*.38*face;
  c += uLight*uHot*(.10+.34*pow(sat(.5+.5*face),2.)*l);
  o = vec4(c,1.)*a*uAlpha;
}`;

/** Patlama anında ekranı kaplayan boya: altı renk merkezden üzerimize akar, sonra ortadan yırtılıp açılır. */
export const PAINT = HEAD + `
uniform sampler2D uWall, uDabs, uStrokes;
uniform vec3 uToneA[6], uToneB[6], uLight[6];
uniform vec2 uSeat[6];
uniform float uGrow, uOpen, uRush, uHot;
void main(){
  vec2 q = (P()-uRes*.5)/uRes.y;
  float r = length(q), lr = log(r+.035);
  float an = atan(q.y,q.x)/6.28318;
  // merkezden dışa akan lif: açı boyunca tekrar eden dokular dikişsizdir
  float flow = textureLod(uStrokes, vec2(an*3.+lr*.10, lr*.16-uRush*.30), 1.2).r;
  float fine = textureLod(uDabs, vec2(an*5.-lr*.2, lr*.55-uRush*.85), 1.).r;
  // üstümüze gelen boya kümeleri: iki kat, biri büyürken öbürü doğar
  float body = 0.;
  for(int k=0;k<2;k++){
    float z = fract(uRush*.8+float(k)*.5);
    float f = 1.-abs(2.*z-1.);
    vec2 v = q/mix(.55,2.4,z*z)*vec2(9./16.,1.)+vec2(.5+.21*float(k),.5-.13*float(k))+(flow-.5)*.05;
    v = abs(v); v = mix(v,2.-v,step(1.,v));
    body += f*luma(textureLod(uWall,v,.6).rgb);
  }
  float n = body*.62+fine*.25+flow*.25;
  // renkler: tuvaldeki yerlerinde, sınırlarda birbirine karışır
  vec2 w = q+vec2(fine-.45,flow-.5)*.30+(textureLod(uDabs,q*.4+uRush*.07,2.5).rg-.45)*.35;
  vec3 A = vec3(0.), B = vec3(0.), L = vec3(0.); float sum = 0.;
  for(int i=0;i<6;i++){
    vec2 d = w-uSeat[i];
    float g = exp(-dot(d,d)*15.)+1e-5;
    A += uToneA[i]*g; B += uToneB[i]*g; L += uLight[i]*g; sum += g;
  }
  A /= sum; B /= sum; L /= sum;
  vec3 c = mix(A*.5, B*1.04, smoothstep(.24,.74,n));
  c += L*.36*pow(sat(n*1.12),4.);
  // patlamanın kalbi: renkler akkor olur
  float rr = r*mix(1.,uRes.y/uRes.x,step(uRes.x,uRes.y));
  float core = exp(-rr*rr*9.)+.35*exp(-rr*2.2)*smoothstep(.45,.8,fine);
  c += (L*.75+vec3(1.,.86,.66)*.38)*core*uHot*(.35+.85*n);
  float far = r/length(uRes/uRes.y*.5);
  float in_ = smoothstep(0.,.30, uGrow*2.15-far*1.05-(1.-n)*.75);
  // açılış: ince yerler önce erir, bulut ortadan kenarlara çekilir
  float out_ = 1.-smoothstep(0.,.26, uOpen*2.0-far*.75-n*.95);
  float a = in_*out_;
  if(a<=0.) discard;
  // yırtığın kenarı ışığı geçirir
  c += L*.5*(1.-out_)*out_*2.;
  o = vec4(c,1.)*a;
}`;

/** Kapanan serginin örtüsü: üstten sabit, eteği havayla dalgalanan boyalı kumaş ve tabloya düşen gölgesi. */
export const DRAPE = HEAD + `
uniform sampler2D uTex, uDabs;
uniform vec2 uAt, uSize;          // üst kenarın ortası ve ölçüsü
uniform float uAir, uDrop, uLong, uLight;
vec4 cloth(vec2 u, float lod){
  float n = textureLod(uDabs, vec2(u.y*.7,.3), 2.).r-.45;
  float n2 = textureLod(uDabs, vec2(.6,u.y*.8+.2), 2.).r-.45;
  float in_ = smoothstep(-.0015,.0015,u.x-.010-n*.030*u.y)*smoothstep(-.0015,.0015,.990-u.x+n2*.05-.022*smoothstep(.02,.10,u.y))*step(0.,u.y);
  // sol alttaki uç düz bitmez, kıvrılarak toplanır
  float hem = .978+.016*sin(u.x*62.+.6)-n2*.03-.55*max(0.,u.x-.045);
  in_ *= 1.-smoothstep(-.0025,.0025,u.y-(u.x<.12 ? hem : 1.));
  return (lod>0. ? textureLod(uTex,clamp(u,0.,1.),lod) : texture(uTex,clamp(u,0.,1.)))*in_;
}
void main(){
  vec2 p = P();
  vec2 u = (p-uAt)/uSize+vec2(.5,0.);
  float hang = sat(u.y);
  // dalga yukarıdan eteğe doğru büyür; kaydırma dursa da havada hafifçe sürer
  float a = uAir*.030+.0016;
  float ph = u.y*6.5-uDrop-uTime*1.1, ph2 = u.x*8.+uDrop*.7+uTime*.8;
  vec2 v = u;
  v.x += sin(ph+u.x*2.5)*a*hang;
  v.y = u.y/uLong+sin(ph2)*a*1.3*hang;
  // çerçevenin üstünde kumaş hafifçe bombeli durur
  v.y += (.5+.5*sin(u.x*21.+1.))*.007*(1.-hang)*(1.-hang);
  vec4 t = cloth(v,0.);
  vec3 c = t.rgb;
  // kıvrımların dalgayla ışığı tutması
  c *= 1.+cos(ph+u.x*2.5)*a*9.*hang;
  // çerçevenin üst kenarından arkaya kıvrılan sırt: önce ışık, sonra karanlık
  c *= mix(.30,1.,smoothstep(0.,.022,v.y))*(1.+.30*exp(-pow((v.y-.032)/.014,2.)));
  // lamba yukarıda: aşağı indikçe loşlaşır, ortadan uzaklaştıkça da
  float side = u.x-.5;
  c *= vec3(1.,.955,.875)*mix(1.02,.70,hang)*(1.-.55*side*side)*uLight;
  // gölgesi tabloya ve duvara yumuşak düşer
  float sh = 0.;
  for(int i=0;i<4;i++){
    vec2 o2 = vec2(.006+.004*float(i), .010+.013*float(i));
    sh += cloth(v-o2, 3.5+float(i)*.6).a*(.40-.08*float(i));
  }
  sh = min(sh,.78);
  o = vec4(c, t.a+(1.-t.a)*sh);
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
