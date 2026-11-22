const ShapeRenderer = (() => {
  'use strict';

  const { svg, labelLines, labelLineSpacing } = SvgElements;
  const { palette } = DiagramModel;

  function drawNode(n) {
    const {w,h,type,label,body,methods,fill,stroke}=n;
    const lines=labelLines(label);
    const extra=(lines.length-1)*labelLineSpacing;
    const g=svg('g',{transform:'translate('+n.x+' '+n.y+')','data-node':n.id,'font-family':'Segoe UI, sans-serif'});
    const shape={fill,stroke,'stroke-width':1.6};
    const rect=(x,y,width,height,rx=0,extra={})=>g.append(svg('rect',{x,y,width,height,rx,...shape,...extra}));
    const path=(d,extra={})=>g.append(svg('path',{d,...shape,...extra}));
    const line=(x1,y1,x2,y2,extra={})=>g.append(svg('line',{x1,y1,x2,y2,stroke,'stroke-width':1.5,...extra}));
    const ellipse=(cx,cy,rx,ry,extra={})=>g.append(svg('ellipse',{cx,cy,rx,ry,...shape,...extra}));
    const text=(value,x,y,maxWidth,{size=14,anchor='start',weight=500,rows=1,decoration='none'}={})=>{
      const max=Math.max(1,Math.floor(maxWidth/(size*.55)));
      labelLines(value).slice(0,rows).forEach((row,i)=>{
        const trimmed=row.length>max?row.slice(0,Math.max(0,max-1))+'…':row;
        g.append(svg('text',{x,y:y+i*(size+5),fill:n.textColor??palette.textColor,'font-size':size,'text-anchor':anchor,'font-weight':weight,'text-decoration':decoration},trimmed));
      });
    };
    const centered=(value,y,width=w-14,opts={})=>text(value,w/2,y,width,{anchor:'middle',weight:650,...opts});
    const centeredLabel=(y,width,opts={})=>centered(label,y,width,{rows:lines.length,...opts});
    const typed={interface:'«interface»',component:'«component»',artifact:'«artifact»',deployment:'«device»',profile:'«profile»',stereotype:'«stereotype»'};
    if (type==='class'||type==='interface'||type==='object'||type==='stereotype') {
      const header=(typed[type]?40:33)+extra;
      const split=Math.max(header+18,Math.round((h-extra)*.64)+extra);
      rect(0,0,w,h,5);
      if(typed[type]) centered(typed[type],16,w-14,{size:11});
      centeredLabel(header-extra-9,w-14,{decoration:type==='object'?'underline':'none'});
      if(h>header+8) {
        line(0,header,w,header);
        const divided=type!=='object'&&h>split+12;
        if(divided) line(0,split,w,split);
        text(body,10,header+18,w-20,{size:12,rows:Math.max(0,Math.floor(((divided?split:h)-header-3)/17))});
        if(divided) text(methods,10,split+17,w-20,{size:12,rows:Math.max(0,Math.floor((h-split-2)/17))});
      }
    } else if(type==='actor') {
      rect(0,0,w,h,0,{fill:'transparent',stroke:'none'});
      const figureHeight=Math.max(40,h-extra);
      ellipse(w/2,figureHeight*.18,figureHeight*.105,figureHeight*.105);
      path('M '+w/2+' '+figureHeight*.29+' V '+figureHeight*.58+' M '+w*.22+' '+figureHeight*.4+' H '+w*.78+' M '+w*.27+' '+figureHeight*.75+' L '+w/2+' '+figureHeight*.58+' L '+w*.73+' '+figureHeight*.75,{fill:'none'});
      centeredLabel(figureHeight*.94,w);
    } else if(type==='usecase'||type==='ellipse'||type==='history') {
      ellipse(w/2,h/2,w/2,h/2);
      if(type==='history'&&label==='History') centered('H',h/2+5,w*.75);
      else centeredLabel(h/2+5-extra/2,w*.75);
    } else if(type==='decision') {
      path('M '+w/2+' 0 L '+w+' '+h/2+' L '+w/2+' '+h+' L 0 '+h/2+' Z');
      centeredLabel(h/2+5-(lines.length-1)*17/2,w*.64,{size:12});
    } else if(type==='initial'||type==='final') {
      ellipse(w/2,h/2,w/2,h/2,{fill:type==='initial'?stroke:fill});
      if(type==='final') ellipse(w/2,h/2,w*.32,h*.32,{fill:stroke});
    } else if(type==='fork'||type==='activation'||type==='port'||type==='occurrence') {
      if(type==='occurrence') path('M 0 0 L '+w+' '+h+' M 0 '+h+' L '+w+' 0',{fill:'none'});
      else rect(0,0,w,h,type==='fork'?3:0,{fill:type==='fork'?stroke:fill});
    } else if(type==='lifeline') {
      rect(0,0,w,h,0,{fill:'transparent',stroke:'none'});
      line(w/2,32+extra,w/2,h,{'stroke-dasharray':'6 5'});
      rect(0,0,w,34+extra,4);
      centeredLabel(22);
    } else if(type==='timing') {
      rect(0,0,w,h,4);
      text(label,10,20,w-20,{weight:650,rows:lines.length});
      const plotY=fraction=>extra+(h-extra)*fraction;
      const inset=w*.3;
      line(inset,plotY(.26),inset,plotY(.86));
      line(inset,plotY(.86),w*.96,plotY(.86));
      path('M '+inset+' '+plotY(.7)+' H '+w*.49+' V '+plotY(.54)+' H '+w*.68+' V '+plotY(.38)+' H '+w*.95,{fill:'none'});
      text(body,9,plotY(.44),inset-12,{size:11,rows:3});
    } else if(type==='text') {
      rect(0,0,w,h,0,{fill:'transparent',stroke:'none'});
      text(label,6,20,w-12,{rows:lines.length});
    } else {
      const frame=type==='frame'||type==='lane';
      if(type==='package'||type==='profile') path('M 0 '+h+' V 0 H '+w*.45+' L '+w*.53+' 15 H '+w+' V '+h+' Z');
      else if(type==='note') {
        path('M 0 0 H '+(w-15)+' L '+w+' 15 V '+h+' H 0 Z');
        path('M '+(w-15)+' 0 V 15 H '+w,{fill:'none'});
      } else if(type==='deployment') {
        path('M 0 14 L 15 0 H '+w+' V '+(h-14)+' L '+(w-15)+' '+h+' H 0 Z');
        path('M 0 14 H '+(w-15)+' L '+w+' 0 M '+(w-15)+' 14 V '+h,{fill:'none'});
      } else rect(0,0,w,h,['state','action'].includes(type)?14:4);
      if(frame) {
        const divider=32+extra;
        path(type==='lane'?'M 0 '+divider+' H '+w:'M 0 '+divider+' H '+w*.62+' L '+w*.69+' '+(divider-10)+' V 0',{fill:'none'});
        text(label,9,21,w*(type==='lane'?.9:.57),{weight:650,rows:lines.length});
        text(body,9,divider+19,w-18,{size:12,rows:Math.max(0,Math.floor((h-divider-1)/17))});
      } else {
        if(typed[type]) centered(typed[type],body?16:33,w-25,{size:11});
        centeredLabel(body?29:typed[type]?56:h/2+5-extra/2,w-28);
        if(body) text(body,10,50+extra,w-20,{size:12,rows:Math.max(0,Math.floor((h-extra-32)/17))});
      }
    }
    return g;
  }

  return { drawNode };
})();
