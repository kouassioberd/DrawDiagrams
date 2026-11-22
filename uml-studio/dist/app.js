'use strict';

const $ = id => document.getElementById(id);
const { catalog, labels, relationships, connectorRoutes, templates, palette, id, makeNode, makeEdge, example } = DiagramModel;
const { svg, labelLines, labelLineSpacing } = SvgElements;
const { drawNode } = ShapeRenderer;
const { connectorGeometry, drawEdge } = ConnectorRenderer;
const canvas = $('canvas');
const scene = $('scene');
const draft = DiagramDraft.create($('saved'));
let model = draft.restore() ?? example('Class');
let selected = null, pending = null, drag = null, tool = 'select';
let selection = new Set();
let view = {x:0,y:0,z:1};
const past = [], future = [];
let copied = null;
const groups = () => model.groups ?? [];
const unit = nodeId => groups().find(group=>group.includes(nodeId)) ?? [nodeId];
function select(nodeIds=[], edgeId=null) {
  selection=new Set(nodeIds);
  selected=selection.size===1 ? nodeIds[0] : edgeId;
}
const internalEdges = () => model.edges.filter(e=>selection.has(e.from)&&selection.has(e.to));
function save() {
  draft.save(model);
}

function remember(before) {
  past.push(before);
  if (past.length>100) past.shift();
  future.length=0;
}
function commit(before) {
  if (before !== JSON.stringify(model)) {
    remember(before);
    save();
  }
  render();
}
function change(edit) {
  const before = JSON.stringify(model);
  edit();
  commit(before);
}
function history(source,destination) {
  if (!source.length) return;
  destination.push(JSON.stringify(model));
  model=JSON.parse(source.pop());
  pending=null;
  select();
  save();
  render();
}
function edgeGeometry(edge) {
  return connectorGeometry(edge,model.nodes.find(n=>n.id===edge.from),model.nodes.find(n=>n.id===edge.to));
}

function diagram() {
  const result=document.createDocumentFragment();
  const nodes=new Map(model.nodes.map(n=>[n.id,n]));
  const back=['box','lane','frame','lifeline'];
  for(const n of model.nodes.filter(n=>back.includes(n.type))) result.append(drawNode(n));
  for(const edge of model.edges) result.append(drawEdge(edge,nodes.get(edge.from),nodes.get(edge.to)));
  for(const n of model.nodes.filter(n=>!back.includes(n.type))) result.append(drawNode(n));
  return result;
}
function paint() {
  scene.setAttribute('transform','translate('+view.x+' '+view.y+') scale('+view.z+')');
  scene.replaceChildren(diagram());
  for(const n of model.nodes.filter(n=>selection.has(n.id)||n.id===pending?.id)) {
    scene.append(svg('rect',{x:n.x-4,y:n.y-4,width:n.w+8,height:n.h+8,rx:5,fill:'none',stroke:'#6338d1','stroke-width':1.6,'stroke-dasharray':'5 3','pointer-events':'none'}));
    if(n.id===selected&&tool==='select') scene.append(svg('rect',{x:n.x+n.w,y:n.y+n.h,width:9,height:9,fill:'#fff',stroke:'#6338d1','data-resize':n.id,cursor:'nwse-resize'}));
  }
  if(selection.size>1) {
    const edges=new Set(internalEdges().map(e=>e.id));
    for(const hit of scene.querySelectorAll('[data-edge] [data-hit]')) {
      if(edges.has(hit.closest('[data-edge]').dataset.edge)) hit.setAttribute('stroke','#6338d135');
    }
  }
  const activeEdge=[...scene.querySelectorAll('[data-edge]')].find(e=>e.dataset.edge===selected);
  if(activeEdge) {
    activeEdge.querySelector('[data-hit]').setAttribute('stroke','#6338d135');
    if(tool==='select'&&!drag) {
      const edge=model.edges.find(e=>e.id===selected);
      const {bends,inserts}=edgeGeometry(edge);
      for(const [points,kind] of [[inserts,'insert'],[bends,'bend']]) {
        points.forEach((point,index)=>{
          const handle=svg('circle',{cx:point.x,cy:point.y,r:(kind==='bend'?5:4)/view.z,fill:kind==='bend'?'#6338d1':'#fff',stroke:'#6338d1','stroke-width':1.5,'vector-effect':'non-scaling-stroke','data-connector-handle':kind,'data-index':index,cursor:'move'});
          handle.append(svg('title',{},kind==='bend'?'Drag to move bend. Right-click to remove.':'Drag to add a bend.'));
          scene.append(handle);
        });
      }
    }
  }
  $('zoom').textContent=Math.round(view.z*100)+'%';
}
function bindAutosavedInput(input,apply,finish=()=>{}) {
  let editing=false;
  function update() {
    const before=JSON.stringify(model);
    apply();
    if(before===JSON.stringify(model)) return;
    if(!editing) remember(before);
    editing=true;
    save();
    paint();
    updateControls();
  }
  input.addEventListener('input',update);
  input.addEventListener('change',update);
  input.addEventListener('blur',()=>{
    editing=false;
    finish();
  });
}

function field(label,name,value,apply,type='text',options) {
  const wrapper=document.createElement('label');
  wrapper.textContent=label;
  const input=document.createElement(type==='area'?'textarea':type==='select'?'select':'input');
  input.id=name;
  if(type==='area') input.rows=3;
  else if(type==='select') for(const [key,title] of Object.entries(options)) input.add(new Option(title,key));
  else {
    input.type=type;
    if(type==='number') {input.min=10;input.max=5000;}
  }
  input.value=value;
  bindAutosavedInput(input,()=>{
    if(type==='number'&&(!input.checkValidity()||!input.value)) return;
    apply(type==='number'?Number(input.value):input.value);
    value=type==='number'?Number(input.value):input.value;
  },()=>input.value=value);
  wrapper.append(input);
  return wrapper;
}
function button(label,action) {
  const element=document.createElement('button');
  element.type='button';
  element.textContent=label;
  element.addEventListener('click',action);
  return element;
}
function updateNodeLabel(node,value) {
  const addedLines=labelLines(value).length-labelLines(node.label).length;
  if(addedLines) node.h=Math.min(5000,Math.max(10,node.h+addedLines*labelLineSpacing));
  node.label=value;
  $('h').value=node.h;
}

function inspector() {
  const box=$('properties');
  box.replaceChildren();
  const n=model.nodes.find(n=>n.id===selected);
  const e=model.edges.find(e=>e.id===selected);
  $('kind').textContent=n?labels[n.type]:e?'Connector':selection.size>1?selection.size+' shapes':'Canvas';
  if(n) {
    const bind=(label,key,type)=>field(label,key,n[key],value=>n[key]=value,type);
    const hasLabel=!['initial','final','fork','activation','port','occurrence'].includes(n.type);
    if(hasLabel) box.append(field('Label','label',n.label,value=>updateNodeLabel(n,value),'area'));
    if(['class','interface','object','stereotype','state','note','timing','box','lane','frame','part','action','package','component','artifact','deployment','profile'].includes(n.type)) box.append(bind(n.type==='class'||n.type==='object'?'Attributes':'Details','body','area'));
    if(['class','interface','stereotype'].includes(n.type)) box.append(bind('Operations','methods','area'));
    const grid=document.createElement('div');
    grid.className='fields';
    grid.append(bind('Width','w','number'),bind('Height','h','number'));
    if(n.type!=='text') grid.append(bind('Fill','fill','color'),bind('Line','stroke','color'));
    if(hasLabel) grid.append(field('Text color','textColor',n.textColor??palette.textColor,value=>n.textColor=value,'color'));
    box.append(grid,button('Duplicate',()=>pasteSelection(selectionData())),button('Delete',remove));
  } else if(e) {
    box.append(
      field('Relationship','relationship',e.type,value=>e.type=value,'select',Object.fromEntries(Object.entries(relationships).map(([key,[title]])=>[key,title]))),
      field('Routing','routing',e.route??'direct',value=>e.route=value,'select',connectorRoutes),
      field('Connector color','connectorColor',e.color??palette.stroke,value=>e.color=value,'color'),
      field('Label','label',e.label,value=>e.label=value,'area')
    );
    const guide=document.createElement('p');
    guide.textContent='Drag a hollow handle to add a bend. Drag a solid handle to move it, or right-click it to remove it.';
    box.append(guide,button('Reset bends',()=>change(()=>delete e.bends)),button('Reverse',()=>change(()=>{
      [e.from,e.to]=[e.to,e.from];
      [e.start,e.end]=[e.end,e.start];
      e.bends?.reverse();
    })),button('Delete',remove));

  } else if(selection.size>1) {
    box.append(button('Duplicate',()=>pasteSelection(selectionData())),button('Delete',remove));
  } else {
    const msg=document.createElement('p');
    msg.textContent='Select a shape or connector on the canvas to edit its properties.';
    box.append(msg);
  }
}
function updateControls() {
  $('emptyCanvas').hidden=model.nodes.length!==0;
  $('undo').disabled=!past.length;
  $('redo').disabled=!future.length;
  $('group').disabled=selection.size<2||groups().some(group=>group.length===selection.size&&group.every(member=>selection.has(member)));
  $('ungroup').disabled=!groups().some(group=>group.some(member=>selection.has(member)));
  $('copy').disabled=!selection.size;
  $('paste').disabled=!copied;
  $('count').textContent=model.nodes.length+' shapes · '+model.edges.length+' connectors';
  $('hint').textContent=tool==='connect'?(pending?'Select the destination':'Select the starting shape'):tool==='pan'?'Drag to move the canvas':'';
}
function render() {
  $('title').value=model.title;
  canvas.dataset.tool=tool;
  document.querySelectorAll('[data-tool]').forEach(b=>{
    if(b===canvas) return;
    b.classList.toggle('active',b.dataset.tool===tool);
    b.setAttribute('aria-pressed',String(b.dataset.tool===tool));
  });
  paint();
  inspector();
  updateControls();
}
function chooseTool(value) {tool=value;pending=null;render();}
function localPoint(event) {
  const rect=canvas.getBoundingClientRect();
  return {x:event.clientX-rect.left,y:event.clientY-rect.top};
}
function world(p) {return {x:(p.x-view.x)/view.z,y:(p.y-view.y)/view.z};}
function add(type,at) {
  const n=makeNode(type,0,0);
  const location=at??world({x:canvas.clientWidth/2,y:canvas.clientHeight/2});
  n.x=Math.round(location.x-n.w/2);
  n.y=Math.round(location.y-n.h/2);
  if(!at) while(model.nodes.some(other=>other.x===n.x&&other.y===n.y)) {n.x+=20;n.y+=20;}
  change(()=>{model.nodes.push(n);select([n.id]);tool='select';pending=null;});
}
function library() {
  const query=$('search').value.trim().toLowerCase();
  const family=$('family').value;
  const entries=Object.entries(query?labels:catalog[family]||labels).filter(([,label])=>label.toLowerCase().includes(query));
  $('shapes').replaceChildren();
  for(const [type,label] of entries) {
    const b=button('',()=>add(type));
    b.draggable=true;
    b.addEventListener('dragstart',event=>event.dataTransfer.setData('application/x-notation-shape',type));
    const n=makeNode(type,0,0,'');
    const icon=svg('svg',{viewBox:'-5 -5 '+(n.w+10)+' '+(n.h+10),'aria-hidden':'true'});
    icon.append(drawNode(n));
    if(type==='text') icon.append(svg('text',{x:n.w/2,y:n.h*.83,'text-anchor':'middle','font-size':57,fill:palette.textColor},'T'));
    b.append(icon,document.createTextNode(label));
    $('shapes').append(b);
  }
  if(!entries.length) $('shapes').textContent='No matching shapes.';
}
function remove() {
  if(!selected&&!selection.size) return;
  change(()=>{
    model.nodes=model.nodes.filter(n=>!selection.has(n.id));
    model.edges=model.edges.filter(e=>e.id!==selected&&!selection.has(e.from)&&!selection.has(e.to));
    if(model.groups) model.groups=groups().filter(group=>!group.some(member=>selection.has(member)));
    select();
  });
}
function groupSelection() {
  if($('group').disabled) return;
  change(()=>model.groups=[...groups().filter(group=>!group.some(member=>selection.has(member))),[...selection]]);
}
function ungroupSelection() {
  if($('ungroup').disabled) return;
  change(()=>model.groups=groups().filter(group=>!group.some(member=>selection.has(member))));
}
function selectionData() {
  return JSON.parse(JSON.stringify({
    nodes:model.nodes.filter(n=>selection.has(n.id)),
    edges:internalEdges(),
    groups:groups().filter(group=>group.every(member=>selection.has(member)))
  }));
}
function copySelection() {
  if(!selection.size) return;
  copied=selectionData();
  updateControls();
}
function pasteSelection(data) {
  if(!data) return;
  change(()=>{
    const ids=new Map(data.nodes.map(n=>[n.id,id()]));
    let offset=25;
    while(data.nodes.some(n=>model.nodes.some(other=>other.x===n.x+offset&&other.y===n.y+offset))) offset+=25;
    model.nodes.push(...data.nodes.map(n=>({...n,id:ids.get(n.id),x:n.x+offset,y:n.y+offset})));
    model.edges.push(...data.edges.map(e=>{
      const edge={...e,id:id(),from:ids.get(e.from),to:ids.get(e.to)};
      if(e.bends) edge.bends=e.bends.map(p=>({x:p.x+offset,y:p.y+offset}));
      return edge;
    }));
    if(data.groups.length) model.groups=[...groups(),...data.groups.map(group=>group.map(member=>ids.get(member)))];
    select([...ids.values()]);
    tool='select';
    pending=null;
  });
}
function moveTargets() {
  return {
    nodes:model.nodes.filter(n=>selection.has(n.id)).map(n=>({n,x:n.x,y:n.y})),
    edges:internalEdges().filter(e=>e.bends?.length).map(e=>({e,bends:e.bends}))
  };
}
function moveSelection({nodes,edges},dx,dy) {
  for(const {n,x,y} of nodes) {n.x=x+dx;n.y=y+dy;}
  for(const {e,bends} of edges) e.bends=bends.map(p=>({x:p.x+dx,y:p.y+dy}));
}
canvas.addEventListener('dragover',event=>{if(event.dataTransfer.types.includes('application/x-notation-shape')) event.preventDefault();});
canvas.addEventListener('drop',event=>{
  event.preventDefault();
  const type=event.dataTransfer.getData('application/x-notation-shape');
  if(Object.hasOwn(labels,type)) add(type,world(localPoint(event)));
});
canvas.addEventListener('pointerdown',event=>{
  if(event.button!==0&&event.button!==1) return;
  const p=localPoint(event), w=world(p);
  const nodeId=event.target.closest('[data-node]')?.dataset.node || event.target.dataset.resize;
  const edgeId=event.target.closest('[data-edge]')?.dataset.edge;
  const n=model.nodes.find(n=>n.id===nodeId);
  if(tool==='pan'||event.button===1) {
    drag={mode:'pan',p,x:view.x,y:view.y};
  } else if(tool==='connect') {
    if(!n) {pending=null;render();return;}
    const fraction=Math.min(1,Math.max(0,(w.y-n.y)/n.h));
    if(!pending) {pending={id:n.id,fraction};render();return;}
    const origin=model.nodes.find(n=>n.id===pending.id);
    change(()=>{
      const sequence=origin.type==='lifeline'&&n.type==='lifeline';
      const edge=makeEdge(origin.id,n.id,sequence?'message':'directed','',pending.fraction,sequence&&origin.id!==n.id?pending.fraction:fraction);
      model.edges.push(edge);
      select([],edge.id);
      pending=null;
    });
    return;
  } else if(event.target.dataset.connectorHandle) {
    const edge=model.edges.find(e=>e.id===selected);
    const {bends,inserts}=edgeGeometry(edge);
    const index=Number(event.target.dataset.index);
    const inserting=event.target.dataset.connectorHandle==='insert';
    drag={mode:'bend',p,edge,bends:[...bends],index,inserting,point:(inserting?inserts:bends)[index],before:JSON.stringify(model)};
  } else {
    if(event.shiftKey&&n) {
      const next=new Set(selection);
      for(const member of unit(n.id)) {
        if(selection.has(n.id)) next.delete(member);
        else next.add(member);
      }
      select([...next]);
      render();
      return;
    }
    if(n) {
      if(!selection.has(n.id)) select(unit(n.id));
      drag=event.target.dataset.resize
        ? {mode:'resize',p,n,w:n.w,h:n.h,before:JSON.stringify(model)}
        : {mode:'move',p,targets:moveTargets(),before:JSON.stringify(model)};
    } else select([],edgeId);
    render();
  }
  if(drag) canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener('pointermove',event=>{
  if(!drag) return;
  const p=localPoint(event);
  const dx=p.x-drag.p.x, dy=p.y-drag.p.y;
  if(drag.mode==='pan') {view.x=drag.x+dx;view.y=drag.y+dy;}
  else if(drag.mode==='bend') {
    if(!drag.edgeChanged&&Math.hypot(dx,dy)<3) return;
    const bends=[...drag.bends];
    bends.splice(drag.index,drag.inserting?0:1,{x:drag.point.x+dx/view.z,y:drag.point.y+dy/view.z});
    drag.edge.bends=bends;
    drag.edgeChanged=true;
  }
  else if(drag.mode==='move') moveSelection(drag.targets,Math.round(dx/view.z),Math.round(dy/view.z));
  else {drag.n.w=Math.max(10,Math.round(drag.w+dx/view.z));drag.n.h=Math.max(10,Math.round(drag.h+dy/view.z));}
  if(drag.before) save();
  paint();
});
function endDrag(cancel=false) {
  if(!drag) return;
  const {before}=drag;
  drag=null;
  if(before&&cancel) {model=JSON.parse(before);save();render();}
  else if(before) commit(before);
}
canvas.addEventListener('pointerup',()=>endDrag());
canvas.addEventListener('pointercancel',()=>endDrag(true));
canvas.addEventListener('contextmenu',event=>{
  if(event.target.dataset.connectorHandle!=='bend') return;
  event.preventDefault();
  const edge=model.edges.find(e=>e.id===selected);
  if(!edge.bends?.length) return;
  change(()=>edge.bends.splice(Number(event.target.dataset.index),1));
});
canvas.addEventListener('dblclick',event=>{
  if(event.target.dataset.connectorHandle) return;
  if(tool!=='select') return;
  const field=$('label');
  field?.focus();
  field?.select();
});
function zoom(factor,p={x:canvas.clientWidth/2,y:canvas.clientHeight/2}) {
  const old=world(p);
  view.z=Math.min(3,Math.max(.12,view.z*factor));
  view.x=p.x-old.x*view.z;
  view.y=p.y-old.y*view.z;
  paint();
}
canvas.addEventListener('wheel',event=>{
  event.preventDefault();
  if(event.ctrlKey||event.metaKey) zoom(Math.exp(-event.deltaY*.003),localPoint(event));
  else {view.x-=event.deltaX;view.y-=event.deltaY;paint();}
},{passive:false});
function bounds() {
  const measurement=svg('g');
  measurement.append(diagram());
  scene.append(measurement);
  const b=measurement.getBBox();
  measurement.remove();
  return b;
}
function fit() {
  const {x,y,width,height}=bounds();
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(!width||!height) view={x:0,y:0,z:1};
  else {
    const z=Math.max(.03,Math.min(1.3,(w-36)/width,(h-36)/height));
    view={x:(w-width*z)/2-x*z,y:(h-height*z)/2-y*z,z};
  }
  paint();
}
function chooseDiagram(data) {
  change(()=>{model=data;select();pending=null;tool='select';});
  save();
  fit();
}
function picker(title,options,description) {
  $('dialogTitle').textContent=title;
  $('choices').replaceChildren();
  if(description) {
    const p=document.createElement('p');
    p.textContent=description;
    $('choices').append(p);
  }
  for(const [label,action] of options) $('choices').append(button(label,()=>{
    $('dialog').close();
    action();
  }));
  $('dialog').showModal();
}
const titleInput=$('title');
bindAutosavedInput(titleInput,()=>model.title=titleInput.value.trim()||'Untitled diagram',()=>titleInput.value=model.title);
$('new').onclick=()=>picker('New diagram', [['Blank diagram',()=>chooseDiagram({title:'Untitled diagram',nodes:[],edges:[]})]],'Start with an empty canvas. You can undo this to recover your current diagram.');
$('templates').onclick=()=>picker('UML templates',Object.keys(templates).map(name=>[name,()=>chooseDiagram(example(name))]),'Start with an editable example. You can undo this to recover your current diagram.');
$('undo').onclick=()=>history(past,future);
$('redo').onclick=()=>history(future,past);
$('group').onclick=groupSelection;
$('ungroup').onclick=ungroupSelection;
$('copy').onclick=copySelection;
$('paste').onclick=()=>pasteSelection(copied);
$('less').onclick=()=>zoom(1/1.2);
$('more').onclick=()=>zoom(1.2);
$('fit').onclick=fit;
for(const b of document.querySelectorAll('button[data-tool]')) b.onclick=()=>chooseTool(b.dataset.tool);
for(const family of ['All shapes',...Object.keys(catalog)]) $('family').add(new Option(family,family));
$('family').onchange=library;
$('search').oninput=library;
document.addEventListener('keydown',event=>{
  if(event.target.closest('input,textarea,select,dialog,[contenteditable]')||$('dialog').open) return;
  const key=event.key.toLowerCase();
  const shortcut=event.ctrlKey||event.metaKey;
  if(shortcut&&key==='z') {
    event.preventDefault();
    if(event.shiftKey) history(future,past);
    else history(past,future);
  } else if(shortcut&&key==='y') {
    event.preventDefault();
    history(future,past);
  } else if(shortcut&&key==='a') {
    event.preventDefault();
    select(model.nodes.map(n=>n.id));
    chooseTool('select');
  } else if(shortcut&&key==='c'&&selection.size) {
    event.preventDefault();
    copySelection();
  } else if(shortcut&&key==='v'&&copied) {
    event.preventDefault();
    pasteSelection(copied);
  } else if(!shortcut) {
    if(key==='delete'||key==='backspace') {
      if(selected||selection.size) {event.preventDefault();remove();}
    } else if(key==='escape') {pending=null;select();render();}
    else if(['v','h','c'].includes(key)) chooseTool({v:'select',h:'pan',c:'connect'}[key]);
    else if(selection.size&&key.startsWith('arrow')) {
      event.preventDefault();
      const step=event.shiftKey?10:1;
      change(()=>moveSelection(moveTargets(),step*((key==='arrowright')-(key==='arrowleft')),
        step*((key==='arrowdown')-(key==='arrowup'))));
    }
  }
});
FileActions.bindFileActions({getModel:()=>model,diagram,bounds,openDiagram:chooseDiagram});
library();
render();
requestAnimationFrame(fit);
DiagramDraft.enableOffline();
