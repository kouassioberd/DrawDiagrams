"use strict";
const DiagramModel = (() => {
    'use strict';
    const labels = {
        class: 'Class', interface: 'Interface', object: 'Object', package: 'Package', component: 'Component',
        artifact: 'Artifact', deployment: 'Node', port: 'Port', part: 'Part', profile: 'Profile', stereotype: 'Stereotype',
        actor: 'Actor', usecase: 'Use case', action: 'Action', decision: 'Decision / merge', initial: 'Initial node',
        final: 'Activity final', fork: 'Fork / join', state: 'State', history: 'Shallow history', lane: 'Swimlane',
        lifeline: 'Lifeline', activation: 'Execution specification', frame: 'Interaction frame', occurrence: 'Destruction occurrence',
        timing: 'State timeline', box: 'Rectangle', ellipse: 'Ellipse', database: 'Database', note: 'Comment', text: 'Text',
        enumeration: 'Enumeration', datatype: 'Data type', primitive: 'Primitive type', signal: 'Signal',
        associationClass: 'Association class', associationNode: 'N-ary association', collaboration: 'Collaboration',
        collaborationUse: 'Collaboration use', provided: 'Provided interface', required: 'Required interface',
        device: 'Device', environment: 'Execution environment', specification: 'Deployment specification',
        subject: 'Use case subject', extensionPoint: 'Extension points', activity: 'Activity', objectNode: 'Object node',
        pin: 'Pin', parameter: 'Activity parameter node', buffer: 'Central buffer node', dataStore: 'Data store node',
        sendSignal: 'Send signal action', acceptEvent: 'Accept event action', acceptTime: 'Accept time event action',
        flowFinal: 'Flow final', interruptible: 'Interruptible activity region', expansion: 'Expansion region',
        expansionNode: 'Expansion node', structured: 'Structured activity node', exception: 'Exception handler',
        finalState: 'Final state', compositeState: 'Composite state', submachine: 'Submachine state',
        deepHistory: 'Deep history', choice: 'Choice', junction: 'Junction', entry: 'Entry point',
        exit: 'Exit point', terminate: 'Terminate', connectionPoint: 'Connection point reference',
        fragment: 'Combined fragment', operand: 'Interaction operand', interactionUse: 'Interaction use',
        gate: 'Gate', invariant: 'State invariant', continuation: 'Continuation', duration: 'Duration constraint',
        timeObservation: 'Time observation', durationObservation: 'Duration observation', timeConstraint: 'Time constraint',
        stateRegion: 'State region', expansionInput: 'Input expansion node', expansionOutput: 'Output expansion node',
        activityPartition: 'Activity partition', connectorEnd: 'Connector end', interaction: 'Interaction',
        reception: 'Reception', artifactInstance: 'Artifact instance', nodeInstance: 'Node instance',
        valueTimeline: 'Value timeline', timingRuler: 'Time axis', constraint: 'Constraint', modelPackage: 'Model'
    };
    // Shared notation remains available in each diagram that uses it.
    const diagramShapes = {
        Class: 'class interface enumeration datatype primitive signal reception associationClass associationNode',
        Object: 'object associationNode',
        Package: 'package modelPackage profile',
        Component: 'component interface provided required port part artifact database',
        'Composite structure': 'class part port provided required collaboration collaborationUse connectorEnd',
        Deployment: 'deployment device environment artifact artifactInstance nodeInstance specification component database',
        Profile: 'profile package stereotype class enumeration datatype',
        'Use case': 'actor usecase subject extensionPoint',
        Activity: 'activity action initial final flowFinal decision fork lane activityPartition objectNode pin parameter buffer dataStore sendSignal acceptEvent acceptTime interruptible expansion expansionNode expansionInput expansionOutput structured exception',
        'State machine': 'state compositeState stateRegion submachine initial finalState history deepHistory choice junction entry exit terminate connectionPoint fork',
        Sequence: 'interaction lifeline activation frame fragment operand interactionUse gate invariant occurrence continuation duration timeObservation durationObservation timeConstraint',
        Communication: 'lifeline object actor frame gate',
        'Interaction overview': 'frame interactionUse fragment initial final decision fork',
        Timing: 'timing valueTimeline timingRuler lifeline invariant duration timeObservation durationObservation timeConstraint',
        General: 'box ellipse database note text constraint'
    };
    const catalog = Object.fromEntries(Object.entries(diagramShapes).map(([name, types]) => [name, Object.fromEntries(types.split(' ').map(type => [type, labels[type]]))]));
    const shapeBases = {
        enumeration: 'object', datatype: 'class', primitive: 'class', signal: 'object', associationClass: 'class',
        associationNode: 'decision', collaboration: 'usecase', collaborationUse: 'usecase',
        device: 'deployment', environment: 'deployment', specification: 'artifact', subject: 'box', extensionPoint: 'text',
        activity: 'frame', objectNode: 'box', pin: 'port', parameter: 'part', buffer: 'box', dataStore: 'box',
        interruptible: 'box', expansion: 'box', structured: 'action', exception: 'note',
        finalState: 'final', submachine: 'state', choice: 'decision', junction: 'initial', entry: 'ellipse',
        exit: 'ellipse', terminate: 'occurrence', connectionPoint: 'ellipse',
        fragment: 'frame', interactionUse: 'frame', gate: 'port', invariant: 'state', continuation: 'state',
        duration: 'text', timeObservation: 'text', durationObservation: 'text', timeConstraint: 'text',
        modelPackage: 'package', stateRegion: 'operand', expansionInput: 'expansionNode', expansionOutput: 'expansionNode',
        activityPartition: 'lane', connectorEnd: 'port', interaction: 'frame', reception: 'text', artifactInstance: 'object', nodeInstance: 'object'
    };
    const shapeStamps = {
        enumeration: '«enumeration»', datatype: '«dataType»', primitive: '«primitive»', signal: '«signal»',
        device: '«device»', environment: '«executionEnvironment»', specification: '«deployment spec»',
        buffer: '«centralBuffer»', dataStore: '«datastore»', structured: '«structured»', modelPackage: '«model»', artifactInstance: '«artifact»', nodeInstance: '«node»'
    };
    const relationships = {
        association: ['Association', 'solid', ''], directed: ['Directed association', 'solid', 'open'],
        dependency: ['Dependency', 'dash', 'open'], generalization: ['Generalization', 'solid', 'triangle'],
        realization: ['Realization', 'dash', 'triangle'], aggregation: ['Aggregation', 'solid', '', 'diamond'],
        composition: ['Composition', 'solid', '', 'filledDiamond'], message: ['Message', 'solid', 'filled'],
        reply: ['Reply message', 'dash', 'open'],
        include: ['Include', 'dash', 'open'], extend: ['Extend', 'dash', 'open'],
        import: ['Package import', 'dash', 'open'], access: ['Package access', 'dash', 'open'],
        merge: ['Package merge', 'dash', 'open'], apply: ['Profile application', 'dash', 'open'],
        extension: ['Stereotype extension', 'solid', 'filledTriangle'], use: ['Usage', 'dash', 'open'],
        manifest: ['Manifestation', 'dash', 'open'], deploy: ['Deployment', 'dash', 'open'],
        information: ['Information flow', 'dash', 'open'], assembly: ['Assembly connector', 'solid', ''],
        delegation: ['Delegation connector', 'solid', 'open'], control: ['Control flow', 'solid', 'open'],
        objectFlow: ['Object flow', 'solid', 'open'], transition: ['Transition', 'solid', 'open'],
        asynchronous: ['Asynchronous message', 'solid', 'open'], create: ['Create message', 'dash', 'open'],
        destroy: ['Delete message', 'solid', 'filled'], constraintLink: ['Comment / constraint link', 'dash', '']
    };
    const relationshipLabels = {
        include: '«include»', extend: '«extend»', import: '«import»', access: '«access»', merge: '«merge»',
        apply: '«apply»', use: '«use»', manifest: '«manifest»', deploy: '«deploy»', information: '«flow»', create: '«create»'
    };
    const diagramRelationships = {
        Class: 'association directed aggregation composition generalization realization dependency use information',
        Object: 'association directed dependency',
        Package: 'import access merge dependency apply',
        Component: 'realization use assembly delegation dependency',
        'Composite structure': 'assembly delegation association realization',
        Deployment: 'association directed dependency deploy manifest information',
        Profile: 'extension generalization apply import dependency',
        'Use case': 'association include extend generalization',
        Activity: 'control objectFlow',
        'State machine': 'transition',
        Sequence: 'message asynchronous reply create destroy',
        Communication: 'association message asynchronous reply create destroy',
        'Interaction overview': 'control',
        Timing: 'message asynchronous reply',
        General: 'association directed dependency information constraintLink'
    };
    const connectorRoutes = { direct: 'Direct', elbow: 'Elbow', curve: 'Curved' };
    const templates = {
        'Class': ['Account model', [['class', 'Customer', 70, 90, '+ id: UUID\n+ name: String', '+ placeOrder()'], ['class', 'Order', 390, 90, '+ number: String\n+ total: Money', '+ submit()'], ['interface', 'Payment', 390, 330, '', '+ charge(amount: Money)']], [[0, 1, 'association', 'places'], [1, 2, 'realization', '']]],
        'Object': ['Order snapshot', [['object', 'cart : Order', 70, 90, 'number = 1042'], ['object', 'owner : Customer', 380, 90, 'name = Ava']], [[0, 1, 'association', 'owner']]],
        'Package': ['Application packages', [['package', 'Application', 65, 90], ['package', 'Domain', 365, 90]], [[0, 1, 'dependency', 'uses']]],
        'Component': ['Service components', [['component', 'Web client', 65, 90], ['component', 'Order API', 365, 90]], [[0, 1, 'dependency', 'HTTPS']]],
        'Composite structure': ['Order service internals', [['box', 'Order service', 45, 55, '', '', 590, 265], ['part', 'api : API', 85, 145], ['part', 'store : Store', 385, 145]], [[1, 2, 'association', 'persists']]],
        'Deployment': ['Production deployment', [['deployment', 'Application host', 65, 90], ['deployment', 'Database host', 365, 90]], [[0, 1, 'directed', 'TCP']]],
        'Profile': ['Service profile', [['profile', 'Service profile', 65, 90], ['stereotype', 'Service', 365, 90]], [[0, 1, 'dependency', 'defines']]],
        'Use case': ['Checkout use cases', [['actor', 'Shopper', 70, 120], ['usecase', 'Place order', 340, 100], ['usecase', 'Pay for order', 340, 275]], [[0, 1, 'association', ''], [1, 2, 'dependency', '«include»']]],
        'Activity': ['Order activity', [['initial', '', 105, 60], ['action', 'Receive order', 45, 145], ['decision', 'In stock?', 345, 135], ['final', '', 580, 165]], [[0, 1, 'directed', ''], [1, 2, 'directed', ''], [2, 3, 'directed', '[yes]']]],
        'State machine': ['Order lifecycle', [['initial', '', 58, 134], ['state', 'Pending', 165, 105], ['state', 'Confirmed', 438, 105]], [[0, 1, 'directed', ''], [1, 2, 'directed', 'payment received']]],
        'Sequence': ['Payment sequence', [['lifeline', 'Checkout', 65, 65], ['lifeline', 'Payment API', 385, 65]], [[0, 1, 'message', 'authorize()', 0.38, 0.38], [1, 0, 'reply', 'approved', 0.66, 0.66]]],
        'Communication': ['Payment communication', [['object', 'checkout : Checkout', 55, 95], ['object', 'gateway : Gateway', 380, 95]], [[0, 1, 'message', '1: authorize()']]],
        'Interaction overview': ['Checkout overview', [['initial', '', 65, 145], ['frame', 'ref: Checkout', 190, 85], ['final', '', 540, 145]], [[0, 1, 'directed', ''], [1, 2, 'directed', '']]],
        'Timing': ['Payment timing', [['timing', 'Payment state', 85, 95, 'Idle\nPending\nApproved']], []]
    };
    const sizes = { class: [208, 146], interface: [208, 126], object: [210, 100], actor: [88, 104], usecase: [154, 75], decision: [117, 100], initial: [27, 27], final: [32, 32], fork: [128, 15], lifeline: [155, 325], activation: [16, 108], frame: [225, 159], lane: [240, 325], occurrence: [20, 20], timing: [425, 135], port: [22, 22], text: [157, 52] };
    Object.assign(sizes, {
        database: [170, 100],
        provided: [34, 34], required: [34, 34], flowFinal: [32, 32], associationNode: [28, 28], choice: [32, 32],
        history: [36, 36], deepHistory: [36, 36], junction: [24, 24], entry: [26, 26], exit: [26, 26],
        terminate: [26, 26], connectionPoint: [26, 26], expansionNode: [56, 16], pin: [18, 18], gate: [18, 18],
        operand: [215, 72], stateRegion: [215, 72], timingRuler: [380, 40], valueTimeline: [425, 135], subject: [340, 250], compositeState: [260, 180]
    });
    const id = () => crypto.randomUUID?.() ?? Math.random().toString(36).slice(2);
    const palette = { fill: '#ffffff', stroke: '#000000', textColor: '#000000' };
    const labelFontRange = { min: 8, max: 72 };
    const validLabelFont = (item) => item.labelFontSize === undefined ||
        (Number.isInteger(item.labelFontSize) && item.labelFontSize >= labelFontRange.min && item.labelFontSize <= labelFontRange.max);
    const isColor = (value) => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
    function makeNode(type, x, y, label = labels[type], body = '', methods = '', w, h) {
        const [width, height] = sizes[type] || sizes[shapeBases[type]] || [170, 85];
        return { id: id(), type, x, y, w: w ?? width, h: h ?? height, label, body, methods, ...palette };
    }
    function makeEdge(from, to, type = 'directed', label = '', start = null, end = null) {
        return { id: id(), from, to, type, label, start, end };
    }
    function example(name) {
        const [title, specs, links] = templates[name];
        const nodes = specs.map(([type, label, x, y, ...details]) => makeNode(type, x, y, label, ...details));
        return { title, nodes, edges: links.map(([a, b, ...rest]) => makeEdge(nodes[a].id, nodes[b].id, ...rest)) };
    }
    function validate(input) {
        const data = input;
        if (typeof data?.title !== 'string' || !Array.isArray(data.nodes) || !Array.isArray(data.edges))
            throw Error('Invalid diagram file');
        const ids = new Set();
        for (const n of data.nodes) {
            if (!n || !Object.hasOwn(labels, n.type) || typeof n.id !== 'string' || ids.has(n.id) ||
                ![n.x, n.y, n.w, n.h].every(v => Number.isFinite(v) && Math.abs(v) <= 100000) || n.w < 10 || n.h < 10 ||
                ![n.label, n.body, n.methods].every(v => typeof v === 'string') || !validLabelFont(n) || (n.rotation !== undefined && (!Number.isFinite(n.rotation) || Math.abs(n.rotation) > 360)) ||
                ![n.fill, n.stroke].every(isColor) || (n.textColor !== undefined && !isColor(n.textColor)))
                throw Error('Invalid shape in diagram');
            ids.add(n.id);
        }
        const nodeIds = new Set(ids);
        for (const edge of data.edges) {
            if (!edge || typeof edge.id !== 'string' || ids.has(edge.id) || !nodeIds.has(edge.from) || !nodeIds.has(edge.to) ||
                !Object.hasOwn(relationships, edge.type) || typeof edge.label !== 'string' || !validLabelFont(edge) ||
                (edge.color !== undefined && !isColor(edge.color)) ||
                (edge.route !== undefined && !Object.hasOwn(connectorRoutes, edge.route)) ||
                (edge.bends !== undefined && (!Array.isArray(edge.bends) || !edge.bends.every(p => p && Number.isFinite(p.x) && Number.isFinite(p.y)))) ||
                ![edge.fromAnchor, edge.toAnchor].every(p => p === undefined || p && [p.x, p.y].every(v => Number.isFinite(v) && v >= 0 && v <= 1)) ||
                ![edge.start, edge.end].every(v => v == null || (Number.isFinite(v) && v >= 0 && v <= 1)))
                throw Error('Invalid connector in diagram');
            ids.add(edge.id);
        }
        if (data.groups !== undefined) {
            if (!Array.isArray(data.groups))
                throw Error('Invalid diagram groups');
            const grouped = new Set();
            for (const group of data.groups) {
                if (!Array.isArray(group) || group.length < 2)
                    throw Error('Invalid diagram group');
                for (const member of group) {
                    if (!nodeIds.has(member) || grouped.has(member))
                        throw Error('Invalid group member');
                    grouped.add(member);
                }
            }
        }
        return data;
    }
    return { catalog, labels, shapeBases, shapeStamps, diagramRelationships, relationshipLabels, relationships, connectorRoutes, templates, palette, labelFontRange, id, makeNode, makeEdge, example, validate };
})();
