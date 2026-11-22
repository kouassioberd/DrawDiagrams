const SvgElements = (() => {
  'use strict';

  const ns = 'http://www.w3.org/2000/svg';

  function svg(tag,attrs={},value) {
    const element=document.createElementNS(ns,tag);
    for (const [name,val] of Object.entries(attrs)) element.setAttribute(name,val);
    if (value!==undefined) element.textContent=value;
    return element;
  }

  function labelLines(value) {
    return value.split(/\r\n?|\n/);
  }

  const labelLineSpacing = 19;

  return { svg, labelLines, labelLineSpacing };
})();
