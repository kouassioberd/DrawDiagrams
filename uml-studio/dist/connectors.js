"use strict";
const ConnectorRenderer = (() => {
    'use strict';
    const { relationships, palette, shapeBases } = DiagramModel;
    const { svg, labelLines, labelFontSize, nodeLabelExtra, rotatePoint, nodeCenter, databaseRim } = SvgElements;
    const center = nodeCenter;
    const ellipses = ['usecase', 'ellipse', 'history', 'initial', 'final', 'flowFinal', 'deepHistory', 'provided'];
    const clamp = (value) => Math.max(0, Math.min(1, value));
    function attachment(n, point) {
        const local = rotatePoint(point, center(n), -(n.rotation ?? 0));
        const x = clamp((local.x - n.x) / n.w), y = clamp((local.y - n.y) / n.h);
        if (n.type === 'lifeline')
            return { x: .5, y };
        const type = shapeBases[n.type] ?? n.type;
        if (ellipses.includes(type) || type === 'decision' || type === 'database') {
            const outline = rotatePoint(anchor(n, point, null), center(n), -(n.rotation ?? 0));
            return { x: clamp((outline.x - n.x) / n.w), y: clamp((outline.y - n.y) / n.h) };
        }
        const distances = [x * n.w, (1 - x) * n.w, y * n.h, (1 - y) * n.h];
        switch (distances.indexOf(Math.min(...distances))) {
            case 0: return { x: 0, y };
            case 1: return { x: 1, y };
            case 2: return { x, y: 0 };
            default: return { x, y: 1 };
        }
    }
    function attachedPoint(n, point) {
        if (n.type === 'lifeline')
            return anchor(n, center(n), point.y);
        return rotatePoint({ x: n.x + point.x * n.w, y: n.y + point.y * n.h }, center(n), n.rotation);
    }
    function anchor(n, target, fraction) {
        const c = center(n), type = shapeBases[n.type] ?? n.type;
        if (n.type === 'lifeline')
            return rotatePoint({ x: c.x, y: n.y + Math.max(34 + nodeLabelExtra(n), n.h * (fraction ?? .48)) }, c, n.rotation);
        const local = rotatePoint(target, c, -(n.rotation ?? 0));
        const dy = local.y - c.y, dx = local.x - c.x || (dy === 0 ? n.w / 2 : 0);
        let scale = 1 / Math.max(Math.abs(dx) / (n.w / 2), Math.abs(dy) / (n.h / 2), .001);
        if (ellipses.includes(type))
            scale = (type === 'provided' ? .66 : 1) / (Math.hypot(dx / (n.w / 2), dy / (n.h / 2)) || 1);
        if (type === 'decision')
            scale = 1 / (Math.abs(dx) / (n.w / 2) + Math.abs(dy) / (n.h / 2) || 1);
        if (type === 'database') {
            const rim = databaseRim(n), capCenter = n.h / 2 - rim;
            if (Math.abs(dy) * scale > capCenter) {
                // Intersect the ray with the elliptical cap above or below the straight sides.
                const x = dx / (n.w / 2), y = Math.abs(dy) / rim, offset = capCenter / rim;
                const a = x * x + y * y, projection = y * offset;
                scale = (projection + Math.sqrt(Math.max(0, projection * projection - a * (offset * offset - 1)))) / a;
            }
        }
        return rotatePoint({ x: c.x + dx * scale, y: c.y + dy * scale }, c, n.rotation);
    }
    const midpoint = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    const position = (p) => p.x + ' ' + p.y;
    function connectorGeometry(e, a, b) {
        const route = e.route ?? 'direct';
        const from = center(a), to = center(b);
        const self = a.id === b.id;
        let bends = e.bends ?? [];
        if (!bends.length && route === 'curve' && !self) {
            const mid = midpoint(from, to), length = distance(from, to) || 1;
            const offset = Math.min(60, length / 4);
            bends = [{ x: mid.x - (to.y - from.y) / length * offset, y: mid.y + (to.x - from.x) / length * offset }];
        }
        let p = anchor(a, bends[0] ?? to, e.start), q = anchor(b, bends.at(-1) ?? from, e.end);
        if (self && a.type !== 'lifeline') {
            p = { x: a.x + a.w, y: a.y + a.h * .34 };
            q = { x: p.x, y: a.y + a.h * .69 };
            p = rotatePoint(p, from, a.rotation);
            q = rotatePoint(q, from, a.rotation);
        }
        if (e.fromAnchor)
            p = attachedPoint(a, e.fromAnchor);
        if (e.toAnchor)
            q = attachedPoint(b, e.toAnchor);
        if (self && distance(p, q) < 20 && !e.toAnchor)
            q = rotatePoint({ x: p.x, y: p.y + 25 }, p, a.rotation);
        if (self && !bends.length) {
            const outward = rotatePoint({ x: 43, y: 0 }, { x: 0, y: 0 }, a.rotation);
            bends = [p, q].map(point => ({ x: point.x + outward.x, y: point.y + outward.y }));
        }
        const stops = [p, ...bends, q], points = [p], inserts = [];
        for (let i = 1; i < stops.length; i++) {
            const first = stops[i - 1], last = stops[i];
            if (route === 'elbow' && first.x !== last.x && first.y !== last.y) {
                const { x, y } = midpoint(first, last);
                points.push({ x, y: first.y }, { x, y: last.y });
                inserts.push({ x, y });
            }
            else
                inserts.push(midpoint(first, last));
            points.push(last);
        }
        const pathPoints = points.filter((point, i) => !i || distance(point, points[i - 1]) > .001);
        let d = 'M ' + position(p);
        for (let i = 1; i < pathPoints.length; i++) {
            const previous = pathPoints[i - 1], point = pathPoints[i], next = pathPoints[i + 1];
            if (route === 'curve' && next) {
                const radius = Math.min(40, distance(previous, point) / 2, distance(next, point) / 2);
                const toward = (other) => {
                    const fraction = radius / distance(point, other);
                    return { x: point.x + (other.x - point.x) * fraction, y: point.y + (other.y - point.y) * fraction };
                };
                d += ' L ' + position(toward(previous)) + ' Q ' + position(point) + ' ' + position(toward(next));
            }
            else
                d += ' L ' + position(point);
        }
        return { d, bends, inserts, p, q, pathPoints, first: pathPoints[1] ?? q, last: pathPoints.at(-2) ?? p };
    }
    function drawEdge(e, a, b) {
        const { d, inserts, p, q, first, last } = connectorGeometry(e, a, b);
        const [, style, end, start] = relationships[e.type];
        const stroke = e.color ?? palette.stroke;
        const g = svg('g', { 'data-edge': e.id });
        g.append(svg('path', { d, fill: 'none', stroke: 'transparent', 'stroke-width': 15, 'vector-effect': 'non-scaling-stroke', 'data-hit': '' }));
        g.append(svg('path', { d, fill: 'none', stroke, 'stroke-width': 1.6, 'stroke-linejoin': 'round', 'stroke-dasharray': style === 'dash' ? '6 5' : 'none' }));
        const angle = (from, to) => Math.atan2(to.y - from.y, to.x - from.x) * 180 / Math.PI;
        function tip(kind, point, rotation) {
            if (!kind)
                return;
            const paths = { open: 'M -10 -5 L 0 0 L -10 5', triangle: 'M 0 0 L -13 -6 L -13 6 Z', filled: 'M 0 0 L -11 -5 L -11 5 Z', filledTriangle: 'M 0 0 L -13 -6 L -13 6 Z', diamond: 'M 0 0 L -8 -5 L -16 0 L -8 5 Z', filledDiamond: 'M 0 0 L -8 -5 L -16 0 L -8 5 Z' };
            g.append(svg('path', { d: paths[kind], transform: 'translate(' + point.x + ' ' + point.y + ') rotate(' + rotation + ')', fill: kind === 'open' ? 'none' : ['filled', 'filledDiamond', 'filledTriangle'].includes(kind) ? stroke : '#fff', stroke, 'stroke-width': 1.5 }));
        }
        tip(end, q, angle(last, q));
        tip(start, p, angle(first, p));
        const labelPoint = inserts[Math.floor(inserts.length / 2)];
        if (e.label) {
            const lines = labelLines(e.label);
            const size = labelFontSize(e);
            const baseline = (index) => labelPoint.y - 8 - (lines.length - 1 - index) * (size + 3);
            const text = svg('text', { x: labelPoint.x, y: baseline(0), fill: palette.textColor, stroke: '#fff', 'stroke-width': 4, 'paint-order': 'stroke', 'font-family': 'Segoe UI, sans-serif', 'font-size': size, 'text-anchor': 'middle', 'xml:space': 'preserve' });
            lines.forEach((line, index) => text.append(svg('tspan', { x: labelPoint.x, y: baseline(index) }, line)));
            g.append(text);
        }
        return g;
    }
    return { attachment, attachedPoint, midpoint, connectorGeometry, drawEdge };
})();
