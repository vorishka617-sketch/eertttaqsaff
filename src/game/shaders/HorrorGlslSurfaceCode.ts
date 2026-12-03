import {
  HORROR_FRAGMENT_HELPERS_GLSL,
  HORROR_VERTEX_SHADER,
} from './HorrorGlslLightingChunks';

export { HORROR_VERTEX_SHADER };

export const HORROR_FRAGMENT_SHADER = /* glsl */ `
${HORROR_FRAGMENT_HELPERS_GLSL}

  void main() {
    vec2 mapUv = vUv * uMapTransform.xy + uMapTransform.zw;
    vec3 dPosX = dFdx(vWorldPos);
    vec3 dPosY = dFdy(vWorldPos);
    vec2 dUvX = dFdx(mapUv);
    vec2 dUvY = dFdy(mapUv);

    vec3 geomN = normalize(vWorldNormal);
    if (!gl_FrontFacing) geomN = -geomN;

    vec3 absN = abs(geomN);
    vec3 triBlend = absN * absN * absN * absN;
    triBlend /= max(0.0001, triBlend.x + triBlend.y + triBlend.z);

    vec3 albedo = uColor;
    float alpha = uOpacity;
    if (uHasMap > 0.5) {
      if (uTriplanar > 0.5) {
        albedo *= sampleTriplanar(uMap, vWorldPos, triBlend, uTriplanarScale);
      } else {
        vec4 texSample = texture2D(uMap, mapUv);
        albedo *= texSample.rgb;
        alpha *= texSample.a;
      }
    }
    if (uAlphaTest > 0.001 && alpha < uAlphaTest) {
      discard;
    }

    vec3 N = geomN;
    if (uHasNormalMap > 0.5) {
      if (uTriplanar > 0.5) {
        vec3 nX = texture2D(uNormalMap, vWorldPos.zy * uTriplanarScale).xyz * 2.0 - 1.0;
        vec3 nY = texture2D(uNormalMap, vWorldPos.xz * uTriplanarScale).xyz * 2.0 - 1.0;
        vec3 nZ = texture2D(uNormalMap, vWorldPos.xy * uTriplanarScale).xyz * 2.0 - 1.0;
        nX.xy *= uNormalScale * 1.15;
        nY.xy *= uNormalScale * 1.15;
        nZ.xy *= uNormalScale * 1.15;
        float sx = geomN.x >= 0.0 ? 1.0 : -1.0;
        float sy = geomN.y >= 0.0 ? 1.0 : -1.0;
        float sz = geomN.z >= 0.0 ? 1.0 : -1.0;
        vec3 wNX = vec3(geomN.x * max(0.25, nX.z), geomN.y + nX.y, geomN.z + nX.x * sx);
        vec3 wNY = vec3(geomN.x + nY.x, geomN.y * max(0.25, nY.z), geomN.z + nY.y * sy);
        vec3 wNZ = vec3(geomN.x + nZ.x * sz, geomN.y + nZ.y, geomN.z * max(0.25, nZ.z));
        N = normalize(wNX * triBlend.x + wNY * triBlend.y + wNZ * triBlend.z);
      } else {
        vec3 mapN = texture2D(uNormalMap, mapUv).xyz * 2.0 - 1.0;
        mapN.xy *= uNormalScale;
        N = perturbNormalCotangent(geomN, mapN, dPosX, dPosY, dUvX, dUvY);
      }
    }

    float rough = clamp(uRoughness, 0.06, 0.98);
    if (uHasRoughnessMap > 0.5) {
      float rTex = uTriplanar > 0.5
        ? sampleTriplanar(uRoughnessMap, vWorldPos, triBlend, uTriplanarScale).g
        : texture2D(uRoughnessMap, mapUv).g;
      rough = clamp(rough * mix(0.42, 1.32, rTex), 0.06, 0.98);
    }

    float metal = clamp(uMetalness, 0.0, 1.0);
    if (uHasMetalnessMap > 0.5) {
      float mTex = uTriplanar > 0.5
        ? sampleTriplanar(uMetalnessMap, vWorldPos, triBlend, uTriplanarScale).b
        : texture2D(uMetalnessMap, mapUv).b;
      metal = clamp(metal * mTex, 0.0, 1.0);
    }

    float clearcoat = clamp(uClearcoat, 0.0, 1.0);
    vec3 diffuseCol = albedo * (1.0 - metal * 0.92);
    vec3 specF0 = mix(vec3(0.04 + clearcoat * 0.03), albedo, metal);
    float alphaRough = max(0.045, rough * rough);
    float ccAlpha = mix(0.035, 0.16, rough * 0.45);

    vec3 V = normalize(cameraPosition - vWorldPos);
    float ndv = max(dot(N, V), 0.0005);
    vec3 ao = clamp(vVertColor, 0.18, 1.0);

    float hemiMix = clamp(N.y * 0.5 + 0.5, 0.0, 1.0);
    vec3 hemiCol = mix(uHemiGroundColor, uHemiSkyColor, hemiMix) * uHemiInt;
    vec3 totalLight = (uAmbientColor * uAmbientInt + hemiCol) * diffuseCol * ao;

    float flashPow = uFlashDirPower.w;
    float flashBeamCone = 0.0;
    if (flashPow > 0.005) {
      vec3 toFrag = vWorldPos - uFlashOrigin;
      float fDist = length(toFrag);
      if (fDist < uFlashRange) {
        vec3 fDirFrag = toFrag / max(0.0001, fDist);
        float cosTheta = dot(fDirFrag, uFlashDirPower.xyz);
        if (cosTheta > uFlashCosOuter) {
          float outerMask = smoothstep(uFlashCosOuter, uFlashCosInner, cosTheta);
          float innerHotspot = smoothstep(mix(uFlashCosInner, 0.996, 0.34), 0.999, cosTheta);
          float coneProfile = outerMask * (0.72 + 1.10 * innerHotspot);

          float rangeRatio = clamp(fDist / uFlashRange, 0.0, 1.0);
          float endFade = pow(max(0.0, 1.0 - rangeRatio * rangeRatio), 1.3);
          float fAtten = (1.0 / (1.0 + 0.038 * fDist + 0.0062 * fDist * fDist)) * endFade;

          vec3 L_flash = -fDirFrag;
          float shadow = sampleFlashShadow(vWorldPos, N, L_flash);
          vec3 flashBrdf = evalCookTorranceBRDF(
            N, V, L_flash, diffuseCol, specF0, alphaRough, clearcoat, ccAlpha, ndv
          );

          float beamStrength = coneProfile * fAtten * flashPow * 4.6 * shadow;
          totalLight += flashBrdf * uFlashColor * beamStrength;
          totalLight += diffuseCol * uFlashColor * (coneProfile * fAtten * flashPow * 0.05 * shadow * ao);
          flashBeamCone = clamp(coneProfile * fAtten * flashPow * 1.1, 0.0, 1.0);
        }
      }
    }

    if (uBounceColorInt.w > 0.005) {
      vec3 toBounce = uBouncePos - vWorldPos;
      float bDist = length(toBounce);
      if (bDist < 5.5) {
        vec3 Lb = toBounce / max(0.0001, bDist);
        totalLight += computePointSpotContrib(
          N, V, diffuseCol, specF0, alphaRough, clearcoat, ccAlpha, ndv,
          Lb, bDist, 5.5, uBounceColorInt.rgb, uBounceColorInt.w * 0.95
        );
      }
    }

    if (uDocLampColorInt.w > 0.02) {
      vec3 toFragDoc = vWorldPos - uDocLampOrigin;
      float dDist = length(toFragDoc);
      if (dDist < 19.0) {
        vec3 dDirFrag = toFragDoc / max(0.0001, dDist);
        float dCos = dot(dDirFrag, uDocLampDirCos.xyz);
        if (dCos > uDocLampDirCos.w) {
          float dCone = smoothstep(uDocLampDirCos.w, mix(uDocLampDirCos.w, 1.0, 0.55), dCos);
          totalLight += computePointSpotContrib(
            N, V, diffuseCol, specF0, alphaRough, clearcoat, ccAlpha, ndv,
            -dDirFrag, dDist, 19.0, uDocLampColorInt.rgb, uDocLampColorInt.w * dCone * 0.62
          );
        }
      }
    }

    for (int i = 0; i < 4; i++) {
      float lInt = uLampColorInt[i].w;
      if (lInt > 0.01) {
        vec3 toL = uLampPosRange[i].xyz - vWorldPos;
        float lDist = length(toL);
        float lRange = uLampPosRange[i].w;
        if (lDist < lRange) {
          totalLight += computePointSpotContrib(
            N, V, diffuseCol, specF0, alphaRough, clearcoat, ccAlpha, ndv,
            toL / max(0.0001, lDist), lDist, lRange, uLampColorInt[i].rgb, lInt * 0.72
          );
        }
      }
    }

    vec3 emissiveTerm = uEmissive * uEmissiveIntensity;
    if (uHasEmissiveMap > 0.5) {
      emissiveTerm *= texture2D(uEmissiveMap, mapUv).rgb;
    }
    totalLight += emissiveTerm;

    if (uEditorBright < 0.5 && uFogDensity > 0.001) {
      float camDist = length(cameraPosition - vWorldPos);
      float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * camDist * camDist);

      if (uHasMistTex > 0.5) {
        float hMask = (1.0 - smoothstep(0.08, 1.85, vWorldPos.y)) * (0.35 + 0.65 * abs(geomN.y));
        vec2 mistUv = (vWorldPos.xz + vec2(vWorldPos.y * 0.22, -vWorldPos.y * 0.16)) * 0.085 + vec2(uTime * 0.012, -uTime * 0.009);
        float mist = texture2D(uMistTex, mistUv).r;
        fogFactor = clamp(fogFactor + hMask * (mist - 0.42) * 0.11 * clamp(camDist * 0.075, 0.0, 1.0), 0.0, 1.0);
      }

      float pierce = flashBeamCone * 0.90;
      fogFactor *= (1.0 - pierce);
      totalLight = mix(totalLight, uFogColor, clamp(fogFactor, 0.0, 1.0));

      if (uQualityLevel > 0.5) {
        float beamScatter = computeVolumetricFlashScatter(cameraPosition, vWorldPos, flashPow);
        totalLight += uFlashColor * beamScatter;
      }
    }

    if (uOutputSrgb > 0.5) {
      vec3 tm = acesHorrorCurve(max(vec3(0.0), totalLight) * uExposure);
      gl_FragColor = vec4(tm, alpha);
      #include <colorspace_fragment>
    } else {
      gl_FragColor = vec4(max(vec3(0.0), totalLight), alpha);
    }
  }
`;
