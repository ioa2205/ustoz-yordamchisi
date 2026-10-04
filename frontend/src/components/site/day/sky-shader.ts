// Shader source copied verbatim from the approved Bir kun prototype.
export const SKY_VERT = 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }'
export const SKY_FRAG = `
precision highp float;
uniform vec2 uRes;
uniform float uTime, uDay, uCover, uPitch, uMatte;

float hash21(vec2 p){
  vec3 p3 = fract(vec3(p.xyx) * .1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
vec2 hash22(vec2 p){
  vec3 p3 = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3. - 2. * f);
  return mix(mix(hash21(i), hash21(i + vec2(1., 0.)), u.x),
             mix(hash21(i + vec2(0., 1.)), hash21(i + vec2(1., 1.)), u.x), u.y);
}
const mat2 ROT = mat2(1.6, 1.2, -1.2, 1.6);
float fbm5(vec2 p){ float v = 0., a = .5; for (int i = 0; i < 5; i++){ v += a * vnoise(p); p = ROT * p; a *= .5; } return v; }
float fbm3(vec2 p){ float v = 0., a = .5; for (int i = 0; i < 3; i++){ v += a * vnoise(p); p = ROT * p; a *= .5; } return v; }
float worley(vec2 p){
  vec2 i = floor(p), f = fract(p);
  float m = 1.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){
    vec2 g = vec2(float(x), float(y));
    vec2 r = g + hash22(i + g) - f;
    m = min(m, dot(r, r));
  }
  return 1. - sqrt(m);
}
// Summed gaussians round the same feature points: a puffy field with no
// Voronoi creases, used for lighting only.
float puff(vec2 p){
  vec2 i = floor(p), f = fract(p);
  float v = 0.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){
    vec2 g = vec2(float(x), float(y));
    vec2 r = g + hash22(i + g) - f;
    v += exp(-5.5 * dot(r, r));
  }
  return v * .62;
}
float wfbm(vec2 p){ return worley(p) * .625 + worley(p * 2.03 + 3.1) * .25 + worley(p * 4.1 + 7.7) * .125; }

// Five moments of one day: morning, noon, afternoon, dusk, night.
vec3 key5(vec3 a, vec3 b, vec3 c, vec3 d, vec3 e, float t){
  if (t < .36) return mix(a, b, smoothstep(0., .36, t));
  if (t < .60) return mix(b, c, smoothstep(.36, .60, t));
  if (t < .82) return mix(c, d, smoothstep(.60, .82, t));
  return mix(d, e, smoothstep(.82, 1., t));
}
float key5f(float a, float b, float c, float d, float e, float t){
  return key5(vec3(a), vec3(b), vec3(c), vec3(d), vec3(e), t).x;
}

void main(){
  vec2 uv = gl_FragCoord.xy / uRes;
  uv.x = 1. - uv.x;
  float aspect = uRes.x / uRes.y;
  float t = clamp(uDay, 0., 1.);
  float h = uv.y;

  vec3 zen  = key5(vec3(.27,.62,.95), vec3(.09,.45,.90), vec3(.12,.39,.80), vec3(.05,.14,.40), vec3(.015,.04,.13), t);
  vec3 hor  = key5(vec3(.78,.91,.99), vec3(.50,.78,.98), vec3(.62,.80,.96), vec3(.33,.46,.76), vec3(.06,.14,.34), t);
  vec3 warm = key5(vec3(1.,.95,.86), vec3(1.), vec3(1.,.90,.74), vec3(.99,.66,.47), vec3(.2,.25,.45), t);
  float warmAmt = key5f(.26, 0., .22, .62, 0., t);
  vec3 lit  = key5(vec3(1.,.985,.955), vec3(1.), vec3(1.,.97,.90), vec3(.90,.68,.60), vec3(.24,.33,.56), t);
  vec3 shd  = key5(vec3(.64,.77,.94), vec3(.60,.75,.94), vec3(.52,.65,.88), vec3(.17,.27,.53), vec3(.05,.10,.24), t);

  if (uMatte > .5) {
    // A nearer, sparser layer on a transparent ground: it drifts in front of
    // the headline so the words sit inside the sky rather than on top of it.
    vec2 m = vec2((uv.x - .5) * aspect, uv.y) * 1.25 + vec2(uTime * .016 + 13.7, 4.2);
    vec2 mw = vec2(fbm3(m * 1.2 + 3.1), fbm3(m * 1.2 + 9.7)) - .5;
    float mb = fbm5((m + mw * .5) * vec2(.8, 1.5));
    float mc = mix(.64, .50, uCover) + (uv.y - .15) * .42;
    float ma = smoothstep(mc, mc + .2, mb) * .92;
    ma *= smoothstep(0., .14, uv.x) * smoothstep(1., .8, uv.x) * smoothstep(1., .6, uv.y) * smoothstep(0., .1, uv.y);
    vec3 mcol = mix(shd, lit, .86 + .14 * smoothstep(mc, mc + .4, mb));
    gl_FragColor = vec4(mcol * ma, ma);
    return;
  }

  vec3 sky = mix(hor, zen, pow(smoothstep(-.05, 1.05, h), .75));
  sky = mix(sky, warm, warmAmt * exp(-h * 5.5));

  vec2 sun = vec2(key5f(.14, .50, .78, .90, .95, t), key5f(.34, 1.25, .62, .02, -.3, t));
  float sd = distance(vec2(uv.x * aspect, uv.y), vec2(sun.x * aspect, sun.y));
  float glow = exp(-sd * 2.6);
  sky += warm * glow * key5f(.20, .10, .18, .34, 0., t);

  float hh = h + uPitch;
  // Locally isotropic map: clouds shrink toward the horizon without smearing.
  float ka = 1.25, kb = .62;
  float s = 1. / (max(hh, -.3) * ka + kb);
  vec2 q = vec2((uv.x - .5) * aspect * s, log(max(hh, -.3) * ka + kb) / ka * -1.6) * 3.7;
  q.x += uTime * .010;
  q.y += uTime * .003;

  vec2 w = vec2(fbm3(q * 1.1 + vec2(11.3, 4.1)), fbm3(q * 1.1 + vec2(47.9, 21.7))) - .5;
  vec2 pq = q + w * .20;
  float weather = vnoise(q * .32 + vec2(3.7, 9.1)) - .5;
  float cov = mix(.56, .26, uCover) + (h - .30) * .36 - weather * .17;

  float base = fbm5(pq * .9);
  float bil = wfbm(pq * 1.7 + vec2(uTime * .004, 0.));
  float d = (base - (1. - bil) * .50) / (1. - (1. - bil) * .50);
  d += (worley(pq * 5.3 + 5.1) - .5) * .05;
  float c = smoothstep(cov, cov + .07, d);
  float thick = smoothstep(cov, cov + .34, d);

  // Shade from the smooth, low-octave field only, so a puff gets one soft
  // light-to-shadow gradient instead of a mottled surface.
  vec2 ld = normalize(vec2((sun.x - uv.x) * aspect, (sun.y - uv.y)) + vec2(0., .55));
  vec2 lq = vec2(ld.x, -ld.y) * .16;
  float sA = fbm3(pq * .7) * .35 + puff(pq * 1.7 + vec2(uTime * .004, 0.)) * .65;
  float sB = fbm3((pq + lq) * .7) * .35 + puff((pq + lq) * 1.7 + vec2(uTime * .004, 0.)) * .65;
  float shade = clamp(.68 + (sA - sB) * 2.6, 0., 1.);
  shade = mix(shade, 1., (1. - thick) * .5);

  vec3 cc = mix(shd, lit, shade);
  cc = mix(cc, shd, thick * .22 * (1. - shade));
  cc += lit * glow * .18;
  float alpha = c * (.80 + .20 * thick);

  vec3 col = mix(sky, cc, alpha);
  float haze = exp(-max(hh, 0.) * 5.) * .38;
  col = mix(col, mix(hor, warm, warmAmt * .6), haze);

  float night = smoothstep(.80, 1., t);
  vec2 sp = uv * vec2(aspect, 1.) * 240.;
  float sr = hash21(floor(sp));
  float star = step(.9975, sr) * smoothstep(.5, 0., length(fract(sp) - .5));
  star *= (.55 + .45 * sin(uTime * 1.4 + sr * 90.)) * fract(sr * 917.3 + .3);
  col += vec3(.9, .95, 1.) * star * night * (1. - alpha) * smoothstep(.12, .6, h) * 1.4;

  // A fixed grain: it hides banding and gives the paint some tooth.
  col += (hash21(gl_FragCoord.xy) - .5) * .022;
  gl_FragColor = vec4(col, 1.);
}`
