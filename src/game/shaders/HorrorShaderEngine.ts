import * as THREE from 'three';
import {
  DEFAULT_HORROR_GLOBALS,
  getDummyNormalTexture,
  getDummyWhiteTexture,
  type HorrorShaderGlobals,
} from './HorrorShaderUniforms';
import {
  HORROR_FRAGMENT_SHADER,
  HORROR_VERTEX_SHADER,
} from './HorrorGlslSurfaceCode';

export * from './HorrorShaderUniforms';

export interface HorrorSurfaceMaterialOptions {
  globals?: HorrorShaderGlobals;
  color?: THREE.ColorRepresentation;
  emissive?: THREE.ColorRepresentation;
  emissiveIntensity?: number;
  emissiveMap?: THREE.Texture | null;
  map?: THREE.Texture | null;
  normalMap?: THREE.Texture | null;
  normalScale?: THREE.Vector2;
  roughnessMap?: THREE.Texture | null;
  metalnessMap?: THREE.Texture | null;
  roughness?: number;
  metalness?: number;
  clearcoat?: number;
  clearcoatRoughness?: number;
  opacity?: number;
  transparent?: boolean;
  side?: THREE.Side;
  depthWrite?: boolean;
  depthTest?: boolean;
  polygonOffset?: boolean;
  polygonOffsetFactor?: number;
  polygonOffsetUnits?: number;
  vertexColors?: boolean;
  triplanarEnabled?: boolean;
  triplanarScale?: number;
  alphaTest?: number;
  visible?: boolean;
}

export class HorrorSurfaceMaterial extends THREE.ShaderMaterial {
  private _map: THREE.Texture | null = null;
  private _normalMap: THREE.Texture | null = null;
  private _roughnessMap: THREE.Texture | null = null;
  private _metalnessMap: THREE.Texture | null = null;
  private _emissiveMap: THREE.Texture | null = null;

  constructor(opts: HorrorSurfaceMaterialOptions = {}) {
    const globals = opts.globals ?? DEFAULT_HORROR_GLOBALS;
    const dummyWhite = getDummyWhiteTexture();
    const dummyNormal = getDummyNormalTexture();

    super({
      uniforms: {
        uTime: globals.uTime,
        uQualityLevel: globals.uQualityLevel,
        uEditorBright: globals.uEditorBright,
        uOutputSrgb: globals.uOutputSrgb,
        uExposure: globals.uExposure,
        uFlashOrigin: globals.uFlashOrigin,
        uFlashDirPower: globals.uFlashDirPower,
        uFlashColor: globals.uFlashColor,
        uFlashRange: globals.uFlashRange,
        uFlashCosInner: globals.uFlashCosInner,
        uFlashCosOuter: globals.uFlashCosOuter,
        uFlashShadowMatrix: globals.uFlashShadowMatrix,
        uFlashShadowMap: globals.uFlashShadowMap,
        uFlashShadowTexel: globals.uFlashShadowTexel,
        uHasFlashShadow: globals.uHasFlashShadow,
        uBouncePos: globals.uBouncePos,
        uBounceColorInt: globals.uBounceColorInt,
        uDocLampOrigin: globals.uDocLampOrigin,
        uDocLampDirCos: globals.uDocLampDirCos,
        uDocLampColorInt: globals.uDocLampColorInt,
        uLampPosRange: globals.uLampPosRange,
        uLampColorInt: globals.uLampColorInt,
        uAmbientColor: globals.uAmbientColor,
        uAmbientInt: globals.uAmbientInt,
        uHemiSkyColor: globals.uHemiSkyColor,
        uHemiGroundColor: globals.uHemiGroundColor,
        uHemiInt: globals.uHemiInt,
        uFogColor: globals.uFogColor,
        uFogDensity: globals.uFogDensity,
        uMistTex: globals.uMistTex,
        uHasMistTex: globals.uHasMistTex,

        uColor: { value: new THREE.Color(opts.color ?? 0xffffff) },
        uEmissive: { value: new THREE.Color(opts.emissive ?? 0x000000) },
        uEmissiveIntensity: { value: opts.emissiveIntensity ?? 1.0 },
        uRoughness: { value: opts.roughness ?? 0.8 },
        uMetalness: { value: opts.metalness ?? 0.05 },
        uOpacity: { value: opts.opacity ?? 1.0 },
        uClearcoat: { value: opts.clearcoat ?? 0.0 },
        uAlphaTest: { value: opts.alphaTest ?? 0.0 },
        uNormalScale: { value: opts.normalScale ? opts.normalScale.clone() : new THREE.Vector2(1, 1) },

        uMap: { value: opts.map ?? dummyWhite },
        uHasMap: { value: opts.map ? 1.0 : 0.0 },
        uNormalMap: { value: opts.normalMap ?? dummyNormal },
        uHasNormalMap: { value: opts.normalMap ? 1.0 : 0.0 },
        uRoughnessMap: { value: opts.roughnessMap ?? dummyWhite },
        uHasRoughnessMap: { value: opts.roughnessMap ? 1.0 : 0.0 },
        uMetalnessMap: { value: opts.metalnessMap ?? dummyWhite },
        uHasMetalnessMap: { value: opts.metalnessMap ? 1.0 : 0.0 },
        uEmissiveMap: { value: opts.emissiveMap ?? dummyWhite },
        uHasEmissiveMap: { value: opts.emissiveMap ? 1.0 : 0.0 },

        uMapTransform: { value: new THREE.Vector4(1, 1, 0, 0) },
        uTriplanar: { value: opts.triplanarEnabled ? 1.0 : 0.0 },
        uTriplanarScale: { value: opts.triplanarScale ?? 0.42 },
      },
      vertexShader: HORROR_VERTEX_SHADER,
      fragmentShader: HORROR_FRAGMENT_SHADER,
      vertexColors: Boolean(opts.vertexColors),
      transparent: Boolean(opts.transparent),
      side: opts.side ?? THREE.FrontSide,
      depthWrite: opts.depthWrite ?? !opts.transparent,
      depthTest: opts.depthTest ?? true,
      polygonOffset: Boolean(opts.polygonOffset),
      polygonOffsetFactor: opts.polygonOffsetFactor ?? 0,
      polygonOffsetUnits: opts.polygonOffsetUnits ?? 0,
      fog: false,
      lights: false,
      toneMapped: false,
    });

    if (opts.visible !== undefined) this.visible = opts.visible;
    this._map = opts.map ?? null;
    this._normalMap = opts.normalMap ?? null;
    this._roughnessMap = opts.roughnessMap ?? null;
    this._metalnessMap = opts.metalnessMap ?? null;
    this._emissiveMap = opts.emissiveMap ?? null;
    this.syncMapTransform();

    this.onBeforeRender = () => {
      this.syncMapTransform();
    };
  }

  public syncMapTransform(): void {
    const tex = this._map;
    if (tex) {
      this.uniforms.uMapTransform.value.set(
        tex.repeat.x,
        tex.repeat.y,
        tex.offset.x,
        tex.offset.y,
      );
    }
  }

  public get color(): THREE.Color {
    return this.uniforms.uColor.value as THREE.Color;
  }
  public set color(val: THREE.Color) {
    (this.uniforms.uColor.value as THREE.Color).copy(val);
  }

  public get emissive(): THREE.Color {
    return this.uniforms.uEmissive.value as THREE.Color;
  }
  public set emissive(val: THREE.Color) {
    (this.uniforms.uEmissive.value as THREE.Color).copy(val);
  }

  public get emissiveIntensity(): number {
    return this.uniforms.uEmissiveIntensity.value as number;
  }
  public set emissiveIntensity(val: number) {
    this.uniforms.uEmissiveIntensity.value = val;
  }

  public get roughness(): number {
    return this.uniforms.uRoughness.value as number;
  }
  public set roughness(val: number) {
    this.uniforms.uRoughness.value = val;
  }

  public get metalness(): number {
    return this.uniforms.uMetalness.value as number;
  }
  public set metalness(val: number) {
    this.uniforms.uMetalness.value = val;
  }

  public get clearcoat(): number {
    return this.uniforms.uClearcoat.value as number;
  }
  public set clearcoat(val: number) {
    this.uniforms.uClearcoat.value = val;
  }

  public override get opacity(): number {
    return this.uniforms?.uOpacity ? (this.uniforms.uOpacity.value as number) : 1.0;
  }
  public override set opacity(val: number) {
    if (this.uniforms?.uOpacity) {
      this.uniforms.uOpacity.value = val;
    }
  }

  public get normalScale(): THREE.Vector2 {
    return this.uniforms.uNormalScale.value as THREE.Vector2;
  }

  public get map(): THREE.Texture | null {
    return this._map;
  }
  public set map(tex: THREE.Texture | null) {
    this._map = tex;
    this.uniforms.uMap.value = tex ?? getDummyWhiteTexture();
    this.uniforms.uHasMap.value = tex ? 1.0 : 0.0;
    this.syncMapTransform();
  }

  public get normalMap(): THREE.Texture | null {
    return this._normalMap;
  }
  public set normalMap(tex: THREE.Texture | null) {
    this._normalMap = tex;
    this.uniforms.uNormalMap.value = tex ?? getDummyNormalTexture();
    this.uniforms.uHasNormalMap.value = tex ? 1.0 : 0.0;
  }

  public get roughnessMap(): THREE.Texture | null {
    return this._roughnessMap;
  }
  public set roughnessMap(tex: THREE.Texture | null) {
    this._roughnessMap = tex;
    this.uniforms.uRoughnessMap.value = tex ?? getDummyWhiteTexture();
    this.uniforms.uHasRoughnessMap.value = tex ? 1.0 : 0.0;
  }

  public get metalnessMap(): THREE.Texture | null {
    return this._metalnessMap;
  }
  public set metalnessMap(tex: THREE.Texture | null) {
    this._metalnessMap = tex;
    this.uniforms.uMetalnessMap.value = tex ?? getDummyWhiteTexture();
    this.uniforms.uHasMetalnessMap.value = tex ? 1.0 : 0.0;
  }

  public get emissiveMap(): THREE.Texture | null {
    return this._emissiveMap;
  }
  public set emissiveMap(tex: THREE.Texture | null) {
    this._emissiveMap = tex;
    this.uniforms.uEmissiveMap.value = tex ?? getDummyWhiteTexture();
    this.uniforms.uHasEmissiveMap.value = tex ? 1.0 : 0.0;
  }

  public get triplanarEnabled(): boolean {
    return (this.uniforms.uTriplanar.value as number) > 0.5;
  }
  public set triplanarEnabled(val: boolean) {
    this.uniforms.uTriplanar.value = val ? 1.0 : 0.0;
  }

  public get triplanarScale(): number {
    return this.uniforms.uTriplanarScale.value as number;
  }
  public set triplanarScale(val: number) {
    this.uniforms.uTriplanarScale.value = val;
  }
}

export function createHorrorMaterial(
  opts: HorrorSurfaceMaterialOptions = {},
): HorrorSurfaceMaterial {
  return new HorrorSurfaceMaterial(opts);
}
