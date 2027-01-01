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
  // çok yakında ince kıl izleri de seçilir
  float close = smoothstep(2.4,5.,mag);
  if(close>0.) g += (texture(uDabs, q*vec2(17.,31.)+.61).r-.45)*.9*close;
  return c*(1.+g*.34*k) + g*.012*k;
}
`;

export const EARTH = HEAD + PLANE + `
uniform vec2 uSkyFocus, uSkySize;
uniform vec4 uClip;     // çerçevenin içi, piksel
uniform float uFrame;   // çerçeve gölgesinin gücü
uniform float uReach;   // tablonun ortasından kenarına, göğün enine oran
const float NEAR = .25, SIDE = .478;   // Dünya'nın halesi ve göğün kullanılan kenarı, ortadan uzaklık
uniform float uHaze, uAlpha, uOff;   // uOff: sergi kapanınca tablonun kararması
void main(){
  vec2 p = P();
  vec2 e = max(uClip.xy-p, p-uClip.zw);
  float inside = 1.-smoothstep(-1., .5, max(e.x,e.y));
  if(inside<=0.) discard;
  vec2 g = flatUv(p);
  // gök, tablonun iki yanına kendi boyasıyla yetişir: Dünya'dan uzaklaştıkça fırça izi biraz irileşir; iki yan hep kendi resmidir
  vec2 s = uSkyFocus + (p-uAnchor)/uSkySize;
  float w0 = s.x-uSkyFocus.x, far = max(abs(w0)-NEAR,0.), room = SIDE-NEAR-sign(w0)*(uSkyFocus.x-.5), wide = uReach-NEAR;
  if(wide>room){
    float grow = 1.+far*(wide/room-1.)/wide;
    s = vec2(uSkyFocus.x+sign(w0)*(min(abs(w0),NEAR)+far/grow), .5+(s.y-.5)/grow);
  }
  // resmin yıpranmış kenarı görünmez
  s = .022+.956*fold((s-.022)/.956);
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
uniform vec4 uLamp;        // kapanışta logoların alttan vuran ışığı: yer, yarıçap, güç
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
  gold *= uGlow;
  if(uLamp.w>0.){
    vec2 k = (P()-uLamp.xy)/uLamp.z;
    gold += t.rgb*vec3(1.,.74,.42)*uLamp.w*exp(-dot(k,k))*smoothstep(-.10,.0,rim.y/uUnit);
  }
  o = vec4(gold,t.a);
}`;

/** Müze duvarı: kirli beyaz eski sıva, yukarıdan sergi ışığı, çerçevenin gölgesi. Kapanışta aynı duvar, ışıksız. */
export const MUSEUM = HEAD + `
uniform sampler2D uTex;
uniform vec4 uRect, uWall;      // dokunun elimizdeki kesiti; duvar resminin ortası ve ölçüsü (ekran boyu cinsinden)
uniform vec2 uCenter, uHalf;   // çerçevenin ortası ve yarı ölçüsü (büyütülmemiş)
uniform float uZoom, uUnit, uGlow;
uniform float uShut;           // müze kapalı: lamba sönük, geriye loş ve soğuk bir aydınlık kalır
uniform vec4 uPool;            // logoların duvara vurduğu ışık: yer, yarıçap, güç
float box(vec2 p, vec2 b){ vec2 q = abs(p)-b; return length(max(q,0.))+min(max(q.x,q.y),0.); }
void main(){
  vec2 p = (P()-uCenter)/uZoom, q = p/uUnit, hf = uHalf/uUnit;
  // gerçek sıva: duvara sabittir, tablo yaklaştıkça onunla birlikte büyür
  vec3 wall = texture(uTex, ((q-uWall.xy)/uWall.zw+.5-uRect.xy)/uRect.zw, -.4).rgb;
  // sergi lambası: tablonun çevresinde yumuşak bir hale, kenarlara doğru koyulur
  vec2 l = (q-vec2(0.,-hf.y*.55))/(hf+vec2(.34,.42));
  float halo = exp(-dot(l,l)*.62);
  vec2 k2 = (q-vec2(0.,-hf.y-.02))/vec2(hf.x*.80,.20);
  float hot = exp(-dot(k2,k2));
  vec3 lamp = mix(vec3(.80,.80,.80), vec3(1.10,1.085,1.04), halo)+vec3(.10,.085,.05)*hot;
  vec3 c = wall*mix(lamp, vec3(.560,.555,.540)*(1.-.34*sat(dot(q,q))), uShut);
  // ışık yukarıdan gelir: çerçevenin dibi koyu ve dar, altındaki gölge geniş ve yumuşak
  float d = box(q-vec2(0.,.006), hf-.004), d1 = box(q-vec2(0.,.030), hf-.016), d2 = box(q-vec2(0.,.075), hf-.045);
  float sh = 1.-(1.-.62*exp(-max(d,0.)*95.))*(1.-.50*exp(-pow(max(d1,0.)*24.,2.)))*(1.-.34*exp(-pow(max(d2,0.)*10.,2.)));
  c *= mix(vec3(1.), mix(vec3(.10,.085,.075),vec3(.06),uShut), sh);
  c *= uGlow;
  if(uPool.w>0.){
    vec2 k = (P()-uPool.xy)/uPool.z*vec2(.72,1.05);
    c += wall*vec3(1.,.72,.42)*uPool.w*.22*(exp(-dot(k,k)*2.4)+.30*exp(-dot(k,k)*.45));
  }
  o = vec4(c,1.);
}`;

/** Müze etiketi: boş, eski pirinç levha ve iki vidası (label.webp). Yalnız ışığını, tonunu ve duvara düşen gölgesini burası verir; deliklerinin içinden duvar görünür. */
export const PLAQUE = HEAD + `
uniform sampler2D uTex, uDabs;
uniform vec2 uAt, uSize;    // orta ve ölçü, piksel
uniform float uGlow, uTilt; // uTilt: sağ vidası düşünce sol vidadan sarkma açısı
uniform vec3 uScrew;       // düşen vida: yerinden uzaklığı ve dönüşü
uniform float uLit;        // sağındaki logoların sıcak ışığı
uniform float uShut;       // müze kapalı
const float ROUND = .10, PIN = .2565, HOLE = .064, HEAD_R = .108;
const vec4 PLATE = vec4(12.,12.,1024.,230.)/vec4(1168.,256.,1168.,256.), SCREW = vec4(1060.,12.,96.,96.)/vec4(1168.,256.,1168.,256.);
float box(vec2 p, vec2 b, float r){ vec2 q = abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
// Vidanın başı: v, ortasından uzaklık; a, yarığının duruşu.
vec4 screw(vec2 v, float a){
  float c = cos(a), s = sin(a);
  v = vec2(c*v.x+s*v.y, -s*v.x+c*v.y)/(2.*HEAD_R);
  if(max(abs(v.x),abs(v.y))>.55) return vec4(0.);
  return texture(uTex, SCREW.xy+(v+.5)*SCREW.zw);
}
void main(){
  float H = uSize.y;
  vec2 p0 = (P()-uAt)/H, hs = uSize*.5/H;
  vec2 pin = vec2(-hs.x+PIN,0.), dn = vec2(sin(uTilt),cos(uTilt));
  vec2 p = pin+vec2(dn.y*(p0.x-pin.x)+dn.x*(p0.y-pin.y), dn.y*(p0.y-pin.y)-dn.x*(p0.x-pin.x));
  float px = 1./H;
  bool gone = uScrew.y!=0. || uTilt!=0.;
  // gölge: levhanın dibinde ince ve koyu, altında geniş ve yumuşak; ışık çerçeveninki gibi yukarıdan gelir
  float d = box(p,hs,ROUND);
  float sh = max(box(p-dn*.055,hs-.025,ROUND),0.), far = max(box(p-dn*.17,hs-.07,.14),0.);
  float shade = 1.-(1.-.74*exp(-sh*sh*520.))*(1.-.42*exp(-far*far*26.));
  vec2 uv = p/(2.*hs)+.5;
  vec4 t = max(abs(p.x)-hs.x,abs(p.y)-hs.y)<.05 ? texture(uTex, PLATE.xy+uv*PLATE.zw, -1.) : vec4(0.);
  vec3 c = t.rgb;
  // boş delikten levhanın arkasındaki loş duvar görünür
  float bore = 1.-smoothstep(HOLE-.01,HOLE+.03,length(vec2(abs(p.x)-hs.x+PIN,p.y)));
  shade = max(shade, .80*bore);
  // vidalar: sol hep yerindedir, sağ düşene kadar
  vec4 v = screw(p-pin, .35);
  if(!gone) { vec4 r = screw(p+pin, -.62); v = v+r*(1.-v.a); }
  float seat = length(vec2(abs(p.x)-hs.x+PIN,p.y-.012));
  if(!gone||p.x<0.) c *= 1.-.45*exp(-pow(max(seat-HEAD_R,0.)*26.,2.));
  c = c*(1.-v.a)+v.rgb*.92;
  float on = t.a+v.a*(1.-t.a);
  // mat, çerçevenin eskitilmiş altınında: geniş parlaklıklar söner, ince çizikler ve aşınma belirginleşir
  float L = luma(c)/max(on,.001);
  float soft = luma(texture(uTex, PLATE.xy+uv*PLATE.zw, 2.).rgb);
  c *= 1.60/(1.+.95*L)*vec3(.92,.895,.92);
  c *= 1.+t.a*(1.-v.a)*clamp((luma(t.rgb)-soft)*4.2,-.42,.46);
  // sergi lambası yukarıdadır: üst kenar biraz aydınlık, alt kenar gölgede
  c *= mix(1.,mix(1.10,.80,smoothstep(-.5,.5,p0.y)),1.-uShut);
  c *= mix(1.,.90,uShut);
  // ışık logolardan gelir: etiketin onlara bakan üst yanı aydınlıktır, aşağısı loşluğa iner
  vec2 lk = (p0-vec2(.62,.14))*vec2(.31,.27);
  vec3 light = vec3(uGlow)*mix(vec3(1.),vec3(.92,.97,1.06),uShut)+vec3(1.,.80,.52)*uLit*.42*exp(-dot(lk,lk)*1.5);
  o = vec4(c*light, on+shade*(1.-on));
  if(gone){
    // etiketin yıllarca durduğu yer duvarda soluk bir iz bırakmıştır
    float n1 = textureLod(uDabs, p*.23+.17, 4.5).r-.45;
    float d0 = box(p0,hs,ROUND), rest = 1.-on;
    float mark = 1.-smoothstep(-.03,.03,d0), rimd = exp(-abs(d0)*30.);
    o.rgb += vec3(.82,.76,.62)*mark*(.030+.018*n1)*(1.-shade)*rest*uGlow;
    o.a = max(o.a, rest*rimd*.26);
    // vidanın duvarda kalan yuvası
    float plug = 1.-smoothstep(.030-px,.030+px,length(p0+pin));
    o = mix(o, vec4(vec3(.006),1.), plug*(1.-on)*.8);
    // düşen vida
    vec4 f = screw(p0+pin-uScrew.xy, uScrew.z-.62);
    f.rgb *= vec3(.80,.70,.58)*uGlow;
    o = f+o*(1.-f.a);
  }
}`;

/** Çerçevenin üstünden atılmış toz örtüsü: kumaşın kendi kıvrımları, çerçeveye, tabloya ve duvara düşen gölgesi. */
export const SHEET = HEAD + `
uniform sampler2D uTex;
uniform vec4 uBox;        // sol üst köşe ve ölçü, piksel
uniform float uUnit, uGlow;
uniform vec4 uLamp;       // logoların ışığı: yer, yarıçap, güç
vec2 at(vec2 p){
  vec2 u = (p-uBox.xy)/uBox.zw;
  // ağır kumaş: yalnız sarkan eteği belli belirsiz soluk alır
  float hem = smoothstep(.15,1.,u.y);
  return u+vec2(sin(uTime*.55+u.y*4.),.5*cos(uTime*.43+u.x*5.))*.0011*hem;
}
float cover(vec2 u, float lod){
  vec2 e = max(-u,u-1.);
  return textureLod(uTex,clamp(u,0.,1.),lod).a*(1.-smoothstep(0.,.03,max(e.x,e.y)));
}
void main(){
  vec2 p = P(), u = at(p);
  vec4 t = max(abs(u.x-.5),abs(u.y-.5))<.5 ? texture(uTex,u) : vec4(0.);
  float a = t.a;
  vec3 c = t.rgb/max(a,.01);
  // kıvrımların arası loşlukta biraz daha koyulur
  c *= mix(.26,1.10,smoothstep(.40,.86,luma(c)))*mix(.86,1.06,sat(u.x*.7+u.y*.5));
  vec2 k = (p-uLamp.xy)/uLamp.z;
  c *= vec3(1.,.97,.93)*uGlow+vec3(1.,.72,.40)*uLamp.w*exp(-dot(k,k));
  // gölge: dibinde koyu ve dar, uzakta yumuşak ve geniş
  float l = log2(float(textureSize(uTex,0).y)/uBox.w*uUnit/900.);
  float sh = cover(at(p-vec2(.004,.007)*uUnit),l+3.0)*.66;
  sh = max(sh, cover(at(p-vec2(.009,.017)*uUnit),l+4.6)*.56);
  sh = max(sh, cover(at(p-vec2(.016,.032)*uUnit),l+5.8)*.42);
  o = vec4(c*a, a+(1.-a)*sh);
}`;

export const NEWTON = HEAD + PLANE + `
uniform sampler2D uIdeaTex;
uniform vec4 uIdeaRect;
uniform float uIdea, uDim, uTall;
uniform vec3 uShake;       // elma koparken ve yerine otururken titreyen yapraklar: yer ve güç
uniform vec3 uAir;         // çayır seyredilirken: esinti, ışığın gücü, seyredilen pay (0..1)
uniform float uOver;       // 1: yalnız elmanın önünde kalan yapraklar çizilir, elma altlarından sarkar
void main(){
  vec2 u = deepUv(flatUv(P()));
  if(uShake.z>0.){
    vec2 b = (u-uShake.xy+vec2(0.,.018))*vec2(16./9.,1.);
    float near = uShake.z*exp(-dot(b,b)*420.)*(1.-smoothstep(.0,.045,b.y));
    u += near*vec2(.0024*sin(uTime*13.+b.x*60.+b.y*35.), .0030*sin(uTime*11.+b.x*75.));
  }
  // dallar hafifçe salınır (düşecek elmanın dalı durur), sağdaki gök ağır ağır kayar
  float crown = (1.-smoothstep(.6,1.,length((u-vec2(.2,.29))/vec2(.22,.36))))*smoothstep(.02,.07,length((u-uShake.xy)*vec2(16./9.,1.)));
  u += uAir.x*crown*vec2(.0012*sin(uTime*1.1+u.x*38.+u.y*21.)+.0006*sin(uTime*1.9+u.y*57.), .0009*sin(uTime*1.4+u.x*44.+1.3));
  u.x -= .014*uAir.z*smoothstep(.42,.66,u.x)*(1.-smoothstep(.40,.55,u.y));
  vec3 c = beyond(u, u.y<.5?1.5:9.);
  // kendi pikselinden fazla büyüyünce kenarlar keskinleşir
  float big = smoothstep(1.,1.7,uSize.y/uTexPx.y);
  if(big>0. && u.x>.02 && u.y>.02 && u.x<.98 && u.y<.98) c = max(c+(c-textureLod(uTex,(u-uRect.xy)/uRect.zw,1.6).rgb)*.6*big,0.);
  vec2 h = (u-uIdeaRect.xy)/uIdeaRect.zw;
  if(uIdea>0. && h.x>0. && h.y>0. && h.x<1. && h.y<1.){
    vec4 t = texture(uIdeaTex,h);
    c = mix(c, t.rgb/max(t.a,.001), t.a*uIdea);
  }
  c = bristle(c,u);
  c *= 1.12;
  // bulutların aralığından süzülen ışık tepelerin üstünden geçer, ufuk ısınır
  float sun = (u.x-mix(.28,1.02,uAir.z))/.2, low = (u.y-.55)/.085;
  c *= 1.+uAir.y*(.34*exp(-sun*sun)*smoothstep(.50,.62,u.y)-.07);
  c += uAir.y*uAir.z*vec3(.050,.030,.012)*exp(-low*low)*smoothstep(.36,.7,u.x);
  // dikey ekranda toprak, resim bitmeden gölgeye girer
  c *= 1.-uTall*.9*smoothstep(.905,1.02,u.y);
  float leaf = uOver>.5 ? smoothstep(.13,.21,c.g)*smoothstep(-.03,.02,c.g-c.r)*(1.-smoothstep(uShake.y-.004,uShake.y+.002,u.y)) : 1.;
  o = vec4(c*(1.-uDim),1.)*leaf;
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
uniform float uKin;        // ağaçtayken 1: rengi ve parlaması resimdeki öbür elmalarınkiyle bir olur, sapı görünür
const vec2 MID = vec2(.5,.55);
void main(){
  // s: ekrandaki duruşu, a: kabuğun dönmüş hali; dönüş gövdenin ortasındandır ki elma yalpalamasın
  vec2 s = (P()-uCenter)/uPx + .5;
  float cs = cos(uRot), sn = sin(uRot);
  vec2 a = mat2(cs,-sn,sn,cs)*(s-MID) + MID;
  if(a.x<=0.||a.y<=0.||a.x>=1.||a.y>=1.) discard;
  vec4 t = texture(uApple,a);
  vec3 skin = t.rgb;
  if(uRot!=0.){
    // ışık elmayla dönmez: resimdeki parlama ve gölge kabuktan ayrılır, ışığa bakan yerine geri konur
    float on = smoothstep(0.,.35,2.*abs(sin(uRot*.5)));
    vec2 twin = vec2(1.-a.x,a.y+.05);
    float old = 1.-smoothstep(.50,1.,length((a-vec2(.665,.40))/vec2(.21,.18)));
    skin = mix(skin, texture(uApple,twin).rgb, old*on);
    float lod = log2(float(textureSize(uApple,0).x)/13.);
    vec4 l0 = mix(textureLod(uApple,a,lod), textureLod(uApple,twin,lod), old), l1 = textureLod(uApple,s,lod);
    float k = (luma(l1.rgb)*l0.a)/max(luma(l0.rgb)*l1.a,.002);
    skin *= mix(1., clamp(k,.45,1.8), on*smoothstep(.25,.75,min(l0.a,l1.a)));
    float now = 1.-smoothstep(.45,1.,length((s-vec2(.672,.395))/vec2(.17,.15)));
    skin = mix(skin, texture(uApple,s).rgb, now*on);
  }
  skin *= mix(vec3(.72,.62,.62), vec3(1.), uLight);
  float mag = uPx/float(textureSize(uApple,0).x);
  float det = texture(uDabs, a*4.1).r*.6+texture(uDabs, a.yx*9.7+.3).r*.4;
  skin *= 1.+(det-.45)*.42*smoothstep(1.,2.6,mag);
  // göz parlaklığa alışır: ışığın çevresinden uzaklaştıkça kabuk önce kararır
  float r = length((s-vec2(.6839,.3844))*vec2(1.,1.15));
  float dark = 1.-uGloom*smoothstep(.02,.30,r+uGloom*.16);
  skin *= dark;
  // gözlemevinde ay ışığı yukarıdan vurur, altı masanın gölgesinde kalır
  skin *= mix(vec3(1.), mix(vec3(1.30,1.25,1.26), vec3(.34,.33,.44), smoothstep(.12,.98,s.y+(.5-s.x)*.22)), uMoon);
  float a1 = t.a;
  if(uKin>0.){
    vec2 k = (s-vec2(.685,.36))/vec2(.075,.095);
    vec3 kin = mix(skin*vec3(1.20,1.75,1.05), vec3(1.93,.58,.31)*luma(skin)*1.42, .72)*mix(.84,1.12,smoothstep(.15,.75,s.x))+vec3(.006,.010,.002);
    kin += vec3(.62,.50,.40)*exp(-pow(dot(k,k),1.5));
    skin = mix(skin, kin, uKin);
    float stem = (1.-smoothstep(.013,.030,abs(a.x-.5-.10*pow(.24-a.y,2.)*4.)))*(1.-smoothstep(.19,.24,a.y))*uKin;
    skin = mix(skin, vec3(.17,.125,.055)*(1.-t.a*.5), stem);
    a1 = max(a1, stem);
    skin *= a1/max(t.a,a1);
  }
  o = vec4(skin,a1)*uAlpha;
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
uniform float uHit[6], uOpen[6], uLit[6], uFlash[6], uGain[6];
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
    room += mix(vec3(.72),uLightC[i],.62)*uGain[i]*uLit[i]*(.62+1.5*near)*(1.+.12*uShine);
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
      float e = length(v/uSpot[i].zw)/uOpen[i];
      // ışığın cam içinden taşıdığı ince damarlar
      float st = textureLod(uStrokes, vec2(v.y*.62+float(i)*.37, v.x*.16+.2), 3.).r;
      e += ((n-.45)*.42+(st-.55)*.16)*smoothstep(.3,.9,e);
      // son ışıktan sonra lekeler birbirine kavuşur
      float m = (1.-smoothstep(.72+.30*uShine,1.42+.85*uShine,e))*uHit[i];
      float core = exp(-e*e*1.1);
      vec3 col = mix(uToneA[i], uToneB[i], sat(core*1.12+(st-.55)*.60+(n-.45)*.40));
      col *= 1.+.22*(st-.55);
      col += uLightC[i]*(.02*core+uFlash[i]*(.14+.40*core));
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
  v *= 1.-smoothstep(.80,1.,f.y)*(uCloth.w>0. ? smoothstep(.80,1.,uFront) : step(.999,uFront))*.8;
  vec2 c0 = min(p-uCloth.xy,uCloth.zw-p);
  v *= 1.-uRest*.93*smoothstep(-.10,.10,min(c0.x,c0.y)/max(1.,uCloth.w-uCloth.y));
  vec3 c = uColor*v + mix(uColor,vec3(1.),.6)*pow(v,2.4)*.22;
  o = vec4(c, sat(v*.25));
}`;

/** Ay ışığındaki gözlemevi. Gezegenler odaya kendi renklerini, yazılar yumuşak bir gölge bırakır. */
/** 13-gokyuzu: uzayda ekranı kaplar, odada kubbenin arkasında kalır. */
export const SKY = HEAD + `
uniform sampler2D uTex, uDabs;
uniform vec4 uRect;
uniform vec2 uAt, uSize;
uniform float uTexPx;
void main(){
  vec2 u = .5+(P()-uAt)/uSize;
  // resmin bittiği yerde gök aynalanarak sürer
  vec2 lo = uRect.xy+.002, hi = uRect.xy+uRect.zw-.002;
  u = abs(u-lo)+lo; u = hi-abs(hi-u);
  vec3 c = texture(uTex,(u-uRect.xy)/uRect.zw).rgb;
  float k = smoothstep(.9,2.6,uSize.y/uTexPx);
  if(k>0.) c *= 1.+(texture(uDabs,u*vec2(16./9.,1.)*5.3).r-.45)*.22*k;
  o = vec4(c,1.);
}`;

/** Gözlem odası; göğün yeri saydamdır. */
export const OBSERVATORY = HEAD + PLANE + `
uniform float uUnit, uBeamW, uFruit, uNear, uHush;   // uNear: burnumuzun dibindeyken 1. uHush: odanın loşlaşması
uniform vec4 uBeam;               // kubbenin ortası ve elmanın masaya değdiği nokta
float candle(vec2 u, vec2 at, float s){
  vec2 d = (u-at)*vec2(16./9.,1.);
  float f = .82+.13*sin(uTime*7.3+s*9.)+.10*sin(uTime*12.7+s*17.);
  return exp(-dot(d,d)*46.)*f;
}
void main(){
  vec2 p = P();
  vec2 u = deepUv(flatUv(p));
  float off = max(max(-u.x,u.x-1.),max(-u.y,u.y-1.));
  vec2 at = (fold(u)-uRect.xy)/uRect.zw;
  // küçültülürken net katman seçilir; kendi pikselinden fazla büyüyünce kenarlar keskinleştirilir ki oda hiç flulaşmasın
  vec4 t = texture(uTex,at,-.6);
  float mag = uSize.y/uTexPx.y;
  // çok yakında keskinleştirme kenarlara hale çizer; orada yerini fırça izine bırakır
  float big = smoothstep(.95,1.8,mag)*(1.-.65*smoothstep(2.4,5.,mag));
  if(big>0.){
    vec4 b = textureLod(uTex,at,1.7);
    t.rgb = clamp(t.rgb+(t.rgb-b.rgb*t.a/max(b.a,.02))*.8*big,0.,t.a);
  }
  if(t.a<.003) discard;
  vec3 raw = bristle(t.rgb,u)*t.a/max(t.a,.001)*exp(-max(off,0.)*4.);
  // yakındaki kiriş ve teleskop göğe karşı koyu bir siluettir
  vec3 c = raw*mix(1.02,.55,uNear);
  // kubbeden inen yıldız ışığı: açıklığın çevresi ve üst raflar serin
  float open = exp(-pow(max(u.y-.36,0.)*3.4,2.))*exp(-pow((u.x-.5)*2.1,2.));
  c += raw*vec3(.26,.38,.62)*open*.55;
  // herkes giderken oda susar: mumlar kısılır, yalnız masaya inen ışık kalır
  c *= mix(1.,.40,uHush);
  // masaya inen huzme
  float s = (p.y-uBeam.y)/(uBeam.w-uBeam.y);
  float x = (p.x-mix(uBeam.x,uBeam.z,s))/uBeamW;
  float w = mix(.12,mix(.155,.115,uHush),sat(s));
  float g = textureLod(uDabs, p/uUnit*vec2(.55,.32)+vec2(uTime*.006,-uTime*.009), 2.5).r;
  float shaft = (1.-smoothstep(w*.2,w,abs(x)))*smoothstep(.40,.62,s)*(1.-smoothstep(.94,1.2,s))*t.a;
  c += vec3(.42,.55,.86)*shaft*(.030+.085*g)*(1.+2.6*uHush);
  c += raw*shaft*vec3(.55,.64,.80)*(.75+mix(-.1,1.0,smoothstep(.75,1.,s))*uHush);
  // elmanın çevresindeki masa: ışık havuzu ve elmanın gölgesi
  vec2 e = (p-uBeam.zw)/uFruit;
  c += raw*vec3(.95,1.0,1.1)*exp(-dot(e*vec2(.42,1.5),e*vec2(.42,1.5)))*.55*(1.+1.3*uHush);
  // yakından bakınca göz ışığa alışır: masa beyaza patlamaz
  c *= mix(1.,.40,smoothstep(.12,1.0,uFruit/uUnit));
  vec2 g1 = (e-vec2(-.01,-.045))*vec2(2.9,14.), g2 = (e-vec2(-.16,-.05))*vec2(1.6,8.);
  c *= (1.-.92*exp(-dot(g1,g1)))*(1.-.55*exp(-dot(g2,g2)));
  // mumlar hafifçe titrer
  float fire = candle(u,vec2(.181,.54),1.)+candle(u,vec2(.355,.545),2.)+candle(u,vec2(.241,.725),3.)+candle(u,vec2(.818,.54),4.);
  c += raw*vec3(1.,.56,.22)*fire*.62*(1.-.55*uHush);
  o = vec4(c,t.a);
}`;

/** Bir şeyin değdiği yerdeki yumuşak gölge. */
export const SHADE = HEAD + `
uniform vec4 uBox;
uniform float uA;
void main(){
  vec2 d = (P()-uBox.xy)/uBox.zw*2.;
  o = vec4(0.,0.,0.,uA*exp(-dot(d,d)*1.5));
}`;

export const THING = HEAD + `
uniform sampler2D uTex;
uniform vec4 uRect, uTurn;        // dokudaki kutu; açının cos/sin'i, yana dönüşün cos/sin'i
uniform vec2 uAt, uMoon;
uniform float uScale, uLit, uCool, uAlpha, uFlat, uLive;
uniform float uKind;              // 1 kum saati, 2 cep saati: ikisinde de zaman geri akar
float hash(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float hand(vec2 v, vec2 d, float len, float w){
  float along = dot(v,d), across = abs(d.x*v.y-d.y*v.x);
  float taper = w*mix(1.25,.35,sat(along/len));
  return (1.-smoothstep(taper,taper+.028,across))*step(-.12,along)*(1.-smoothstep(len,len+.03,along));
}
void main(){
  vec2 q = (P()-uAt)/uScale;
  vec2 dir = q/max(length(q),1e-4);
  q.y /= uFlat;
  q = vec2(uTurn.x*q.x+uTurn.y*q.y, -uTurn.y*q.x+uTurn.x*q.y);
  // yana dönen karton: enine daralır, bir kenarı uzaklaşır
  float k = 1.+q.x*uTurn.w*1.1;
  q = vec2(q.x/uTurn.z, q.y)*k;
  vec2 uv = q*vec2(9./16.,1.);
  vec2 room = uRect.zw*.5;
  if(abs(uv.x)>room.x||abs(uv.y)>room.y) discard;
  vec2 at = uRect.xy+uRect.zw*.5+uv;
  vec4 t = texture(uTex, at, -.6);
  if(uKind>1.5){
    // kadranın eğik düzlemi: XII yönü ve III yönü (1600 ölçekte piksel)
    vec2 d = (at-vec2(.86225,.746))*vec2(1600.,900.);
    vec2 U = vec2(24.7,-25.6), V = vec2(35.8,18.);
    float det = U.x*V.y-U.y*V.x;
    vec2 v = vec2(d.x*V.y-d.y*V.x, U.x*d.y-U.y*d.x)/det;
    float turn = -uTime*.9*uLive;
    float m = 1.75+turn, h = 5.1+turn/12.;
    float ink = max(hand(v,vec2(cos(m),sin(m)),.98,.030), hand(v,vec2(cos(h),sin(h)),.62,.045));
    float drop = max(hand(v-vec2(-.05,.03),vec2(cos(m),sin(m)),.98,.03), hand(v-vec2(-.05,.03),vec2(cos(h),sin(h)),.62,.045));
    ink = max(ink, 1.-smoothstep(.075,.105,length(v)));
    t.rgb = mix(t.rgb*(1.-.22*drop), vec3(.13,.09,.06), ink*.95);
    t.rgb = mix(t.rgb, vec3(.55,.40,.26), 1.-smoothstep(.03,.055,length(v)));
  } else if(uKind>.5){
    // kum, alttaki tepeden boğaza ve üst hazneye doğru yükselir
    vec2 g = (at-uRect.xy)/uRect.zw;
    float s = (.655-g.y)/.27;
    vec2 cell = floor(vec2((g.x-mix(.452,.509,s))*390./1.7, g.y*567./2.4+uTime*26.));
    float n = hash(cell);
    float stream = step(0.,s)*step(s,1.)*step(abs((g.x-mix(.452,.509,s))*390.), mix(4.5,3.2,s))*step(.30,n);
    float s2 = (.352-g.y)/.13;
    vec2 c2 = floor(vec2(g.x*390./2.2, g.y*567./2.6+uTime*15.));
    float n2 = hash(c2+7.);
    float spray = step(0.,s2)*step(s2,1.)*step(abs(g.x-.515)*390., 5.+34.*s2*(1.-.35*s2))*step(.70+.27*s2,n2);
    float s3 = (.70-g.y)/.12;
    vec2 c3 = floor(vec2(g.x*390./2.2, g.y*567./2.6+uTime*9.));
    float lift = step(0.,s3)*step(s3,1.)*step(abs(g.x-.45)*390., 46.*(1.-s3)+3.)*step(.86,hash(c3+3.));
    float sand = max(stream,max(spray,lift))*smoothstep(0.,.25,uLive);
    t = mix(t, vec4(mix(vec3(.66,.54,.36),vec3(.98,.90,.72),fract(n*7.+n2*3.)),1.), sand*.95);
  }
  if(t.a<.004) discard;
  float side = dot(dir,uMoon)*smoothstep(0.,uRect.w*.5,length(q));
  float lit = uLit*(1.+.30*side);
  // mum ışığında sıcak, kubbeye yaklaştıkça serin
  vec3 c = t.rgb*mix(vec3(1.0,.88,.72), vec3(.66,.78,1.02), uCool)*lit;
  c += t.rgb*vec3(.42,.56,.9)*max(side,0.)*(.10+.22*uCool)*uLit;
  // koyular odanın karanlığına iner
  c *= mix(.80,1.08,smoothstep(.05,.6,luma(t.rgb)));
  o = vec4(c,t.a)*uAlpha;
}`;

/** Çerçeveli sertifika: uzayda dönen düz bir levha. Işık kubbeden gelir; altındaki boşluğa yumuşak bir gölge düşer. */
export const CERTIFICATE = HEAD + `
uniform sampler2D uTex;
uniform vec4 uRect;               // dokudaki kutu
uniform vec3 uU, uV;              // levhanın sağa ve aşağıya bakan kenarlarının uzaydaki yönü
uniform vec2 uAt, uMoon;
uniform float uW, uAspect, uLit, uCool, uAlpha, uShadow;
/** Ekrandaki noktanın levhadaki yeri (eni 1): bakış ışınıyla levhanın kesiştiği yer. */
vec2 onto(vec2 p){
  const float D = 2.6;
  vec2 a = uU.xy-p*uU.z/D, b = uV.xy-p*uV.z/D;
  return vec2(p.x*b.y-p.y*b.x, a.x*p.y-a.y*p.x)/(a.x*b.y-a.y*b.x);
}
void main(){
  vec2 p = (P()-uAt)/uW;
  vec2 q = onto(p);
  vec2 half_ = vec2(.5,.5/uAspect);
  // gölge: levhanın biraz altında ve gerisinde
  vec2 s = abs(onto(p-vec2(.006,.050)))-half_+.045;
  float drop = length(max(s,0.))+min(max(s.x,s.y),0.);
  float shade = uShadow*(1.-smoothstep(-.035,.095,drop));
  vec2 g = q*vec2(1.,uAspect)+.5;
  vec2 dx = dFdx(g), dy = dFdy(g);
  // küçük yazılar okunsun diye piksel başına dört örnek
  vec4 t = vec4(0.);
  vec2 k = vec2(.125,.375);
  for(int i=0;i<4;i++){
    k = vec2(k.y,-k.x);
    vec2 at = clamp(g+dx*k.x+dy*k.y, 0., 1.);
    t += texture(uTex, uRect.xy+uRect.zw*at, -.9);
  }
  t *= .25;
  vec2 e = abs(g-.5)-.5;
  float edge = max(e.x/max(length(vec2(dx.x,dy.x)),1e-5), e.y/max(length(vec2(dx.y,dy.y)),1e-5));
  t *= 1.-smoothstep(-.6,.6,edge);
  if(t.a+shade<.004) discard;
  // yüzü ışığa döndükçe açılır, yana döndükçe koyulur; üstü altından biraz aydınlıktır
  vec3 n = normalize(cross(uU,uV));
  float face = .74+.26*abs(n.z)+.5*dot(n.xy,uMoon)*sign(n.z);
  float lit = uLit*face*(1.05-.13*g.y+.05*dot(g-.5,uMoon));
  vec3 tint = mix(vec3(1.,.93,.84), vec3(.84,.90,1.), uCool);
  vec3 c = t.rgb*tint*lit;
  // üst kenarın pahında kubbenin serin ışığı
  c += t.rgb*vec3(.35,.48,.75)*exp(-g.y*30.)*.35*uLit;
  o = vec4(c, t.a+shade*(1.-t.a))*uAlpha;
}`;
export const PLANET = HEAD + `
uniform sampler2D uTex, uDabs;
uniform vec3 uSrc, uGlow;         // dokudaki merkez ve yarıçap; atmosferinin rengi
uniform vec2 uAt;
uniform float uR, uRing, uSpin, uRoll, uFar;
const vec3 L = vec3(.625,-.600,.500);   // hepsine aynı yıldızdan, sağ üstten gelen ışık
void main(){
  vec2 d = (P()-uAt)/uR;
  float r = length(d);
  float cs = cos(uRoll), sn = sin(uRoll);
  vec2 q = vec2(cs*d.x+sn*d.y, -sn*d.x+cs*d.y);
  float a = 1.-smoothstep(1.-1.6/uR,1.,r);
  float z = sqrt(max(0.,1.-r*r));
  if(uRing<.5 && r<1.){
    vec3 n = vec3(q.x*cos(uSpin)+z*sin(uSpin), q.y, z*cos(uSpin)-q.x*sin(uSpin));
    if(n.z<0.) n.xy = normalize(n.xy);
    q = n.xy;
  }
  vec4 t = vec4(0.);
  float texR = uSrc.z*float(textureSize(uTex,0).y);
  if(uRing>.5 ? max(abs(q.x)-1.82,abs(q.y)-1.02)<0. : r<1.)
    t = textureLod(uTex, uSrc.xy+q*uSrc.z*.975*vec2(9./16.,1.), max(0.,log2(texR/uR)-.35));
  if(uRing<.5) t = vec4(t.rgb/max(t.a,.5),1.)*a;
  // burnunun dibindeyken bulanıklık yerine boya dokusu görünür
  float mag = smoothstep(.9,2.4,uR/texR);
  if(mag>0.) t.rgb *= 1.+mag*((texture(uDabs,q*.83+.1).r-.45)*.34+(texture(uDabs,q.yx*2.3+.4).r-.45)*.30);
  // gündüz yüzü, yumuşak bir geçiş ve geceye karışan arka yüz
  float sun = dot(vec3(d,z),L);
  float day = r<1. ? smoothstep(-.14,.62,sun) : mix(.16,1.,smoothstep(-1.4,.6,dot(d,L.xy)));
  vec3 c = t.rgb*mix(vec3(.030,.034,.055),vec3(1.24,1.20,1.13),day*mix(.75,1.,day));
  // atmosfer: yalnız aydınlık kenarda, ince bir çizgi
  float edge = smoothstep(.90,1.,r)*step(r,1.);
  c += uGlow*edge*edge*.30*t.a*smoothstep(-.05,.6,sun);
  float alpha = t.a;
  // uzaktakiler göğün mavisine doğru solar
  c = mix(c, vec3(.045,.075,.145)*alpha+c*.42, uFar*.42);
  float air = exp(-max(r-1.,0.)*34.)*(1.-smoothstep(1.10,1.18,r))*(1.-t.a)*smoothstep(-.25,.75,dot(d,L.xy));
  c += uGlow*air*.24*(1.-.4*uFar);
  o = vec4(c,alpha);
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

/** Küçük bir yüzeye çizilmiş olanı ekrana büyütür. */
export const VEIL = HEAD + `
uniform sampler2D uTex;
uniform vec4 uPart;   // pikselden dokuya oran ve dokunun kullanılan son noktası
void main(){ o = texture(uTex, min(gl_FragCoord.xy*uPart.xy, uPart.zw)); }`;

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

/**
 * Hikâye yazıları. ORDER: harfin bir noktasının kurulma ve çözülme sırası (0..1); hem harf hem zerre bunu kullanır,
 * o yüzden zerre tam silinen noktadan kalkar. Çoğu yazı boyunca süpürme, biraz leke, biraz kum tanesi.
 */
const ORDER = `
uniform vec4 uBox, uInk, uForm, uFade;
uniform vec2 uGo;        // kurulma ve çözülme
uniform float uEm, uAlpha;
const float FLY = .62;   // bir zerrenin yolda geçirdiği pay
const float ROOM = .06;
float hash(ivec2 v){ uvec2 q = uvec2(v)*uvec2(1597334677u,3812015801u); uint n = (q.x^q.y)*1597334677u; return float(n>>8)/16777215.; }
float soft(vec2 p){ vec2 i = floor(p), f = p-i; f = f*f*(3.-2.*f); ivec2 k = ivec2(i);
  return mix(mix(hash(k),hash(k+ivec2(1,0)),f.x),mix(hash(k+ivec2(0,1)),hash(k+ivec2(1,1)),f.x),f.y); }
float order(vec2 p, vec4 s){
  vec2 u = clamp((p-uInk.xy)/uInk.zw, 0., 1.);
  float k = dot(vec3(u, abs(2.*u.x-1.)), s.xyz)+s.w;
  float blot = soft(p/uEm*3.1+7.)*.6+soft(p/uEm*8.3+31.)*.4;
  float sand = hash(ivec2(floor(p/max(1.25,uEm*.017)))+97);
  return clamp(k*.62+blot*.26+sand*.12, 0., 1.);
}
float built(){ return uGo.x*(1.+FLY+ROOM); }
float loose(){ return uGo.y*(1.+FLY+ROOM); }
`;

export const LETTERS = HEAD + ORDER + `
uniform sampler2D uText, uHaze;
uniform float uShade;
void main(){
  vec2 p = P()-uBox.xy;
  if(p.x<0.||p.y<0.||p.x>uBox.z||p.y>uBox.w) discard;
  float on = 1.;
  float air = 1.;
  if(uGo.x<1.||uGo.y>0.){
    float a = order(p,uForm)+FLY, b = order(p,uFade);
    on = smoothstep(a, a+.03, built())*(1.-smoothstep(b, b+.03, loose()));
    air = smoothstep(a-.12, a+.2, built())*(1.-smoothstep(b-.1, b+.2, loose()));
    if(uGo.x>=1.) { on = 1.-smoothstep(b, b+.03, loose()); air = 1.-smoothstep(b-.02, b+.2, loose()); }
  }
  float ink = texture(uText, p/uBox.zw).r*on*uAlpha;
  vec4 h = texture(uHaze, p/uBox.zw);
  float dark = h.g*uShade*uAlpha;
  dark = max(0., dark+(hash(ivec2(gl_FragCoord.xy))-.5)*.008*step(.004,dark));
  // mürekkep: sıcak fildişi, baskıdaki gibi çok hafif oynar
  vec3 c = vec3(.965,.895,.725)*(.897+.065*soft(p/uEm*5.));
  vec3 glow = vec3(1.,.80,.50)*h.r*.158*air*uAlpha*(1.-ink);
  o = vec4(c*ink+glow, 1.-(1.-dark)*(1.-ink));
}`;

export const GRAINS_VERT = `#version 300 es
precision highp float;
precision highp int;
layout(location=0) in vec2 aHome;
layout(location=1) in vec4 aR;
uniform vec2 uRes;
uniform vec3 uCome, uLeave, uTint[6];
uniform vec4 uRay, uWide;
uniform float uDrawn, uPx;
out vec4 vC;
${ORDER}
// Komşu zerreler birlikte kıvrılır: toz, dumanın içinde ince teller gibi akar.
vec2 curl(vec2 p, float k, vec4 r){
  vec2 q = p/uEm;
  float a = (soft(q*1.1+vec2(k*1.5,3.))+soft(q*2.7+vec2(9.,k*2.1))*.5)*8.4;
  float b = r.x*6.283;
  return (vec2(cos(a),sin(a))*(.55+.5*r.y)+vec2(cos(b),sin(b))*.32*r.z)*uEm;
}
void main(){
  float a = order(aHome,uForm), b = order(aHome,uFade);
  float in1 = built(), out1 = loose();
  vec2 u = clamp((aHome-uInk.xy)/uInk.zw, 0., 1.);
  float side = 2.*u.x-1.; side = side/(abs(side)+.22)*1.2;
  vec3 gold = mix(vec3(1.,.78,.43), vec3(1.,.91,.69), aR.w);
  vec3 c = gold;
  vec2 pos = aHome;
  float on = 0.;
  float big = 1.;
  if(out1<=b){
    // toplanış: uzaktan gelir, yavaşlayarak harfteki yerine konar ve harfe karışır
    float k = (in1-a)/FLY;
    if(k>0.){
      float left = pow(1.-min(k,1.), 2.1);
      vec2 way = uCome.xy*vec2(uCome.z>.5?side:1.,1.)*(.35+.95*aR.x);
      pos = aHome-way*left+curl(aHome,left,aR)*left*1.25;
      on = smoothstep(0.,.35,k)*(1.-smoothstep(1.,1.16,k));
      big = mix(1.25,.9,min(k,1.));
    }
  } else {
    float k = min((out1-b)/FLY, 1.);
    float go = k*k*(1.7-.7*k);
    vec2 way = uLeave.xy*vec2(uLeave.z>.5?side:1.,1.)*(.35+.95*aR.x);
    vec2 to = aHome+way*go;
    if(uDrawn>.5){
      float s = mix(uWide.z,uWide.w,aR.x), off = aR.y*2.-1.;
      vec2 d = uRay.zw-uRay.xy; float l = max(length(d),1e-3);
      vec2 goal = uRay.xy+d*s+vec2(-d.y,d.x)/l*off*mix(uWide.x,uWide.y,s)-uBox.xy;
      to = mix(aHome,goal,go);
      c = mix(gold, uTint[int(clamp(floor(aR.y*6.),0.,5.))], smoothstep(.35,.95,go));
    }
    pos = to+curl(aHome,go,aR)*(uDrawn>.5?1.1*sin(3.1416*go):1.3*go);
    on = smoothstep(0.,.05,k)*(1.-smoothstep(.5,1.,k));
    big = mix(.95,1.2,k);
  }
  gl_Position = vec4((pos+uBox.xy)/uRes*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
  float size = max(1.7, (1.7+2.1*aR.z*aR.z*aR.z)*uPx*big);
  gl_PointSize = size;
  if(on<=.004) gl_Position = vec4(2.,2.,0.,1.);
  vC = vec4(c, on*(.55+.45*aR.w)*uAlpha);
}`;
export const GRAINS_FRAG = `#version 300 es
precision mediump float;
in vec4 vC; out vec4 o;
void main(){
  vec2 q = gl_PointCoord*2.-1.;
  float a = (exp(-dot(q,q)*2.4)-.09)*1.1*vC.a;
  if(a<=0.) discard;
  // açık bulutun üstünde de görünsün diye yarı örtücü
  o = vec4(vC.rgb*a, a*.6);
}`;
