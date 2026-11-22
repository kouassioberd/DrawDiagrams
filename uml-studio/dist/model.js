const DiagramModel = (() => {
  'use strict';

  const catalog = {
    Structure: {class:'Class', interface:'Interface', object:'Object', package:'Package', component:'Component', artifact:'Artifact', deployment:'Node', port:'Port', part:'Part', profile:'Profile', stereotype:'Stereotype'},
    Behavior: {actor:'Actor', usecase:'Use case', action:'Action', decision:'Decision', initial:'Initial', final:'Final', fork:'Fork / join', state:'State', history:'History', lane:'Swimlane'},
    Interaction: {lifeline:'Lifeline', activation:'Activation', frame:'Interaction frame', occurrence:'Occurrence', timing:'Timing trace'},
    General: {box:'Rectangle', ellipse:'Ellipse', note:'Note', text:'Text'}
  };
  const labels = Object.assign({}, ...Object.values(catalog));
  const relationships = {
    association:['Association','solid',''], directed:['Directed association','solid','open'],
    dependency:['Dependency','dash','open'], generalization:['Generalization','solid','triangle'],
    realization:['Realization','dash','triangle'], aggregation:['Aggregation','solid','', 'diamond'],
    composition:['Composition','solid','', 'filledDiamond'], message:['Message','solid','filled'],
    reply:['Reply message','dash','open']
  };
  const connectorRoutes = {direct:'Direct',elbow:'Elbow',curve:'Curved'};
  const templates = {
    'Class':['Account model',[['class','Customer',70,90,'+ id: UUID\n+ name: String','+ placeOrder()'],['class','Order',390,90,'+ number: String\n+ total: Money','+ submit()'],['interface','Payment',390,330,'','+ charge(amount: Money)']],[ [0,1,'association','places'],[1,2,'realization',''] ]],
    'Object':['Order snapshot',[['object','cart : Order',70,90,'number = 1042'],['object','owner : Customer',380,90,'name = Ava'] ],[[0,1,'association','owner']]],
    'Package':['Application packages',[['package','Application',65,90],['package','Domain',365,90]],[[0,1,'dependency','uses']]],
    'Component':['Service components',[['component','Web client',65,90],['component','Order API',365,90]],[[0,1,'dependency','HTTPS']]],
    'Composite structure':['Order service internals',[['box','Order service',45,55,'','',590,265],['part','api : API',85,145],['part','store : Store',385,145]],[[1,2,'association','persists']]],
    'Deployment':['Production deployment',[['deployment','Application host',65,90],['deployment','Database host',365,90]],[[0,1,'directed','TCP']]],
    'Profile':['Service profile',[['profile','Service profile',65,90],['stereotype','Service',365,90]],[[0,1,'dependency','defines']]],
    'Use case':['Checkout use cases',[['actor','Shopper',70,120],['usecase','Place order',340,100],['usecase','Pay for order',340,275]],[[0,1,'association',''],[1,2,'dependency','«include»']]],
    'Activity':['Order activity',[['initial','',105,60],['action','Receive order',45,145],['decision','In stock?',345,135],['final','',580,165]],[[0,1,'directed',''],[1,2,'directed',''],[2,3,'directed','[yes]']]],
    'State machine':['Order lifecycle',[['initial','',58,134],['state','Pending',165,105],['state','Confirmed',438,105]],[[0,1,'directed',''],[1,2,'directed','payment received']]],
    'Sequence':['Payment sequence',[['lifeline','Checkout',65,65],['lifeline','Payment API',385,65]],[[0,1,'message','authorize()',0.38,0.38],[1,0,'reply','approved',0.66,0.66]]],
    'Communication':['Payment communication',[['object','checkout : Checkout',55,95],['object','gateway : Gateway',380,95]],[[0,1,'message','1: authorize()']]],
    'Interaction overview':['Checkout overview',[['initial','',65,145],['frame','ref: Checkout',190,85],['final','',540,145]],[[0,1,'directed',''],[1,2,'directed','']]],
    'Timing':['Payment timing',[['timing','Payment state',85,95,'Idle\nPending\nApproved']],[]]
  };
  const sizes = {class:[208,146],interface:[208,126],object:[210,100],actor:[88,104],usecase:[154,75],decision:[117,100],initial:[27,27],final:[32,32],fork:[128,15],lifeline:[155,325],activation:[16,108],frame:[225,159],lane:[240,325],occurrence:[20,20],timing:[425,135],port:[22,22],text:[157,52]};
  const id = () => crypto.randomUUID?.() ?? Math.random().toString(36).slice(2);
  const palette = {fill:'#ffffff',stroke:'#000000',textColor:'#000000'};
  const isColor = value => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
  function makeNode(type,x,y,label=labels[type],body='',methods='',w,h) {
    const [width,height] = sizes[type] || [170,85];
    return {id:id(),type,x,y,w:w??width,h:h??height,label,body,methods,...palette};
  }
  function makeEdge(from,to,type='directed',label='',start=null,end=null) {
    return {id:id(),from,to,type,label,start,end};
  }
  function example(name) {
    const [title,specs,links] = templates[name];
    const nodes = specs.map(([type,label,x,y,...details]) => makeNode(type,x,y,label,...details));
    return {title,nodes,edges:links.map(([a,b,...rest])=>makeEdge(nodes[a].id,nodes[b].id,...rest))};
  }
  function validate(data) {
    if (typeof data?.title !== 'string' || !Array.isArray(data.nodes) || !Array.isArray(data.edges)) throw Error('Invalid diagram file');
    const ids = new Set();
    for (const n of data.nodes) {
      if (!n || !Object.hasOwn(labels,n.type) || typeof n.id !== 'string' || ids.has(n.id) ||
        ![n.x,n.y,n.w,n.h].every(v=>Number.isFinite(v)&&Math.abs(v)<=100000) || n.w<10 || n.h<10 ||
        ![n.label,n.body,n.methods].every(v=>typeof v==='string') ||
        ![n.fill,n.stroke].every(isColor) || (n.textColor!==undefined && !isColor(n.textColor))) throw Error('Invalid shape in diagram');
      ids.add(n.id);
    }
    const nodeIds = new Set(ids);
    for (const edge of data.edges) {
      if (!edge || typeof edge.id !== 'string' || ids.has(edge.id) || !nodeIds.has(edge.from) || !nodeIds.has(edge.to) ||
        !Object.hasOwn(relationships,edge.type) || typeof edge.label !== 'string' ||
        (edge.color!==undefined && !isColor(edge.color)) ||
        (edge.route!==undefined && !Object.hasOwn(connectorRoutes,edge.route)) ||
        (edge.bends!==undefined && (!Array.isArray(edge.bends)||!edge.bends.every(p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)))) ||
        ![edge.start,edge.end].every(v=>v==null || (Number.isFinite(v)&&v>=0&&v<=1))) throw Error('Invalid connector in diagram');
      ids.add(edge.id);
    }
    if (data.groups !== undefined) {
      if (!Array.isArray(data.groups)) throw Error('Invalid diagram groups');
      const grouped = new Set();
      for (const group of data.groups) {
        if (!Array.isArray(group) || group.length < 2) throw Error('Invalid diagram group');
        for (const member of group) {
          if (!nodeIds.has(member) || grouped.has(member)) throw Error('Invalid group member');
          grouped.add(member);
        }
      }
    }
    return data;
  }

  return { catalog, labels, relationships, connectorRoutes, templates, palette, id, makeNode, makeEdge, example, validate };
})();
