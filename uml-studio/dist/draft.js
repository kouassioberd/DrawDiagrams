"use strict";
const DiagramDraft = (() => {
    'use strict';
    const key = 'notation-studio-uml-v1';
    function create(status) {
        let lastSaved;
        function show(message) {
            if (status.textContent !== message)
                status.textContent = message;
        }
        function restore() {
            try {
                const stored = localStorage.getItem(key);
                if (stored === null)
                    return null;
                const draft = DiagramModel.validate(JSON.parse(stored));
                lastSaved = stored;
                show('Saved on this device');
                return draft;
            }
            catch {
                show('Could not restore local draft');
                return null;
            }
        }
        function save(diagram) {
            try {
                const snapshot = JSON.stringify(diagram);
                if (snapshot !== lastSaved) {
                    localStorage.setItem(key, snapshot);
                    lastSaved = snapshot;
                }
                show('Saved on this device');
            }
            catch {
                show('Autosave unavailable. Save an editable JSON copy.');
            }
        }
        return { restore, save };
    }
    function enableOffline() {
        if (!['http:', 'https:'].includes(location.protocol) || !('serviceWorker' in navigator))
            return;
        navigator.serviceWorker.register('./sw.js').catch(error => {
            console.warn('Could not cache the editor for offline use.', error);
        });
    }
    return { create, enableOffline };
})();
