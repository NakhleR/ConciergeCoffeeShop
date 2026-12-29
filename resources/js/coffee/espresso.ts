import * as T from 'three';

const { clamp, lerp, smoothstep } = T.MathUtils;

// Scroll sets the amount dispensed. The texture and small pressure fluctuations
// keep moving even while the camera is held still.
export function shotAt(time: number, height: number, lip: number) {
    const start = clamp((time - 0.337) / 0.064, 0, 1);
    const pressure = smoothstep(time, 0.337, 0.359) * (1 - smoothstep(time, 0.823, 0.888));
    const tail = clamp((time - 0.876) / 0.035, 0, 1);
    const length = height + 0.012;
    const head = length * tail * tail;
    const end = lerp(0.017, length, start * start);
    const fall = clamp((time - 0.901) / 0.053, 0, 1);
    const bead = smoothstep(time, 0.878, 0.902) * (1 - smoothstep(fall, 0.974, 1));
    const landing = smoothstep(fall, 0.925, 1) * (1 - smoothstep(time, 0.954, 0.985));
    return {
        head,
        end,
        pressure,
        attached: start > 0 && tail < 1,
        dropSize: bead,
        dropDistance: lip - 0.008 * (1 - bead) + (height - lip + 0.012) * fall * fall,
        impact: smoothstep(end - height, -0.004, 0.009) * (1 - smoothstep(time, 0.862, 0.912)),
        landing,
    };
}

const liquidVertex = `
    uniform float clock, seed, pressure, lip;
    uniform vec2 span, arm;
    varying vec3 eye, surface;
    varying float depth, phase;
    void main(){
        vec3 p=position;
        vec3 n=normal;
        #ifdef DROP
            depth=.046;
            phase=seed+clock;
        #else
            float u=1.-uv.y;
            // Follow the quarter-circle from the splitter to each lip, then fall vertically.
            const float quarterTurn=1.5707963;
            float reach=length(arm);
            vec2 along=arm/reach;
            vec2 across=vec2(-along.y,along.x);
            float root=mix(lip-reach*quarterTurn,span.x,smoothstep(0.,lip,span.x));
            float d=mix(root,span.y,u*(.42+.58*u));
            float angle=max(0.,lip-d)/reach;
            float fall=max(0.,d-lip);
            // Cross-sectional area falls with velocity for a constant volume flow.
            float speed=sqrt(1.+96.*fall);
            float age=(speed-1.)*.105-angle*.094;
            float a=clock-age;
            phase=seed+a*15.;
            depth=d-lip;
            float load=clamp(pressure+1.45*age*(1.-pressure),.09,1.);
            float pulse=.058*sin(phase)+.041*sin(phase*1.61+seed)+.026*cos(phase*3.51);
            float wet=1.-smoothstep(-.016,.018+.003*sin(phase*.43),depth);
            float radius=(.009+.00042*cos(seed))*inversesqrt(speed);
            radius*=load*(1.+pulse);
            radius+=(.006+.0015*sin(phase*.81))*wet*(.48+.52*pressure);
            float leading=span.y-d;
            float tip=smoothstep(.0,.019,leading);
            float bead=sqrt(max(0.,1.-pow(abs(leading/.010-1.),2.)));
            radius=mix(.009*bead,radius,tip);
            if(span.x>.0){
                float tipDist=d-span.x;
                float tail=smoothstep(.0,.027,span.x);
                float cap=.0052*exp(-pow(abs(tipDist-.008)*126.,2.));
                radius=(radius+tail*cap)*mix(1.,smoothstep(0.,.007,tipDist),tail);
            }
            float sway=smoothstep(.0,.17,fall);
            vec2 center=sway*(vec2(sin(phase*.36),cos(phase*.41))*.0018+
                            vec2(sin(phase*.8),cos(phase*.76))*.00065);
            float channel=smoothstep(0.,.29,angle);
            // Both paths enter from the rear slot, above the curved floor of the channel.
            float inlet=pow(clamp(angle/quarterTurn,0.,1.),6.);
            float run=reach+.004*channel+.020*inlet+radius*position.x*(1.-.30*wet-.18*channel);
            p.xz=center+along*(run*cos(angle)-reach)+across*(position.z*radius*(1.+.22*wet));
            p.xz-=across*sign(arm.x)*.052*inlet;
            p.y=run*sin(angle)-lip-fall;
            float slope=-.17*wet-.14/speed-pulse*.16-(1.-tip)*1.3;
            n.xz=along*(normal.x*cos(angle)-slope*sin(angle))+across*normal.z;
            n.y=normal.x*sin(angle)+slope*cos(angle);
            n=normalize(n);
        #endif
        vec4 view=modelViewMatrix*vec4(p,1.);
        eye=-view.xyz;
        surface=normalMatrix*n;
        gl_Position=projectionMatrix*view;
    }
`;

const liquidFragment = `
    uniform float blond,seed;
    varying vec3 eye,surface;
    varying float depth,phase;
    void main(){
        vec3 geometric=normalize(cross(dFdx(eye),dFdy(eye)));
        vec3 n=normalize(mix(normalize(surface),geometric,.38));
        vec3 viewDir=normalize(eye);
        float facing=clamp(dot(n,viewDir),0.,1.);
        float edge=pow(1.-facing,1.5);
        float silk=n.x+.043*sin(phase*1.25+seed)+.026*sin(phase*2.31);
        float streak=.5+.5*sin(phase*.41+silk*3.+.5*sin(phase*.9+silk*8.));
        float thin=1.-exp(-max(depth-.023,0.)*23.);
        float bloom=clamp(blond*.44+thin*.24+.21*streak+.054*sin(phase*.73),0.,1.);
        vec3 body=mix(vec3(.090,.013,.0009),vec3(.56,.156,.007),bloom*bloom);
        body*=.69+.29*streak+.20*n.x;
        body+=vec3(.33,.087,.002)*edge;
        float film=exp(-pow(abs(silk+.51)*9.,2.))*(.02+.98*pow(streak,4.));
        body+=vec3(.22,.108,.032)*film+vec3(.075,.03,.003)*exp(-9.*pow(abs(silk-.6),2.));
        body+=vec3(.98,.72,.32)*pow(max(0.,dot(n,normalize(vec3(-.41,.46,.79)))),39.);
        float exposed=smoothstep(-.051,.009,depth+.005*sin(silk*7.+phase*.41));
        body=mix(body*vec3(.16,.12,.095),body,exposed);
        float gloss=pow(max(0.,1.-abs(silk+.36)),22.);
        body+=vec3(.42,.38,.33)*gloss*streak*(1.-thin)*(.16+.84*exposed);
        body+=vec3(.16,.043,.002)*smoothstep(-.025,.014,depth)*(1.-thin)*(.35+.65*streak);
        float threads=sin(silk*15.+sin(phase*.36))+sin(silk*23.-phase*.31);
        body*=.95+.063*threads;
        float glint=exp(-pow(abs(silk-.39+.21*sin(phase*.36))*15.,2.));
        body+=vec3(.19,.13,.08)*glint*(1.-exposed)*streak*streak;
        body*=.24+.76*smoothstep(-.15,-.05,depth);
        #ifdef DROP
            body+=vec3(.21,.054,.003)*facing;
        #endif
        gl_FragColor=vec4(body,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
    }
`;

function cremaSurface(color: T.Texture, detail: T.Texture, clock: T.Uniform<number>, points: T.Vector4) {
    return new T.ShaderMaterial({
        uniforms: {
            clock,
            foam: { value: color },
            detail: { value: detail },
            points: { value: points },
            strength: { value: new T.Vector2() },
            drops: { value: new T.Vector2() },
            fill: { value: 0 },
        },
        vertexShader: `
            uniform float clock;
            uniform vec4 points;
            uniform vec2 strength,drops;
            varying vec2 pool;
            varying vec3 worldPos;
            varying float edge;
            float dent(float r,float hit,float splash){
                float hollow=-.006*exp(-r*r*3600.)+.0014*exp(-pow(abs(r-.023)*93.,2.));
                float wave=sin(177.*r-clock*11.)*exp(-18.*r)*.002;
                return (hollow+wave)*hit+(.65*hollow+wave*2.)*splash;
            }
            void main(){
                vec4 world=modelMatrix*vec4(position,1.);
                pool=world.xz-modelMatrix[3].xz;
                edge=length(position.xz);
                world.y+=.006*pow(edge,32.);
                world.y+=dent(distance(pool,points.xy),strength.x,drops.x)+dent(distance(pool,points.zw),strength.y,drops.y);
                worldPos=world.xyz;
                gl_Position=projectionMatrix*viewMatrix*world;
            }
        `,
        fragmentShader: `
            uniform float clock,fill;
            uniform vec2 strength,drops;
            uniform vec4 points;
            uniform sampler2D foam,detail;
            varying vec2 pool;
            varying vec3 worldPos;
            varying float edge;
            vec3 impact(vec2 p,float hit,float splash) {
                float r=length(p);
                float pulse=sin(177.*r-clock*11.);
                float wave=(hit+1.5*splash)*exp(-18.*r)*pulse;
                float cavity=exp(-r*r*3300.)*(hit+.65*splash);
                float ring=exp(-pow(abs(r-.021)*98.,2.))*(hit+splash);
                return vec3(wave,cavity,ring);
            }
            // Sparse trapped bubbles clustered around the porcelain.
            float bubbles(vec2 p,float density){
                vec2 grid=floor(p);
                vec3 h=fract(grid.xyx*vec3(.1031,.1030,.0973));
                h+=dot(h,h.yzx+33.33);
                vec3 rand=fract((h.xxy+h.yzz)*h.zyx);
                vec2 d=(fract(p)-.24-.52*rand.xy)/(.075+.14*rand.z);
                float r=length(d);
                float spot=-.67*exp(-r*r*2.)+.52*exp(-pow(abs(r-.83)*4.,2.))*clamp(-d.x+d.y,0.,1.);
                return spot*step(rand.y,density);
            }
            void main(){
                vec2 a=pool-points.xy,b=pool-points.zw;
                vec3 left=impact(a,strength.x,drops.x),right=impact(b,strength.y,drops.y);
                vec3 drift=left+right;
                float activeFlow=max(strength.x,strength.y);
                vec2 uv=pool*1.65;
                float curl=fill*1.63+.54*edge+activeFlow*.102*sin(clock*1.42+edge*9.);
                uv=mat2(cos(curl),sin(curl),-sin(curl),cos(curl))*uv+.5;
                uv+=(a*left.x+b*right.x)*.54;
                vec2 swirl=a*exp(-dot(a,a)*150.)-b*exp(-dot(b,b)*158.);
                uv+=activeFlow*vec2(-swirl.y,swirl.x)*3.;
                vec2 fine=texture2D(detail,uv*1.52).rg-.5;
                float marbling=texture2D(foam,uv+fine*.043).r;
                float froth=texture2D(foam,uv*2.18+marbling*.24).r;
                float density=smoothstep(.0,.65,marbling*.77+froth*.23);
                vec3 crema=mix(vec3(.235,.063,.013),vec3(.54,.206,.043),density);
                crema*=.98+.16*fine.x+.09*fine.y;
                crema*=1.-.59*smoothstep(.84,1.,edge);
                crema*=1.-.93*drift.y;
                crema+=vec3(.28,.135,.044)*(drift.x*.23+drift.z*.15);
                vec3 n=normalize(cross(dFdx(worldPos),dFdy(worldPos)));
                n.xz+=fine*.085;
                vec3 sight=normalize(cameraPosition-worldPos);
                vec3 reflected=reflect(-sight,normalize(n));
                float window=exp(-pow(abs(reflected.x+.35)*5.,2.));
                float stripe=exp(-pow(abs(reflected.x-.22)*11.,2.));
                float fresnel=pow(1.-max(0.,dot(sight,n)),3.);
                crema+=vec3(.32,.243,.17)*(.05+.46*fresnel)*(.22+window+stripe);
                float cluster=.04+smoothstep(.75,.98,edge)*.73+drift.z*.18;
                crema*=1.+bubbles(pool*85.+fine*.023,cluster)+bubbles(pool*145.,cluster*.65);
                float light=dot(normalize(a+vec2(.0001)),vec2(-.7,-.7))*left.z
                           +dot(normalize(b+vec2(.0001)),vec2(-.7,-.7))*right.z;
                crema+=vec3(.47,.35,.23)*pow(max(0.,light+fine.x*.3),6.);
                gl_FragColor=vec4(crema,1.);
                #include <tonemapping_fragment>
                #include <colorspace_fragment>
            }
        `,
    });
}

export function extraction(find: (name: string) => T.Mesh, foam: T.Texture, detail: T.Texture) {
    const clock = new T.Uniform(0);
    const blond = new T.Uniform(0);
    const surface = find('Rising_crema');
    const points = new T.Vector4();
    const crema = cremaSurface(foam, detail, clock, points);
    surface.geometry.dispose();
    surface.geometry = new T.RingGeometry(0, 1, 144, 64).rotateX(-Math.PI / 2);
    const fork = find('Ristretto').position.clone().lerp(find('Ristretto_001').position, 0.5);
    const nozzles = ['', '_001'].map((suffix, i) => {
        const stream = find('Ristretto' + suffix);
        const drop = find('Last_drop' + suffix);
        const lip = stream.position.y - drop.position.y;
        const arm = new T.Vector2(stream.position.x - fork.x, stream.position.z - fork.z);
        points.setComponent(i * 2, stream.position.x - surface.position.x);
        points.setComponent(i * 2 + 1, stream.position.z - surface.position.z);
        stream.geometry.dispose();
        stream.geometry = new T.CylinderGeometry(1, 1, 1, 32, 166, true);
        const span = new T.Vector2();
        const pressure = new T.Uniform(0);
        const liquid = {
            uniforms: {
                blond,
                clock,
                span: { value: span },
                pressure,
                seed: { value: i * 3.94 },
                arm: { value: arm },
                lip: { value: lip },
            },
            vertexShader: liquidVertex,
            fragmentShader: liquidFragment,
        };
        return {
            stream,
            drop,
            lip,
            span,
            pressure,
            jet: new T.ShaderMaterial(liquid),
            bead: new T.ShaderMaterial({ ...liquid, defines: { DROP: 1 } }),
        };
    });
    function pour(progress: number, seconds: number) {
        clock.value = seconds;
        blond.value = smoothstep(progress, 0.353, 0.786);
        const fill = smoothstep(progress, 0.4, 0.871);
        const level = lerp(0.626, 0.894, fill);
        surface.position.y = level;
        // Match the tapered inside wall of the Blender demitasse.
        const radius =
            0.154 +
            Math.min(fill, 0.198) * 0.165 +
            clamp(fill - 0.198, 0, 0.332) * 0.056 +
            Math.max(fill - 0.53, 0) * 0.044;
        surface.scale.set(radius, 1, radius);
        crema.uniforms.fill.value = fill;
        nozzles.forEach(({ stream, drop, lip, span, pressure }, i) => {
            const shot = shotAt(progress - i * 0.012, stream.position.y - level, lip);
            stream.visible = shot.attached;
            span.set(shot.head, shot.end);
            pressure.value = shot.pressure;
            drop.visible = shot.dropSize > 0;
            drop.position.y = stream.position.y - shot.dropDistance;
            drop.scale.set(
                shot.dropSize,
                shot.dropSize * (1.26 - 0.46 * smoothstep(progress - i * 0.012, 0.901, 0.943)),
                shot.dropSize,
            );
            crema.uniforms.strength.value.setComponent(i, shot.impact);
            crema.uniforms.drops.value.setComponent(i, shot.landing);
        });
    }
    return {
        pour,
        liquids: {
            Rising_crema: crema,
            Ristretto: nozzles[0].jet,
            Ristretto_001: nozzles[1].jet,
            Last_drop: nozzles[0].bead,
            Last_drop_001: nozzles[1].bead,
        },
    };
}
