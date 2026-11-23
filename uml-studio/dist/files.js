"use strict";
const FileActions = (() => {
    'use strict';
    const { svg } = SvgElements;
    const { validate } = DiagramModel;
    const $ = (id) => document.getElementById(id);
    const fileInput = document.querySelector('#file');
    const exportMenu = document.querySelector('#exportMenu');
    const pngSignature = [137, 80, 78, 71, 13, 10, 26, 10];
    const encoder = new TextEncoder();
    const diagramHeader = encoder.encode('DrawDiagrams\0\0\0\0\0');
    function crc32(bytes) {
        let crc = 0xffffffff;
        for (const byte of bytes) {
            crc ^= byte;
            for (let bit = 0; bit < 8; bit++)
                crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
        }
        return (crc ^ 0xffffffff) >>> 0;
    }
    function diagramChunk(json) {
        const payload = encoder.encode(json);
        const length = diagramHeader.length + payload.length;
        const chunk = new Uint8Array(12 + length);
        const view = new DataView(chunk.buffer);
        view.setUint32(0, length);
        chunk.set(encoder.encode('iTXt'), 4);
        chunk.set(diagramHeader, 8);
        chunk.set(payload, 8 + diagramHeader.length);
        view.setUint32(8 + length, crc32(chunk.subarray(4, 8 + length)));
        return chunk;
    }
    function readPngDiagram(bytes) {
        const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
        for (let offset = 8; offset + 12 <= bytes.length;) {
            const length = view.getUint32(offset);
            const end = offset + 8 + length;
            if (end + 4 > bytes.length)
                throw Error('Invalid PNG chunk');
            const type = view.getUint32(offset + 4);
            if (type === 0x49454e44)
                break; // IEND
            const start = offset + 8;
            if (type === 0x69545874 && length >= diagramHeader.length && // iTXt
                diagramHeader.every((byte, index) => bytes[start + index] === byte)) {
                if (crc32(bytes.subarray(offset + 4, end)) !== view.getUint32(end))
                    throw Error('Invalid diagram checksum');
                const json = new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(start + diagramHeader.length, end));
                return validate(JSON.parse(json));
            }
            offset = end + 4;
        }
        return null;
    }
    function download(blob, extension, title) {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.download = (title.trim().replace(/[<>:"/\\|?*\x00-\x1f]/g, '-') || 'diagram') + '.' + extension;
        link.href = url;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
    function imageData(title, content, { x, y, width, height }) {
        const w = Math.ceil(width + 48), h = Math.ceil(height + 48);
        const out = svg('svg', { width: w, height: h, viewBox: (x - 24) + ' ' + (y - 24) + ' ' + w + ' ' + h, role: 'img' });
        out.append(svg('title', {}, title), svg('rect', { x: x - 24, y: y - 24, width: w, height: h, fill: '#fff' }), content);
        out.querySelectorAll('[data-hit]').forEach(el => el.remove());
        return { w, h, blob: new Blob([new XMLSerializer().serializeToString(out)], { type: 'image/svg+xml;charset=utf-8' }) };
    }
    async function png({ w, h, blob }, model) {
        const json = JSON.stringify(model);
        const { title } = model;
        const url = URL.createObjectURL(blob);
        try {
            const img = new Image();
            img.src = url;
            await img.decode();
            const target = document.createElement('canvas');
            const scale = Math.min(2, 4096 / Math.max(w, h));
            target.width = Math.max(1, Math.round(w * scale));
            target.height = Math.max(1, Math.round(h * scale));
            const context = target.getContext('2d');
            if (!context)
                throw Error('Could not create PNG canvas');
            context.drawImage(img, 0, 0, target.width, target.height);
            const result = await new Promise(resolve => target.toBlob(resolve, 'image/png'));
            if (!result)
                throw Error('Could not encode PNG');
            // The canvas encoder writes a final, empty IEND chunk.
            const end = result.size - 12;
            download(new Blob([result.slice(0, end), diagramChunk(json), result.slice(end)], { type: 'image/png' }), 'png', title);
        }
        catch {
            alert('Could not export this diagram as PNG.');
        }
        finally {
            URL.revokeObjectURL(url);
        }
    }
    function exitMenu(action) {
        return () => { exportMenu.open = false; action(); };
    }
    function bindFileActions({ getModel, diagram, bounds, openDiagram }) {
        const createImage = () => imageData(getModel().title, diagram(), bounds());
        $('svgExport').onclick = exitMenu(() => download(createImage().blob, 'svg', getModel().title));
        $('pngExport').onclick = exitMenu(() => png(createImage(), getModel()));
        $('jsonExport').onclick = exitMenu(() => {
            const model = getModel();
            download(new Blob([JSON.stringify(model, null, 2)], { type: 'application/json' }), 'json', model.title);
        });
        $('import').onclick = () => fileInput.click();
        fileInput.onchange = async () => {
            const file = fileInput.files?.[0];
            fileInput.value = '';
            if (!file)
                return;
            let diagram;
            try {
                const bytes = new Uint8Array(await file.arrayBuffer());
                if (pngSignature.every((byte, index) => bytes[index] === byte)) {
                    diagram = readPngDiagram(bytes);
                    if (!diagram) {
                        alert('This PNG has no editable diagram data. Open the original JSON file or a PNG exported with editable data from DrawDiagrams.');
                        return;
                    }
                }
                else {
                    diagram = validate(JSON.parse(new TextDecoder().decode(bytes)));
                }
            }
            catch {
                alert('Could not open the diagram. Choose a valid DrawDiagrams PNG or JSON file.');
                return;
            }
            openDiagram(diagram);
        };
    }
    return { bindFileActions };
})();
