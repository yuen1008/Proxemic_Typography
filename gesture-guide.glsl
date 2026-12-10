// @variant QUALITY=2
#define DEBUG_MODE 0
precision highp float;
uniform vec3 iResolution;
uniform float iTime;

float sdCapsule(vec2 p, vec2 a, vec2 b, float r) { vec2 pa=p-a, ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.0,1.0); return length(pa-ba*h)-r; }
float sdCircle(vec2 p, float r) { return length(p)-r; }
float fill(float d, float edge) { return 1.0-smoothstep(-edge,edge,d); }
float stroke(float d, float w, float edge) { return 1.0-smoothstep(w-edge,w+edge,abs(d)); }

void mainImage(out vec4 fragColor, in vec2 fragCoord){
  vec2 uv=(2.0*fragCoord-iResolution.xy)/iResolution.y; float px=2.0/iResolution.y;
  vec3 bg=mix(vec3(0.05,0.09,0.08),vec3(0.12,0.16,0.13),uv.y*.5+.5);
  float wave=sin(iTime*1.4)*0.08; vec2 palm=uv-vec2(0.0,-0.22+wave);
  float hand=sdCircle(palm/vec2(0.37,0.48),1.0)*0.37;
  hand=min(hand,sdCapsule(uv,vec2(-0.24,-0.05+wave),vec2(-0.34,0.58+wave),0.085));
  hand=min(hand,sdCapsule(uv,vec2(-0.09,0.02+wave),vec2(-0.10,0.76+wave),0.09));
  hand=min(hand,sdCapsule(uv,vec2(0.08,0.01+wave),vec2(0.10,0.70+wave),0.085));
  hand=min(hand,sdCapsule(uv,vec2(0.23,-0.08+wave),vec2(0.33,0.48+wave),0.073));
  hand=min(hand,sdCapsule(uv,vec2(-0.27,-0.20+wave),vec2(-0.62,0.14+wave),0.09));
  vec3 skin=mix(vec3(0.48,0.20,0.08),vec3(1.0,0.68,0.39),uv.y*.5+.5);
  bg=mix(bg,skin,fill(hand,px*2.0));
  vec2 indexTip=uv-vec2(-0.10,0.76+wave); float ring=stroke(sdCircle(indexTip,0.14+0.015*sin(iTime*2.0)),0.014,px);
  vec2 thumbTip=uv-vec2(-0.62,0.14+wave); float ok=stroke(sdCircle(thumbTip,0.12),0.014,px);
  float sweep=stroke(sdCapsule(uv,vec2(0.52,-0.55+mod(iTime*.38,1.1)),vec2(0.52,-0.28+mod(iTime*.38,1.1)),0.018),0.01,px);
  bg=mix(bg,vec3(1.0,0.34,0.04),max(ring,max(ok,sweep)));
  fragColor=vec4(pow(bg,vec3(0.4545)),1.0);
}
