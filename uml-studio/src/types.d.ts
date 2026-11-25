interface Point {
  x: number;
  y: number;
}
interface Bounds extends Point {
  width: number;
  height: number;
}
interface DiagramNode extends Point {
  id: string;
  type: string;
  w: number;
  h: number;
  label: string;
  body: string;
  methods: string;
  fill: string;
  stroke: string;
  textColor?: string;
  labelFontSize?: number;
  rotation?: number;
}
interface DiagramEdge {
  id: string;
  from: string;
  to: string;
  type: string;
  label: string;
  start?: number | null;
  end?: number | null;
  fromAnchor?: Point;
  toAnchor?: Point;
  route?: string;
  color?: string;
  bends?: Point[];
  labelFontSize?: number;
}
interface Diagram {
  title: string;
  nodes: DiagramNode[];
  edges: DiagramEdge[];
  groups?: string[][];
}
interface DiagramSelection {
  nodes: DiagramNode[];
  edges: DiagramEdge[];
  groups: string[][];
}
type Drag = {p:Point} & (
  | {mode:'pan'; x:number; y:number}
  | {mode:'marquee'; start:Point; previous:string[]; previousEdge:string|null; extend:boolean; bounds?:Bounds}
  | {mode:'move'; targets:ReturnType<typeof moveTargets>; before:string; clickedUnit:string[]; narrowOnClick:boolean; moved?:boolean}
  | {mode:'resize'; n:DiagramNode; x:number; y:number; w:number; h:number; before:string}
  | {mode:'rotate'; node:DiagramNode; center:Point; startAngle:number; rotation:number; before:string; moved?:boolean}
  | {mode:'bend'; edge:DiagramEdge; bends:Point[]; index:number; inserting:boolean; point:Point; before:string; edgeChanged?:boolean}
  | {mode:'segment'; edge:DiagramEdge; points:Point[]; index:number; before:string; moved?:boolean}
  | {mode:'endpoint'; edge:DiagramEdge; side:'from'|'to'; point:Point; before:string}
);
