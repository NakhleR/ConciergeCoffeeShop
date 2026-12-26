import * as T from 'three';

const surfaces = [
    'cellar',
    'walnut',
    'walnut-normal',
    'walnut-roughness',
    'linen',
    'print',
    'linen-normal',
    'roast',
    'roast-normal',
    'roast-roughness',
    'steel-normal',
    'enamel-normal',
    'crema-foam',
    'crema-foam-normal',
] as const;

type Surface = (typeof surfaces)[number];

export async function loadSurfaces() {
    const loader = new T.TextureLoader().setPath('/images/hero/');
    const entries = await Promise.all(
        surfaces.map(async (name) => {
            const texture = await loader.loadAsync(name + '.webp');
            texture.wrapS = texture.wrapT = T.RepeatWrapping;
            texture.anisotropy = name.startsWith('walnut') ? 12 : 4;
            texture.flipY = name === 'cellar';
            if (!name.endsWith('normal') && !name.endsWith('roughness')) texture.colorSpace = T.SRGBColorSpace;
            return [name, texture];
        }),
    );
    return Object.fromEntries(entries) as Record<Surface, T.Texture>;
}

// Long strip lights and a dark ceiling give the curved chrome a moving reflection.
export function studio() {
    const w = 512,
        h = 256;
    const pixels = new Float32Array(w * h * 4);
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            const u = x / w,
                v = y / h;
            const strip = (cx: number, cy: number, sx: number, sy: number) =>
                Math.exp(-(((u - cx) / sx) ** 6 + ((v - cy) / sy) ** 6));
            const windowLight =
                8 * strip(0.62, 0.59, 0.035, 0.18) +
                4 * strip(0.67, 0.58, 0.007, 0.18) +
                4 * strip(0.88, 0.62, 0.013, 0.17) +
                7 * strip(0.24, 0.74, 0.21, 0.022);
            const rim =
                10 * strip(0.41, 0.57, 0.015, 0.17) +
                6 * strip(0.09, 0.61, 0.027, 0.13) +
                3 * strip(0.76, 0.57, 0.08, 0.014);
            const ceiling = 0.07 + 0.76 * strip(0.5, 0.94, 0.6, 0.09);
            const floor = 0.16 * strip(0.5, 0.24, 0.6, 0.18);
            const i = (y * w + x) * 4;
            pixels[i] = ceiling + windowLight + rim + floor;
            pixels[i + 1] = ceiling + windowLight * 0.92 + rim * 0.59 + floor * 0.32;
            pixels[i + 2] = ceiling * 1.2 + windowLight * 0.86 + rim * 0.25 + floor * 0.14;
            pixels[i + 3] = 1;
        }
    }
    const texture = new T.DataTexture(pixels, w, h, T.RGBAFormat, T.FloatType);
    texture.mapping = T.EquirectangularReflectionMapping;
    texture.needsUpdate = true;
    return texture;
}

export function finishes(t: Record<Surface, T.Texture>, flow: T.Uniform<number>, pressure: T.Uniform<number>) {
    function finish(color: number, metalness = 0, roughness = 0.4, normal?: Surface, amount = 0.15) {
        return new T.MeshStandardMaterial({
            color,
            metalness,
            roughness,
            normalMap: normal ? t[normal] : null,
            normalScale: new T.Vector2(amount, amount),
        });
    }
    const wood = finish(0x9c554d, 0.24, 0.55, 'walnut-normal', 0.76);
    wood.map = t.walnut;
    wood.roughnessMap = t['walnut-roughness'];
    wood.envMapIntensity = 0.17;
    wood.onBeforeCompile = (shader) => {
        shader.vertexShader =
            'varying vec3 vCounter;\n' +
            shader.vertexShader.replace(
                '#include <begin_vertex>',
                `
            #include <begin_vertex>
            vCounter=(modelMatrix*vec4(position,1.)).xyz;
        `,
            );
        shader.fragmentShader =
            'varying vec3 vCounter;\n' +
            shader.fragmentShader.replace(
                '#include <opaque_fragment>',
                `
            vec2 top=vCounter.xz;
            float ripple=normal.x*.61 + diffuseColor.r*.77 + .06*cameraPosition.x;
            vec2 left=(top-vec2(-3.79,.98)+ripple)*vec2(2.32,.57);
            vec2 right=(top-vec2(3.69,.84)+ripple)*vec2(2.08,.59);
            float grain=.35+diffuseColor.r*14.+.28*normal.z;
            vec3 reflection=vec3(3.6,2.32,1.92)*exp(-dot(left,left))
                           +vec3(2.5,.85,.13)*exp(-dot(right,right));
            outgoingLight=outgoingLight*.69 + reflection*grain;
            #include <opaque_fragment>
        `,
            );
    };
    const linen = finish(0xffedda, 0, 0.92, 'linen-normal', 1.35);
    linen.map = t.linen;
    linen.side = T.DoubleSide;
    // Keep the printed logo attached to the weave as the cloth folds over.
    linen.onBeforeCompile = (shader) => {
        // Leave a fabric thickness between the collision cage and the visible weave.
        shader.vertexShader = shader.vertexShader.replace(
            '#include <begin_vertex>',
            'vec3 transformed = position + normal * .011;',
        );
        shader.uniforms.ink = { value: t.print };
        shader.fragmentShader =
            'uniform sampler2D ink;\n' +
            shader.fragmentShader.replace(
                '#include <map_fragment>',
                `
            #include <map_fragment>
            vec2 label = (vMapUv - vec2(2.50, .025)) / vec2(1.1,1.12) + .5;
            float printAlpha = texture2D(ink, clamp(label, 0., 1.)).a;
            diffuseColor.rgb *= mix(1., .027, printAlpha);
            float cuff = 1.-smoothstep(.011,.02,abs(vMapUv.y + 1.424));
            diffuseColor.rgb *= 1. - .74 * cuff;
            if(!gl_FrontFacing && vMapUv.y> -1.04) diffuseColor.rgb *= .112;
            `,
            );
    };
    const roast = finish(0xa88169, 0.22, 0.61, 'roast-normal', 0.58);
    roast.map = t.roast;
    roast.roughnessMap = t['roast-roughness'];
    const porcelain = finish(0xfff4db, 0.04, 0.2, 'enamel-normal', 0.14);
    const reflector = finish(0x282939, 0.96, 0.36, 'steel-normal', 0.17);
    reflector.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
            '#include <opaque_fragment>',
            `
            vec3 eye=normalize(vViewPosition);
            vec3 reflected=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
            float glow=distance(reflected,normalize(vec3(-.33,.025,1.)));
            outgoingLight+=vec3(2.4,1.43,.83)*exp(-glow*glow*62.);
            #include <opaque_fragment>
        `,
        );
    };
    const black = finish(0x0c0705, 0.05);
    const coffee = finish(0x7c2804, 0.19, 0.12, 'roast-normal', 0.09);
    coffee.onBeforeCompile = (shader) => {
        shader.uniforms.flow = flow;
        shader.vertexShader =
            'uniform float flow;\n' +
            shader.vertexShader.replace(
                '#include <begin_vertex>',
                `
            #include <begin_vertex>
            float dist = -position.y * length(modelMatrix[1].xyz);
            float phase = 49.*dist - flow*10. + modelMatrix[3].x*18.;
            float scale = inversesqrt(sqrt(1.+7.*max(0.,dist)));
            transformed.xz *= scale*(1.+.065*sin(phase)+.026*sin(phase*2.17));
            transformed.x += .0024*sin(phase*.62)*smoothstep(0.,.12,dist);
            `,
            );
        shader.fragmentShader =
            'uniform float flow;\n' +
            shader.fragmentShader.replace(
                '#include <opaque_fragment>',
                `
            float travel = vViewPosition.y * 52. - flow * 10.;
            float streak = normal.x + .041 * sin(travel) + .023 * sin(2.3 * travel);
            float transmission = pow(1. - max(normal.z,0.), 1.65);
            outgoingLight += vec3(.41,.085,.01)*(.035+transmission);
            outgoingLight += vec3(2.6,1.25,.6)*exp(-430.*pow(abs(streak+.46),2.))*(.47+.43*sin(travel*.72));
            outgoingLight += vec3(.38,.1,.022)*exp(-64.*pow(abs(streak-.66),2.));
            #include <opaque_fragment>
            `,
            );
    };
    const crema = finish(0xffdda2, 0, 0.39, 'crema-foam-normal', 0.56);
    crema.map = t['crema-foam'];
    crema.onBeforeCompile = (shader) => {
        shader.uniforms.flow = flow;
        shader.uniforms.pressure = pressure;
        shader.vertexShader =
            'varying vec2 pool;\n' +
            shader.vertexShader.replace(
                '#include <begin_vertex>',
                `
            #include <begin_vertex>
            pool = (modelMatrix * vec4(position,1.)).xz - vec2(1.725,.485);
            `,
            );
        shader.fragmentShader =
            'uniform float flow; uniform float pressure; varying vec2 pool;\n' +
            shader.fragmentShader.replace(
                '#include <map_fragment>',
                `
            vec2 d = vec2(abs(pool.x)-.108,pool.y);
            float r = length(d);
            float wave = sin(220.*r-flow*12.) * exp(-r*24.) * pressure;
            vec2 uv = vMapUv + d*wave*.28;
            vec3 foam = texture2D(map,uv).rgb;
            float swirl = texture2D(map,uv*2.2+foam.rg*.62).r;
            diffuseColor.rgb *= foam * (1.15+1.32*swirl + wave*.55);
            diffuseColor.rgb *= 1.-.91*pressure*exp(-r*r*1140.);
            `,
            );
    };
    return {
        Polished_walnut: wood,
        Hessian: linen,
        Braided_hemp: finish(0xab7341, 0, 0.85, 'linen-normal', 0.72),
        roast,
        Letterpress: black,
        Wordmark: black,
        Porcelain_stamp: black,
        Gaskets: finish(0x100d0e, 0.04, 0.67),
        Black_lacquer: finish(0x120f0e, 0.36, 0.21),
        Bone_china: porcelain,
        Saucer: porcelain,
        Demitasse: porcelain,
        Porcelain_handle: porcelain,
        Butter_enamel: finish(0xf0c29a, 0.33, 0.25, 'enamel-normal', 0.24),
        Ivory_enamel: finish(0xffe5bd, 0.32, 0.23, 'enamel-normal', 0.24),
        Chrome: finish(0xe3e4e8, 1, 0.125, 'steel-normal', 0.08),
        Brushed_steel: finish(0x74767b, 0.98, 0.24, 'steel-normal', 0.48),
        Reflector: reflector,
        Champagne_brass: finish(0xcf8646, 0.91, 0.21, 'steel-normal', 0.22),
        Rosewood: finish(0x501c0b, 0.18, 0.21, 'walnut-normal', 0.41),
        Power: finish(0xbd1705, 0.25, 0.22),
        Ready: new T.MeshBasicMaterial({ color: 0xffb054 }),
        Rising_crema: crema,
        Ristretto: coffee,
        Ristretto_001: coffee,
        Last_drop: coffee,
        Last_drop_001: coffee,
    };
}
