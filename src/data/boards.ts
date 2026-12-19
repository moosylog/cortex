import type { BoardAddon, BoardKey, CompiledBoard, RawBoardDef, RowName } from '../types/cortex';

const R3: readonly RowName[] = ['top', 'home', 'bottom'];

export const RAW_BOARDS: readonly RawBoardDef[] = [
  {"id":"go60","label":"Go60 (MoErgo)","lens":[60,62],"al":["go60"],"keys":[[0,0.82,1,1,0,0,0,"L","num",5],[1.07,0.82,1,1,0,0,0,"L","num",4],[2.18,0.18,1,1,0,0,0,"L","num",3],[3.29,0,1,1,0,0,0,"L","num",2],[4.43,0.17,1,1,0,0,0,"L","num",1],[5.49,0.26,1,1,0,0,0,"L","num",0],[13.47,0.26,1,1,0,0,0,"R","num",0],[14.53,0.17,1,1,0,0,0,"R","num",1],[15.67,0,1,1,0,0,0,"R","num",2],[16.78,0.18,1,1,0,0,0,"R","num",3],[17.89,0.82,1,1,0,0,0,"R","num",4],[18.96,0.82,1,1,0,0,0,"R","num",5],[0,1.82,1,1,0,0,0,"L","top",5],[1.07,1.82,1,1,0,0,0,"L","top",4],[2.18,1.18,1,1,0,0,0,"L","top",3],[3.29,1,1,1,0,0,0,"L","top",2],[4.43,1.17,1,1,0,0,0,"L","top",1],[5.49,1.26,1,1,0,0,0,"L","top",0],[13.47,1.26,1,1,0,0,0,"R","top",0],[14.53,1.17,1,1,0,0,0,"R","top",1],[15.67,1,1,1,0,0,0,"R","top",2],[16.78,1.18,1,1,0,0,0,"R","top",3],[17.89,1.82,1,1,0,0,0,"R","top",4],[18.96,1.82,1,1,0,0,0,"R","top",5],[0,2.82,1,1,0,0,0,"L","home",5],[1.07,2.82,1,1,0,0,0,"L","home",4],[2.18,2.18,1,1,0,0,0,"L","home",3],[3.29,2,1,1,0,0,0,"L","home",2],[4.43,2.17,1,1,0,0,0,"L","home",1],[5.49,2.26,1,1,0,0,0,"L","home",0],[13.47,2.26,1,1,0,0,0,"R","home",0],[14.53,2.17,1,1,0,0,0,"R","home",1],[15.67,2,1,1,0,0,0,"R","home",2],[16.78,2.18,1,1,0,0,0,"R","home",3],[17.89,2.82,1,1,0,0,0,"R","home",4],[18.96,2.82,1,1,0,0,0,"R","home",5],[0,3.82,1,1,0,0,0,"L","bottom",5],[1.07,3.82,1,1,0,0,0,"L","bottom",4],[2.18,3.18,1,1,0,0,0,"L","bottom",3],[3.29,3,1,1,0,0,0,"L","bottom",2],[4.43,3.17,1,1,0,0,0,"L","bottom",1],[5.49,3.26,1,1,0,0,0,"L","bottom",0],[13.47,3.26,1,1,0,0,0,"R","bottom",0],[14.53,3.17,1,1,0,0,0,"R","bottom",1],[15.67,3,1,1,0,0,0,"R","bottom",2],[16.78,3.18,1,1,0,0,0,"R","bottom",3],[17.89,3.82,1,1,0,0,0,"R","bottom",4],[18.96,3.82,1,1,0,0,0,"R","bottom",5],[2.18,4.18,1,1,0,0,0,"L","extra",3],[3.29,4,1,1,0,0,0,"L","extra",2],[4.43,4.17,1,1,0,0,0,"L","extra",1],[14.53,4.17,1,1,0,0,0,"R","extra",1],[15.67,4,1,1,0,0,0,"R","extra",2],[16.78,4.18,1,1,0,0,0,"R","extra",3],[5.58,4.42,1,1,14,6.08,4.92,"L","-",-9],[6.65,4.82,1,1,29,7.15,5.32,"L","-",-9],[7.56,5.47,1,1,43,8.06,5.97,"L","-",-9],[11.4,5.47,1,1,-43,11.9,5.97,"R","-",-9],[12.31,4.82,1,1,-29,12.81,5.32,"R","-",-9],[13.38,4.42,1,1,-14,13.88,4.92,"R","-",-9]],"add":[["circle",6.89,1.84,2.74,2.74,0,0,0,"Left Touchpad"],["circle",10.33,1.84,2.74,2.74,0,0,0,"Right Touchpad"]]},
  {"id":"glove80","label":"Glove80 (MoErgo)","lens":[80],"al":["glove80"],"keys":[[0,0.5,1,1,0,0,0,"L","fn",5],[1,0.5,1,1,0,0,0,"L","fn",4],[2,0,1,1,0,0,0,"L","fn",3],[3,0,1,1,0,0,0,"L","fn",2],[4,0,1,1,0,0,0,"L","fn",1],[13,0,1,1,0,0,0,"R","fn",1],[14,0,1,1,0,0,0,"R","fn",2],[15,0,1,1,0,0,0,"R","fn",3],[16,0.5,1,1,0,0,0,"R","fn",4],[17,0.5,1,1,0,0,0,"R","fn",5],[0,1.5,1,1,0,0,0,"L","num",5],[1,1.5,1,1,0,0,0,"L","num",4],[2,1,1,1,0,0,0,"L","num",3],[3,1,1,1,0,0,0,"L","num",2],[4,1,1,1,0,0,0,"L","num",1],[5,1,1,1,0,0,0,"L","num",0],[12,1,1,1,0,0,0,"R","num",0],[13,1,1,1,0,0,0,"R","num",1],[14,1,1,1,0,0,0,"R","num",2],[15,1,1,1,0,0,0,"R","num",3],[16,1.5,1,1,0,0,0,"R","num",4],[17,1.5,1,1,0,0,0,"R","num",5],[0,2.5,1,1,0,0,0,"L","top",5],[1,2.5,1,1,0,0,0,"L","top",4],[2,2,1,1,0,0,0,"L","top",3],[3,2,1,1,0,0,0,"L","top",2],[4,2,1,1,0,0,0,"L","top",1],[5,2,1,1,0,0,0,"L","top",0],[12,2,1,1,0,0,0,"R","top",0],[13,2,1,1,0,0,0,"R","top",1],[14,2,1,1,0,0,0,"R","top",2],[15,2,1,1,0,0,0,"R","top",3],[16,2.5,1,1,0,0,0,"R","top",4],[17,2.5,1,1,0,0,0,"R","top",5],[0,3.5,1,1,0,0,0,"L","home",5],[1,3.5,1,1,0,0,0,"L","home",4],[2,3,1,1,0,0,0,"L","home",3],[3,3,1,1,0,0,0,"L","home",2],[4,3,1,1,0,0,0,"L","home",1],[5,3,1,1,0,0,0,"L","home",0],[12,3,1,1,0,0,0,"R","home",0],[13,3,1,1,0,0,0,"R","home",1],[14,3,1,1,0,0,0,"R","home",2],[15,3,1,1,0,0,0,"R","home",3],[16,3.5,1,1,0,0,0,"R","home",4],[17,3.5,1,1,0,0,0,"R","home",5],[0,4.5,1,1,0,0,0,"L","bottom",5],[1,4.5,1,1,0,0,0,"L","bottom",4],[2,4,1,1,0,0,0,"L","bottom",3],[3,4,1,1,0,0,0,"L","bottom",2],[4,4,1,1,0,0,0,"L","bottom",1],[5,4,1,1,0,0,0,"L","bottom",0],[6.4,4,1,1,20,4,4,"L","-",-9],[7.8,3.3,1,1,30,4,3.3,"L","-",-9],[10.1,1.5,1,1,45,4,1.5,"L","-",-9],[6.9,1.5,1,1,-45,14,1.5,"R","-",-9],[9.2,3.3,1,1,-30,14,3.3,"R","-",-9],[10.6,4,1,1,-20,14,4,"R","-",-9],[12,4,1,1,0,0,0,"R","bottom",0],[13,4,1,1,0,0,0,"R","bottom",1],[14,4,1,1,0,0,0,"R","bottom",2],[15,4,1,1,0,0,0,"R","bottom",3],[16,4.5,1,1,0,0,0,"R","bottom",4],[17,4.5,1,1,0,0,0,"R","bottom",5],[0,5.5,1,1,0,0,0,"L","extra",5],[1,5.5,1,1,0,0,0,"L","extra",4],[2,5,1,1,0,0,0,"L","extra",3],[3,5,1,1,0,0,0,"L","extra",2],[4,5,1,1,0,0,0,"L","extra",1],[5.3,5.4,1,1,15,4,5.4,"L","-",-9],[6.6,5,1,1,25,4,5,"L","-",-9],[9,3.2,1,1,45,4,3.2,"L","-",-9],[8,3.2,1,1,-45,14,3.2,"R","-",-9],[10.4,5,1,1,-25,14,5,"R","-",-9],[11.7,5.4,1,1,-15,14,5.4,"R","-",-9],[13,5,1,1,0,0,0,"R","extra",1],[14,5,1,1,0,0,0,"R","extra",2],[15,5,1,1,0,0,0,"R","extra",3],[16,5.5,1,1,0,0,0,"R","extra",4],[17,5.5,1,1,0,0,0,"R","extra",5]],"add":[["circle",6.2,2.8,2,2,0,0,0,"Left Touchpad"],["circle",9.7,2.8,2,2,0,0,0,"Right Touchpad"]]},
  {"id":"corne","label":"Corne 3x6 (42)","lens":[42],"al":["corne","crkbd"],"keys":[[0,0.37,1,1,0,0,0,"L","top",5],[1,0.37,1,1,0,0,0,"L","top",4],[2,0.12,1,1,0,0,0,"L","top",3],[3,0,1,1,0,0,0,"L","top",2],[4,0.12,1,1,0,0,0,"L","top",1],[5,0.24,1,1,0,0,0,"L","top",0],[8,0.24,1,1,0,0,0,"R","top",0],[9,0.12,1,1,0,0,0,"R","top",1],[10,0,1,1,0,0,0,"R","top",2],[11,0.12,1,1,0,0,0,"R","top",3],[12,0.37,1,1,0,0,0,"R","top",4],[13,0.37,1,1,0,0,0,"R","top",5],[0,1.37,1,1,0,0,0,"L","home",5],[1,1.37,1,1,0,0,0,"L","home",4],[2,1.12,1,1,0,0,0,"L","home",3],[3,1,1,1,0,0,0,"L","home",2],[4,1.12,1,1,0,0,0,"L","home",1],[5,1.24,1,1,0,0,0,"L","home",0],[8,1.24,1,1,0,0,0,"R","home",0],[9,1.12,1,1,0,0,0,"R","home",1],[10,1,1,1,0,0,0,"R","home",2],[11,1.12,1,1,0,0,0,"R","home",3],[12,1.37,1,1,0,0,0,"R","home",4],[13,1.37,1,1,0,0,0,"R","home",5],[0,2.37,1,1,0,0,0,"L","bottom",5],[1,2.37,1,1,0,0,0,"L","bottom",4],[2,2.12,1,1,0,0,0,"L","bottom",3],[3,2,1,1,0,0,0,"L","bottom",2],[4,2.12,1,1,0,0,0,"L","bottom",1],[5,2.24,1,1,0,0,0,"L","bottom",0],[8,2.24,1,1,0,0,0,"R","bottom",0],[9,2.12,1,1,0,0,0,"R","bottom",1],[10,2,1,1,0,0,0,"R","bottom",2],[11,2.12,1,1,0,0,0,"R","bottom",3],[12,2.37,1,1,0,0,0,"R","bottom",4],[13,2.37,1,1,0,0,0,"R","bottom",5],[3.5,3.12,1,1,0,0,0,"L","-",-9],[4.5,3.12,1,1,12,4.5,4.12,"L","-",-9],[5.48,2.83,1,1.5,24,5.48,4.33,"L","-",-9],[7.52,2.83,1,1.5,-24,8.52,4.33,"R","-",-9],[8.5,3.12,1,1,-12,9.5,4.12,"R","-",-9],[9.5,3.12,1,1,0,0,0,"R","-",-9]],"add":[]},
  {"id":"corne5","label":"Corne 3x5 / Sweep (34-36)","lens":[34,36],"al":["sweep","ferris","chocofi","microdox"],"keys":[[0,0.37,1,1,0,0,0,"L","top",4],[1,0.12,1,1,0,0,0,"L","top",3],[2,0,1,1,0,0,0,"L","top",2],[3,0.12,1,1,0,0,0,"L","top",1],[4,0.24,1,1,0,0,0,"L","top",0],[7,0.24,1,1,0,0,0,"R","top",0],[8,0.12,1,1,0,0,0,"R","top",1],[9,0,1,1,0,0,0,"R","top",2],[10,0.12,1,1,0,0,0,"R","top",3],[11,0.37,1,1,0,0,0,"R","top",4],[0,1.37,1,1,0,0,0,"L","home",4],[1,1.12,1,1,0,0,0,"L","home",3],[2,1,1,1,0,0,0,"L","home",2],[3,1.12,1,1,0,0,0,"L","home",1],[4,1.24,1,1,0,0,0,"L","home",0],[7,1.24,1,1,0,0,0,"R","home",0],[8,1.12,1,1,0,0,0,"R","home",1],[9,1,1,1,0,0,0,"R","home",2],[10,1.12,1,1,0,0,0,"R","home",3],[11,1.37,1,1,0,0,0,"R","home",4],[0,2.37,1,1,0,0,0,"L","bottom",4],[1,2.12,1,1,0,0,0,"L","bottom",3],[2,2,1,1,0,0,0,"L","bottom",2],[3,2.12,1,1,0,0,0,"L","bottom",1],[4,2.24,1,1,0,0,0,"L","bottom",0],[7,2.24,1,1,0,0,0,"R","bottom",0],[8,2.12,1,1,0,0,0,"R","bottom",1],[9,2,1,1,0,0,0,"R","bottom",2],[10,2.12,1,1,0,0,0,"R","bottom",3],[11,2.37,1,1,0,0,0,"R","bottom",4],[2.5,3.12,1,1,0,0,0,"L","-",-9],[3.5,3.12,1,1,12,3.5,4.12,"L","-",-9],[4.48,2.83,1,1.5,24,4.48,4.33,"L","-",-9],[6.52,2.83,1,1.5,-24,7.52,4.33,"R","-",-9],[7.5,3.12,1,1,-12,8.5,4.12,"R","-",-9],[8.5,3.12,1,1,0,0,0,"R","-",-9]],"add":[]},
  {"id":"voyager","label":"Voyager (ZSA)","lens":[52],"al":["voyager"],"keys":[[0,0.8,1,1,0,0,0,"L","num",5],[1,0.8,1,1,0,0,0,"L","num",4],[2,0.6,1,1,0,0,0,"L","num",3],[3,0.4,1,1,0,0,0,"L","num",2],[4,0.7,1,1,0,0,0,"L","num",1],[5,0.9,1,1,0,0,0,"L","num",0],[9.5,0.9,1,1,0,0,0,"R","num",0],[10.5,0.7,1,1,0,0,0,"R","num",1],[11.5,0.4,1,1,0,0,0,"R","num",2],[12.5,0.6,1,1,0,0,0,"R","num",3],[13.5,0.8,1,1,0,0,0,"R","num",4],[14.5,0.8,1,1,0,0,0,"R","num",5],[0,1.8,1,1,0,0,0,"L","top",5],[1,1.8,1,1,0,0,0,"L","top",4],[2,1.6,1,1,0,0,0,"L","top",3],[3,1.4,1,1,0,0,0,"L","top",2],[4,1.7,1,1,0,0,0,"L","top",1],[5,1.9,1,1,0,0,0,"L","top",0],[9.5,1.9,1,1,0,0,0,"R","top",0],[10.5,1.7,1,1,0,0,0,"R","top",1],[11.5,1.4,1,1,0,0,0,"R","top",2],[12.5,1.6,1,1,0,0,0,"R","top",3],[13.5,1.8,1,1,0,0,0,"R","top",4],[14.5,1.8,1,1,0,0,0,"R","top",5],[0,2.8,1,1,0,0,0,"L","home",5],[1,2.8,1,1,0,0,0,"L","home",4],[2,2.6,1,1,0,0,0,"L","home",3],[3,2.4,1,1,0,0,0,"L","home",2],[4,2.7,1,1,0,0,0,"L","home",1],[5,2.9,1,1,0,0,0,"L","home",0],[9.5,2.9,1,1,0,0,0,"R","home",0],[10.5,2.7,1,1,0,0,0,"R","home",1],[11.5,2.4,1,1,0,0,0,"R","home",2],[12.5,2.6,1,1,0,0,0,"R","home",3],[13.5,2.8,1,1,0,0,0,"R","home",4],[14.5,2.8,1,1,0,0,0,"R","home",5],[0,3.8,1,1,0,0,0,"L","bottom",5],[1,3.8,1,1,0,0,0,"L","bottom",4],[2,3.6,1,1,0,0,0,"L","bottom",3],[3,3.4,1,1,0,0,0,"L","bottom",2],[4,3.7,1,1,0,0,0,"L","bottom",1],[5,3.9,1,1,0,0,0,"L","bottom",0],[9.5,3.9,1,1,0,0,0,"R","bottom",0],[10.5,3.7,1,1,0,0,0,"R","bottom",1],[11.5,3.4,1,1,0,0,0,"R","bottom",2],[12.5,3.6,1,1,0,0,0,"R","bottom",3],[13.5,3.8,1,1,0,0,0,"R","bottom",4],[14.5,3.8,1,1,0,0,0,"R","bottom",5],[3.3,4.3,1,1,30,3.2,8.4,"L","-",-9],[3.3,4.3,1,1.4,30,2.5,10.2,"L","-",-9],[11.2,4.3,1,1.4,-30,13,10.2,"R","-",-9],[11.2,4.3,1,1,-30,12.3,8.4,"R","-",-9]],"add":[]},
  {"id":"orca-echo","label":"Orca Echo (Keychron)","lens":[49],"al":["orca"],"keys":[[0,0.375,1,1,0,0,0,"L","top",5],[1,0.375,1,1,0,0,0,"L","top",4],[2,0.125,1,1,0,0,0,"L","top",3],[3,0,1,1,0,0,0,"L","top",2],[4,0.125,1,1,0,0,0,"L","top",1],[5,0.25,1,1,0,0,0,"L","top",0],[10.5,0.25,1,1,0,0,0,"R","top",0],[11.5,0.125,1,1,0,0,0,"R","top",1],[12.5,0,1,1,0,0,0,"R","top",2],[13.5,0.125,1,1,0,0,0,"R","top",3],[14.5,0.375,1,1,0,0,0,"R","top",4],[15.5,0.375,1,1,0,0,0,"R","top",5],[0,1.375,1,1,0,0,0,"L","home",5],[1,1.375,1,1,0,0,0,"L","home",4],[2,1.125,1,1,0,0,0,"L","home",3],[3,1,1,1,0,0,0,"L","home",2],[4,1.125,1,1,0,0,0,"L","home",1],[5,1.25,1,1,0,0,0,"L","home",0],[10.5,1.25,1,1,0,0,0,"R","home",0],[11.5,1.125,1,1,0,0,0,"R","home",1],[12.5,1,1,1,0,0,0,"R","home",2],[13.5,1.125,1,1,0,0,0,"R","home",3],[14.5,1.375,1,1,0,0,0,"R","home",4],[15.5,1.375,1,1,0,0,0,"R","home",5],[0,2.375,1,1,0,0,0,"L","bottom",5],[1,2.375,1,1,0,0,0,"L","bottom",4],[2,2.125,1,1,0,0,0,"L","bottom",3],[3,2,1,1,0,0,0,"L","bottom",2],[4,2.125,1,1,0,0,0,"L","bottom",1],[5,2.25,1,1,0,0,0,"L","bottom",0],[6,2.5,1,1,0,0,0,"L","bottom",-1],[9.5,2.5,1,1,0,0,0,"R","bottom",-1],[10.5,2.25,1,1,0,0,0,"R","bottom",0],[11.5,2.125,1,1,0,0,0,"R","bottom",1],[12.5,2,1,1,0,0,0,"R","bottom",2],[13.5,2.125,1,1,0,0,0,"R","bottom",3],[14.5,2.375,1,1,0,0,0,"R","bottom",4],[15.5,2.375,1,1,0,0,0,"R","bottom",5],[0,3.375,1,1,0,0,0,"L","extra",5],[1,3.375,1,1,0,0,0,"L","extra",4],[2,3.125,1,1,0,0,0,"L","extra",3],[3,3.125,1,1,0,0,0,"L","-",-9],[4,3.25,1,1,0,0,0,"L","-",-9],[5.2,3.6,1,1,25,5.2,3.6,"L","-",-9],[11.5,3.125,1,1,0,0,0,"R","-",-9],[12.5,3.125,1,1,0,0,0,"R","-",-9],[13.5,3.375,1,1,0,0,0,"R","extra",3],[14.5,3.375,1,1,0,0,0,"R","extra",4],[15.5,3.375,1,1,0,0,0,"R","extra",5]],"add":[["rect",6.1,0.25,0.8,2.1,0,0,0,"Left scroll pad"],["rect",9.6,0.25,0.8,2.1,0,0,0,"Right scroll pad"],["rect",6.2,4.177,0.6,1.1,25,6.2,4.177,"Left thumb wheel"],["circle",9.95,3.6,1.4,1.4,0,0,0,"Right thumb trackball"]]},
];

export function compileBoard(raw: RawBoardDef): CompiledBoard {
  const sl: Array<Array<number | null>> = R3.map(() => Array(10).fill(null));
  const so: Record<number, [number, number]> = {};
  const g: BoardKey[] = raw.keys.map((a) => {
    const [x, y, w, h, r, rx, ry, hd, row, col] = a;
    return { x, y, w, h, r, rx: r ? rx : x, ry: r ? ry : y, hd, row, col };
  });
  const ad: BoardAddon[] = (raw.add || []).map((a) => {
    const [shape, x, y, w, h, r, rx, ry, label] = a;
    return {
      shape: shape === 'circle' ? 'circle' : 'rect',
      x,
      y,
      w,
      h,
      r,
      rx: r ? rx : x,
      ry: r ? ry : y,
      label,
    };
  });

  g.forEach((k, i) => {
    const r = R3.indexOf(k.row as RowName);
    if (r < 0 || k.col < 0 || k.col > 4) return;
    const j = k.hd === 'L' ? 4 - k.col : k.hd === 'R' ? 5 + k.col : -1;
    if (j >= 0 && sl[r][j] == null) {
      sl[r][j] = i;
      so[i] = [r, j];
    }
  });

  const ok = sl.every((row) => row.every((idx) => idx != null));
  let x0 = 1e9;
  let y0 = 1e9;
  let x1 = -1e9;
  let y1 = -1e9;

  [...g, ...ad].forEach((o) => {
    const a = (o.r || 0) * Math.PI / 180;
    const c = Math.cos(a);
    const s = Math.sin(a);
    [
      [o.x, o.y],
      [o.x + o.w, o.y],
      [o.x + o.w, o.y + o.h],
      [o.x, o.y + o.h],
    ].forEach(([px, py]) => {
      const dx = px - o.rx;
      const dy = py - o.ry;
      const X = o.rx + dx * c - dy * s;
      const Y = o.ry + dx * s + dy * c;
      if (X < x0) x0 = X;
      if (X > x1) x1 = X;
      if (Y < y0) y0 = Y;
      if (Y > y1) y1 = Y;
    });
  });

  return {
    id: raw.id,
    label: raw.label,
    lens: raw.lens,
    al: raw.al,
    keys: raw.keys,
    add: raw.add || [],
    g,
    ad,
    slots: sl,
    so,
    ok,
    b: [x0, y0, x1, y1],
  };
}

function makeGridBoard(): RawBoardDef {
  const keys: RawBoardDef['keys'] = [];
  R3.forEach((row, r) => {
    for (let j = 0; j < 10; j++) {
      keys.push([j + (j > 4 ? 0.6 : 0), r, 1, 1, 0, 0, 0, j < 5 ? 'L' : 'R', row, j < 5 ? 4 - j : j - 5]);
    }
  });
  return { id: 'grid', label: 'Simple Grid (3x10)', lens: [], al: [], keys, add: [] };
}

function makeAnsi60Board(): RawBoardDef {
  const keys: RawBoardDef['keys'] = [];
  const rows: Array<[number, RowName, number[]]> = [
    [0, 'num', [...Array(13).fill(1), 2]],
    [1, 'top', [1.5, ...Array(12).fill(1), 1.5]],
    [2, 'home', [1.75, ...Array(11).fill(1), 2.25]],
    [3, 'bottom', [2.25, ...Array(10).fill(1), 2.75]],
    [4, 'space', [1.25, 1.25, 1.25, 6.25, 1.25, 1.25, 1.25, 1.25]],
  ];
  rows.forEach(([y, row, ws]) => {
    let x = 0;
    ws.forEach((w, n) => {
      const m = n - 1;
      const hd = x + w / 2 < 7.5 ? 'L' : 'R';
      const lt = (row === 'top' || row === 'home' || row === 'bottom') && m >= 0 && m < 10;
      const col = lt ? (m < 5 ? 4 - m : m - 5) : 9;
      keys.push([x, y, w, 1, 0, 0, 0, lt ? (m < 5 ? 'L' : 'R') : hd, row, col]);
      x += w;
    });
  });
  return { id: 'ansi60', label: 'Standard ANSI 60%', lens: [], al: [], keys, add: [] };
}

export const GRID_BOARD: CompiledBoard = compileBoard(makeGridBoard());
export const ANSI60_BOARD: CompiledBoard = compileBoard(makeAnsi60Board());
export const BUILTIN_BOARDS: readonly CompiledBoard[] = [
  GRID_BOARD,
  ...RAW_BOARDS.map(compileBoard),
  ANSI60_BOARD,
];

export function getAllBoards(customBoards?: RawBoardDef[]): CompiledBoard[] {
  const list = [...BUILTIN_BOARDS];
  if (customBoards) {
    for (const raw of customBoards) {
      try {
        const compiled = compileBoard(raw);
        const idx = list.findIndex((x) => x.id === compiled.id);
        if (idx >= 0) list[idx] = compiled;
        else list.push(compiled);
      } catch {
        // Ignore malformed persisted board
      }
    }
  }
  return list;
}

export function resolveBoard(id: string, customBoards?: RawBoardDef[]): CompiledBoard {
  const all = getAllBoards(customBoards);
  return all.find((b) => b.id === id) || GRID_BOARD;
}

export function resolveBoardQueryParam(rawQuery: string, customBoards?: RawBoardDef[]): string | null {
  const norm = (x: string) => x.toLowerCase().replace(/[^a-z0-9]/g, '');
  const aliases: Record<string, string> = {
    orca: 'orca-echo',
    orcaecho: 'orca-echo',
    echo: 'orca-echo',
    ansi: 'ansi60',
    sweep: 'corne5',
    ferris: 'corne5',
    grid: 'grid',
  };
  const w = norm(rawQuery);
  const all = getAllBoards(customBoards);
  const match = all.find((b) => norm(b.id) === w) || all.find((b) => b.id === aliases[w]);
  return match ? match.id : null;
}

function extractKeyCode(obj: unknown): string {
  let found = '';
  const walk = (x: unknown): void => {
    if (x == null) return;
    if (typeof x === 'string') {
      found = x;
      return;
    }
    if (Array.isArray(x)) {
      if (x.length) walk(x[x.length - 1]);
      return;
    }
    if (typeof x === 'object') {
      const rec = x as Record<string, unknown>;
      if (Array.isArray(rec.params) && rec.params.length) {
        walk(rec.params);
        return;
      }
      for (const k of ['value', 'code', 'key', 'tap', 'label', 'keycode']) {
        if (rec[k] != null) {
          walk(rec[k]);
          if (found) return;
        }
      }
    }
  };
  walk(obj);
  return String(found)
    .toUpperCase()
    .replace(/^&?KP\s+/, '')
    .replace(/^KC_/, '')
    .trim()
    .split(/\s+/)
    .pop() || '';
}

export type KeymapImportResult =
  | { kind: 'board'; board: RawBoardDef; label: string }
  | { kind: 'layout'; boardId: string; rows: string[]; label: string }
  | { kind: 'error'; message: string };

export function parseKeymapOrBoardJson(txt: string, customBoards?: RawBoardDef[]): KeymapImportResult {
  let d: Record<string, unknown>;
  try {
    const parsed = JSON.parse(txt);
    if (!parsed || typeof parsed !== 'object') {
      return { kind: 'error', message: 'Unrecognized JSON structure.' };
    }
    d = parsed as Record<string, unknown>;
  } catch {
    return { kind: 'error', message: 'That file is not valid JSON.' };
  }

  // Board geometry JSON
  if (d.geometry && typeof d.geometry === 'object') {
    const geo = d.geometry as { defaultVariant?: string; variants?: Array<{ id?: string; keys?: Array<Record<string, unknown>> }> };
    if (Array.isArray(geo.variants) && geo.variants.length > 0) {
      const variant = geo.variants.find((x) => x.id === geo.defaultVariant) || geo.variants[0];
      const ks = (variant.keys || []).filter((k) => !k.addOn);
      const idObj = (d.identity || {}) as { name?: string };
      const addons = Array.isArray(d.addons) ? (d.addons as Array<{ label?: string; placement?: Record<string, unknown> }>) : [];
      const raw: RawBoardDef = {
        id: String(d.id || 'board' + Date.now()),
        label: String(idObj.name || d.id || 'Custom Board'),
        lens: [ks.length],
        al: [],
        keys: ks.map((k) => [
          Number(k.x) || 0,
          Number(k.y) || 0,
          Number(k.w) || 1,
          Number(k.h) || 1,
          Number(k.r) || 0,
          Number(k.rx) || 0,
          Number(k.ry) || 0,
          (k.hand === 'L' || k.hand === 'R' ? k.hand : '-') as 'L' | 'R' | '-',
          String(k.row || '-') as RowName,
          k.col == null ? -9 : Number(k.col),
        ]),
        add: addons
          .filter((a) => a.placement)
          .map((a) => {
            const p = a.placement!;
            return [
              p.shape === 'circle' ? 'circle' : 'rect',
              Number(p.x) || 0,
              Number(p.y) || 0,
              Number(p.w) || 1,
              Number(p.h) || 1,
              Number(p.r) || 0,
              Number(p.rx) || 0,
              Number(p.ry) || 0,
              String(a.label || ''),
            ];
          }),
      };
      const compiled = compileBoard(raw);
      if (!compiled.ok) {
        return {
          kind: 'error',
          message: 'That board needs a 3×5 letter block per hand (keys with hand, row top/home/bottom, and col 0–4).',
        };
      }
      const existing = getAllBoards(customBoards).find((x) => x.id === raw.id);
      if (existing) {
        raw.lens = Array.from(new Set([...existing.lens, ...raw.lens]));
      }
      return { kind: 'board', board: raw, label: raw.label };
    }
  }

  // ZMK-style keymap JSON
  const layers = d.layers as Array<unknown> | undefined;
  const layer0 = layers && layers[0];
  const bindings: unknown[] | null = Array.isArray(layer0)
    ? layer0
    : layer0 && typeof layer0 === 'object'
      ? ((layer0 as { keys?: unknown[]; bindings?: unknown[] }).keys ||
          (layer0 as { bindings?: unknown[] }).bindings ||
          null)
      : null;

  if (!bindings) {
    return { kind: 'error', message: 'No layers found in this keymap JSON.' };
  }

  const kbHint = String(d.keyboard || d.name || '').toLowerCase();
  const candidates = getAllBoards(customBoards).filter((b) => b.id !== 'grid');
  const board =
    candidates.find((b) => b.lens.includes(bindings.length)) ||
    candidates.find((b) => {
      const maxSlot = Math.max(...b.slots.flat().map((s) => s ?? -1));
      return [b.id, ...b.al].some((a) => kbHint.includes(a)) && bindings.length > maxSlot;
    });

  if (!board) {
    return {
      kind: 'error',
      message: `Unknown board (${bindings.length} keys). Supported: ${candidates.map((b) => b.label).join(', ')}.`,
    };
  }

  const rows = board.slots.map((row) =>
    row.map((slotIdx) => {
      if (slotIdx == null) return '-';
      const code = extractKeyCode(bindings[slotIdx]);
      return /^[A-Z]$/.test(code) ? code.toLowerCase() : '-';
    })
  );
  const letterCount = rows.flat().filter((c) => c !== '-').length;
  const home = rows[1];
  if (
    letterCount < 20 ||
    home.slice(0, 4).filter((c) => c !== '-').length < 2 ||
    home.slice(6).filter((c) => c !== '-').length < 2
  ) {
    return {
      kind: 'error',
      message: `Only found ${letterCount} letter keys. Check that layer 0 is your base alpha layer.`,
    };
  }

  return {
    kind: 'layout',
    boardId: board.id,
    rows: rows.map((r) => r.join('')),
    label: board.label,
  };
}
