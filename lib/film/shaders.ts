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


/** Atölye: karanlık oda, delikten çıkan ışığın değdiği yerler aydınlanır. */
export const WORKSHOP = HEAD + PLANE + `
uniform sampler2D uStrokes;
uniform mat3 uInv;           // ekran (yüksekliğe bölünmüş) -> resim
uniform vec2 uA, uB, uTip;   // delik, prizmanın sol yüzü, ışığın o anki ucu (piksel)
uniform vec2 uPrism, uStop[3];
uniform float uStopOn[3];
uniform float uUnit, uFront, uAmb, uLit, uPrismOn, uBeam;
void main(){
  vec2 p = P();
  vec3 h = uInv*vec3(p/uRes.y,1.);
  vec2 u = deepUv(h.xy/h.z);
  vec3 c = bristle(beyond(u,9.),u);
  float base = luma(c);
  // ışığın aydınlattığı yerler
  vec2 ab = uB-uA; float len = length(ab); vec2 d = ab/len;
  vec2 q = p-uA;
  float s = dot(q,d)/len;
  float sc = clamp(s,0.,uFront);
  float away = length(q-ab*sc)/uUnit;
  float lit = uAmb + uLit*(.95*exp(-away*11.)+.55*exp(-away*3.4))*smoothstep(-.02,.06,uFront)*smoothstep(0.,.14,uAmb);
  float pools = 0.;
  for(int i=0;i<3;i++){
    vec2 r = (p-uStop[i])/uUnit;
    pools += uStopOn[i]*exp(-dot(r,r)*26.);
  }
  vec2 g = (p-uPrism)/uUnit;
  float pr = uPrismOn*exp(-dot(g,g)*55.);
  lit += pools*1.25*uLit + pr*1.5;
  c *= lit*mix(vec3(.86,.94,1.10), vec3(1.05,1.,.93), sat(pools+away*.6));
  // camın kendi kenarları ışığı yakalar
  c += vec3(.85,.93,1.)*pow(base,1.6)*pr*2.2;
  // huzme: uzadıkça genişler
  float y = q.x*d.y-q.y*d.x;
  float w = uUnit*mix(.0030,.0150,pow(sat(s),.85));
  float k = y/w;
  if(s>-.01 && s<uFront+.06 && abs(k)<7.){
    float along = s*len/uUnit;
    float tip = 1.-smoothstep(uFront-.045,uFront+.004,s);
    float a = texture(uStrokes, vec2(k*.05+.31, along*.75-uTime*.018)).r;
    float b = texture(uStrokes, vec2(k*.12+.77, along*1.5-uTime*.03)).r;
    float body = exp(-k*k*1.2), halo = exp(-abs(k)*.95);
    vec3 L = vec3(.94,.97,1.)*body*(.42+a*a*.55+b*b*.35) + vec3(.40,.50,.66)*halo*(.14+.12*a);
    c += L*tip*uBeam*smoothstep(-.006,.004,s)*(1.-min(c,1.)*.5);
  }
  // ilerleyen uç
  if(uFront>0.){
    vec2 t = p-uTip;
    float tx = dot(t,d)/uUnit, ty = (t.x*d.y-t.y*d.x)/uUnit;
    float spark = exp(-(tx*tx*mix(700.,2600.,step(0.,tx))+ty*ty*5200.));
    float bloom = exp(-length(vec2(tx,ty))*15.)*smoothstep(.02,.3,uFront);
    c += (vec3(1.,.98,.94)*spark*.75+vec3(.60,.70,.86)*bloom*.30)*uBeam*smoothstep(0.,.03,uFront)*(1.-uPrismOn*.6);
  }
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


/** Karanlık oda ve altı bölgeli tuval. Bir piksel yalnız kendi bölgesinin ışığını ve boyasını görür. */
export const ROOM = HEAD + PLANE + `
uniform sampler2D uStrokes;
uniform vec4 uCanvas;             // tuval yüzeyi, resim koordinatı
uniform float uAmb, uTall, uAlpha, uShine;
uniform vec3 uLightC[6], uPigA[6], uPigB[6];
uniform float uHit[6], uPaint[6], uFlash[6];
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
  vec3 raw = c;
  c = c*mix(vec3(.62,.72,.95), vec3(1.), uAmb)*uAmb*dark;
  vec2 k = (u-uCanvas.xy)/(uCanvas.zw-uCanvas.xy);
  const float ASP = 2.03;
  float on = step(0.,k.x)*step(k.x,1.)*step(0.,k.y)*step(k.y,1.)*smoothstep(.44,.60,base);
  // tuvalin kasnağa dönen kenarı da ketenle birlikte loş kalır
  float rim = smoothstep(.36,.56,base)*(1.-on)*step(-.03,k.x)*step(k.x,1.03)*step(-.03,k.y)*step(k.y,1.03);
  c *= 1.-.68*rim;
  if(on>0.){
    // boyanmamış keten: odadan da loş kalır, sırasını bekler
    c = mix(c, raw*vec3(.95,.97,1.02)*(.05+.24*uAmb), on);
    vec2 g = vec2(k.x*3., k.y*2.);
    int i = clamp(int(g.x),0,2)+3*clamp(int(g.y),0,1);
    vec2 cell = fract(g);
    const vec2 HALF = vec2(ASP/3., .5);          // bölgenin ölçüsü, tuval boyu cinsinden
    vec2 e = min(cell,1.-cell)*HALF;
    float d = min(e.x,e.y);                      // bölgenin kenarına uzaklık
    float inside = smoothstep(.002,.007,d);
    vec2 kk = vec2(k.x*ASP,k.y);
    float n1 = texture(uDabs, kk*.62+.11).r;
    float n2 = texture(uDabs, kk.yx*1.7+.43).r;
    float n3 = texture(uStrokes, vec2(kk.y*.9-kk.x*.16, kk.x*.33)).r;
    float n4 = texture(uStrokes, vec2(kk.y*2.3-kk.x*.42+.31, kk.x*.8)).r;
    float rough = n1*.5+n2*.2+n3*.3;
    float hit = uHit[i], P1 = uPaint[i];
    float r = length((cell-.5)*HALF);
    // huzmenin keten üstündeki aydınlığı
    float spot = hit*inside*smoothstep(-.02,.13,d+(rough-.5)*.10)*mix(exp(-r*r*7.),1.,.35);
    c += raw*mix(vec3(1.),uLightC[i],.78)*spot*(.95+.7*uFlash[i])*on;
    // boya
    float go = smoothstep(0.,.06,P1);
    float front = P1*.80-.19-r-(rough-.5)*mix(.62,.26,smoothstep(0.,.42,P1))+.06*go;
    float bord = d+(n1-.5)*.034+(n3-.5)*.026;
    float cov = smoothstep(0.,.018,front)*smoothstep(.010,.022,bord)*inside*go*on;
    vec3 pig = mix(uPigA[i],uPigB[i], sat(n3*.62+n4*.42+(n1-.5)*.95-.10));
    float relief = n2-texture(uDabs,(kk.yx*1.7+.43)+vec2(.006,-.006)).r;
    pig *= .66+.46*base;
    pig += (relief*.22+(n4-.5)*.07)*mix(vec3(1.),uLightC[i],.5);
    pig *= 1.-.16*(1.-smoothstep(.01,.06,front));       // ıslak kenar daha koyu
    // ışık üstünde durdukça boya yanık kalır
    float glow = .80+.18*hit+.34*uFlash[i]+.24*uShine;
    pig = pig*glow+uLightC[i]*(.05+.10*n3*n3)*(hit*.7+uFlash[i]+uShine*.9)*exp(-r*r*5.);
    float stain = smoothstep(-.09,.01,front)*(1.-cov)*smoothstep(0.,.02,bord)*inside*go*on;
    c = mix(c, c*mix(vec3(1.),uPigB[i]*1.3,.55), stain);
    c = mix(c, pig, cov);
  }
  // odaya yansıyan renk
  for(int i=0;i<6;i++){
    if(uHit[i]<=0.) continue;
    vec2 lo = vec2(float(i%3)/3., float(i/3)*.5), hi = lo+vec2(1./3.,.5);
    vec2 dv = max(max(lo-k,k-hi),0.)*vec2(ASP,1.);
    c += uLightC[i]*base*exp(-length(dv)*3.0)*(1.-on)*(1.-rim*.75)*dark*(.20*uHit[i]+.42*uFlash[i]+.26*uShine);
  }
  o = vec4(c,1.)*uAlpha;
}`;

/**
 * Tek renkli huzme: tepesi ışığın çıktığı yerde, tabanı tuvalde duran bir piramit.
 * Her pikselde ışığın içinden geçilen kalınlık hesaplanır; yelpaze kendiliğinden genişler.
 */
export const BEAM = HEAD + `
uniform sampler2D uStrokes;
uniform vec2 uO;
uniform vec4 uTarget;    // vurduğu dikdörtgen, piksel
uniform vec4 uCloth;     // tuvalin ekrandaki kutusu
uniform vec4 uCell;      // huzmenin kendi bölgesi
uniform float uFront, uPow, uSeed, uRest;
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
  float body = 1.-exp(-th/max(uFront,.04)*4.6);
  float tip = uFront>=1. ? 1. : smoothstep(0.,.42*uFront,uFront-s0);
  float fall = mix(1.35,.66,sat(s1));
  float v = body*(.34+.58*k1*k1+.34*k2*k2)*fall*tip*uPow;
  // başka bölgelerin önünden geçerken incelir, onları boyamış gibi durmaz
  vec2 c0 = min(p-uCloth.xy,uCloth.zw-p), c1 = max(uCell.xy-p,p-uCell.zw);
  float over = min(min(c0.x,c0.y), length(max(c1,0.)))/(uCloth.w-uCloth.y);
  v *= mix(1., .24*(1.-uRest), smoothstep(0.,mix(.22,.07,uRest),over));
  // vurduktan sonra tuvalin önünde şeffaflaşır; boya ve yazı net kalır
  v *= 1.-.72*uRest*smoothstep(-.02,.16,min(c0.x,c0.y)/(uCloth.w-uCloth.y));
  vec3 c = uColor*v + mix(uColor,vec3(1.),.6)*pow(v,2.6)*.30;
  o = vec4(c, v*.25);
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
