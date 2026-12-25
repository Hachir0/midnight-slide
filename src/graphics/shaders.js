"use strict";

// GLSL programs for the sky, scene, wet pavement, particles, bloom and final composite.
const screen = `
out vec2 uv;
void main(){
  uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(uv*2.-1.,0.,1.);
}
`,
  ray = `
in vec2 uv;
out vec4 outColor;
uniform vec3 forward,right,top,lens;
uniform float climate;
vec3 viewDir(vec2 st){
  return normalize(forward+right*((st.x*2.-1.-lens.z)*lens.x)+top*((st.y*2.-1.)*lens.y));
}
float sat(float f){
  return clamp(f,0.,1.);
}
float hash(vec2 p){
  vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  a+=dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z);
}
`;
const sky = program(
  screen,
  ray +
    `
uniform sampler2D noiseMap;
void main(){
  vec3 d=viewDir(uv);
  float h=max(.0,d.y),sun=pow(max(0.,dot(d,normalize(vec3(-.72,.05,-.8)))),5.);
  vec3 col=mix(vec3(.48,.245,.5),vec3(.11,.145,.38),smoothstep(.0,.34,h));
  col=mix(col,vec3(.017,.032,.105),smoothstep(.15,.82,h));
  col+=sun*vec3(.59,.19,.09)*exp(-h*6.);
  vec2 p=d.xz/(h+.035)*vec2(.082,.18);
  float cloud=texture(noiseMap,p*.24).r*.52+texture(noiseMap,p*.61).r*.26+texture(noiseMap,p*1.35).r*.14+texture(noiseMap,p*4.).r*.08;
  col+=smoothstep(.44,.67,cloud)*vec3(.18,.08,.19)*exp(-h*3.5);
  if(climate>.5){
 bool snow=climate<1.5, coast=climate>1.5&&climate<2.5;
 vec3 rim=snow?vec3(.86,.91,.96):coast?vec3(.79,.90,.96):vec3(1.,.663,.392);
 vec3 topSky=snow?vec3(.24,.51,.81):coast?vec3(.055,.435,.80):vec3(.32,.33,.56);
 col=mix(rim,topSky,pow(sat(h*1.6),.61));
 float glow=length(d-normalize(vec3(.29,snow?.25:coast?.48:.175,-1.)));
 col+=smoothstep(.415,.68,cloud)*vec3(.41,.37,.31)*(snow?.8:.66)*smoothstep(.0,.11,h);
 col+=vec3(1.,.79,.52)*((1.-smoothstep(.06,.063,glow))+.47*exp(-glow*4.2));
 outColor=vec4(col,1.);return;
 }
 vec2 st=vec2(atan(d.z,d.x),asin(d.y))*340.;
  float star=hash(floor(st));
  col+=smoothstep(.997,1.,star)*max(0.,1.-length(fract(st)-.5)*2.)*smoothstep(.1,.45,h);
  float moon=length(d-normalize(vec3(-.29,.34,-1.)));
  col+=vec3(.56,.76,1.)*(1.-smoothstep(.039,.040,moon)+.24*exp(-moon*13.));
  outColor=vec4(col,1.);
}
`,
);
const world = program(
  `
layout(location=0) in vec3 pos;
layout(location=1) in vec3 norm;
layout(location=2) in vec3 color;
layout(location=3) in vec3 attr;
uniform mat4 vp,model;
out vec3 P,N,C,panelPos;
out vec2 uv;
flat out int kind;
void main(){
  panelPos=pos;
  P=(model*vec4(pos,1.)).xyz;
  N=mat3(model)*norm;
  C=color;
  uv=attr.xy;
  kind=int(attr.z+.5);
  gl_Position=vp*vec4(P,1.);
}
`,
  `
in vec3 P,N,C,panelPos;
in vec2 uv;
flat in int kind;
out vec4 outColor;
uniform vec3 eye,paint;
uniform sampler2D atlas,shops;
uniform float facade,climate;
uniform samplerCube env;
uniform sampler2D paintNoise;
uniform float weathering;
uniform vec3 scuffs[4];
float sat(float a){
  return clamp(a,0.,1.);
}
// Use body coordinates for stable paint wear during steering, roll and pitch.
// weathering is zero for scenery, the other driver and clean cars.
vec3 wornPaint(vec3 paintColor){
  vec3 p=panelPos;
  bool side=abs(p.z)<2.26 && abs(p.x)>.8;
  int face=side?(p.x<0.?0:1):(p.z<0.?2:3);
  float u=side?p.z:p.x, z=u*(side?.66:1.6);
  vec2 st=vec2(u+float(face)*3.71,p.y);
  vec4 grain=texture(paintNoise,st*vec2(.11,.19));
  vec4 spray=texture(paintNoise,st*vec2(.104,.137)+.57);
  float dirt=weathering-1.;
  float arch=side?1.-smoothstep(.29,.95,abs(abs(p.z)-1.4)):0.;
  float height=.13+.54*dirt+.16*arch+(.5-grain.x)*.4;
  float mud=1.-smoothstep(height-.22,height+.23,p.y);
  float flecks=smoothstep(.66,.82,spray.g)*smoothstep(.37,.71,grain.r);
  float coat=sat((.12+mud*.74+flecks*1.2)*dirt*(.45+spray.r*.78+grain.b*.32));
  coat*=1.-smoothstep(.85,1.24,p.y);
  vec3 soil=climate<.5?vec3(.19,.154,.15):climate<1.5?vec3(.79,.855,.9):
            climate<2.5?vec3(.45,.36,.21):vec3(.72,.35,.16);
  vec3 c=mix(paintColor,soil*(.61+.44*grain.r+.22*spray.b),coat);
  // Blend adjacent impact zones into chipped, tapered streaks of bare metal.
  vec3 hits=scuffs[face];
  vec3 d=vec3(z+1.,z,z-1.);
  vec3 masks=hits*(1.-smoothstep(vec3(.12),vec3(.94),abs(d)));
  float damage=max(masks.x,max(masks.y,masks.z));
  float line=p.y-(side?.55:.49)+.024*sin(2.8*st.x)+.021*(spray.r-.5);
  vec4 scratches=texture(paintNoise,vec2(st.x*.014,line*.235));
  float cut=1.-smoothstep(.025,.15+.10*damage,abs(line));
  float abrasion=damage*cut*(.63+grain.g*.44+spray.r*.48);
  float stripe=smoothstep(.42,.74,scratches.b);
  c=mix(c,vec3(.055,.052,.066),sat(abrasion*(.32+stripe)));
  float metal=smoothstep(.35,.78,scratches.g+.23*grain.r);
  return mix(c,vec3(.77,.82,.89),sat(abrasion*metal*stripe));
}
void main(){
  vec3 n=normalize(N),v=normalize(eye-P),c=C;
  float dist=length(eye-P);
  if(dot(v,n)<0.)n=-n;
  if(facade>.5&&dist<5.4&&P.y>.57)discard;
  if(kind==9){
    c=texture(shops,uv).rgb*C;
  }
  else if(kind==1){
    c=C;
  }
  else if(kind==2){
    vec4 a=texture(atlas,uv);
    c=a.rgb*C;
  }
  else if(kind==3){
    vec3 b=texture(atlas,uv).rgb;
    c=b*C+vec3(.016,.022,.054)*(.6+n.x*.23);
  }
  else if(kind>=4 && kind<=8){
    vec3 R=reflect(-v,n);
    vec3 en=textureLod(env,R,kind==6?1.:1.2).rgb;
    vec3 sky=textureLod(env,R,4.7).rgb;
    float fres=pow(1.-sat(dot(v,n)),3.),h=sat(n.y*.7+.38);
    vec3 rim=vec3(.20,.64,1.)*pow(sat(dot(n,normalize(vec3(1.,.3,-.6)))),3.)+vec3(1.,.09,.35)*pow(sat(dot(n,normalize(vec3(-1.,.3,.25)))),4.);
    vec3 key=vec3(.29,.32,.4)*sat(dot(n,normalize(vec3(.4,.8,.55))))+vec3(.195,.202,.274)+h*vec3(.145,.147,.165)+rim*.29;
    if(climate>.5){
  vec3 sunDir=normalize(vec3(.58,.65,-.45));
  vec3 tint=climate>2.5?vec3(1.,.66,.35):vec3(.84,.93,1.);
  vec3 skyCol=climate>2.5?vec3(.49,.43,.69):vec3(.26,.58,.88);
  en=mix(vec3(.035,.045,.065),mix(tint,skyCol,sat(R.y*2.7)),smoothstep(.06,.23,R.y));
  en+=pow(max(0.,dot(R,sunDir)),98.)*tint*.92;
  sky=en*.56;
  rim=tint*pow(sat(dot(n,sunDir)),8.);
  key=vec3(.38,.435,.5)+vec3(.18)*h+tint*sat(dot(n,sunDir))*.41;
 }
 vec3 base=kind==4?paint:C;
    c=base*key+en*(.32+fres*.35)+sky*.085+rim*.13;
    if(kind==4){
      if(climate<.5)c*=.92;
      c+=vec3(.07,.10,.14)*smoothstep(.19,.29,n.y)*(1.-smoothstep(.3,.38,n.y));
      c*=.75+.25*smoothstep(.22,.88,P.y);
    }
    if(kind==5)c=vec3(.006,.018,.036)+en*(.46+.47*fres)+rim*.11;
 if(climate>.5&&(kind==4||kind==5))c*=.79+.1*sat(dot(n,v));
    if(kind==6)c=en*1.05+C*key*.33+rim*.22;
    if(kind==7)c=C*key+sky*.054+rim*.04;
    if(kind==8)c=C*key+en*(.17+.28*fres)+rim*.12;
    for(int j=0;
    j<3;
    j++){
      vec3 a=j==0?vec3(.66,.32,.72):(j==1?vec3(-.67,.43,.51):vec3(.21,.41,-.83));
      float spec=pow(sat(dot(R,normalize(a))),90.);
      c+=spec*(j==1?vec3(1.,.35,.67):vec3(.62,.86,1.))*(kind==7?.08:.44);
    }
    c*=.59+.41*smoothstep(.03,.55,P.y);
    if(weathering>.5 && (kind==4||kind==7||kind==8))c=wornPaint(c);
  }
  else{
    c=C*(vec3(.42,.49,.79)+vec3(.32,.23,.26)*max(0.,n.y)+vec3(.10,.015,.05)*n.z);
  }
  if(climate>.5){
  bool snow=climate<1.5,sea=climate>1.5&&climate<2.5;
  float sun=sat(dot(n,normalize(vec3(.53,.73,-.52))));
  vec3 sunColor=snow?vec3(.99,.88,.73):sea?vec3(1.,.94,.76):vec3(1.,.65,.32);
  if(kind==0)c=C*(vec3(.52,.61,.765)+sun*sunColor*.51+n.y*.076);
  vec3 haze=snow?vec3(.82,.886,.98):sea?vec3(.73,.88,.96):vec3(1.,.68,.46);
  c=mix(c,haze,1.-exp(-max(0.,dist-23.)*(snow?.00282:sea?.0018:.00191)));
  outColor=vec4(c,1.);return;
 }
 float fog=1.-exp(-max(0.,dist-40.)*.0025);
  vec3 haze=mix(vec3(.39,.224,.49),vec3(.11,.14,.32),smoothstep(.0,.47,P.y/dist));
  c=mix(c,haze,fog*(kind==1?.51:.92));
  outColor=vec4(c,1.);
}
`,
);
const floorShader = program(
  `
layout(location=0) in vec4 track;
uniform mat4 vp;
uniform float onTrack;
out vec2 uv,lane;
void main(){
  if(onTrack>.5){
    gl_Position=vp*vec4(track.x,0.,track.y,1.);
    lane=track.zw;
  }else{
    vec2 corner=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
    gl_Position=vec4(corner*2.-1.,0.,1.);
    lane=vec2(0.);
  }
  uv=(gl_Position.xy+gl_Position.w)*.5;
}
`,
  ray +
    `
uniform sampler2D mirrorMap,noiseMap,road,street,canyonMap;
uniform vec3 eye,car,axis,beam,buddy,buddyAxis,buddyBeam;
uniform float onTrack;
in vec2 lane;

// Ground coordinates in metres to the right and forward from a vehicle.
vec2 carSpace(vec2 delta,vec2 forwardAxis){
  return vec2(dot(delta,vec2(-forwardAxis.y,forwardAxis.x)),dot(delta,forwardAxis));
}
vec3 roadLights(vec2 a,vec3 lamp,float brake,float reverse,float grain){
  float distanceAhead=a.y-2.46;
  if(distanceAhead>0. && distanceAhead<lamp.y){
    // Two bright cores meet in a soft, broader pool further down the road.
    float offset=abs(a.x-distanceAhead*lamp.x);
    float edge=abs(offset-.684)/(.43+distanceAhead*.145);
    float core=1.-smoothstep(.06,.95,edge);
    float halo=1.-smoothstep(.2,1.95,edge);
    float fade=smoothstep(0.,1.85,distanceAhead)*(1.-smoothstep(3.,lamp.y,distanceAhead));
    vec3 color=vec3(.31,.36,.42)*core+vec3(.13,.24,.37)*halo;
    return color*fade*lamp.z*(.27+.58*grain);
  }
  if(a.y< -1.5 && a.y> -9.){
    float tail=length(vec2((abs(a.x)-.69)*2.45,(a.y+2.55)*1.13));
    float spill=climate>1.5?.17:climate>.5?.5:1.;
    vec3 tint=vec3(1.,.012,.025)*exp(-tail*1.7)*(.4+brake*.78);
    float back=length(vec2((abs(a.x)-.49)*1.9,(a.y+3.25)*.76));
    tint+=vec3(.53,.69,.95)*reverse*exp(-back*1.1);
    return tint*spill*(.36+grain);
  }
  return vec3(0.);
}

// Fraction of a pixel covered by a stripe, including lines thinner than a pixel.
float band(float offset,float halfWidth,float pixel){
  return min(2.*halfWidth/pixel,sat((halfWidth-abs(offset))/pixel+.5));
}
float pattern(float s,float period,float width,float pixel){
  float stripe=band(mod(s,period)-period*.5,width*.5,pixel);
  return mix(stripe,width/period,smoothstep(.35,1.,pixel/period));
}
vec3 roadPaint(vec3 base,float grain){
  vec2 pixel=max(fwidth(lane),vec2(.0001));
  float side=abs(lane.x),s=lane.y;
  float dash=pattern(s,12.,5.,pixel.y)*band(side,.105,pixel.x);
  float edge=band(side-6.49,.095,pixel.x);
  float curb=onTrack<1.5&&climate<2.5?band(side-7.15,.29,pixel.x):0.;
  float red=pattern(s,6.,3.,pixel.y);
  vec3 white=vec3(.95,.94,.88),yellow=vec3(1.,.75,.22);
  bool coast=climate>1.5&&climate<2.5;
  vec3 curbColor=mix(white,coast?vec3(.055,.60,.69):vec3(.84,.15,.10),red);
  float cell=6.4/8.;
  float check=pattern(lane.x+.5*cell,2.*cell,cell,pixel.x);
  float row=pattern(s+.5,2.,1.,pixel.y);
  float finish=onTrack<1.5?band(s,1.,pixel.y)*band(side,6.4,pixel.x):0.;
  vec3 flag=mix(vec3(.12,.13,.15),white,mix(check,1.-check,row));
  float tint=.84+.16*grain;
  base=mix(base,(coast?white:yellow)*tint,dash);
  base=mix(base,white*tint,edge);
  base=mix(base,curbColor*tint,curb);
  return mix(base,flag*tint,finish);
}
void main(){
  // Recover screen UV after perspective interpolation of the track vertices.
  vec2 st=uv*gl_FragCoord.w;
  vec3 d=viewDir(st);
  if(d.y>=-.0001)discard;
  float t=-eye.y/d.y;
  vec3 p=eye+d*t;
  vec2 x=p.xz,q=vec2(st.x,1.-st.y);
  bool city=climate<.5,snow=climate>.5&&climate<1.5,sea=climate>1.5&&climate<2.5;
  if(max(abs(x.x),abs(x.y))>532.5||(sea&&x.x< -421.)){
    if(city){
      vec2 wave=texture(noiseMap,x*vec2(.078,.34)).rg-.5;
      vec3 water=textureLod(mirrorMap,q+wave*vec2(.013,.083),2.6).rgb;
      outColor=vec4(vec3(.026,.06,.114)+water*(.38+.2*wave.y),1.);
      return;
    }
    vec3 farCol=snow?vec3(.86,.90,.96):vec3(.913,.526,.29);
    if(sea){
      float wave=texture(noiseMap,x*vec2(.078,.33)).g;
      float ripple=texture(noiseMap,x*vec2(.045,.018)).r;
      farCol=mix(vec3(.03,.438,.68),vec3(.165,.802,.785),sat(.76*ripple+1.15*(1.-smoothstep(421.,474.,-x.x))));
      farCol+=.48*smoothstep(.56,.75,wave);
    }
    if(sea||snow)farCol=mix(farCol,textureLod(mirrorMap,q,3.).rgb,.27);
    outColor=vec4(farCol,1.);
    return;
  }
  vec4 n=texture(noiseMap,x*.082),grain=texture(noiseMap,x*.46);
  float w=texture(noiseMap,x*.017).r;
  float g=grain.g*.5+n.g*.3+n.r*.2;
  float wet=0.;
  vec3 refl=vec3(0.);
  if(city||(snow&&onTrack>.5)){
    wet=smoothstep(.23,.72,w*.55+n.r*.3+grain.r*.15);
    vec2 shift=(vec2(n.r-.5,n.b-.5)*.045+(grain.gb-.5)*.025+(n.ga-.5)*.023)*(1.19-.69*wet)*vec2(.46,1.55);
    float lod=1.1+(1.-wet)*2.1;
    refl=textureLod(mirrorMap,q+shift,lod).rgb*.62+textureLod(mirrorMap,q+shift*.55,lod+1.).rgb*.38;
  }
  vec3 c;
  if(city){
    vec4 mark=texture(street,x/128.);
    if(max(abs(x.x),abs(x.y))<108.)mark=texture(road,x/vec2(216.,266.)+.5);
    float fres=pow(1.-abs(d.y),4.);
    c=vec3(.058,.071,.12)*(.45+g)+mark.rgb*(.17+.53*g)*smoothstep(.05,.46,g);
    c+=refl*(.24+.51*wet+.25*fres)*(.57+.86*g);
  }else{
    vec3 mask=texture(road,x/1066.+.5).rgb;
    vec3 dirt=snow?vec3(.89,.94,.99):sea?vec3(.58,.69,.32):vec3(.824,.452,.239);
    dirt*=.66+.48*w+.24*g;
    if(sea)dirt=mix(dirt,vec3(.95,.83,.62)*(.72+.42*g),smoothstep(402.,433.,max(-x.x,max(abs(x.x),abs(x.y))-51.)+n.r*16.));
    c=dirt;
    float pavement=0.,ice=0.;
    if(onTrack>.5){
      float side=abs(lane.x);
      vec3 asphalt;
      if(snow){
        // Match the fixed ice field used by roadContact, including at junctions.
        ice=smoothstep(.57,.84,.5+.5*sin(x.x*.047+x.y*.073)*cos(x.y*.057-x.x*.031));
        float rut=abs(abs(side-3.1)-.89);
        float packed=1.-smoothstep(.15,.55,rut+.15*(n.r-.5));
        float verge=smoothstep(5.,7.6,side+(w-.5)*2.);
        vec3 snowpack=mix(vec3(.69,.77,.86),vec3(.95,.97,1.),verge);
        asphalt=mix(snowpack,vec3(.335,.51,.685),ice)*(.79+.19*g+.22*w);
        asphalt*=1.-.115*packed*(1.-ice);
      }else{
        asphalt=sea?vec3(.27,.302,.327):vec3(.325,.288,.272);
        asphalt*=.72+.39*g+.17*w;
        if(sea){
          // Sun-bleached aggregate with narrow, sweeping tire paths.
          float wheels=1.-smoothstep(.16,.68,abs(abs(side-3.12)-.9));
          asphalt*=1.08-.065*wheels;
          asphalt=mix(asphalt,vec3(.82,.74,.57),.22*smoothstep(7.25,8.,side+n.r*.6));
        }else{
          vec2 wear=texture(canyonMap,x/48.).rg;
          asphalt*=(1.-.78*wear.r)*(1.-.24*wear.g);
          float drift=smoothstep(4.6,8.,side+(n.r-.5)*3.+w);
          asphalt=mix(asphalt,dirt,.38*drift+.04*w);
        }
      }
      float junction=smoothstep(.42,.70,mask.g);
      float covered=snow?.17+.36*smoothstep(.5,.8,n.r):0.;
      asphalt=mix(roadPaint(asphalt,g),asphalt,max(covered,junction));
      pavement=1.-smoothstep(7.65,7.85,side);
      pavement=max(pavement,smoothstep(.45,1.,mask.r)*junction);
      float shoulder=max(1.-smoothstep(7.75,9.,side),junction*mask.r);
      c=mix(dirt,asphalt,mix(.32*shoulder,1.,pavement));
    }
    c*=1.-min(.51,mask.b*.82);
    if(snow)c=mix(c,refl,(.15+.16*wet)*ice*pavement);
    vec3 light=snow?vec3(.78,.89,.98):sea?vec3(.76,.87,.96):vec3(1.,.68,.46);
    c=mix(c,light,1.-exp(-max(0.,t-40.)*.0022));
  }
  vec2 a=carSpace(x-car.xz,axis.xz);
  float ao=length(a/vec2(1.42,2.77));
  c*=.22+.78*smoothstep(.58,1.23,ao);
  if(climate<.5)c+=vec3(.05,.47,.56)*exp(-pow(abs(abs(a.x)-.92),2.)*14.)*(1.-smoothstep(1.,1.99,abs(a.y)))*.32;
  c+=roadLights(a,beam,car.y,axis.y,g);
  if(buddyBeam.y>0.){
    vec2 q2=carSpace(x-buddy.xz,buddyAxis.xz);
    c*=.25+.75*smoothstep(.55,1.22,length(q2/vec2(1.43,2.77)));
    c+=roadLights(q2,buddyBeam,buddy.y,buddyAxis.y,g);
  }
  c+=vec3(.027,.027,.048)*smoothstep(12.,97.,t);
  outColor=vec4(c,1.);
}
`,
);
const fx = program(
  `
layout(location=0)in vec3 p;
layout(location=1)in vec3 col;
layout(location=2)in vec3 info;
uniform mat4 vp;
out vec3 color;
out float opacity;
void main(){
  vec4 q=vp*vec4(p,1.);
  gl_Position=q;
  gl_PointSize=clamp(info.x*info.z/max(.1,q.w),1.,480.);
  color=col;
  opacity=info.y;
}
`,
  `
in vec3 color;
in float opacity;
uniform sampler2D cloud;
uniform float glow;
out vec4 outColor;
void main(){
  vec2 v=gl_PointCoord*2.-1.;
  float f=dot(v,v);
  float a=glow>.5?pow(max(0.,1.-sqrt(f)),3.)*.52+.48*exp(-f*65.):texture(cloud,gl_PointCoord).r;
  outColor=vec4(color,opacity*a);
}
`,
);
const blur = program(
  screen,
  `
in vec2 uv;
out vec4 outColor;
uniform sampler2D pic;
uniform vec3 stepSize;
void main(){
  vec3 c=vec3(0);
  for(int i=-5;
  i<=5;
  i++){
    vec3 s=texture(pic,uv+float(i)*stepSize.xy).rgb;
    if(stepSize.z>.5)s*=smoothstep(.69,1.04,max(max(s.r,s.g),s.b));
    c+=s*exp(-float(i*i)*.095);
  }
  outColor=vec4(c*.176,1.);
}
`,
);
const post = program(
  screen,
  ray +
    `
uniform sampler2D pic,bloom;
uniform float menu;
void main(){
  vec2 d=uv-.5;
  vec2 px=1./vec2(textureSize(pic,0));
  vec3 c=texture(pic,uv).rgb;
  vec3 a=texture(pic,uv+vec2(px.x,0)).rgb,b=texture(pic,uv-vec2(px.x,0)).rgb,e=texture(pic,uv+vec2(0,px.y)).rgb,f=texture(pic,uv-vec2(0,px.y)).rgb;
  vec3 h=(a+b)*.5,v=(e+f)*.5;
  float da=length(a-b),db=length(e-f);
  c=mix(c,(h+v)*.5,.52*smoothstep(.09,.55,da+db));
  c+=texture(bloom,uv).rgb*(climate>.5?.072:.54);
  c+=pow(texture(bloom,uv*.996+.002).rgb,vec3(1.4))*(climate>.5?.03:.24);
  c=1.08*c-.012;
  c*=1.-.83*dot(d,d);
  c=mix(c,vec3(.014,.025,.063),menu*(1.-smoothstep(.0,.55,uv.x))*.89);
  c+=(hash(gl_FragCoord.xy)-.5)*.019;
  outColor=vec4(c,1.);
}
`,
);
