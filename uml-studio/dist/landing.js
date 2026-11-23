'use strict';
const preview = document.querySelector('#sample');
const previewTitle = document.getElementById('sample-title');
const exampleButtons = [...document.querySelectorAll('[data-example]')];
const swatches = ['#f2edff', '#f0f4ff', '#ecf9f3', '#fff2df'];
function showExample(name) {
    const diagram = DiagramModel.example(name);
    const nodes = new Map(diagram.nodes.map((node, index) => [node.id, {
            ...node,
            fill: swatches[index % swatches.length],
            stroke: '#34275c'
        }]));
    const layers = [...nodes.values()];
    const strokes = diagram.edges.map(edge => ConnectorRenderer.drawEdge({ ...edge, color: '#6b49b7' }, nodes.get(edge.from), nodes.get(edge.to)));
    const underlays = layers.filter(node => node.type === 'lifeline');
    const foreground = layers.filter(node => node.type !== 'lifeline');
    preview.replaceChildren(...underlays.map(ShapeRenderer.drawNode), ...strokes, ...foreground.map(ShapeRenderer.drawNode));
    const { x, y, width, height } = preview.getBBox();
    const padding = 30;
    if (width && height)
        preview.setAttribute('viewBox', [x - padding, y - padding, width + padding * 2, height + padding * 2].join(' '));
    previewTitle.textContent = diagram.title;
    for (const button of exampleButtons)
        button.setAttribute('aria-pressed', String(button.dataset.example === name));
}
for (const button of exampleButtons)
    button.addEventListener('click', () => showExample(button.dataset.example));
showExample('Class');
DiagramDraft.enableOffline();
