# DrawDiagrams

DrawDiagrams is a browser-based UML editor. Start with a blank canvas or one of 14 editable templates, including class, sequence, activity, use case, component, and deployment diagrams.

## Run locally

Open [uml-studio/dist/index.html](uml-studio/dist/index.html) in a modern browser and choose **Open editor**. The browser runs the prebuilt files in `uml-studio/dist`. To change the TypeScript source in `uml-studio/src`, run `npm ci` once, then run `npm run build`. Run `npm run check` to type-check without rebuilding.

To test the same setup used for web hosting, serve the folder with a local HTTP server. For example, if Python is installed, run this from the repository root and open http://localhost:8000.

```sh
python -m http.server 8000 --bind localhost --directory uml-studio/dist
```

## Draw a diagram

1. Choose **Templates** or **New diagram** in the shape library. Use the UML diagram type selector to find shapes and connector types for that diagram. **All shapes** shows the full library.
2. Click a shape to add it, or drag it onto the canvas. Select it to edit its properties. Press **Enter** in the **Label** field to add a line. Set **Label font size (px)** in the properties panel for a shape or connector.
3. Choose **Connect** or pick a connector type from the library, then click the source and destination shapes. Select the connector to change its relationship or choose **Direct**, **Elbow**, or **Curved** routing.
4. On a selected connector, drag a hollow handle to add a bend or a solid handle to move one. Right-click a solid handle to remove an individual bend, or choose **Reset bends**.

To rotate a shape, drag the round handle above it or set **Rotation (°)** in the inspector. Hold Shift while dragging to snap to 15° increments. For several selected shapes, use the inspector’s 90° rotation buttons. Connectors stay attached and any bends between selected shapes rotate with the selection.

New diagrams use black outlines, labels, and connectors with white shape fills. Select a shape to change **Fill**, **Line**, or **Text color** where applicable. Select a connector to change **Connector color**. Color values already saved on diagram objects are retained.

**V** selects, **H** pans, and **C** connects. **Delete** removes the selection. Use **Ctrl+Z** or **⌘Z** to undo.

## Save, open, and export

- **Autosave** keeps one active draft in the current browser profile. Return to the same site address to restore it. Once the deployed editor has cached successfully, it can also reopen offline.
- **Export → Save editable JSON** downloads a file you can reopen with **Open file**. Save a copy before switching diagrams if you want to keep both.
- **Export → Download PNG** creates an image that also contains the editable diagram. Use **Open file** to reopen the original download and continue editing. Older PNG exports contain only the image.
- **Export → Download SVG** creates an image for sharing or embedding.
- In **Select** mode, drag from an empty part of the canvas to draw a box around the shapes you want. Hold Shift while dragging to add to the selection, or Shift-click shapes to select them one at a time. Ctrl+A (Cmd+A on Mac) selects the whole diagram. Use **Group** to move the shapes together and **Ungroup** to edit them individually. **Copy** and **Paste** preserve groups and include connectors whose endpoints are both selected.

Drafts stay on the device. Keep editable JSON backups before clearing browser data or moving your work to another device.

## Deploy

Publish the contents of `uml-studio/dist` to a static web host. Serve `index.html` as the landing page and keep `editor.html` and the other files alongside it. No backend, build command, or environment variables are required.

Use HTTPS for offline reopening on the deployed site. The browser must first load the site online and cache the editor. For each deployment that changes editor assets, increment the cache version in `sw.js`. Close other tabs running the old version so the updated service worker can activate.

## Source layout

| File | Responsibility |
| --- | --- |
| `index.html`, `landing.css`, `landing.js` | Landing page and interactive UML examples |
| `editor.html`, `style.css` | Editor layout and interface styling |
| `model.js` | UML catalog, templates, diagram data, and validation |
| `svg.js` | Shared SVG and label helpers |
| `shapes.js`, `connectors.js` | Diagram rendering and connector geometry |
| `app.js` | Editor interactions, Inspector, and undo/redo |
| `files.js` | Editable PNG and JSON import and export, and SVG export |
| `draft.js`, `sw.js` | Browser draft storage and offline caching |
