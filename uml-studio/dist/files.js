const FileActions = (() => {
  'use strict';

  const { svg } = SvgElements;
  const { validate } = DiagramModel;
  const $ = id => document.getElementById(id);

  function download(blob,extension,title) {
    const url=URL.createObjectURL(blob);
    const link=document.createElement('a');
    link.download=(title.trim().replace(/[<>:"/\\|?*\x00-\x1f]/g,'-')||'diagram')+'.'+extension;
    link.href=url;
    link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  function imageData(title,content,{x,y,width,height}) {
    const w=Math.ceil(width+48),h=Math.ceil(height+48);
    const out=svg('svg',{width:w,height:h,viewBox:(x-24)+' '+(y-24)+' '+w+' '+h,role:'img'});
    out.append(svg('title',{},title),svg('rect',{x:x-24,y:y-24,width:w,height:h,fill:'#fff'}),content);
    out.querySelectorAll('[data-hit]').forEach(el=>el.remove());
    return {w,h,blob:new Blob([new XMLSerializer().serializeToString(out)],{type:'image/svg+xml;charset=utf-8'})};
  }
  async function png({w,h,blob},title) {
    const url=URL.createObjectURL(blob);
    try {
      const img=new Image();
      img.src=url;
      await img.decode();
      const target=document.createElement('canvas');
      const scale=Math.min(2,4096/Math.max(w,h));
      target.width=Math.max(1,Math.round(w*scale));
      target.height=Math.max(1,Math.round(h*scale));
      target.getContext('2d').drawImage(img,0,0,target.width,target.height);
      target.toBlob(result=>{
        if(result) download(result,'png',title);
        else alert('Could not export this diagram as PNG.');
      });
    } catch {alert('Could not export this diagram as PNG.');}
    finally {URL.revokeObjectURL(url);}
  }
  function exitMenu(action) {
    return ()=>{$('exportMenu').open=false;action();};
  }
  function bindFileActions({getModel,diagram,bounds,openDiagram}) {
    const createImage=()=>imageData(getModel().title,diagram(),bounds());
    $('svgExport').onclick=exitMenu(()=>download(createImage().blob,'svg',getModel().title));
    $('pngExport').onclick=exitMenu(()=>png(createImage(),getModel().title));
    $('jsonExport').onclick=exitMenu(()=>{
      const model=getModel();
      download(new Blob([JSON.stringify(model,null,2)],{type:'application/json'}),'json',model.title);
    });
    $('import').onclick=()=> $('file').click();
    $('file').onchange=async event=>{
      const [file]=event.target.files;
      event.target.value='';
      if(!file) return;
      let diagram;
      try {
        const contents=(await file.text()).replace(/^\uFEFF/,'');
        diagram=validate(JSON.parse(contents));
      } catch {
        alert('Choose an editable JSON file saved from Notation Studio.');
        return;
      }
      openDiagram(diagram);
    };
  }

  return { bindFileActions };
})();
