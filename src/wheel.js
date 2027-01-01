// The wheel: its shapes, its two shaders, and the loop that draws it from what the physics says.
(() => {
  const S = Kit, {clamp} = S, TAU = Math.PI * 2, COMP = {soft: '#F2343A', medium: '#FFC21A', hard: '#FFF8E8'};
  /* the load on one front tyre: a quarter of the car, plus downforce, which grows with the square of the speed.
   * Illustrative numbers. */
  const load = (speed, df) => ({car: 1.86, aero: 4.9 * (speed / 300) ** 2 * df / 100}),
        solve = (o, nx = 26, nz = 16) => {
          const L = load(o.speed, o.df);
          return Physics.solveTire(
              {
                ...Physics.DEFAULTS,
                speed: Math.max(o.speed, 1),
                slip: o.slip,
                load: L.car + L.aero,
                camber: o.camber || 0,
                pressure: o.pressure || 1.62,
                compound: o.comp
              },
              o.slip, o.temp, nx, nz)
        };
  const mix = c => {
    const L = S.light, b = L.b / 100;
    let x = S.hex(c).map((v, i) => v * b + [15, 13, 11][i] * (1 - b));
    if (L.ir) x = Array(3).fill(x[0] * .5 + x[1] * .35 + x[2] * .15);
    return x
  }, css = c => `rgb(${mix(c).map(Math.round)})`;
  const sub = (a, b) => a.map((v, i) => v - b[i]),
        cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], no = v => {
          const n = Math.hypot(...v) || 1;
          return v.map(x => x / n)
        }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const view = (eye, at, fov, as) => {
    const z = no(sub(eye, at)), x = no(cr([0, 1, 0], z)), y = cr(z, x), f = 1 / Math.tan(fov / 2), n = .1, F = 12,
          A = (F + n) / (n - F), B = 2 * F * n / (n - F);
    return [
      f / as * x[0], f * y[0], A * z[0], -z[0], f / as * x[1], f * y[1], A * z[1], -z[1], f / as * x[2], f * y[2],
      A * z[2], -z[2], -f / as * dot(x, eye), -f * dot(y, eye), -A * dot(z, eye) + B, dot(z, eye)
    ]
  };
  const PAL = ['#15120F', '#3A322B', '#FFC21A', '#FF7A1F', '#F2343A', '#A7A29A', '#4A4540', '#FFF1DA', '#25211D'];
  /* the rigid parts, in the wheel's own space: x is the axle, the outside face looks toward +x */
  function parts() {
    const v = [], ix = [];
    const tri = (a, b, c, col, spin, n) => {
      const m = n || no(cr(sub(b, a), sub(c, a)));
      const k = v.length / 8;
      for (const p of [a, b, c]) v.push(...p, ...m, col, spin);
      ix.push(k, k + 1, k + 2)
    }, quad = (a, b, c, d, col, spin) => {
      tri(a, b, c, col, spin);
      tri(a, c, d, col, spin)
    };
    const lathe = (rows, col, spin, N = 120) => {
      for (let j = 0; j < rows.length - 1; j++) {
        const [x0, r0] = rows[j], [x1, r1] = rows[j + 1], n = no([-(r1 - r0), x1 - x0]);
        for (let i = 0; i < N; i++) {
          const k = v.length / 8, A = i / N * TAU, B = (i + 1) / N * TAU;
          for (const [a, x, r] of [[A, x0, r0], [B, x0, r0], [B, x1, r1], [A, x1, r1]])
            v.push(
                x, r * Math.cos(a), r * Math.sin(a), n[0], n[1] * Math.cos(a), n[1] * Math.sin(a),
                typeof col == 'function' ? col(j) : col, spin);
          ix.push(k, k + 1, k + 2, k, k + 2, k + 3)
        }
      }
    };
    const at = (x, r, a) => [x, r * Math.cos(a), r * Math.sin(a)];
    /* the lip of the rim, wide and bright, then the painted ring cover every 2026 wheel must carry */
    lathe(
        [[.1540, .2495], [.1625, .2485], [.1668, .2455], [.1672, .2405], [.1640, .2350], [.1560, .2315]],
        j => j == 1 || j == 2 ? 5 :
            j == 4            ? 0 :
                                6,
        1, 144);
    {
      const x = r => .1465 - (.2300 - r) * .34, R = [.2300, .2130, .2110, .1985, .1965, .1840, .1820, .1695, .1540],
            K = [8, 0, 2, 0, 3, 0, 4, 8];
      for (let k = 0; k < K.length; k++) lathe([[x(R[k]), R[k]], [x(R[k + 1]), R[k + 1]]], K[k], 1, 144);
      lathe([[.1206, .1540], [.1190, .1505], [.1120, .1490], [.0700, .1470]], j => j ? 0 : 5, 1, 144);
      /* fasteners, and the one hole for the inflation valve */
      const dot = (a, rr, s, col, o = .0008) => {
        const q = [];
        for (let m = 0; m < 14; m++) {
          const c = m / 14 * TAU, dr = Math.cos(c) * s, dt = Math.sin(c) * s, r = rr + dr;
          q.push([x(rr + dr) + o, r * Math.cos(a) - dt * Math.sin(a), r * Math.sin(a) + dt * Math.cos(a)])
        }
        for (let m = 1; m < 13; m++) tri(q[0], q[m], q[m + 1], col, 1)
      };
      for (let i = 0; i < 8; i++) {
        const a = (i + .5) / 8 * TAU;
        dot(a, .2215, .0044, 5);
        dot(a, .2215, .0019, 0, .0014)
      }
      dot(.12, .2210, .0072, 0);
      dot(.12, .2210, .0034, 5, .0014)
    }
    /* deep inside: ten spokes, closed by a panel because no air may pass through the wheel */
    lathe([[.0560, .1475], [.0560, .0400]], 0, 1, 100);
    const beam = (p, w0, q, w1, d, col, cs) => {
      const e = no(sub(q, p)), out = [1, 0, 0], s = no(cr(e, out)), f = no(cr(s, e)),
            mv = (o, a, b) => o.map((x, i) => x + s[i] * a + f[i] * b), i = .6,
            F = [mv(p, -w0 * i, 0), mv(p, w0 * i, 0), mv(q, w1 * i, 0), mv(q, -w1 * i, 0)],
            M = [mv(p, -w0, -d * .4), mv(p, w0, -d * .4), mv(q, w1, -d * .4), mv(q, -w1, -d * .4)],
            B = [mv(p, -w0, -d), mv(p, w0, -d), mv(q, w1, -d), mv(q, -w1, -d)];
      const g = f[0] > 0, Q = (a, b, c, e2, co) => g ? quad(a, b, c, e2, co, 1) : quad(e2, c, b, a, co, 1);
      Q(F[0], F[3], F[2], F[1], col);
      Q(F[1], F[2], M[2], M[1], cs);
      Q(F[3], F[0], M[0], M[3], cs);
      Q(M[1], M[2], B[2], B[1], cs);
      Q(M[3], M[0], B[0], B[3], cs)
    };
    for (let i = 0; i < 10; i++) {
      const a = i / 10 * TAU;
      beam(at(.0880, .040, a), .0098, at(.0800, .1490, a), .0125, .022, 6, 8)
    }
    lathe([[.0800, .1500], [.0830, .1440], [.0740, .1385]], 6, 1, 100);
    lathe([[.0960, .0001], [.0960, .0400], [.0910, .0490], [.0600, .0540]], j => j == 1 ? 5 : j ? 8 : 6, 1, 72);
    for (let i = 0; i < 14; i++) {
      const a = (i + .5) / 14 * TAU, rr = .0355, q = [];
      for (let m = 0; m < 10; m++)
        q.push([
          .0968, rr * Math.cos(a) + .0036 * Math.cos(m / 10 * TAU), rr * Math.sin(a) + .0036 * Math.sin(m / 10 * TAU)
        ]);
      for (let m = 1; m < 9; m++) tri(q[0], q[m], q[m + 1], 0, 1)
    }
    /* the single centre nut */
    {
      const n = 20, x0 = .096, x1 = .121, R = i => i % 2 ? .0245 : .0282;
      for (let i = 0; i < n; i++) {
        const a = i / n * TAU, b = (i + 1) / n * TAU;
        quad(at(x1, R(i), a), at(x0, R(i) + .002, a), at(x0, R(i + 1) + .002, b), at(x1, R(i + 1), b), 4, 1);
        tri(at(x1, .0001, 0), at(x1, R(i), a), at(x1, R(i + 1), b), 4, 1)
      }
      lathe([[.1215, .0180], [.1215, .0135]], 7, 1, 40);
      lathe([[.1214, .0135], [.1214, .0001]], 0, 1, 40)
    }
    return { v, ix }
  }
  /* the sidewall, in the 2026 layout: one name at the top, one at the bottom, and a checkered flag that grows along
   * each side */
  function wall() {
    const W = 4096, H = 256, k = document.createElement('canvas');
    k.width = W;
    k.height = H;
    const g = k.getContext('2d');
    g.fillStyle = '#000';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#f00';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const word = (x, txt, px, sk) => {
      g.save();
      g.translate(x, H * .50);
      g.transform(.82, 0, sk, 1, 0, 0);
      g.font = `400 ${px}px "Dela Gothic One",Impact,sans-serif`;
      g.fillText(txt, 0, 0);
      g.restore()
    };
    word(W / 2, 'TYRELAB', 128, -.18);
    word(0, 'BRIGHTLY', 78, 0);
    word(W, 'BRIGHTLY', 78, 0);
    for (const sd of [-1, 1]) {
      const x0 = W / 2 + sd * 430, N = 25;
      let x = 0;
      for (let i = 0; i < N; i++) {
        const u = i / (N - 1), h = 12 + u * u * 46 + u * 14, w = 20 + u * 30, y = H * .50, sk = 14;
        for (const row of [0, 1]) {
          if ((i + row) % 2 && u > .16) continue;
          if (u <= .16 && row) continue;
          const yy = u <= .16 ? y - 5 : y + (row - 1) * h, hh = u <= .16 ? 10 : h;
          g.beginPath();
          const a = x0 + sd * x, b = x0 + sd * (x + w);
          g.moveTo(a + sk * (1 - row), yy);
          g.lineTo(b + sk * (1 - row), yy);
          g.lineTo(b - sk * row, yy + hh);
          g.lineTo(a - sk * row, yy + hh);
          g.closePath();
          g.fill()
        }
        x += w
      }
    }
    g.strokeStyle = '#0f0';
    g.lineWidth = 4;
    for (const y of [.06, .93]) {
      g.beginPath();
      g.moveTo(0, H * y);
      g.lineTo(W, H * y);
      g.stroke()
    }
    return k
  }
  window.Wheel = (cv, opt = {}) => {
    const gl = cv.getContext('webgl2', {antialias: true, alpha: true, premultipliedAlpha: true});
    if (!gl) return null;
    const HD = `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;`;
    const sh = (ty, s) => {
      const x = gl.createShader(ty);
      gl.shaderSource(x, s);
      gl.compileShader(x);
      if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.error('wheel', gl.getShaderInfoLog(x));
      return x
    }, Pg = gl.createProgram();
    gl.attachShader(Pg, sh(gl.VERTEX_SHADER, HD + `
in vec4 a;in vec4 d;uniform mat4 vp;uniform float hub,bulge,shear,len,yaw,cam,roll;uniform int part;out vec3 W,N;out vec4 A;out float col;const float PI=3.14159265;
float ga(float x,float s){return exp(-x*x/(2.*s*s));}
vec3 body(vec3 p){float c=cos(cam),s=sin(cam);p=vec3(p.x*c+p.y*s,p.y*c-p.x*s,p.z);p.y+=hub;return p;}
vec3 turn(vec3 p){float c=cos(yaw),s=sin(yaw);return vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c);}
vec3 P(float th,float x,float r){float an=atan(sin(th-PI),cos(th-PI)),k=clamp((r-.2333)/.1192,0.,1.),b=ga(an,.43);x+=sign(x)*bulge*b*sin(PI*k);vec3 p=body(vec3(x,r*cos(th),r*sin(th)));p=turn(p);p.x+=shear*ga(an,.29+len*1.15)*smoothstep(.15,1.,k);p.y=max(.0006,p.y);return p;}
void main(){A=a;col=0.;if(part==0){vec3 p=P(a.x,a.y,a.z);float e=.004;vec3 dt=P(a.x+e,a.y,a.z)-P(a.x-e,a.y,a.z),ds=P(a.x,a.y+d.x*.002,a.z+d.y*.002)-P(a.x,a.y-d.x*.002,a.z-d.y*.002);N=normalize(cross(dt,ds));W=p;}
 else if(part==1){float c=cos(roll*d.w),s=sin(roll*d.w);vec3 p=vec3(a.x,a.y*c-a.z*s,a.y*s+a.z*c),n=vec3(a.w,d.x*c-d.y*s,d.x*s+d.y*c);A.xyz=p;W=turn(body(p));float h=hub;N=normalize(turn(body(n)-vec3(0.,h,0.)));col=d.z;}
 else{W=vec3(a.y,0.,a.z);N=vec3(0,1,0);}gl_Position=vp*vec4(W,1.);}`));
    gl.attachShader(Pg, sh(gl.FRAGMENT_SHADER, HD + `
in vec3 W,N;in vec4 A;in float col;out vec4 o;uniform int part,mode;uniform float roll,slide,force,run,len,wid,skid,under,disc;uniform vec3 eye,pal[9],cC,cTar,cTar2,cGrass,cInk,cCream,cRed,cHold,cHot;uniform sampler2D wl,ct;
float st(float x){float w=max(fwidth(x),1e-5)*.75;return smoothstep(-w,w,x);}
float seg(vec2 p,vec2 a,vec2 b){vec2 c=p-a,d=b-a;return length(c-d*clamp(dot(c,d)/dot(d,d),0.,1.));}
float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
void main(){vec3 c;float al=1.;vec3 v=normalize(eye-W),L=normalize(vec3(.5,.82,-.3));
 if(part==0){vec3 n=normalize(N);if(dot(n,v)<0.)n=-n;float r=A.z,l=dot(n,L),h=dot(n,normalize(L+v));c=mix(pal[0],pal[1],st(l-.42));c=mix(c,pal[6],.8*st(h-.965));
  if(r>.2505&&r<.3425){float u=-(A.x-roll)/6.2831853*sign(A.y);vec4 t=textureGrad(wl,vec2(u,1.-(r-.2520)/.0890),vec2(dFdx(A.x),0.)/6.2831853+vec2(0.,-dFdx(r)/.0890),vec2(dFdy(A.x),0.)/6.2831853+vec2(0.,-dFdy(r)/.0890));c=mix(c,mix(cC*.72,cC,st(l-.2)),t.r);c=mix(c,pal[6],t.g*.8);}
  /* what the road does to the tread: seen from below, or as heat at the sides */
  float low=exp(-pow(atan(sin(A.x-3.14159265),cos(A.x-3.14159265)),2.)/.5);
  if(under<.5)c=mix(c,cHot,st(slide*1.2*low-.5)*step(.3465,r)*.9);
  else if(W.y<.0035){vec2 q=vec2(W.x/wid+.5,.5-W.z/len);if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){vec4 t=texture(ct,vec2(q.x,q.y));vec2 cell=fract(q*vec2(22.,max(3.,floor(len/.0112))))-.5;float rr=.18+.3*sqrt(t.r),dd=length(cell);vec3 k=mix(cHold,cRed,step(.5,t.g));float ring=mix(1.,st(dd-rr*.45),step(.5,t.g));c=mix(c,k,st(rr-dd)*ring*step(.02,t.r));}}}
 else if(part==1){vec3 n=normalize(N);if(dot(n,v)<0.)n=-n;int i=int(col+.5);c=pal[i];float l=dot(n,L),h=dot(n,normalize(L+v));c*=mix(.62,1.,st(l-.18));c*=mix(.86,1.,st(l-.55));if(i==5||i==6)c=mix(c,cCream,.75*st(h-.972));if(i==2||i==3||i==4||i==8)c=mix(c,cCream,.28*st(h-.955));c*=mix(.5,1.,smoothstep(.03,.10,A.x));}
 else{vec2 p=W.xz;float r=length(p);al=clamp((disc-r)/fwidth(r)+.5,0.,1.);if(al<=0.)discard;float z=p.y+run;c=cTar;vec2 g=floor(vec2(p.x,z)*62.);c=mix(c,cTar2,step(.93,hs(g))*st(.36-length(fract(vec2(p.x,z)*62.)-.5)));
  float k=st(p.x-.50);c=mix(c,cCream,st(p.x-.445)*st(.475-p.x));float s=mod(z,.34);c=mix(c,mix(cCream,cRed,st(s-.17)*st(.3399-s)),k*st(.66-p.x));c=mix(c,cGrass,st(p.x-.66));
  float wv=.5+.5*sin(p.x*190.)*sin(p.x*83.+1.);c=mix(c,cInk,step(p.y,.02)*st(.13-abs(p.x))*st(skid*1.5-.35-wv*.75)*.92);
  vec2 e=vec2(p.x+.05,p.y+.02);c=mix(c,cInk,.45*st(1.-length(e/vec2(.24,.37))));
  float dir=sign(force),f=abs(force),q=p.x*dir;float Ln=.44+f*.38;vec2 a=vec2(.24,0.),b=vec2(Ln,0.),pp=vec2(q,p.y);float dA=seg(pp,a,b-vec2(.05,0.))-.026;vec2 hh=pp-b;float hd=max(abs(hh.y)-(-hh.x)*.72,-hh.x-.115),ar=min(dA,hd*.8),vis=step(.03,f);c=mix(c,cInk,vis*st(.014-ar));c=mix(c,cC,vis*st(-ar));}
 o=vec4(c*al,al);}`));
    gl.bindAttribLocation(Pg, 0, 'a');
    gl.bindAttribLocation(Pg, 1, 'd');
    gl.linkProgram(Pg);
    if (!gl.getProgramParameter(Pg, gl.LINK_STATUS)) {
      console.error('wheel', gl.getProgramInfoLog(Pg));
      return null
    }
    gl.useProgram(Pg);
    const uc = {}, U = n => uc[n] ??= gl.getUniformLocation(Pg, n),
          u = (n, ...v) => gl['uniform' + v.length + 'f'](U(n), ...v);
    const vao = [], cnt = [], up = (v, ix, n) => {
      vao[n] = gl.createVertexArray();
      gl.bindVertexArray(vao[n]);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
      for (const [l, o] of [[0, 0], [1, 16]]) {
        gl.enableVertexAttribArray(l);
        gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 32, o)
      }
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(ix), gl.STATIC_DRAW);
      cnt[n] = ix.length
    };
    {
      const pr = [
        [.150, .2333], [.155, .2440], [.1635, .2560], [.1690, .2720], [.1712, .2900], [.1700, .3070], [.1655, .3220],
        [.1590, .3345], [.1510, .3435], [.1410, .3495], [.1300, .3520]
      ];
      for (let i = 1; i < 14; i++) pr.push([.130 - .260 * i / 14, .3525]);
      pr.push(...pr.slice(0, 11).reverse().map(([x, r]) => [-x, r]));
      const N = 168, M = pr.length, v = [], ix = [];
      for (let i = 0; i <= N; i++)
        for (let j = 0; j < M; j++) {
          const [x, r] = pr[j], a = pr[Math.max(0, j - 1)], b = pr[Math.min(M - 1, j + 1)],
                    l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
          v.push(i / N * TAU, x, r, 0, (b[0] - a[0]) / l, (b[1] - a[1]) / l, 0, 0)
        }
      for (let i = 0; i < N; i++)
        for (let j = 0; j < M - 1; j++) {
          const k = i * M + j;
          ix.push(k, k + M, k + 1, k + 1, k + M, k + M + 1)
        }
      up(v, ix, 0)
    }
    {
      const p = parts();
      up(p.v, p.ix, 1)
    }
    up([0, -1, -1, 0, 0, 0, 0, 0, 0, 1, -1, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, -1, 1, 0, 0, 0, 0, 0],
       [0, 1, 2, 0, 2, 3], 2);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform1i(U('wl'), 0);
    gl.uniform1i(U('ct'), 1);
    const an = gl.getExtension('EXT_texture_filter_anisotropic'), T0 = gl.createTexture(), T1 = gl.createTexture(),
          letter = () => {
            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, T0);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, wall());
            gl.generateMipmap(gl.TEXTURE_2D);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8)
          };
    letter();
    document.fonts.load('400 40px "Dela Gothic One"').then(letter);
    const cells = st => {
      const n = Math.max(3, Math.floor(st.contactLength / .0112)), d = new Uint8Array(22 * n * 4), D = st.dots;
      if (!D || D.nx != n) return;
      for (const c of D.cells) {
        const i = (c.i * 22 + c.j) * 4;
        d[i] = 255 * c.p / D.peakPressure;
        d[i + 1] = c.sliding ? 255 : 0;
        d[i + 3] = 255
      }
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, T1);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 22, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, d);
      for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, gl.NEAREST);
      for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE)
    };
    return {
      gl, draw(st, o) {
        const W = cv.width, H = cv.height, as = W / H, ex = o.ex ?? 3.2,
              C = (n, c) => u(n, ...mix(c).map(v => v / 255));
        if (o.fresh) cells(st);
        gl.viewport(0, 0, W, H);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.uniformMatrix4fv(U('vp'), false, view(o.eye, o.at, o.fov || .62, as));
        u('eye', ...o.eye);
        const cam = (o.camber || 0) * Math.PI / 180;
        u('hub', .3525 * Math.cos(cam) + Math.abs(Math.sin(cam)) * .118 - st.compression * ex + (o.jit || 0));
        u('bulge', st.sidewallBulge * ex);
        u('shear', -Math.sign(st.Fy) * st.lateralDisplacement * ex);
        u('len', st.contactLength);
        u('wid', st.contactWidth);
        u('yaw', o.slip * Math.PI / 180 * 1.7);
        u('cam', cam);
        u('roll', o.roll);
        u('run', o.run);
        u('slide', o.slide);
        u('skid', o.slide);
        u('force', clamp(st.Fy / 11000, -1, 1));
        u('under', o.under ? 1 : 0);
        u('disc', o.disc || .86);
        gl.uniform3fv(U('pal'), PAL.flatMap(c => mix(c).map(v => v / 255)));
        C('cC', COMP[o.comp]);
        C('cTar', '#5B554E');
        C('cTar2', '#7A736B');
        C('cGrass', '#1FA35B');
        C('cInk', '#15120F');
        C('cCream', '#FFF8E8');
        C('cRed', '#F2343A');
        C('cHold', '#5FE38A');
        C('cHot', '#FF7A1F');
        for (const p of o.under ? [0, 1] : [2, 0, 1]) {
          gl.uniform1i(U('part'), p);
          if (p == 2) gl.depthMask(false);
          gl.bindVertexArray(vao[p]);
          gl.drawElements(gl.TRIANGLES, cnt[p], gl.UNSIGNED_INT, 0);
          gl.depthMask(true)
        }
      }
    }
  };
  /* the footprint, seen from below, as dots */
  const dotsFor = (o, st) => solve(o, Math.max(3, Math.floor(st.contactLength / .0112)), 22);
  const print = (pc, dots, d) => {
    const g = pc.getContext('2d'), w = pc.clientWidth, h = pc.clientHeight;
    g.setTransform(d, 0, 0, d, 0, 0);
    g.clearRect(0, 0, w, h);
    const k = Math.min(w / .29, h / .19), r0 = .252 / 22 * k * .46, A = css('#5FE38A'), B = css('#FF4A4F');
    for (const c of dots.cells) {
      const r = r0 * Math.pow(c.p / dots.peakPressure, .3);
      if (!(r > .7)) continue;
      g.beginPath();
      g.arc(w / 2 + (c.x + c.disp * 2.5) * k, h / 2 - c.z * k, c.sliding ? Math.max(.8, r * .72) : r, 0, 7);
      if (c.sliding) {
        g.strokeStyle = B;
        g.lineWidth = Math.max(1.4, r * .55);
        g.stroke()
      } else {
        g.fillStyle = A;
        g.fill()
      }
    }
  };
  /* one live wheel: eases toward the wanted settings, solves the contact again when they change, and draws */
  const VIEWS = {
    side: [[1.62, .98, -1.52], [.03, .2, -.02]],
    face: [[2.45, .5, -.3], [0, .33, 0]],
    front: [[.5, .62, -2.35], [.05, .26, 0]],
    below: [[.42, -1.18, -.42], [0, .1, 0], 1]
  };
  const live = (cv, v, tell, opt = {}) => {
    const W = window.Wheel(cv), cur = {...v}, me = {view: 'side', ready: !!W};
    let seen = true, dirty = true, fresh = true, roll = 0, run = 0, sl = 0, st, pk = [1e9, 99], pkey = '',
        eye = [...VIEWS.side[0]], at = [...VIEWS.side[1]], oy = 0, op = 0, ty = 0, tp = 0;
    const size = () => {
      const d = Math.min(2, Math.max(1.5, devicePixelRatio || 1));
      cv.width = cv.clientWidth * d;
      cv.height = cv.clientHeight * d;
      dirty = true
    };
    new ResizeObserver(size).observe(cv);
    size();
    S.seen(cv, x => {
      seen = x;
      dirty = true
    });
    S.on('light', () => {
      dirty = true;
      fresh = true
    });
    me.touch = () => {
      dirty = true;
      fresh = true
    };
    me.orbit = (dx, dy) => {
      ty += dx;
      tp = clamp(tp + dy, -.75, .9);
      dirty = true
    };
    me.look = k => {
      me.view = k;
      ty = tp = 0;
      dirty = true
    };
    S.loop((n, dt) => {
      // Without WebGL there is no wheel to draw, but the numbers and the curves still work.
      if (W && (!seen || !cv.width)) return;
      const k = S.calm ? 1 : 1 - Math.exp(-dt * 9);
      for (const p of ['slip', 'df', 'speed', 'temp', 'camber', 'pressure']) {
        if (v[p] == null) continue;
        const d = v[p] - cur[p];
        if (Math.abs(d) > .0008 * (Math.abs(v[p]) + 1)) {
          cur[p] += d * k;
          fresh = true
        } else
          cur[p] = v[p]
      }
      if (cur.comp != v.comp) {
        cur.comp = v.comp;
        fresh = true
      }
      if (fresh) {
        st = solve(cur);
        st.dots = dotsFor(cur, st);
        const q = [cur.df, cur.speed, cur.temp, cur.camber || 0, cur.pressure || 0].map(x => x.toFixed(1)).join() +
            cur.comp + (cur.slip < 0);
        if (q != pkey) {
          pkey = q;
          pk = window.Tyre.peak(cur, cur.slip < 0 ? -1 : 1)
        }
        tell(st, cur, Math.abs(cur.slip) > pk[1] && Math.abs(st.Fy) < pk[0] * .975)
      }
      const A = VIEWS[me.view], ke = S.calm ? 1 : 1 - Math.exp(-dt * 5);
      oy += (ty - oy) * k;
      op += (tp - op) * k;
      eye = eye.map((x, i) => x + (A[0][i] - x) * ke);
      at = at.map((x, i) => x + (A[1][i] - x) * ke);
      sl += (st.slidingFraction - sl) * k;
      if (!W) {
        fresh = false;
        return
      }
      if (S.calm && !dirty && !fresh) return;
      if (!S.calm) {
        const w = opt.spin ?? clamp(cur.speed / 95, 0, 3.2);
        roll = (roll - dt * w + TAU * 9) % TAU;
        run = (run + dt * w * .3525) % (.34 * 50)
      }
      const as = cv.width / cv.height, fit = Math.max(1, (opt.fit || 1.1) / as), r = sub(eye, at).map(x => x * fit),
            R = Math.hypot(...r), a0 = Math.atan2(r[0], r[2]) + oy,
            b0 = clamp(Math.asin(r[1] / R) + op, me.view == 'below' ? -1.45 : .06, me.view == 'below' ? -.35 : 1.4),
            E = [
              at[0] + R * Math.cos(b0) * Math.sin(a0), at[1] + R * Math.sin(b0), at[2] + R * Math.cos(b0) * Math.cos(a0)
            ];
      W.draw(st, {
        ...cur,
        fresh: fresh || dirty,
        eye: E,
        at,
        roll,
        run,
        slide: sl,
        under: A[2] && eye[1] < 0,
        disc: opt.disc,
        jit: S.calm ? 0 : Math.max(0, sl - .55) * .005 * Math.sin(n * .09)
      });
      dirty = fresh = false
    });
    return me
  };
  window.Tyre = {
    live,
    solve,
    load,
    COMP,
    css,
    print,
    dotsFor,
    peak: (o, sg = 1) => {
      let m = 0, s = 16;
      for (let a = 2; a <= 16; a += 1) {
        const f = Math.abs(solve({...o, slip: a * sg}, 18, 10).Fy);
        if (f > m) {
          m = f;
          s = a
        }
      }
      return [m, s]
    }
  };
})();
