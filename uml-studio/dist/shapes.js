"use strict";
const ShapeRenderer = (() => {
    'use strict';
    const { svg, labelLines, labelFontSize, nodeLabelExtra, rotationTransform } = SvgElements;
    const { palette, shapeBases, shapeStamps } = DiagramModel;
    function drawNode(n) {
        const { w, h, label, body, methods, fill, stroke } = n;
        const kind = n.type, type = shapeBases[kind] ?? kind;
        const lines = labelLines(label);
        const size = labelFontSize(n);
        const lineExtra = (lines.length - 1) * (size + 5);
        const extra = nodeLabelExtra(n);
        const largerFont = extra - lineExtra;
        const g = svg('g', { transform: 'translate(' + n.x + ' ' + n.y + ')' + rotationTransform(n, { x: w / 2, y: h / 2 }), 'data-node': n.id, 'font-family': 'Segoe UI, sans-serif' });
        const shape = { fill, stroke, 'stroke-width': 1.6 };
        const rect = (x, y, width, height, rx = 0, extra = {}) => g.append(svg('rect', { x, y, width, height, rx, ...shape, ...extra }));
        const path = (d, extra = {}) => g.append(svg('path', { d, ...shape, ...extra }));
        const line = (x1, y1, x2, y2, extra = {}) => g.append(svg('line', { x1, y1, x2, y2, stroke, 'stroke-width': 1.5, ...extra }));
        const ellipse = (cx, cy, rx, ry, extra = {}) => g.append(svg('ellipse', { cx, cy, rx, ry, ...shape, ...extra }));
        const text = (value, x, y, maxWidth, { size = 14, anchor = 'start', weight = 500, rows = 1, decoration = 'none' } = {}) => {
            const max = Math.max(1, Math.floor(maxWidth / (size * .55)));
            labelLines(value).slice(0, rows).forEach((row, i) => {
                const trimmed = row.length > max ? row.slice(0, Math.max(0, max - 1)) + '…' : row;
                g.append(svg('text', { x, y: y + i * (size + 5), fill: n.textColor ?? palette.textColor, 'font-size': size, 'text-anchor': anchor, 'font-weight': weight, 'text-decoration': decoration }, trimmed));
            });
        };
        const centered = (value, y, width = w - 14, opts = {}) => text(value, w / 2, y, width, { anchor: 'middle', weight: 650, ...opts });
        const centeredLabel = (y, width, opts = {}) => centered(label, y, width, { rows: lines.length, size, ...opts });
        const typed = { interface: '«interface»', component: '«component»', artifact: '«artifact»', deployment: '«device»', profile: '«profile»', stereotype: '«stereotype»' };
        const stamp = shapeStamps[kind] ?? typed[type];
        if (['provided', 'required'].includes(kind)) {
            rect(0, 0, w, h, 0, { fill: 'transparent', stroke: 'none' });
            if (kind === 'provided')
                ellipse(w / 2, h / 2, w * .33, h * .33);
            else
                path('M ' + w * .72 + ' ' + h * .22 + ' A ' + w * .37 + ' ' + h * .37 + ' 0 1 0 ' + w * .72 + ' ' + h * .78, { fill: 'none' });
        }
        else if (['flowFinal', 'exit', 'deepHistory', 'connectionPoint'].includes(kind) || kind === 'history') {
            ellipse(w / 2, h / 2, w / 2, h / 2);
            if (['flowFinal', 'exit'].includes(kind))
                path('M ' + w * .27 + ' ' + h * .27 + ' L ' + w * .73 + ' ' + h * .73 + ' M ' + w * .73 + ' ' + h * .27 + ' L ' + w * .27 + ' ' + h * .73, { fill: 'none' });
            else if (kind === 'deepHistory' || label === 'Shallow history' || label === 'History' || !label) {
                centered(kind === 'deepHistory' ? 'H*' : 'H', h / 2 + size * .35, w, { size });
            }
            else if (kind === 'history')
                centeredLabel(h / 2 + 5 + (largerFont - lineExtra) / 2, w * .75);
        }
        else if (['associationNode', 'choice'].includes(kind)) {
            path('M ' + w / 2 + ' 0 L ' + w + ' ' + h / 2 + ' L ' + w / 2 + ' ' + h + ' L 0 ' + h / 2 + ' Z');
        }
        else if (['sendSignal', 'acceptEvent', 'acceptTime'].includes(kind)) {
            const notch = Math.min(18, w / 5);
            if (kind === 'sendSignal')
                path('M 0 0 H ' + (w - notch) + ' L ' + w + ' ' + h / 2 + ' L ' + (w - notch) + ' ' + h + ' H 0 Z');
            else if (kind === 'acceptEvent')
                path('M 0 0 H ' + w + ' V ' + h + ' H 0 L ' + notch + ' ' + h / 2 + ' Z');
            else
                path('M 0 0 H ' + w + ' L 0 ' + h + ' H ' + w + ' Z');
            centeredLabel(h / 2 + 5 + (largerFont - lineExtra) / 2, w - 2 * notch);
        }
        else if (type === 'expansionNode') {
            rect(0, 0, w, h);
            for (let i = 1; i < 4; i++)
                line(w * i / 4, 0, w * i / 4, h);
        }
        else if (kind === 'timingRuler') {
            rect(0, 0, w, h, 0, { fill: 'transparent', stroke: 'none' });
            line(0, h * .55, w, h * .55);
            for (let i = 0; i <= 10; i++)
                line(w * i / 10, h * .55, w * i / 10, h * .75);
            centeredLabel(h * .42);
        }
        else if (type === 'operand') {
            rect(0, 0, w, h, 0, { fill: 'transparent', stroke: 'none' });
            line(0, 0, w, 0, { 'stroke-dasharray': '6 5' });
            text(label, 8, 20 + largerFont, w - 16, { size, rows: lines.length });
        }
        else if (kind === 'constraint') {
            rect(0, 0, w, h, 0, { fill: 'transparent', stroke: 'none' });
            centered('{' + label + '}', h / 2 + 5 + (largerFont - lineExtra) / 2, w, { size, rows: lines.length });
        }
        else if (type === 'class' || type === 'interface' || type === 'object' || type === 'stereotype') {
            const header = (stamp ? 40 : 33) + extra;
            const split = Math.max(header + 18, Math.round((h - extra) * .64) + extra);
            rect(0, 0, w, h, 5);
            if (stamp)
                centered(stamp, 16, w - 14, { size: 11 });
            centeredLabel(header - lineExtra - 9, w - 14, { decoration: type === 'object' ? 'underline' : 'none' });
            if (h > header + 8) {
                line(0, header, w, header);
                const divided = type !== 'object' && h > split + 12;
                if (divided)
                    line(0, split, w, split);
                text(body, 10, header + 18, w - 20, { size: 12, rows: Math.max(0, Math.floor(((divided ? split : h) - header - 3) / 17)) });
                if (divided)
                    text(methods, 10, split + 17, w - 20, { size: 12, rows: Math.max(0, Math.floor((h - split - 2) / 17)) });
            }
        }
        else if (type === 'actor') {
            rect(0, 0, w, h, 0, { fill: 'transparent', stroke: 'none' });
            const figureHeight = Math.max(40, h - extra);
            ellipse(w / 2, figureHeight * .18, figureHeight * .105, figureHeight * .105);
            path('M ' + w / 2 + ' ' + figureHeight * .29 + ' V ' + figureHeight * .58 + ' M ' + w * .22 + ' ' + figureHeight * .4 + ' H ' + w * .78 + ' M ' + w * .27 + ' ' + figureHeight * .75 + ' L ' + w / 2 + ' ' + figureHeight * .58 + ' L ' + w * .73 + ' ' + figureHeight * .75, { fill: 'none' });
            centeredLabel(figureHeight * .94 + largerFont, w);
        }
        else if (type === 'database') {
            const rim = SvgElements.databaseRim(n);
            path(`M 0 ${rim} A ${w / 2} ${rim} 0 0 1 ${w} ${rim} V ${h - rim} A ${w / 2} ${rim} 0 0 1 0 ${h - rim} Z`);
            path(`M 0 ${rim} A ${w / 2} ${rim} 0 0 0 ${w} ${rim}`, { fill: 'none' });
            centeredLabel(h / 2 + rim / 2 + 5 + (largerFont - lineExtra) / 2);
        }
        else if (type === 'usecase' || type === 'ellipse') {
            ellipse(w / 2, h / 2, w / 2, h / 2, kind.startsWith('collaboration') ? { 'stroke-dasharray': '6 4' } : {});
            centeredLabel(h / 2 + 5 + (largerFont - lineExtra) / 2, w * .75);
        }
        else if (type === 'decision') {
            path('M ' + w / 2 + ' 0 L ' + w + ' ' + h / 2 + ' L ' + w / 2 + ' ' + h + ' L 0 ' + h / 2 + ' Z');
            centeredLabel(h / 2 + 5 + (largerFont - lineExtra) / 2, w * .64);
        }
        else if (type === 'initial' || type === 'final') {
            ellipse(w / 2, h / 2, w / 2, h / 2, { fill: type === 'initial' ? stroke : fill });
            if (type === 'final')
                ellipse(w / 2, h / 2, w * .32, h * .32, { fill: stroke });
        }
        else if (type === 'fork' || type === 'activation' || type === 'port' || type === 'occurrence') {
            if (type === 'occurrence')
                path('M 0 0 L ' + w + ' ' + h + ' M 0 ' + h + ' L ' + w + ' 0', { fill: 'none' });
            else
                rect(0, 0, w, h, type === 'fork' ? 3 : 0, { fill: type === 'fork' ? stroke : fill });
        }
        else if (type === 'lifeline') {
            rect(0, 0, w, h, 0, { fill: 'transparent', stroke: 'none' });
            line(w / 2, 32 + extra, w / 2, h, { 'stroke-dasharray': '6 5' });
            rect(0, 0, w, 34 + extra, 4);
            centeredLabel(22 + largerFont);
        }
        else if (type === 'timing' || kind === 'valueTimeline') {
            rect(0, 0, w, h, 4);
            text(label, 10, 20 + largerFont, w - 20, { size, weight: 650, rows: lines.length });
            const plotY = (fraction) => extra + (h - extra) * fraction;
            const inset = w * .3;
            line(inset, plotY(.26), inset, plotY(.86));
            line(inset, plotY(.86), w * .96, plotY(.86));
            if (kind === 'valueTimeline') {
                const upper = plotY(.38), lower = plotY(.73), middle = (upper + lower) / 2;
                const start = inset, end = w * .95, split = (start + end) / 2;
                path('M ' + start + ' ' + upper + ' H ' + (split - 10) + ' L ' + (split + 10) + ' ' + lower + ' H ' + end +
                    ' M ' + start + ' ' + lower + ' H ' + (split - 10) + ' L ' + (split + 10) + ' ' + upper + ' H ' + end, { fill: 'none' });
                text(body || 'Value', start + 8, middle + 4, (split - start) - 16, { size: 11 });
            }
            else
                path('M ' + inset + ' ' + plotY(.7) + ' H ' + w * .49 + ' V ' + plotY(.54) + ' H ' + w * .68 + ' V ' + plotY(.38) + ' H ' + w * .95, { fill: 'none' });
            text(body, 9, plotY(.44), inset - 12, { size: 11, rows: 3 });
        }
        else if (type === 'text') {
            rect(0, 0, w, h, 0, { fill: 'transparent', stroke: 'none' });
            text(label, 6, 20 + largerFont, w - 12, { size, rows: lines.length });
        }
        else {
            const frame = type === 'frame' || type === 'lane' || kind === 'compositeState';
            if (type === 'package' || type === 'profile')
                path('M 0 ' + h + ' V 0 H ' + w * .45 + ' L ' + w * .53 + ' 15 H ' + w + ' V ' + h + ' Z');
            else if (type === 'note') {
                path('M 0 0 H ' + (w - 15) + ' L ' + w + ' 15 V ' + h + ' H 0 Z');
                path('M ' + (w - 15) + ' 0 V 15 H ' + w, { fill: 'none' });
            }
            else if (type === 'deployment') {
                path('M 0 14 L 15 0 H ' + w + ' V ' + (h - 14) + ' L ' + (w - 15) + ' ' + h + ' H 0 Z');
                path('M 0 14 H ' + (w - 15) + ' L ' + w + ' 0 M ' + (w - 15) + ' 14 V ' + h, { fill: 'none' });
            }
            else
                rect(0, 0, w, h, ['state', 'action', 'compositeState'].includes(type) ? 14 : 4, ['interruptible', 'expansion'].includes(kind) ? { 'stroke-dasharray': '6 4' } : {});
            if (frame) {
                const divider = 32 + extra;
                path((type === 'lane' || kind === 'compositeState') ? 'M 0 ' + divider + ' H ' + w : 'M 0 ' + divider + ' H ' + w * .62 + ' L ' + w * .69 + ' ' + (divider - 10) + ' V 0', { fill: 'none' });
                text(label, 9, 21 + largerFont, w * (type === 'lane' ? .9 : .57), { size, weight: 650, rows: lines.length });
                text(body, 9, divider + 19, w - 18, { size: 12, rows: Math.max(0, Math.floor((h - divider - 1) / 17)) });
            }
            else {
                const iconSize = Math.min(22, w / 4, h / 2);
                if (type === 'component') {
                    const x = w - iconSize * 1.15, y = iconSize * .25;
                    rect(x + iconSize * .25, y, iconSize * .75, iconSize * .8, 0);
                    rect(x, y + iconSize * .14, iconSize * .45, iconSize * .18, 0);
                    rect(x, y + iconSize * .48, iconSize * .45, iconSize * .18, 0);
                }
                if (stamp)
                    centered(stamp, body ? 16 : 33, type === 'component' ? w - 2 * (iconSize + 4) : w - 25, { size: 11 });
                centeredLabel(body ? 29 + largerFont : stamp ? 56 + largerFont : h / 2 + 5 + (largerFont - lineExtra) / 2, type === 'component' && body ? w - 2 * (iconSize + 4) : w - 28);
                if (body)
                    text(body, 10, 50 + extra, w - 20, { size: 12, rows: Math.max(0, Math.floor((h - extra - 32) / 17)) });
            }
        }
        return g;
    }
    return { drawNode };
})();
