export type DemoRecord={id:string;day:number;channel:string;revenue:number;status:string};
export const records:DemoRecord[];
export function summarize(period:string,channel:string):{rows:DemoRecord[];revenue:number;orders:number;average:number;bars:number[]};
