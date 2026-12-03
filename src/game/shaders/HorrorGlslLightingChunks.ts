export const HORROR_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec2 vUv;
  varying vec3 vVertColor;

  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    vUv = uv;
    #ifdef USE_COLOR
      vVertColor = color;
    #else
      vVertColor = vec3(1.0);
    #endif
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

export const HORROR_FRAGMENT_HELPERS_GLSL = /* glsl */ `
  #include <common>

  uniform float uTime;
  uniform float uQualityLevel;
  uniform float uEditorBright;
  uniform float uOutputSrgb;
  uniform float uExposure;

  uniform vec3 uFlashOrigin;
  uniform vec4 uFlashDirPower;
  uniform vec3 uFlashColor;
  uniform float uFlashRange;
  uniform float uFlashCosInner;
  uniform float uFlashCosOuter;
  uniform mat4 uFlashShadowMatrix;
  uniform sampler2D uFlashShadowMap;
  uniform vec2 uFlashShadowTexel;
  uniform float uHasFlashShadow;

  uniform vec3 uBouncePos;
  uniform vec4 uBounceColorInt;
  uniform vec3 uDocLampOrigin;
  uniform vec4 uDocLampDirCos;
  uniform vec4 uDocLampColorInt;

  uniform vec4 uLampPosRange[4];
  uniform vec4 uLampColorInt[4];

  uniform vec3 uAmbientColor;
  uniform float uAmbientInt;
  uniform vec3 uHemiSkyColor;
  uniform vec3 uHemiGroundColor;
  uniform float uHemiInt;

  uniform vec3 uFogColor;
  uniform float uFogDensity;
  uniform sampler2D uMistTex;
  uniform float uHasMistTex;

  uniform vec3 uColor;
  uniform vec3 uEmissive;
  uniform float uEmissiveIntensity;
  uniform float uRoughness;
  uniform float uMetalness;
  uniform float uOpacity;
  uniform float uClearcoat;
  uniform float uAlphaTest;
  uniform vec2 uNormalScale;

  uniform sampler2D uMap;
  uniform float uHasMap;
  uniform sampler2D uNormalMap;
  uniform float uHasNormalMap;
  uniform sampler2D uRoughnessMap;
  uniform float uHasRoughnessMap;
  uniform sampler2D uMetalnessMap;
  uniform float uHasMetalnessMap;
  uniform sampler2D uEmissiveMap;
  uniform float uHasEmissiveMap;

  uniform vec4 uMapTransform;
  uniform float uTriplanar;
  uniform float uTriplanarScale;

  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec2 vUv;
  varying vec3 vVertColor;

  vec3 sampleTriplanar(sampler2D tex, vec3 wp, vec3 wBlend, float sc) {
    vec2 uvX = wp.zy * sc;
    vec2 uvY = wp.xz * sc;
    vec2 uvZ = wp.xy * sc;
    return texture2D(tex, uvX).rgb * wBlend.x
         + texture2D(tex, uvY).rgb * wBlend.y
         + texture2D(tex, uvZ).rgb * wBlend.z;
  }

  vec3 perturbNormalCotangent(
    vec3 N,
    vec3 mapN,
    vec3 dPosX,
    vec3 dPosY,
    vec2 dUvX,
    vec2 dUvY
  ) {
    vec3 dp2perp = cross(dPosY, N);
    vec3 dp1perp = cross(N, dPosX);
    vec3 T = dp2perp * dUvX.x + dp1perp * dUvY.x;
    vec3 B = dp2perp * dUvX.y + dp1perp * dUvY.y;
    float invmax = max(dot(T, T), dot(B, B));
    if (invmax < 1e-8) {
      vec3 upRef = abs(N.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(0.0, 0.0, 1.0);
      vec3 Ta = normalize(cross(upRef, N));
      vec3 Ba = cross(N, Ta);
      return normalize(Ta * mapN.x + Ba * mapN.y + N * mapN.z);
    }
    float invLen = inversesqrt(invmax);
    return normalize(T * (mapN.x * invLen) + B * (mapN.y * invLen) + N * mapN.z);
  }

  float sampleFlashShadow(vec3 worldPos, vec3 N, vec3 L) {
    if (uHasFlashShadow < 0.5) return 1.0;
    float ndl = max(dot(N, L), 0.0);
    vec3 offsetPos = worldPos + N * mix(0.032, 0.008, ndl);
    vec4 sc = uFlashShadowMatrix * vec4(offsetPos, 1.0);
    if (sc.w <= 0.0001) return 1.0;
    vec3 proj = sc.xyz / sc.w;
    if (proj.x < 0.002 || proj.x > 0.998 || proj.y < 0.002 || proj.y > 0.998 || proj.z > 1.0 || proj.z < 0.0) {
      return 1.0;
    }
    float edgeDist = min(min(proj.x, 1.0 - proj.x), min(proj.y, 1.0 - proj.y));
    float frustumFade = smoothstep(0.002, 0.065, edgeDist);
    float bias = clamp(0.0014 * (1.0 - ndl) + 0.00055, 0.0004, 0.0036);
    float refZ = proj.z - bias;

    if (uQualityLevel < 0.5) {
      float d = texture2D(uFlashShadowMap, proj.xy).r;
      float s = refZ <= d ? 1.0 : 0.06;
      return mix(1.0, s, frustumFade);
    }

    vec2 t = uFlashShadowTexel * 1.35;
    float occ = 0.0;
    occ += refZ <= texture2D(uFlashShadowMap, proj.xy + vec2( 0.85,  0.38) * t).r ? 1.0 : 0.0;
    occ += refZ <= texture2D(uFlashShadowMap, proj.xy + vec2(-0.38,  0.85) * t).r ? 1.0 : 0.0;
    occ += refZ <= texture2D(uFlashShadowMap, proj.xy + vec2(-0.85, -0.38) * t).r ? 1.0 : 0.0;
    occ += refZ <= texture2D(uFlashShadowMap, proj.xy + vec2( 0.38, -0.85) * t).r ? 1.0 : 0.0;
    return mix(1.0, mix(0.05, 1.0, occ * 0.25), frustumFade);
  }

  float distributionGGX(float ndh, float alpha) {
    float a = max(0.035, alpha);
    float a2 = a * a;
    float d = ndh * ndh * (a2 - 1.0) + 1.0;
    return a2 / (3.14159265 * max(0.00002, d * d));
  }

  float visibilitySmithGGX(float ndl, float ndv, float alpha) {
    float a = max(0.035, alpha);
    float a2 = a * a;
    float nl = max(0.0002, ndl);
    float nv = max(0.0002, ndv);
    float ggxV = nl * sqrt(nv * nv * (1.0 - a2) + a2);
    float ggxL = nv * sqrt(nl * nl * (1.0 - a2) + a2);
    return 0.5 / max(0.00002, ggxV + ggxL);
  }

  vec3 fresnelSchlick(float cosTheta, vec3 F0) {
    return F0 + (1.0 - F0) * pow(clamp(1.0 - cosTheta, 0.0, 1.0), 5.0);
  }

  vec3 evalCookTorranceBRDF(
    vec3 N,
    vec3 V,
    vec3 L,
    vec3 diffuseCol,
    vec3 specF0,
    float alpha,
    float clearcoat,
    float ccAlpha,
    float ndv
  ) {
    float ndl = max(dot(N, L), 0.0);
    if (ndl <= 0.0) return vec3(0.0);

    vec3 H = normalize(L + V);
    float ndh = max(dot(N, H), 0.0);
    float vdh = max(dot(V, H), 0.0);

    float D = distributionGGX(ndh, alpha);
    float Vis = visibilitySmithGGX(ndl, ndv, alpha);
    vec3 F = fresnelSchlick(vdh, specF0);
    vec3 spec = F * (D * Vis * 3.14159265);

    if (clearcoat > 0.01) {
      float Dcc = distributionGGX(ndh, ccAlpha);
      float Vcc = visibilitySmithGGX(ndl, ndv, ccAlpha);
      float Fcc = 0.04 + 0.96 * pow(clamp(1.0 - vdh, 0.0, 1.0), 5.0);
      spec += vec3(Dcc * Vcc * Fcc * clearcoat * 3.14159265);
    }

    vec3 kd = max(vec3(0.0), 1.0 - F * 0.45);
    return (diffuseCol * kd + spec) * ndl;
  }

  vec3 computePointSpotContrib(
    vec3 N,
    vec3 V,
    vec3 diffuseCol,
    vec3 specF0,
    float alpha,
    float clearcoat,
    float ccAlpha,
    float ndv,
    vec3 L,
    float dist,
    float range,
    vec3 lightColor,
    float intensity
  ) {
    float ndl = max(dot(N, L), 0.0);
    if (ndl <= 0.0005) return vec3(0.0);

    float rangeRatio = clamp(dist / max(range, 0.1), 0.0, 1.0);
    float smoothCut = pow(max(0.0, 1.0 - rangeRatio * rangeRatio), 1.5);
    float atten = (1.0 / (1.0 + 0.085 * dist + 0.022 * dist * dist)) * smoothCut;

    vec3 brdf = evalCookTorranceBRDF(N, V, L, diffuseCol, specF0, alpha, clearcoat, ccAlpha, ndv);
    return brdf * lightColor * (atten * intensity);
  }

  float phaseHenyeyGreenstein(float cosTheta, float g) {
    float g2 = g * g;
    float denom = max(0.06, 1.0 + g2 - 2.0 * g * cosTheta);
    return (1.0 - g2) / (12.5663706 * pow(denom, 1.5));
  }

  float computeVolumetricFlashScatter(vec3 camPos, vec3 worldPos, float flashPow) {
    if (flashPow <= 0.005 || uEditorBright > 0.5 || uFogDensity <= 0.001) return 0.0;
    vec3 toFrag = worldPos - camPos;
    float camDist = length(toFrag);
    if (camDist <= 0.08) return 0.0;
    vec3 rd = toFrag / camDist;
    float marchDist = min(camDist, uFlashRange * 0.72);
    float stepLen = marchDist * 0.25;

    float accum = 0.0;
    for (int i = 0; i < 4; i++) {
      float tS = (float(i) + 0.5) * stepLen;
      vec3 p = camPos + rd * tS;
      vec3 fromFlash = p - uFlashOrigin;
      float dFlash = length(fromFlash);
      if (dFlash < uFlashRange && dFlash > 0.15) {
        vec3 dirFlash = fromFlash / dFlash;
        float cosAng = dot(dirFlash, uFlashDirPower.xyz);
        if (cosAng > uFlashCosOuter) {
          float coneMask = smoothstep(uFlashCosOuter, uFlashCosInner, cosAng);
          float distAtten = 1.0 / (1.0 + 0.18 * dFlash + 0.032 * dFlash * dFlash);
          float hg = phaseHenyeyGreenstein(dot(rd, dirFlash), 0.56);
          float dustMod = 1.0;
          if (uHasMistTex > 0.5) {
            vec2 dustUv = p.xz * 0.14 + vec2(uTime * 0.018, -uTime * 0.014);
            dustMod = 0.86 + 0.28 * texture2D(uMistTex, dustUv).b;
          }
          accum += coneMask * distAtten * hg * dustMod;
        }
      }
    }
    float scatterCoeff = clamp(uFogDensity * 1.1, 0.012, 0.18);
    return clamp(accum * stepLen * scatterCoeff * flashPow, 0.0, 0.24);
  }

  vec3 acesHorrorCurve(vec3 x) {
    const float a = 2.51;
    const float b = 0.03;
    const float c = 2.43;
    const float d = 0.59;
    const float e = 0.14;
    return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
  }
`;
