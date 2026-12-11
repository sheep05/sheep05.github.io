import test from 'node:test';
import assert from 'node:assert/strict';
import { publicEntry } from '../lib/public-entry.ts';
import { statSync, readFileSync, existsSync } from 'node:fs';
import { coverPhoto } from '../lib/cover-assets.ts';

test('cover images and font stay within their delivery budgets',()=>{
  const root=new URL('../public/',import.meta.url);
  assert.ok(statSync(new URL('cover/sheep-icon-small.webp',root)).size<8000);
  assert.ok(statSync(new URL('cover/WorkSans-Variable.woff2',root)).size<150000);
  for(const source of coverPhoto('').srcset.split(', ')) {
    const [path,width]=source.split(' ');
    const budget={1200:300000,2000:600000,3200:1100000,4800:1800000}[parseInt(width)];
    assert.ok(statSync(new URL(path,root)).size<budget, path);
  }
});

test('the first gallery render uses the requested route, including album context',async()=>{
  const {galleryRoute}=await import('../lib/public-entry.ts');
  for(const view of ['scenes','portraits','street','all','studio']) {
    assert.equal(galleryRoute(`?view=${view}`).view,view);
  }
  assert.deepEqual(galleryRoute('?album=japan&from=scenes&region=JP'),{
    view:'album',album:'japan',region:'JP',from:'scenes'
  });
  assert.equal(galleryRoute('?view=scenes&region=SG').region,'SG');
  assert.equal(galleryRoute('?album=cars&from=bad').from,'collection');
});

test('home and old About links open the lightweight cover', () => {
  for (const query of ['', '?view=about', '?view=unknown', '?design=c']) {
    assert.equal(publicEntry(query), 'cover', query);
  }
});
test('the old collection entrance opens the shared black menu', () => {
  assert.equal(publicEntry('?view=collection'), 'collections');
});
test('workshop, Atlas, categories, and existing album deep links remain reachable', () => {
  for (const view of ['studio', 'scenes', 'portraits', 'street', 'all']) {
    assert.equal(publicEntry(`?view=${view}`), 'gallery');
  }
  assert.equal(publicEntry('?album=japan&from=scenes&region=jp'), 'gallery');
  assert.equal(publicEntry('?album=japan&view=about'), 'gallery');
});

test('collection HTML renders its requested content immediately without a workshop or loading interstitial',async()=>{
  const {registerHooks}=await import('node:module');
  const {transpileModule,JsxEmit,ModuleKind,ScriptTarget}=await import('typescript');
  const hooks=registerHooks({
    resolve(specifier,context,next) {
      if(specifier.startsWith('@/'))specifier=new URL('../'+specifier.slice(2),import.meta.url).href;
      try{return next(specifier,context);}catch(error){
        if(specifier.startsWith('.')||specifier.startsWith('file:')) {
          for(const extension of ['.ts','.tsx']) {
            const url=new URL(specifier+extension,context.parentURL);
            if(existsSync(url))return next(url.href,context);
          }
        }
        throw error;
      }
    },
    load(url,context,next) {
      if(url.startsWith('file:')&&url.endsWith('.json'))return {format:'module',shortCircuit:true,source:'export default '+readFileSync(new URL(url),'utf8')};
      if(url.endsWith('.tsx'))return {format:'module',shortCircuit:true,source:transpileModule(readFileSync(new URL(url),'utf8'),{compilerOptions:{jsx:JsxEmit.ReactJSX,module:ModuleKind.ESNext,target:ScriptTarget.ES2022}}).outputText};
      return next(url,context);
    },
  });
  try {
    const {createElement}=await import('react');
    const {renderToString}=await import('react-dom/server');
    const {default:Portfolio}=await import('../app/components/Portfolio.tsx');
    const {galleryRoute}=await import('../lib/public-entry.ts');
    const {collection}=JSON.parse(readFileSync(new URL('../public/published/collection.json',import.meta.url),'utf8'));
    const workshop=renderToString(createElement(Portfolio,{initial:collection,initialRoute:galleryRoute('?view=studio'),coverUrl:'/'}));
    assert.ok(workshop.includes('study-room'));
    assert.ok(!workshop.includes('gallery-surface'),'Workshop must not mount the collection entrance on its monitor');
    assert.ok(!workshop.includes('monitor-standby'));
    for(const [view,title] of [['scenes','ATLAS'],['portraits','Portraits'],['street','Street']]) {
      const html=renderToString(createElement(Portfolio,{initial:collection,initialRoute:galleryRoute(`?view=${view}`),coverUrl:'/'}));
      assert.ok(html.includes(title));
      assert.ok(!html.includes('Opening the atlas'));
      assert.ok(!html.includes('programmer-entrance'));
      assert.ok(!html.includes('Opening the study'));
      if(view==='scenes') assert.ok(!html.includes('Across the atlas'));
    }
    // Overlapping Portraits albums should open as one ordered photo sequence on the chapter URL.
    const [first, second, third] = collection.photos;
    const portraitAlbum = { ...collection.albums[0], title: 'Portrait session', chapters: ['portraits'] };
    const portraitCollection = { ...collection, settings: { ...collection.settings, showSamples: false }, albums: [
      { ...portraitAlbum, id: 'portraits-a', photoIds: [second.id, first.id] },
      { ...portraitAlbum, id: 'portraits-b', photoIds: [first.id, third.id] },
      { ...portraitAlbum, id: 'street-only', chapters: ['street'], photoIds: [collection.photos[3].id] },
    ] };
    const portraits = renderToString(createElement(Portfolio, {
      initial: portraitCollection, initialRoute: galleryRoute('?view=portraits'), coverUrl: '/',
    }));
    assert.doesNotMatch(portraits, /class="collection-row"|class="collection-list"/);
    assert.equal((portraits.match(/class="photo-frame /g) || []).length, 2);
    assert.equal((portraits.match(/ photo-pair"/g) || []).length, 1);
    assert.match(portraits, /<h1>Portraits<\/h1>.*class="photo-sequence"/s);
    assert.doesNotMatch(portraits, /<figcaption>/);
    assert.deepEqual([...portraits.matchAll(/<img\b[^>]*\bsrc="([^"]+)"/g)].map(match => match[1]),
      [second.url, first.url, third.url]);
    const albumHtml = id => renderToString(createElement(Portfolio, {
      initial: portraitCollection, initialRoute: galleryRoute(`?album=${id}`), coverUrl: '/',
    }));
    assert.match(albumHtml('portraits-a'), / photo-pair"/);
    assert.match(albumHtml('street-only'), /<figcaption>/);
    const atlas=renderToString(createElement(Portfolio,{initial:collection,initialRoute:galleryRoute('?view=scenes&region=JP'),coverUrl:'/'}));
    assert.ok(!atlas.includes('atlas-selection'));
    assert.ok(!atlas.includes('Interactive Earth'));
    assert.ok(!atlas.includes('<canvas'));
    assert.ok(!atlas.includes('atlas-collections'));
    assert.ok(!atlas.includes('region-number'));
    assert.ok(!atlas.includes('Explore 1 collection'));
    assert.ok(!atlas.includes('DRAG TO EXPLORE'));
    assert.ok(!atlas.includes('Earth imagery:'));
    // A static poster renders first; the decorative video must not
    // load its source until browser playback policy allows it.
    assert.match(atlas, /<video[^>]*poster="\/atlas\/crystal-poster.webp"[^>]*preload="none"/);
    assert.ok(!atlas.includes('src="/atlas/crystal-loop.mp4"'));
    assert.ok(!atlas.includes('atlas-region-list'));
    const { mixedAtlasPhotos } = await import('../lib/atlas-photos.ts');
    for (const photo of mixedAtlasPhotos(collection.albums, collection.photos)) assert.ok(atlas.includes(photo.url));
    assert.match(atlas, /aria-label="Atlas photographs"/);
    assert.ok(statSync(new URL('../public/atlas/crystal-loop.mp4',import.meta.url)).size <= 1639239);
    assert.ok(statSync(new URL('../public/atlas/crystal-poster.webp',import.meta.url)).size < 50000);
    // The static build passes local WebP candidates into shared gallery components.
    const withRenditions = {...collection, photos:collection.photos.map(photo=>({
      ...photo, renditions:[480, 1200].map(width=>({width,url:`/published/renditions/${photo.id}-${width}.webp`})),
    }))};
    const album = collection.albums.find(a=>a.photoIds.length);
    for (const query of ['?view=scenes', '?view=street', '?view=all', `?album=${album.id}`]) {
      const rendered=renderToString(createElement(Portfolio,{
        initial:withRenditions,initialRoute:galleryRoute(query),assetBase:'/portfolio/',
      }));
      assert.match(rendered, /srcSet="\/portfolio\/published\/renditions\/[^"]+480w,[^"]+1200w"/i, query);
      assert.ok(!rendered.includes('/published/media/'), query);
    }
    const country=renderToString(createElement(Portfolio,{initial:collection,initialRoute:galleryRoute('?view=all&region=JP'),coverUrl:'/'}));
    assert.ok(country.includes('aria-label="Back to Atlas region selection"'));
    assert.ok(country.includes('Love scences in Japan'));
    assert.ok(!country.includes('Modern, clear and pleasant'));
    const {regions,atRegion}=await import('../lib/catalog.ts');
    for(const region of regions){
      const html=renderToString(createElement(Portfolio,{initial:collection,initialRoute:galleryRoute(`?view=all&region=${region.id}`),coverUrl:'/'}));
      const ids=[...new Set(collection.albums.filter(a=>atRegion(a,region.id)).flatMap(a=>a.photoIds))];
      assert.ok(!html.includes('collection-row'),region.id);
      assert.equal((html.match(/aria-label="View [^"]* full screen"/g)||[]).length,ids.length,region.id);
      assert.ok(html.includes(`href="/?view=scenes&amp;region=${region.id}"`),region.id);
      assert.ok(html.includes('aria-label="Back to Atlas region selection"'),region.id);
      assert.ok(!html.includes('back-link'),region.id);
      assert.ok(!html.includes('FRAMES'),region.id);
    }
    // Multiple albums in a country are combined without repeating shared photographs.
    const japan=collection.albums.find(a=>atRegion(a,'JP'));
    const multi={...collection,albums:[...collection.albums,{...japan,id:'extra-japan'}]};
    const combined=renderToString(createElement(Portfolio,{initial:multi,initialRoute:galleryRoute('?view=all&region=JP'),coverUrl:'/'}));
    assert.equal((combined.match(/aria-label="View [^"]* full screen"/g)||[]).length,japan.photoIds.length);
  } finally {hooks.deregister();}
});
