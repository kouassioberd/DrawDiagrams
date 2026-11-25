"use strict";
const SvgElements = (() => {
    'use strict';
    const ns = 'http://www.w3.org/2000/svg';
    function svg(tag, attrs = {}, value) {
        const element = document.createElementNS(ns, tag);
        for (const [name, val] of Object.entries(attrs))
            element.setAttribute(name, String(val));
        if (value !== undefined)
            element.textContent = value;
        return element;
    }
    function labelLines(value) {
        return value.split(/\r\n?|\n/);
    }
    const defaultLabelSize = (item) => item.type === 'decision' ? 12 : 'from' in item ? 13 : 14;
    const labelFontSize = (item) => item.labelFontSize ?? defaultLabelSize(item);
    const nodeLabelExtra = (node) => (labelLines(node.label).length - 1) * (labelFontSize(node) + 5)
        + Math.max(0, labelFontSize(node) - defaultLabelSize(node));
    function rotatePoint(point, center, degrees) {
        if (!degrees)
            return { ...point };
        const radians = degrees * Math.PI / 180;
        const cos = Math.cos(radians), sin = Math.sin(radians);
        const x = point.x - center.x, y = point.y - center.y;
        return { x: center.x + x * cos - y * sin, y: center.y + x * sin + y * cos };
    }
    const nodeCenter = (n) => ({ x: n.x + n.w / 2, y: n.y + n.h / 2 });
    const databaseRim = (n) => n.h * .13;
    const rotationTransform = (n, center = nodeCenter(n)) => n.rotation ? ' rotate(' + n.rotation + ' ' + center.x + ' ' + center.y + ')' : '';
    return { rotatePoint, nodeCenter, rotationTransform, svg, labelLines, labelFontSize, nodeLabelExtra, databaseRim };
})();
