import * as T from 'three'

const scans = ['asphalt', 'pavers', 'slabs', 'grass', 'gravel', 'snow'] as const

// Every scan tiles independently so mipmaps and anisotropic filtering can follow
// its real-world scale all the way to the horizon.
export function streetSurface(material: T.MeshBasicMaterial, renderer: T.WebGLRenderer) {
  const loader = new T.TextureLoader()
  const enabled = { value: 0 }
  const mask = { value: null as T.Texture | null }
  const maps = Object.fromEntries(scans.map((key) => [key, { value: null as T.Texture | null }]))
  const prior = material.onBeforeCompile.bind(material)
  material.onBeforeCompile = (shader, gl) => {
    prior(shader, gl)
    Object.assign(shader.uniforms, { streetDetail: enabled, surfaceMask: mask })
    for (const key of scans) shader.uniforms['scan_' + key] = maps[key]!
    shader.fragmentShader =
      `
      uniform float streetDetail;
      uniform sampler2D surfaceMask, scan_asphalt, scan_pavers, scan_slabs, scan_grass, scan_gravel, scan_snow;
    ` +
      shader.fragmentShader.replace(
        '#include <alphamap_fragment>',
        `
      #include <alphamap_fragment>
      float detail = streetDetail * (1. - smoothstep(25., 115., distance(cameraPosition, seasonPoint)));
      if (detail > .001) {
        vec4 surfaceTags = texture2D(surfaceMask, vMapUv);
        vec3 tags = surfaceTags.rgb;
        float slab = min(tags.g, tags.b);
        float paving = tags.g - slab, gravel = tags.b - slab, road = tags.r;
        vec2 puv = (worldXZ - vec2(-379.,-81.)) / vec2(225.,197.);
        float plaza = 0.;
        if (all(greaterThan(puv,vec2(0.))) && all(lessThan(puv,vec2(1.))))
          plaza = texture2D(pavingMask, vec2(puv.x,1.-puv.y)).r;
        vec3 photo = streetPhoto;
        float light = dot(photo, vec3(.213,.715,.072));
        float grass = smoothstep(.018,.19,(photo.g-photo.b)/max(.06,photo.g))
                    * smoothstep(-.19,.06,(photo.g-photo.r)/max(.06,photo.g));
        grass = max(grass, 1.-surfaceTags.a);
        vec2 aligned = vec2(dot(worldXZ,vec2(.602,-.798)), dot(worldXZ,vec2(.798,.602)));
        vec3 asphalt = texture2D(scan_asphalt, worldXZ / 4.04).rgb;
        // Pale paint and lane markings are registered in the orthophoto.
        float paint = smoothstep(.31,.67,light) * (1.-grass);
        asphalt = mix(asphalt, max(asphalt,photo), paint);
        vec3 brick = texture2D(scan_pavers, aligned / 2.).rgb;
        vec3 concrete = texture2D(scan_slabs, aligned / 1.8).rgb;
        vec3 path = texture2D(scan_gravel, worldXZ / 2.).rgb;
        vec3 lawn = texture2D(scan_grass, worldXZ / 2.).rgb;
        float other = clamp(1.-(paving+slab+gravel+road), 0.,1.);
        // Even in an unmapped verge, give the near surface grain. The
        // photograph controls its broad tone without magnifying parked cars.
        vec3 aggregate = mix(asphalt, path, smoothstep(.08,.30,light));
        vec3 unknown = mix(mix(aggregate, photo, .28), lawn, grass);
        vec3 surface = paving*brick + slab*concrete + gravel*path + road*asphalt + other*unknown;
        surface = mix(surface, brick, plaza);
        float shade = .64 + .47*smoothstep(.018,.42,light);
        surface *= shade;
        if (winterAmount > .5) {
          float cover = mix(.13 + other*grass*.80 + gravel*.39 + slab*.10, .12, plaza);
          vec3 snow = texture2D(scan_snow, worldXZ/2.).rgb;
          surface = mix(surface*vec3(.78,.85,.92), snow*(.65+.35*shade),cover);
        }
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuse * surface, detail);
      }
    `,
      )
  }
  let loading: Promise<void> | undefined
  let ready = false
  let active = false
  async function load() {
    // All maps are local. Individual successes stay cached if a request is retried.
    const scanLoads = scans.map(async (key) => {
      if (maps[key]!.value) return
      const t = await loader.loadAsync('./map/street/' + key + '.webp')
      t.colorSpace = T.SRGBColorSpace
      t.wrapS = t.wrapT = T.RepeatWrapping
      t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
      maps[key]!.value = t
    })
    const maskLoad = async () => {
      if (mask.value) return
      const t = await loader.loadAsync('./map/street/surfaces.png')
      t.generateMipmaps = false
      t.minFilter = T.LinearFilter
      mask.value = t
    }
    await Promise.all([...scanLoads, maskLoad()])
    ready = true
    enabled.value = Number(active)
  }
  return (on: boolean, redraw: () => void) => {
    active = on
    enabled.value = Number(on && ready)
    if (on && !ready) {
      loading ??= load().catch(() => {
        loading = undefined
      })
      void loading.then(redraw)
    }
  }
}
