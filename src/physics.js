// The contact between a racing tire and the road, calculated point by point.
// An illustrative brush model: believable shapes and trends, not measurements of a real Formula 1 tire.
const Physics = (() => {
  /**
   * Deterministic, dimensioned educational distributed-brush F1 tyre approximation.
   * World axes: +Z travel, +X left, +Y up. Positive slip generates +X road force.
   * Inputs in SI except indicated degrees, bar, km/h. No proprietary calibration.
   */
  const GEOMETRY = Object.freeze({
    outerRadius: 0.3525,
    rimRadius: 0.2313,
    rimLipRadius: 0.248,
    width: 0.28,
    treadWidth: 0.252,
    designMassPerCorner: 190
  });
  const DEFAULTS = Object.freeze({
    direction: 1,
    g: 2.3,
    demandMode: 'direct',
    radius: 100,
    speed: 170,
    slip: 4.1,
    load: 4.2,
    camber: -2.1,
    pressure: 1.62,
    temperature: 91,
    compound: 'medium',
    simSpeed: 1,
    scale: 3
  });
  const COMPOUNDS = {
    soft: {mu: 1.67, optimum: 99, window: 24, shear: 0.89, color: '#ec5258'},
    medium: {mu: 1.53, optimum: 93, window: 30, shear: 1, color: '#f1c84e'},
    hard: {mu: 1.40, optimum: 88, window: 38, shear: 1.11, color: '#e5e7eb'}
  };
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const rad = d => d * Math.PI / 180;
  const smooth = (a, b, t) => {
    const u = clamp((t - a) / (b - a), 0, 1);
    return u * u * (3 - 2 * u);
  };
  const getCompounds = () => COMPOUNDS;
  function demandedG(p) {
    return p.demandMode === 'radius' ? (Math.max(0, p.speed) / 3.6) ** 2 / (Math.max(1, p.radius) * 9.80665) : p.g;
  }
  /**
   * Brush pressure-grid integral, calibrated ONLY for illustrative shape and continuity.
   * Each element: p = local normal stress, tau=road-on-tyre lateral shear stress.
   */
  function solveTire(p, alphaDeg = p.slip, temp = p.temperature, nx = 26, nz = 16) {
    for (const [name, value] of Object.entries({load: p.load, speed: p.speed, camber: p.camber, pressure: p.pressure, slip: alphaDeg, temperature: temp}))
      if (!Number.isFinite(value)) throw new RangeError(`${name} must be a number`);
    if (!(Number.isInteger(nx) && Number.isInteger(nz) && nx > 0 && nz > 0)) throw new RangeError('the grid needs whole numbers above 0');
    const Fz = Math.max(0, p.load) * 1000;
    const compound = COMPOUNDS[p.compound] || COMPOUNDS.medium;
    const speed = Math.max(0, p.speed) / 3.6;
    const pressureBar = clamp(p.pressure, 0.6, 3.5);
    const camber = rad(p.camber);
    const thermal = 0.68 + 0.32 * Math.exp(-0.5 * ((temp - compound.optimum) / compound.window) ** 2);
    // Empirical load sensitivity; F increases with load, mu tends to fall.
    const muLoad = Math.pow(Math.max(0.2, Fz / 4200), -0.105);
    const pressureEfficiency = clamp(1 - 0.067 * (pressureBar - 1.65) ** 2, 0.75, 1);
    const camberEfficiency = clamp(1 - 0.012 * Math.pow(Math.abs(p.camber), 1.45), 0.76, 1);
    const mu = compound.mu * thermal * muLoad * pressureEfficiency * camberEfficiency;
    // Contact area from inflation + structural support, NOT simply Fz/inflation P.
    const pSupport = 114000 + pressureBar * 56000;
    const contactWidth =
        GEOMETRY.treadWidth * clamp(0.955 - 0.012 * (pressureBar - 1.65) - 0.009 * Math.abs(p.camber), 0.82, 0.985);
    const rawArea = Fz > 0 ? Fz / pSupport : 0;
    const contactLength = Fz > 0 ? clamp(rawArea / Math.max(.05, contactWidth), .018, .27) : 0;
    const contactArea = contactWidth * contactLength;
    const compression = Math.min(.018, contactLength * contactLength / (8 * GEOMETRY.outerRadius));
    const sidewallBulge = Fz > 0 ? clamp(.0028 * (Fz / 4200) * (1.65 / pressureBar), 0, .009) : 0;
    const effectiveAlpha = speed < .3 ? 0 : Math.tan(rad(alphaDeg)) + 0.19 * camber;
    const shearStiffness = 57e6 * compound.shear * Math.pow(pressureBar / 1.65, .20);
    const postPeak = 1 - .245 * smooth(.07, .23, Math.abs(effectiveAlpha));
    const cells = [];
    const dx = contactLength / Math.max(1, nx), dz = contactWidth / Math.max(1, nz);
    let normalWeight = 0, Fx = 0, peakP = 0, lateral = 0, slideArea = 0;
    let maxDisplacement = 0, avgTemp = 0;
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < nz; j++) {
        const s = (i + .5) / nx;  // s=0 at leading edge; 1 at trailing edge
        const q = (j + .5) / nz;  // across width: negative x to positive x
        const t = 2 * s - 1, w = 2 * q - 1;
        const base = Math.pow(Math.max(0, 1 - t * t), .60) * Math.pow(Math.max(0, 1 - w * w), .45);
        const camberBias = clamp(1 + .103 * p.camber * w, .22, 1.78);
        const pressureWeight = base * camberBias;
        normalWeight += pressureWeight;
        cells.push({i, j, s, q, x: (q - .5) * contactWidth, z: (.5 - s) * contactLength, weight: pressureWeight});
      }
    const areaCell = dx * dz;
    const pressureScale = normalWeight > 0 && areaCell > 0 ? Fz / (normalWeight * areaCell) : 0;
    for (const cell of cells) {
      const P = cell.weight * pressureScale;
      const travel = (cell.s * contactLength);
      // Increasing elastic shear behind the contact leading edge.
      const desiredTau = shearStiffness * effectiveAlpha * travel;
      const cap = mu * P * postPeak;
      const tau = clamp(desiredTau, -cap, cap);
      const sliding =
          P > Math.max(800, pressureScale * .025) && Math.abs(desiredTau) > cap && Math.abs(effectiveAlpha) > 1e-8;
      cell.p = P;
      cell.tau = tau;
      cell.sliding = sliding;
      cell.ratio = cap > 0 ? Math.abs(desiredTau) / cap : 0;
      cell.disp = clamp(desiredTau / shearStiffness, -cap / shearStiffness, cap / shearStiffness);
      cell.heat = clamp(Math.abs(tau) * (Math.abs(effectiveAlpha) * speed) * .00000012, 0, 18);
      lateral += tau * areaCell;
      if (sliding) slideArea += areaCell;
      peakP = Math.max(peakP, P);
      maxDisplacement = Math.max(maxDisplacement, Math.abs(cell.disp));
      avgTemp += cell.heat;
    }
    const capability = mu * Fz;
    const effectiveMu = Fz > 0 ? Math.abs(lateral) / Fz : 0;
    const reqG = demandedG(p);
    const demand = GEOMETRY.designMassPerCorner * reqG * 9.80665 * (p.direction || 1);
    const utilization = capability > 0 ? Math.abs(lateral) / capability * 100 : 0;
    return {
      Fz,
      Fy: lateral,
      Fx: 0,
      mu,
      effectiveMu,
      capability,
      demand,
      demandedG: reqG,
      contactLength,
      contactWidth,
      contactArea,
      compression,
      sidewallBulge,
      meanPressure: contactArea > 0 ? Fz / contactArea : 0,
      peakPressure: peakP,
      slip: alphaDeg,
      camber: p.camber,
      temperature: temp,
      lateralDisplacement: maxDisplacement,
      gripUtilization: clamp(utilization, 0, 100),
      slidingFraction: contactArea > 0 ? clamp(slideArea / contactArea, 0, 1) : 0,
      effectiveAlpha,
      shearStiffness,
      nx,
      nz,
      cells,
      estimatedHeating: cells.length ? avgTemp / cells.length : 0,
      pressureEfficiency,
      thermal,
      pressureBar,
      postPeak
    };
  }
  return {GEOMETRY, DEFAULTS, COMPOUNDS, solveTire};
})();
if (typeof module !== 'undefined') module.exports = Physics;
