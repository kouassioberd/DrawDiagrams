/// <reference lib="webworker" />
'use strict';
// Change the version when deploying updated editor files.
const worker = globalThis;
const scope = worker.registration.scope;
const cachePrefix = 'notation-studio-shell:' + scope + ':';
const cacheName = cachePrefix + '7';
const editorFiles = [
    'index.html', 'landing.css', 'landing.js', 'editor.html', 'style.css', 'model.js', 'svg.js', 'shapes.js',
    'connectors.js', 'files.js', 'draft.js', 'app.js'
];
const shell = new Set(editorFiles.map(file => new URL(file, scope).href));
const indexUrl = new URL('index.html', scope).href;
worker.addEventListener('install', event => {
    event.waitUntil(caches.open(cacheName).then(cache => cache.addAll([...shell].map(url => new Request(url, { cache: 'reload' })))));
});
worker.addEventListener('activate', event => {
    event.waitUntil((async () => {
        const names = await caches.keys();
        await Promise.all(names.filter(name => name.startsWith(cachePrefix) && name !== cacheName)
            .map(name => caches.delete(name)));
        await worker.clients.claim();
    })());
});
worker.addEventListener('fetch', event => {
    const { request } = event;
    if (request.method !== 'GET')
        return;
    const url = new URL(request.url);
    url.search = '';
    const cacheUrl = url.href === scope ? indexUrl : url.href;
    if (!shell.has(cacheUrl))
        return;
    event.respondWith((async () => {
        const cache = await caches.open(cacheName);
        return await cache.match(cacheUrl) ?? fetch(request);
    })());
});
