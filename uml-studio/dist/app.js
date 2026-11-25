'use strict';
function $(id) {
    return document.querySelector('#' + id);
}
const { catalog, labels, relationships, connectorRoutes, templates, palette, shapeBases, diagramRelationships, relationshipLabels, id, makeNode, makeEdge, example } = DiagramModel;
const { svg, labelFontSize, nodeLabelExtra, rotatePoint, nodeCenter, rotationTransform } = SvgElements;
const { drawNode } = ShapeRenderer;
const { attachment, attachedPoint, midpoint, connectorGeometry, drawEdge } = ConnectorRenderer;
const canvas = $('canvas');
const scene = $('scene');
const draft = DiagramDraft.create($('saved'));
let model = draft.restore() ?? example('Class');
let selected = null, pending = null;
let drag = null, tool = 'select';
let selection = new Set();
let view = { x: 0, y: 0, z: 1 };
const past = [], future = [];
let copied = null;
const groups = () => model.groups ?? [];
const unit = (nodeId) => groups().find(group => group.includes(nodeId)) ?? [nodeId];
function select(nodeIds = [], edgeId = null) {
    selection = new Set(nodeIds);
    selected = selection.size === 1 ? nodeIds[0] : edgeId;
}
const internalEdges = () => model.edges.filter(e => selection.has(e.from) && selection.has(e.to));
function save() {
    draft.save(model);
}
function remember(before) {
    past.push(before);
    if (past.length > 100)
        past.shift();
    future.length = 0;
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
function applyHistory(source, destination) {
    if (!source.length)
        return;
    destination.push(JSON.stringify(model));
    model = JSON.parse(source.pop());
    pending = null;
    select();
    save();
    render();
}
function edgeGeometry(edge) {
    return connectorGeometry(edge, model.nodes.find(n => n.id === edge.from), model.nodes.find(n => n.id === edge.to));
}
function diagram() {
    const result = document.createDocumentFragment();
    const nodes = new Map(model.nodes.map(n => [n.id, n]));
    const back = ['box', 'lane', 'frame', 'lifeline', 'compositeState', 'operand'];
    const isBackground = (n) => back.includes(shapeBases[n.type] ?? n.type);
    for (const n of model.nodes.filter(isBackground))
        result.append(drawNode(n));
    for (const edge of model.edges)
        result.append(drawEdge(edge, nodes.get(edge.from), nodes.get(edge.to)));
    for (const n of model.nodes.filter(n => !isBackground(n)))
        result.append(drawNode(n));
    return result;
}
function paint() {
    scene.setAttribute('transform', 'translate(' + view.x + ' ' + view.y + ') scale(' + view.z + ')');
    scene.replaceChildren(diagram());
    for (const n of model.nodes.filter(n => selection.has(n.id) || n.id === pending?.id)) {
        scene.append(svg('rect', { x: n.x - 4, y: n.y - 4, width: n.w + 8, height: n.h + 8, transform: rotationTransform(n), rx: 5, fill: 'none', stroke: '#6338d1', 'stroke-width': 1.6, 'stroke-dasharray': '5 3', 'pointer-events': 'none' }));
        if (n.id === selected && tool === 'select')
            scene.append(svg('rect', { x: n.x + n.w, y: n.y + n.h, width: 9, height: 9, transform: rotationTransform(n), fill: '#fff', stroke: '#6338d1', 'data-resize': n.id, cursor: 'nwse-resize' }));
        if (n.id === selected && tool === 'select') {
            const point = rotatePoint({ x: n.x + n.w / 2, y: n.y - 21 / view.z }, nodeCenter(n), n.rotation);
            const handle = svg('circle', { cx: point.x, cy: point.y, r: 6 / view.z, fill: '#fff', stroke: '#6338d1',
                'vector-effect': 'non-scaling-stroke', 'data-rotate': n.id, cursor: 'grab' });
            handle.append(svg('title', {}, 'Drag to rotate. Hold Shift to snap to 15°.'));
            scene.append(handle);
        }
    }
    if (selection.size > 1) {
        const edges = new Set(internalEdges().map(e => e.id));
        for (const hit of scene.querySelectorAll('[data-edge] [data-hit]')) {
            if (edges.has(hit.closest('[data-edge]').dataset.edge))
                hit.setAttribute('stroke', '#6338d135');
        }
    }
    const activeEdge = [...scene.querySelectorAll('[data-edge]')].find(e => e.dataset.edge === selected);
    if (activeEdge) {
        activeEdge.querySelector('[data-hit]')?.setAttribute('stroke', '#6338d135');
        if (tool === 'select' && !drag) {
            const edge = model.edges.find(e => e.id === selected);
            if (!edge)
                return;
            const { bends, inserts, pathPoints, p, q } = edgeGeometry(edge);
            const segments = pathPoints.slice(1).map((point, index) => midpoint(pathPoints[index], point));
            for (const [points, kind] of [[edge.route === 'elbow' ? segments : inserts, edge.route === 'elbow' ? 'segment' : 'insert'],
                [edge.route === 'elbow' ? [] : bends, 'bend'], [[p, q], 'endpoint']]) {
                points.forEach((point, index) => {
                    const cursor = kind === 'segment' ? (pathPoints[index].y === pathPoints[index + 1].y ? 'ns-resize' : 'ew-resize') : 'move';
                    const handle = svg('circle', { cx: point.x, cy: point.y, r: (kind === 'insert' ? 4 : 5) / view.z, fill: kind === 'bend' || kind === 'endpoint' ? '#6338d1' : '#fff', stroke: '#6338d1', 'stroke-width': 1.5, 'vector-effect': 'non-scaling-stroke', 'data-connector-handle': kind, 'data-index': index, cursor });
                    handle.append(svg('title', {}, {
                        bend: 'Drag to move bend. Right-click to remove.', insert: 'Drag to add a bend.',
                        segment: 'Drag to move this segment.', endpoint: 'Drag to attach this end to a shape.'
                    }[kind]));
                    scene.append(handle);
                });
            }
        }
    }
    const pendingNode = model.nodes.find(n => n.id === pending?.id);
    const marker = drag?.mode === 'endpoint' ? drag.point : pending && pendingNode ? attachedPoint(pendingNode, pending.anchor) : null;
    if (marker)
        scene.append(svg('circle', { cx: marker.x, cy: marker.y, r: 5 / view.z, fill: '#6338d1', 'pointer-events': 'none' }));
    if (drag?.mode === 'marquee' && drag.bounds) {
        const { x, y, width, height } = drag.bounds;
        scene.append(svg('rect', { x, y, width, height, fill: '#6338d115', stroke: '#6338d1', 'stroke-dasharray': '5 3', 'vector-effect': 'non-scaling-stroke', 'pointer-events': 'none' }));
    }
    $('zoom').textContent = Math.round(view.z * 100) + '%';
}
function bindAutosavedInput(input, apply, finish = () => { }) {
    let editing = false;
    function update() {
        const before = JSON.stringify(model);
        apply();
        if (before === JSON.stringify(model))
            return;
        if (!editing)
            remember(before);
        editing = true;
        save();
        paint();
        updateControls();
    }
    input.addEventListener('input', update);
    input.addEventListener('change', update);
    input.addEventListener('blur', () => {
        editing = false;
        finish();
    });
}
function field(label, name, value, apply, type = 'text', options) {
    const wrapper = document.createElement('label');
    wrapper.textContent = label;
    const input = document.createElement(type === 'area' ? 'textarea' : type === 'select' ? 'select' : 'input');
    input.id = name;
    if (input instanceof HTMLTextAreaElement)
        input.rows = 3;
    else if (input instanceof HTMLSelectElement)
        for (const [key, title] of Object.entries(options ?? {}))
            input.add(new Option(String(title), key));
    else {
        input.type = type;
        if (type === 'number') {
            input.min = String(options?.min ?? 10);
            input.max = String(options?.max ?? 5000);
            input.step = String(options?.step ?? 1);
        }
    }
    input.value = String(value);
    bindAutosavedInput(input, () => {
        if (type === 'number' && (!input.checkValidity() || !input.value))
            return;
        value = (type === 'number' ? Number(input.value) : input.value);
        apply(value);
    }, () => input.value = String(value));
    wrapper.append(input);
    return wrapper;
}
function button(label, action) {
    const element = document.createElement('button');
    element.type = 'button';
    element.textContent = label;
    element.addEventListener('click', action);
    return element;
}
function fontSizeField(item, apply) {
    return field('Label font size (px)', 'labelFontSize', labelFontSize(item), apply, 'number', DiagramModel.labelFontRange);
}
function updateNodeLabel(node, key, value) {
    if (node[key] === value)
        return;
    const previousExtra = nodeLabelExtra(node);
    node[key] = value;
    const heightChange = nodeLabelExtra(node) - previousExtra;
    if (heightChange)
        node.h = Math.min(5000, Math.max(10, node.h + heightChange));
    $('h').value = String(node.h);
}
function inspector() {
    const box = $('properties');
    box.replaceChildren();
    const n = model.nodes.find(n => n.id === selected);
    const e = model.edges.find(e => e.id === selected);
    $('kind').textContent = n ? labels[n.type] : e ? 'Connector' : selection.size > 1 ? selection.size + ' shapes' : 'Canvas';
    if (n) {
        const bind = (label, key, type) => field(label, key, n[key], value => n[key] = value, type);
        const base = shapeBases[n.type] ?? n.type;
        const hasLabel = !['initial', 'final', 'fork', 'activation', 'port', 'occurrence'].includes(base)
            && base !== 'expansionNode'
            && !['associationNode', 'choice', 'flowFinal', 'exit', 'entry', 'deepHistory', 'connectionPoint', 'expansionNode', 'provided', 'required'].includes(n.type);
        if (hasLabel)
            box.append(field('Label', 'label', n.label, value => updateNodeLabel(n, 'label', value), 'area'), fontSizeField(n, value => updateNodeLabel(n, 'labelFontSize', value)));
        if (['class', 'interface', 'object', 'stereotype', 'state', 'note', 'timing', 'box', 'lane', 'frame', 'part', 'action', 'package', 'component', 'artifact', 'deployment', 'profile', 'compositeState', 'valueTimeline'].includes(base))
            box.append(bind(n.type === 'class' || n.type === 'object' ? 'Attributes' : 'Details', 'body', 'area'));
        if (['class', 'interface', 'stereotype'].includes(base))
            box.append(bind('Operations', 'methods', 'area'));
        const grid = document.createElement('div');
        grid.className = 'fields';
        grid.append(bind('Width', 'w', 'number'), bind('Height', 'h', 'number'), field('Rotation (°)', 'rotation', n.rotation ?? 0, value => n.rotation = value, 'number', { min: -360, max: 360, step: 'any' }));
        if (n.type !== 'text')
            grid.append(bind('Fill', 'fill', 'color'), bind('Line', 'stroke', 'color'));
        if (hasLabel)
            grid.append(field('Text color', 'textColor', n.textColor ?? palette.textColor, value => n.textColor = value, 'color'));
        box.append(grid, button('Duplicate', () => pasteSelection(selectionData())), button('Delete', remove));
    }
    else if (e) {
        box.append(field('Relationship', 'relationship', e.type, value => e.type = value, 'select', Object.fromEntries(Object.entries(relationships).map(([key, [title]]) => [key, title]))), field('Routing', 'routing', e.route ?? 'direct', value => e.route = value, 'select', connectorRoutes), field('Connector color', 'connectorColor', e.color ?? palette.stroke, value => e.color = value, 'color'), field('Label', 'label', e.label, value => e.label = value, 'area'), fontSizeField(e, value => e.labelFontSize = value));
        const guide = document.createElement('p');
        guide.textContent = e.route === 'elbow'
            ? 'Drag a hollow handle to move its segment. Drag an endpoint to change its attachment.'
            : 'Drag a hollow handle to add a bend. Right-click a bend to remove it. Drag an endpoint to change its attachment.';
        box.append(guide, button('Reset bends', () => change(() => delete e.bends)), button('Reverse', () => change(() => {
            [e.from, e.to] = [e.to, e.from];
            [e.start, e.end] = [e.end, e.start];
            [e.fromAnchor, e.toAnchor] = [e.toAnchor, e.fromAnchor];
            e.bends?.reverse();
        })), button('Delete', remove));
    }
    else if (selection.size > 1) {
        box.append(button('Rotate left 90°', () => rotateSelection(-90)), button('Rotate right 90°', () => rotateSelection(90)), button('Duplicate', () => pasteSelection(selectionData())), button('Delete', remove));
    }
    else {
        const msg = document.createElement('p');
        msg.textContent = 'Select a shape or connector on the canvas to edit its properties.';
        box.append(msg);
    }
}
function updateControls() {
    $('emptyCanvas').hidden = model.nodes.length !== 0;
    $('undo').disabled = !past.length;
    $('redo').disabled = !future.length;
    $('group').disabled = selection.size < 2 || groups().some(group => group.length === selection.size && group.every(member => selection.has(member)));
    $('ungroup').disabled = !groups().some(group => group.some(member => selection.has(member)));
    $('copy').disabled = !selection.size;
    $('paste').disabled = !copied;
    $('count').textContent = model.nodes.length + ' shapes · ' + model.edges.length + ' connectors';
    $('hint').textContent = tool === 'connect' ? (pending ? 'Select the destination' : 'Select the starting shape') : tool === 'pan' ? 'Drag to move the canvas' : 'Drag from empty space to select shapes';
}
function render() {
    $('title').value = model.title;
    canvas.dataset.tool = tool;
    document.querySelectorAll('[data-tool]').forEach(b => {
        if (b === canvas)
            return;
        b.classList.toggle('active', b.dataset.tool === tool);
        b.setAttribute('aria-pressed', String(b.dataset.tool === tool));
    });
    paint();
    inspector();
    updateControls();
}
function chooseTool(value) { tool = value; pending = null; render(); }
function localPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
}
function world(p) { return { x: (p.x - view.x) / view.z, y: (p.y - view.y) / view.z }; }
function add(type, at) {
    const n = makeNode(type, 0, 0);
    const location = at ?? world({ x: canvas.clientWidth / 2, y: canvas.clientHeight / 2 });
    n.x = Math.round(location.x - n.w / 2);
    n.y = Math.round(location.y - n.h / 2);
    if (!at)
        while (model.nodes.some(other => other.x === n.x && other.y === n.y)) {
            n.x += 20;
            n.y += 20;
        }
    change(() => { model.nodes.push(n); select([n.id]); tool = 'select'; pending = null; });
}
function library() {
    const query = $('search').value.trim().toLowerCase();
    const family = $('family').value;
    const typeSelect = $('newRelationship');
    const current = typeSelect.value;
    const options = diagramRelationships[family]?.split(' ') ?? Object.keys(relationships);
    typeSelect.replaceChildren(new Option('Automatic connector', ''), ...options.map(type => new Option(relationships[type][0], type)));
    typeSelect.value = options.includes(current) ? current : '';
    const entries = Object.entries(catalog[family] || labels).filter(([, label]) => label.toLowerCase().includes(query));
    $('shapes').replaceChildren();
    for (const [type, label] of entries) {
        const b = button('', () => add(type));
        b.draggable = true;
        b.addEventListener('dragstart', event => event.dataTransfer?.setData('application/x-notation-shape', type));
        const n = makeNode(type, 0, 0, '');
        const icon = svg('svg', { viewBox: '-5 -5 ' + (n.w + 10) + ' ' + (n.h + 10), 'aria-hidden': 'true' });
        icon.append(drawNode(n));
        if (type === 'text')
            icon.append(svg('text', { x: n.w / 2, y: n.h * .83, 'text-anchor': 'middle', 'font-size': 57, fill: palette.textColor }, 'T'));
        b.append(icon, document.createTextNode(label));
        $('shapes').append(b);
    }
    if (!entries.length)
        $('shapes').textContent = 'No matching shapes.';
}
function remove() {
    if (!selected && !selection.size)
        return;
    change(() => {
        model.nodes = model.nodes.filter(n => !selection.has(n.id));
        model.edges = model.edges.filter(e => e.id !== selected && !selection.has(e.from) && !selection.has(e.to));
        if (model.groups)
            model.groups = groups().filter(group => !group.some(member => selection.has(member)));
        select();
    });
}
function groupSelection() {
    if ($('group').disabled)
        return;
    change(() => model.groups = [...groups().filter(group => !group.some(member => selection.has(member))), [...selection]]);
}
function ungroupSelection() {
    if ($('ungroup').disabled)
        return;
    change(() => model.groups = groups().filter(group => !group.some(member => selection.has(member))));
}
function selectionData() {
    return JSON.parse(JSON.stringify({
        nodes: model.nodes.filter(n => selection.has(n.id)),
        edges: internalEdges(),
        groups: groups().filter(group => group.every(member => selection.has(member)))
    }));
}
function copySelection() {
    if (!selection.size)
        return;
    copied = selectionData();
    updateControls();
}
function pasteSelection(data) {
    if (!data)
        return;
    change(() => {
        const ids = new Map(data.nodes.map(n => [n.id, id()]));
        let offset = 25;
        while (data.nodes.some(n => model.nodes.some(other => other.x === n.x + offset && other.y === n.y + offset)))
            offset += 25;
        model.nodes.push(...data.nodes.map(n => ({ ...n, id: ids.get(n.id), x: n.x + offset, y: n.y + offset })));
        model.edges.push(...data.edges.map(e => {
            const edge = { ...e, id: id(), from: ids.get(e.from), to: ids.get(e.to) };
            if (e.bends)
                edge.bends = e.bends.map(p => ({ x: p.x + offset, y: p.y + offset }));
            return edge;
        }));
        if (data.groups.length)
            model.groups = [...groups(), ...data.groups.map(group => group.map(member => ids.get(member)))];
        select([...ids.values()]);
        tool = 'select';
        pending = null;
    });
}
function nodeCorners(n) {
    const center = nodeCenter(n);
    return [n.x, n.x + n.w].flatMap(x => [n.y, n.y + n.h].map(y => rotatePoint({ x, y }, center, n.rotation)));
}
function rotateSelection(degrees) {
    const nodes = model.nodes.filter(n => selection.has(n.id));
    const corners = nodes.flatMap(nodeCorners);
    const xs = corners.map(point => point.x), ys = corners.map(point => point.y);
    const pivot = { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 };
    change(() => {
        for (const node of nodes) {
            const center = rotatePoint(nodeCenter(node), pivot, degrees);
            node.x = center.x - node.w / 2;
            node.y = center.y - node.h / 2;
            node.rotation = ((node.rotation ?? 0) + degrees + 360) % 360;
        }
        for (const edge of internalEdges()) {
            if (edge.bends)
                edge.bends = edge.bends.map(point => rotatePoint(point, pivot, degrees));
        }
    });
}
function moveTargets() {
    return {
        nodes: model.nodes.filter(n => selection.has(n.id)).map(n => ({ n, x: n.x, y: n.y })),
        edges: internalEdges().flatMap(e => e.bends?.length ? [{ e, bends: e.bends }] : [])
    };
}
function moveSelection({ nodes, edges }, dx, dy) {
    for (const { n, x, y } of nodes) {
        n.x = x + dx;
        n.y = y + dy;
    }
    for (const { e, bends } of edges)
        e.bends = bends.map(p => ({ x: p.x + dx, y: p.y + dy }));
}
canvas.addEventListener('dragover', event => { if (event.dataTransfer?.types.includes('application/x-notation-shape'))
    event.preventDefault(); });
canvas.addEventListener('drop', event => {
    event.preventDefault();
    const type = event.dataTransfer?.getData('application/x-notation-shape');
    if (type && Object.hasOwn(labels, type))
        add(type, world(localPoint(event)));
});
canvas.addEventListener('pointerdown', event => {
    const target = event.target;
    if (event.button !== 0 && event.button !== 1)
        return;
    const p = localPoint(event), w = world(p);
    const nodeId = target.closest('[data-node]')?.dataset.node || target.dataset.resize;
    const edgeId = target.closest('[data-edge]')?.dataset.edge;
    const n = model.nodes.find(n => n.id === nodeId);
    if (tool === 'pan' || event.button === 1) {
        drag = { mode: 'pan', p, x: view.x, y: view.y };
    }
    else if (tool === 'connect') {
        if (!n) {
            pending = null;
            render();
            return;
        }
        const anchor = attachment(n, w);
        if (!pending) {
            pending = { id: n.id, anchor };
            render();
            return;
        }
        const { id: originId, anchor: start } = pending;
        const origin = model.nodes.find(n => n.id === originId);
        if (!origin)
            return;
        change(() => {
            const sequence = origin.type === 'lifeline' && n.type === 'lifeline';
            const type = $('newRelationship').value || (sequence ? 'message' : 'directed');
            const edge = makeEdge(origin.id, n.id, type, relationshipLabels[type] ?? '');
            edge.fromAnchor = start;
            edge.toAnchor = sequence && origin.id !== n.id ? start : anchor;
            model.edges.push(edge);
            tool = 'select';
            select([], edge.id);
            pending = null;
        });
        return;
    }
    else if (target.dataset.rotate) {
        const node = model.nodes.find(node => node.id === target.dataset.rotate);
        if (!node)
            return;
        const center = nodeCenter(node);
        drag = { mode: 'rotate', p, node, center, startAngle: Math.atan2(w.y - center.y, w.x - center.x),
            rotation: node.rotation ?? 0, before: JSON.stringify(model) };
    }
    else if (target.dataset.connectorHandle) {
        const edge = model.edges.find(e => e.id === selected);
        if (!edge)
            return;
        const { bends, inserts, pathPoints } = edgeGeometry(edge);
        const index = Number(target.dataset.index);
        const kind = target.dataset.connectorHandle, before = JSON.stringify(model);
        if (kind === 'endpoint')
            drag = { mode: 'endpoint', p, edge, side: index === 0 ? 'from' : 'to', point: w, before };
        else if (kind === 'segment')
            drag = { mode: 'segment', p, edge, points: pathPoints, index, before };
        else {
            const inserting = kind === 'insert';
            drag = { mode: 'bend', p, edge, bends: [...bends], index, inserting, point: (inserting ? inserts : bends)[index], before };
        }
    }
    else {
        if (event.shiftKey && n) {
            const next = new Set(selection);
            for (const member of unit(n.id)) {
                if (selection.has(n.id))
                    next.delete(member);
                else
                    next.add(member);
            }
            select([...next]);
            render();
            return;
        }
        if (n) {
            const clickedUnit = unit(n.id);
            const narrowOnClick = selection.has(n.id) && selection.size > clickedUnit.length;
            if (!selection.has(n.id))
                select(clickedUnit);
            drag = target.dataset.resize
                ? { mode: 'resize', p, n, x: n.x, y: n.y, w: n.w, h: n.h, before: JSON.stringify(model) }
                : { mode: 'move', p, targets: moveTargets(), before: JSON.stringify(model), clickedUnit, narrowOnClick };
        }
        else if (edgeId)
            select([], edgeId);
        else {
            drag = { mode: 'marquee', p, start: w, previous: [...selection], previousEdge: selected, extend: event.shiftKey };
            if (!event.shiftKey)
                select();
        }
        render();
    }
    if (drag)
        canvas.setPointerCapture(event.pointerId);
});
function endpointTarget(event) {
    const id = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-node]')?.dataset.node;
    return model.nodes.find(n => n.id === id);
}
canvas.addEventListener('pointermove', event => {
    if (!drag)
        return;
    const p = localPoint(event);
    const dx = p.x - drag.p.x, dy = p.y - drag.p.y;
    if (drag.mode === 'pan') {
        view.x = drag.x + dx;
        view.y = drag.y + dy;
    }
    else if (drag.mode === 'marquee') {
        if (!drag.bounds && Math.hypot(dx, dy) < 3)
            return;
        const end = world(p), start = drag.start;
        const x = Math.min(start.x, end.x), y = Math.min(start.y, end.y);
        const right = Math.max(start.x, end.x), bottom = Math.max(start.y, end.y);
        drag.bounds = { x, y, width: right - x, height: bottom - y };
        const enclosed = model.nodes.filter(n => nodeCorners(n).every(point => point.x >= x && point.y >= y && point.x <= right && point.y <= bottom));
        select([...(drag.extend ? drag.previous : []), ...enclosed.flatMap(n => unit(n.id))]);
        updateControls();
    }
    else if (drag.mode === 'rotate') {
        if (!drag.moved && Math.hypot(dx, dy) < 3)
            return;
        drag.moved = true;
        const point = world(p), { center } = drag;
        const delta = (Math.atan2(point.y - center.y, point.x - center.x) - drag.startAngle) * 180 / Math.PI;
        const step = event.shiftKey ? 15 : 1;
        drag.node.rotation = (Math.round((drag.rotation + delta) / step) * step + 720) % 360;
    }
    else if (drag.mode === 'endpoint') {
        const point = world(p), node = endpointTarget(event);
        drag.point = node ? attachedPoint(node, attachment(node, point)) : point;
    }
    else if (drag.mode === 'segment') {
        const { edge, points, index } = drag;
        const axis = points[index].y === points[index + 1].y ? 'y' : 'x';
        const delta = (axis === 'y' ? dy : dx) / view.z;
        if (Math.abs(delta * view.z) < 3 && !drag.moved)
            return;
        drag.moved = true;
        const from = model.nodes.find(n => n.id === edge.from);
        const to = model.nodes.find(n => n.id === edge.to);
        edge.fromAnchor ??= attachment(from, points[0]);
        edge.toAnchor ??= attachment(to, points.at(-1));
        const shifted = points.map((point, i) => i === index || i === index + 1 ? { ...point, [axis]: point[axis] + delta } : point);
        if (index === 0)
            shifted.unshift(points[0]);
        if (index === points.length - 2)
            shifted.push(points.at(-1));
        edge.bends = shifted.slice(1, -1);
    }
    else if (drag.mode === 'bend') {
        if (!drag.edgeChanged && Math.hypot(dx, dy) < 3)
            return;
        const bends = [...drag.bends];
        bends.splice(drag.index, drag.inserting ? 0 : 1, { x: drag.point.x + dx / view.z, y: drag.point.y + dy / view.z });
        drag.edge.bends = bends;
        drag.edgeChanged = true;
    }
    else if (drag.mode === 'move') {
        if (!drag.moved && Math.hypot(dx, dy) < 3)
            return;
        drag.moved = true;
        moveSelection(drag.targets, Math.round(dx / view.z), Math.round(dy / view.z));
    }
    else {
        const { n, x, y, w, h } = drag;
        const origin = { x: 0, y: 0 };
        const delta = rotatePoint({ x: dx / view.z, y: dy / view.z }, origin, -(n.rotation ?? 0));
        n.w = Math.max(10, Math.round(w + delta.x));
        n.h = Math.max(10, Math.round(h + delta.y));
        const growth = { x: (n.w - w) / 2, y: (n.h - h) / 2 };
        const shifted = rotatePoint(growth, origin, n.rotation);
        n.x = x + shifted.x - growth.x;
        n.y = y + shifted.y - growth.y;
    }
    if ('before' in drag && drag.mode !== 'endpoint')
        save();
    paint();
});
function endDrag(cancel = false) {
    if (!drag)
        return;
    const finished = drag;
    const before = 'before' in finished ? finished.before : undefined;
    drag = null;
    if (finished.mode === 'marquee') {
        if (cancel)
            select(finished.previous, finished.previousEdge);
        render();
    }
    else if (before && cancel) {
        model = JSON.parse(before);
        save();
        render();
    }
    else if (finished.mode === 'move' && finished.narrowOnClick && !finished.moved) {
        select(finished.clickedUnit);
        render();
    }
    else if (before)
        commit(before);
}
canvas.addEventListener('pointerup', event => {
    if (drag?.mode === 'endpoint' && Math.hypot(localPoint(event).x - drag.p.x, localPoint(event).y - drag.p.y) >= 3) {
        const node = endpointTarget(event);
        if (node) {
            drag.edge[drag.side] = node.id;
            drag.edge[drag.side === 'from' ? 'fromAnchor' : 'toAnchor'] = attachment(node, world(localPoint(event)));
        }
    }
    endDrag();
});
canvas.addEventListener('pointercancel', () => endDrag(true));
canvas.addEventListener('contextmenu', event => {
    const target = event.target;
    if (target.dataset.connectorHandle !== 'bend')
        return;
    event.preventDefault();
    const edge = model.edges.find(e => e.id === selected);
    const bends = edge?.bends;
    if (!bends?.length)
        return;
    change(() => bends.splice(Number(target.dataset.index), 1));
});
canvas.addEventListener('dblclick', event => {
    const target = event.target;
    if (target.dataset.connectorHandle || target.dataset.rotate)
        return;
    if (tool !== 'select')
        return;
    const field = $('label');
    field?.focus();
    field?.select();
});
function zoom(factor, p = { x: canvas.clientWidth / 2, y: canvas.clientHeight / 2 }) {
    const old = world(p);
    view.z = Math.min(3, Math.max(.12, view.z * factor));
    view.x = p.x - old.x * view.z;
    view.y = p.y - old.y * view.z;
    paint();
}
canvas.addEventListener('wheel', event => {
    event.preventDefault();
    if (event.ctrlKey || event.metaKey)
        zoom(Math.exp(-event.deltaY * .003), localPoint(event));
    else {
        view.x -= event.deltaX;
        view.y -= event.deltaY;
        paint();
    }
}, { passive: false });
function bounds() {
    const measurement = svg('g');
    measurement.append(diagram());
    scene.append(measurement);
    const b = measurement.getBBox();
    measurement.remove();
    return b;
}
function fit() {
    const { x, y, width, height } = bounds();
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!width || !height)
        view = { x: 0, y: 0, z: 1 };
    else {
        const z = Math.max(.03, Math.min(1.3, (w - 36) / width, (h - 36) / height));
        view = { x: (w - width * z) / 2 - x * z, y: (h - height * z) / 2 - y * z, z };
    }
    paint();
}
function chooseDiagram(data) {
    change(() => { model = data; select(); pending = null; tool = 'select'; });
    save();
    fit();
}
function picker(title, options, description) {
    $('dialogTitle').textContent = title;
    $('choices').replaceChildren();
    if (description) {
        const p = document.createElement('p');
        p.textContent = description;
        $('choices').append(p);
    }
    for (const [label, action] of options)
        $('choices').append(button(label, () => {
            $('dialog').close();
            action();
        }));
    $('dialog').showModal();
}
const titleInput = $('title');
bindAutosavedInput(titleInput, () => model.title = titleInput.value.trim() || 'Untitled diagram', () => titleInput.value = model.title);
$('new').onclick = () => picker('New diagram', [['Blank diagram', () => chooseDiagram({ title: 'Untitled diagram', nodes: [], edges: [] })]], 'Start with an empty canvas. You can undo this to recover your current diagram.');
$('templates').onclick = () => picker('UML templates', Object.keys(templates).map(name => [name, () => chooseDiagram(example(name))]), 'Start with an editable example. You can undo this to recover your current diagram.');
$('undo').onclick = () => applyHistory(past, future);
$('redo').onclick = () => applyHistory(future, past);
$('group').onclick = groupSelection;
$('ungroup').onclick = ungroupSelection;
$('copy').onclick = copySelection;
$('paste').onclick = () => pasteSelection(copied);
$('less').onclick = () => zoom(1 / 1.2);
$('more').onclick = () => zoom(1.2);
$('fit').onclick = fit;
for (const b of document.querySelectorAll('button[data-tool]'))
    b.onclick = () => chooseTool(b.dataset.tool);
for (const family of ['All shapes', ...Object.keys(catalog)])
    $('family').add(new Option(family, family));
$('family').onchange = library;
$('search').oninput = library;
$('newRelationship').onchange = () => chooseTool('connect');
document.addEventListener('keydown', event => {
    if (event.target.closest('input,textarea,select,dialog,[contenteditable]') || $('dialog').open)
        return;
    const key = event.key.toLowerCase();
    const shortcut = event.ctrlKey || event.metaKey;
    if (shortcut && key === 'z') {
        event.preventDefault();
        if (event.shiftKey)
            applyHistory(future, past);
        else
            applyHistory(past, future);
    }
    else if (shortcut && key === 'y') {
        event.preventDefault();
        applyHistory(future, past);
    }
    else if (shortcut && key === 'a') {
        event.preventDefault();
        select(model.nodes.map(n => n.id));
        chooseTool('select');
    }
    else if (shortcut && key === 'c' && selection.size) {
        event.preventDefault();
        copySelection();
    }
    else if (shortcut && key === 'v' && copied) {
        event.preventDefault();
        pasteSelection(copied);
    }
    else if (!shortcut) {
        if (key === 'delete' || key === 'backspace') {
            if (selected || selection.size) {
                event.preventDefault();
                remove();
            }
        }
        else if (key === 'escape') {
            pending = null;
            select();
            render();
        }
        else if (['v', 'h', 'c'].includes(key))
            chooseTool(key === 'v' ? 'select' : key === 'h' ? 'pan' : 'connect');
        else if (selection.size && key.startsWith('arrow')) {
            event.preventDefault();
            const step = event.shiftKey ? 10 : 1;
            change(() => moveSelection(moveTargets(), step * (Number(key === 'arrowright') - Number(key === 'arrowleft')), step * (Number(key === 'arrowdown') - Number(key === 'arrowup'))));
        }
    }
});
FileActions.bindFileActions({ getModel: () => model, diagram, bounds, openDiagram: chooseDiagram });
library();
render();
requestAnimationFrame(fit);
DiagramDraft.enableOffline();
