const fs=require('fs'),vm=require('vm'),assert=require('assert');
const memory=new Map(), requests=[], callbacks={}, noty=[], ajax=[];
const window={appready:false,location:{protocol:'https:',host:'lampa.example',pathname:'/',href:'https://lampa.example/'},localStorage:{getItem:k=>memory.get(k)||null,setItem:(k,v)=>memory.set(k,v)}};
const Lampa={Storage:{get:(k,d)=>d,field:()=> 'tmdb',set:()=>{}},Listener:{follow(){}},Maker:{module(){return{only(){return {}}}}},Account:{Permit:{child:false}},Activity:{active:()=>({component:'main'})},Controller:{enabled:()=>({name:'content'}),toggle(){}},Select:{show:o=>{callbacks.menu=o}},Noty:{show:t=>noty.push(t)}};
let s=fs.readFileSync(require('path').join(__dirname,'../src/kinopult.js'),'utf8');
s=s.replace(/\}\)\(\);\s*$/, 'window.test={kinoPairStart,kinoPairCancel,kinoPairModal,kinoResumeStartMs,kinoPlayResumeMs,kinoFileStamp,kinoManualProgress,kinoStartAt,kinoAskPlay,kinoWarm,cancelWarm,postTimed,seedTimeline,kinoLocalRead,kinoLocalMerge,kinoLocalSnapshot,kinoLocalHistory,kinoLocalOverlay,kinoRecordPosition,kinoImportResume,kinoImportFiles,kinoLocalFileFor,addKinoStyle,addKinoCard,kinoCompletionId,kinoCompletionMarks,kinoSaveComplete,kinoResumeStamp,kinoIsComplete,kinoShelfCards,kinoBufferCard,kinoFinishPlayback,sendResume,kinoShelfMark,tracked,pending,resumeBusy,sealedPlayback,quickChoice,cardLink,kinoBufferPosterSources,nameSelf,kinoCinemaRows,kinoPauseEligible,kinoPauseInit,kinoDecorateExtensions,kinoLocalExtensionUrl,kinoNormalizeServer,server,token,kinoTokenChanged,kinoServerChanged,rawApi:api,init,kinoCleanEpisodeTitle,kinoPauseTimerInit,kinoCurrentPause,kinoBaseSnapshot,kinoCinemaQueue,kinoCinemaLoad,kinoInvalidateLibrary,setBinding:function(v,d){kinoPauseMediaBinding={video:v,hash:d.torrent_hash,file:Number(d.seedpipe_file_index)}},addKinoCinemaRows,KinoHistoryPage,addKinoHistoryMenu,setShelf:function(){kinoShelfAdded=true}};api=function(method,path,body,ok,fail){requests.push({method,path,body,ok,fail})};})();');
const context={window,document:{currentScript:null},Lampa,requests,console,Date,URL,$:{ajax:o=>{ajax.push(o);return{}}},setTimeout,clearTimeout,setInterval,clearInterval};vm.runInNewContext(s,context);
const t=window.test, h='a'.repeat(40), h2='b'.repeat(40), h3='c'.repeat(40), now=Date.now(), time=Math.floor(now/1000)-20;
const link={source:'tmdb',media:'movie',id:'123'};
const entry=(hash,stamp,ms=88000)=>({info_hash:hash,file_index:0,path:['movie.mkv'],resume_position_ms:ms,duration_ms:100000,percent:Math.floor(ms/1000),resume_at:stamp});
const torrent=(hash,id)=>({info_hash:hash,persisted:true,title:'Film '+id,description_url:'https://www.themoviedb.org/movie/'+id});
let passed=0;
function test(name,fn){fn();passed++;console.log('PASS',name)}
test('movie aliases share verified catalog identity',()=>assert.equal(t.kinoCompletionId(link,h,0),t.kinoCompletionId({source:'cub',media:'movie',id:'123'},h2,0)));
test('unrelated and episode identities stay separate',()=>{assert.notEqual(t.kinoCompletionId(null,h,0),t.kinoCompletionId(null,h,1));assert.notEqual(t.kinoCompletionId(link,h,0),t.kinoCompletionId({source:'tmdb',media:'movie',id:'124'},h2,0))});
test('88% not silently finished, 95% is finished',()=>{assert(!t.kinoIsComplete(entry(h,time),link,{}));assert(t.kinoIsComplete(entry(h,time,95000),link,{}))});
test('completion hides both old versions, allows fresh rewatch',()=>{t.kinoSaveComplete(t.kinoCompletionId(link,h,0),now);let marks=t.kinoCompletionMarks();assert(t.kinoIsComplete(entry(h2,time),link,marks));assert(!t.kinoIsComplete(entry(h2,Math.floor(now/1000)+10),link,marks));assert(!t.kinoIsComplete(entry(h3,time),{...link,id:'124'},marks))});
test('shelf preserves unrelated and newer actual resume',()=>{let cards=t.kinoShelfCards([entry(h,time),entry(h2,Math.floor(now/1000)+10,12000),entry(h3,time,17000)],[torrent(h,'123'),torrent(h2,'123'),torrent(h3,'124')]);assert.equal(cards.length,2);assert(cards[0].params.emit.onlyEnter);assert(cards[0].params.emit.onlyLong)});
test('manual back sends no API call',()=>{t.kinoShelfMark(entry(h3,time),{...link,id:'124'},null);callbacks.menu.onSelect({action:'back'});assert.equal(requests.length,0)});
test('manual watched only hits exact file, saves after ACK',()=>{let e=entry(h3,time);t.kinoShelfMark(e,{...link,id:'124'},null);callbacks.menu.onSelect({action:'finish'});assert.equal(requests.length,1);assert.equal(requests[0].method,'PUT');assert(requests[0].path.endsWith('/'+h3+'/files/0/watched'));assert(!e.kinopult_finished);requests.shift().ok();assert(e.kinopult_finished)});
test('not-ended and mismatched file do not complete',()=>{t.tracked['t']={hash:h,file:5,completionKey:t.kinoCompletionId(null,h,5)};assert(!t.kinoFinishPlayback({timeline:{hash:'t'},torrent_hash:h,seedpipe_file_index:5},{ended:false,duration:100,currentTime:99}));assert(!t.kinoFinishPlayback({timeline:{hash:'t'},torrent_hash:h,seedpipe_file_index:8},{ended:true,duration:100,currentTime:100}));assert(!requests.length)});
test('real ending serializes behind in-flight save, final mark is exact duration',()=>{let target=t.tracked.t;t.pending.t={time:70,duration:100,target};t.sendResume('t');assert.equal(requests.length,1);assert(t.kinoFinishPlayback({timeline:{hash:'t'},torrent_hash:h,seedpipe_file_index:5},{ended:true,duration:100,currentTime:100}));assert.equal(requests.length,1);requests.shift().ok();assert.equal(requests.length,1);assert.equal(requests[0].body.position_ms,100000);assert.equal(requests[0].body.duration_ms,100000);requests.shift().ok();assert(t.kinoCompletionMarks()[target.completionKey]);assert(!t.kinoFinishPlayback({timeline:{hash:'t'},torrent_hash:h,seedpipe_file_index:5},{ended:true,duration:100,currentTime:100}))});
test('loading never promotes portrait to panorama',()=>{let a=t.kinoBufferCard({title:'Cinema',img:'poster.jpg'}),b=t.kinoBufferCard({backdrop_path:'/wide.jpg',img:'poster.jpg'});assert.equal(a.backdrop_path,'');assert(!('img' in a));assert.equal(b.backdrop_path,'/wide.jpg')});
test('poster fallback and metadata still available',()=>{Lampa.Api={img:(p,size)=>'https://mirror.example/'+size+p};assert.equal(t.kinoBufferPosterSources({poster_path:'/poster.jpg',img:'https://seed.example/poster.jpg'}).length,2);let x={url:'https://andrei-s96s.github.io/kinopult/v0.1.0-beta.1/kinopult.js',status:1};let n=0;Lampa.Plugins={get:()=>[x],save:()=>n++};assert.equal(t.nameSelf(),1);assert(x.name.includes('КиноПульт'));assert(x.descr.includes(require('../package.json').version));assert.equal(n,1)});
const series=(hash,id)=>({info_hash:hash,persisted:true,title:'Series '+id,category:'series',description_url:'https://www.themoviedb.org/tv/'+id});
const ep=(index,n,watched=false,active=false)=>({index,path:['Season_06',('0'+n).slice(-2)+'. Episode.mkv'],watched,resume_finished:false,resume_in_progress:active,resume_position_ms:active?2500:0,duration_ms:25000,resume_at:watched?time:active?time+5:0});
const movieFile=(index,watched)=>({index,path:['movie.mkv'],watched,resume_at:watched?time:0});
const h4='d'.repeat(40), h5='e'.repeat(40);
test('history dedupes movie versions; next is exact adjacent episode',()=>{let rows=t.kinoCinemaRows([torrent(h,'234'),torrent(h2,'234'),series(h3,'333')],{[h]:[movieFile(0,true)],[h2]:[movieFile(0,true)],[h3]:[ep(16,17,true),ep(17,18),ep(18,19)]});assert.equal(rows.history.length,2);assert.equal(rows.next.length,1);assert.equal(rows.next[0].file.index,17)});
test('next stays hidden when successor already partly watched',()=>{let rows=t.kinoCinemaRows([series(h3,'333')],{[h3]:[ep(16,17,true),ep(17,18,false,true),ep(18,19)]});assert.equal(rows.next.length,0);assert.equal(rows.history.length,1)});
test('do not jump over missing or ambiguous release',()=>{let rows=t.kinoCinemaRows([series(h3,'333')],{[h3]:[ep(16,17,true),ep(18,19)]});assert.equal(rows.next.length,0);rows=t.kinoCinemaRows([series(h3,'333'),series(h4,'333')],{[h3]:[ep(16,17,true),ep(17,18)]});assert.equal(rows.next.length,0)});
test('same confirmed release wins duplicate next files without guessing',()=>{let rows=t.kinoCinemaRows([series(h3,'333'),series(h4,'333')],{[h3]:[ep(16,17,true),ep(17,18)],[h4]:[ep(44,18)]});assert.equal(rows.next.length,1);assert.equal(rows.next[0].hash,h3);assert.equal(rows.next[0].file.index,17)});
test('pause only eligible with exact plugin data and actual paused video',()=>{let d={torrent_hash:h,seedpipe_file_index:4},v={paused:true,ended:false,seeking:false,duration:100,currentTime:30};assert(t.kinoPauseEligible(d,v));assert(!t.kinoPauseEligible(d,{...v,paused:false}));assert(!t.kinoPauseEligible(d,{...v,ended:true}));assert(!t.kinoPauseEligible({},v))});
test('pause wrapper leaves explicit previews and active playback native',()=>{let calls=[];let data={torrent_hash:h,seedpipe_file_index:4,url:'http://seed.example/file?test=1',card:{title:'Film'},title:'Film'};let v={currentSrc:data.url,paused:true,ended:false,seeking:false,duration:100,currentTime:30};Lampa.Player={playdata:()=>data,render:()=>({find:()=>[v]})};Lampa.Screensaver={class_list:{},show:(...args)=>calls.push(args)};t.kinoPauseInit();Lampa.Screensaver.show();assert.equal(calls[0][0],'kinopult_pause');assert.equal(calls[0][1].position,30);Lampa.Screensaver.show('nature');assert.equal(calls[1][0],'nature');v.paused=false;Lampa.Screensaver.show();assert.equal(calls[2][0],undefined);v.paused=true;v.currentSrc='http://seed.example/other';Lampa.Screensaver.show();assert.equal(calls[3][0],undefined)});
test('cloud extension label changes only exact local plugin URL',()=>{let d={textContent:'https://andrei-s96s.github.io/kinopult/v0.1.0-beta.1/kinopult.js'},n={textContent:'Без названия'},other={textContent:'http://192.0.2.10:7373/seedpipe.js'},on={textContent:'Другой'},r={querySelectorAll:()=>[{querySelector:s=>s.endsWith('-descr')?d:n},{querySelector:s=>s.endsWith('-descr')?other:on}]};Lampa.Lang={translate:()=> 'Без названия'};t.kinoDecorateExtensions(r);assert(n.textContent.includes('КиноПульт'));assert(d.textContent.includes(require('../package.json').version));assert.equal(on.textContent,'Другой');assert.equal(other.textContent,'http://192.0.2.10:7373/seedpipe.js');assert(!t.kinoLocalExtensionUrl('http://evil.example/seedpipe-resume.js'))});
test('home registers only Next, never history',()=>{let rows=[];Lampa.ContentRows={add:r=>rows.push(r)};t.setShelf();t.addKinoCinemaRows();assert.equal(rows.length,1);assert.equal(rows[0].name,'kinopult_next');assert.equal(rows[0].title,'Следующая серия')});test('history has separate category and explicit menu entry',()=>{let methods,menu;Lampa.Maker.make=()=>({use:o=>{methods=o}});t.KinoHistoryPage({});assert.equal(typeof methods.onCreate,'function');assert.equal(typeof methods.onDestroy,'function');Lampa.Menu={addButton:(icon,title,fn)=>{menu={title,fn};return{attr(){return this},addClass(){return this}}}};let route;Lampa.Router={call:(name,p)=>{route=name}};Lampa.Storage.get=(k,d)=>k==='kinopult_control_token'?'TEST-ONLY':k==='kinopult_token_origin'?'http://127.0.0.1:7373':d;t.addKinoHistoryMenu();assert.equal(menu.title,'История просмотра');menu.fn();assert.equal(route,'kinopult_history');Lampa.Account.Permit.child=true;route=null;menu.fn();assert.equal(route,null);Lampa.Account.Permit.child=false});test('episode title cleanup',()=>assert.equal(t.kinoCleanEpisodeTitle('18 / 18. Пример названия серии'),'Пример названия серии'));test('one minute applies only to exact paused video; native timer unchanged elsewhere',()=>{let timers=new Map(),seq=0,calls=0;context.setTimeout=(f,ms)=>{timers.set(++seq,{f,ms});return seq};context.clearTimeout=id=>timers.delete(id);let d={torrent_hash:h,seedpipe_file_index:1,url:'http://seed.example/file',card:{}},v={currentSrc:d.url,paused:true,seeking:false,ended:false,duration:100,currentTime:30};Lampa.Player={playdata:()=>d,render:()=>({find:()=>[v]})};Lampa.Storage.field=k=>k==='screensaver'||k==='kinopult_pause_saver';let saver={enabled:true,worked:false,show(){calls++},resetTimer(){context.clearTimeout(this.timer);this.timer=context.setTimeout(()=>{},300000)}};t.kinoPauseTimerInit(saver);saver.resetTimer();assert.equal(timers.get(saver.timer).ms,60000);assert.equal(timers.size,1);timers.get(saver.timer).f();assert.equal(calls,1);saver.resetTimer();let f=timers.get(saver.timer).f;v.paused=false;f();assert.equal(calls,1);assert.equal(timers.get(saver.timer).ms,300000);v.paused=true;v.currentSrc='http://seed.example/other';saver.resetTimer();assert.equal(timers.get(saver.timer).ms,300000);context.setTimeout=setTimeout;context.clearTimeout=clearTimeout});test('playing hot path skips render and URL lookup',()=>{let lookups=0,d={torrent_hash:h,seedpipe_file_index:4,url:'http://seed.example/f'},v={paused:false,ended:false,seeking:false,currentSrc:d.url,duration:100,currentTime:10};Lampa.Player={playdata:()=>d,render:()=>{lookups++;return{find:()=>[v]}}};t.setBinding(v,d);assert.equal(t.kinoCurrentPause(),null);assert.equal(lookups,0);v.paused=true;assert(t.kinoCurrentPause());assert.equal(lookups,1)});const lib=[torrent(h,'301'),torrent(h2,'302'),series(h3,'333'),series(h4,'333'),torrent(h5,'304')];const lists={[h]:[movieFile(0,true)],[h2]:[movieFile(0,true)],[h3]:[ep(16,17,true),ep(17,18)],[h4]:[ep(44,18)],[h5]:[movieFile(0,true)]};function fulfilBase(){let a=requests.shift(),b=requests.shift();assert(a.path.includes('/torrents?'));assert(b.path.endsWith('/resume'));a.ok(lib);b.ok([])};function drainFiles(){let paths=[];while(requests.length){let a=requests.shift();paths.push(a.path);let hash=a.path.split('/')[4];assert(lists[hash]);a.ok(lists[hash]);}return paths};test('next queue skips all movie file lists, history queue keeps them',()=>{assert.equal(t.kinoCinemaQueue(lib,[],'next').length,2);assert.equal(t.kinoCinemaQueue(lib,[],'history').length,5)});test('Continue and Next share two requests, next retrieves series only, history lazy',()=>{Lampa.Account.Permit.child=false;Lampa.Storage.get=(k,d)=>k==='kinopult_control_token'?'TEST-TOKEN':k==='kinopult_token_origin'?'http://127.0.0.1:7373':d;t.kinoInvalidateLibrary();let a=null,b=null,n=null,hist=null;t.kinoBaseSnapshot(x=>a=x);t.kinoBaseSnapshot(x=>b=x);assert.equal(requests.length,2);t.kinoCinemaLoad('next',x=>n=x);assert.equal(requests.length,2);fulfilBase();assert(a&&b);let paths=drainFiles();assert.equal(paths.length,2);assert(n&&n.next.length===1);t.kinoCinemaLoad('history',x=>hist=x);paths=drainFiles();assert.equal(paths.length,5);assert(hist&&hist.history.length>0);t.kinoCinemaLoad('history',x=>hist=x);assert.equal(requests.length,0);t.kinoInvalidateLibrary();t.kinoBaseSnapshot(x=>a=x);assert.equal(requests.length,2);fulfilBase()});test('child profile cannot reuse cached data or trigger requests',()=>{Lampa.Account.Permit.child=true;let value='not-called';t.kinoBaseSnapshot(x=>value=x);assert.equal(value,null);assert.equal(requests.length,0);Lampa.Account.Permit.child=false});test('public origin never receives credentials, only explicit valid server origins',()=>{assert.equal(t.kinoNormalizeServer('https://andrei-s96s.github.io'),'');assert.equal(t.kinoNormalizeServer('https://raw.githubusercontent.com'),'');assert.equal(t.kinoNormalizeServer('http://user:pass@seed.example:7373'),'');assert.equal(t.kinoNormalizeServer('http://seed.example:99999'),'');assert.equal(t.kinoNormalizeServer('https://seed.example/path?token=bad'),'');assert.equal(t.kinoNormalizeServer('http://[::1]:7373/'),'http://[::1]:7373');assert.equal(t.kinoNormalizeServer('https://seed.example:7443/'),'https://seed.example:7443')});test('credential is opt-in and bound to configured origin, no legacy token leakage',()=>{const saved={seedpipe_token:'LEGACY-DUMMY',seedpipe_url:'https://old.example'};Lampa.Storage.get=(k,d)=>Object.hasOwn(saved,k)?saved[k]:d;Lampa.Storage.set=(k,v)=>{saved[k]=v};let error;t.rawApi('GET','/api/v1/resume',undefined,null,p=>error=p);assert.equal(error.code,'token-required');assert.equal(ajax.length,0);assert.equal(t.server(),'http://127.0.0.1:7373');saved.kinopult_server='https://seed.example:7443';saved.kinopult_control_token='TEST-CONTROL-TOKEN';assert.equal(t.token(),'');t.kinoTokenChanged();assert.equal(t.token(),'TEST-CONTROL-TOKEN');t.rawApi('GET','/api/v1/resume',undefined,()=>{},()=>{});assert.equal(ajax.length,1);assert.equal(ajax[0].url,'https://seed.example:7443/api/v1/resume');assert.equal(ajax[0].headers.Authorization,'Bearer TEST-CONTROL-TOKEN');saved.kinopult_server='https://different.example';assert.equal(t.token(),'');t.rawApi('GET','/api/v1/resume',undefined,null,p=>error=p);assert.equal(ajax.length,1);assert.equal(error.code,'token-required');t.kinoServerChanged();assert.equal(saved.kinopult_control_token,'');assert.equal(saved.kinopult_token_origin,'');saved.kinopult_server='https://andrei-s96s.github.io';t.rawApi('GET','/api/v1/resume',undefined,null,p=>error=p);assert.equal(ajax.length,1);assert.equal(error.code,'invalid-server')});test('unsupported Lampa safely skips initialization',()=>{const before=requests.length;t.init();assert.equal(requests.length,before)});
// Render the actual style element: native buttons and the torrent dialog must use Lampa's theme.
test('theme only colors KinoPult-owned surfaces, not native controls or torrent rows',()=>{
    let style=null;
    context.document.getElementById=()=>style;
    context.document.createElement=()=>({});
    context.document.head={appendChild:v=>{style=v}};
    t.addKinoStyle();
    assert(style && style.id==='kinopult-local-style');
    const css=style.textContent;
    assert(css.includes('#0d2118') && css.includes('#10271a'));
    assert(!/\.full-start__button|\.seedpipe-tv-files\s+\.torrent-file|\.kino-intro-control\s*\{|\.kinopult-history-menu\.focus|\.rate--tmdb/.test(css));
    const first=style;t.addKinoStyle();assert.strictEqual(style,first);
});
test('existing native rating remains in place',()=>{
    const exists={length:1,first(){return this}}, missing={length:0,first(){return this}};
    const touched=[];
    const start={length:1,first(){return this},addClass:v=>touched.push(v),find:selector=>selector.includes('__title')?exists:selector==='.rate--tmdb'?exists:missing};
    const root={addClass:v=>touched.push(v),find:selector=>selector==='.full-start-new,.full-start'?start:missing};
    const original=context.$, originalField=Lampa.Storage.field;
    Lampa.Storage.field=k=>k==='kinopult_hero';
    context.$=()=>{throw Error('must not inject extra rating')};
    try {t.addKinoCard({object:{activity:{render:()=>root}},data:{movie:{vote_average:8,vote_count:100}}});}
    finally {context.$=original;Lampa.Storage.field=originalField;}
    assert.deepStrictEqual(touched,['kinopult-card','kinopult-card']);
});


// Local state is device-local, bounded, origin-scoped and independent of the API.
const localSettings={kinopult_server:'http://seed.example:7373',kinopult_control_token:'LOCAL-TEST-TOKEN',kinopult_token_origin:'http://seed.example:7373'};
function configureLocal(){Lampa.Storage.get=(k,d)=>Object.hasOwn(localSettings,k)?localSettings[k]:d;Lampa.Account.Permit.child=false;t.kinoInvalidateLibrary();requests.length=0}
const localHash='b'.repeat(40), localHash2='c'.repeat(40);
const localTorrent={...torrent(localHash,'891'),poster_url:'https://image.tmdb.org/t/p/w500/example.jpg?email=private',magnet:'magnet:?xt=secret',token:'PRIVATE-TOKEN',description_url:'https://catalog.example/?card=891&media=movie&source=tmdb&token=secret'};
const localTarget={hash:localHash,file:0,base:'http://seed.example:7373',torrent:localTorrent,path:['private','movie.mkv'],completionKey:null};
test('position persists before a failed Seedpipe write, no secrets or full paths',()=>{
    memory.clear();configureLocal();
    t.pending.offline={target:localTarget,localConfirmed:true,time:40,duration:100,stamp:now};
    t.sendResume('offline');
    assert.equal(requests.length,1);
    assert.equal(t.kinoLocalRead()[0].file.resume_position_ms,40000);
    requests.shift().fail({status:0});
    let raw=memory.get('kinopult_local_library_v1');
    assert(raw && !/LOCAL-TEST-TOKEN|PRIVATE-TOKEN|magnet:|email=|token=|catalog.example/.test(raw));
    assert(!raw.includes('"private"'));
    assert.equal(t.kinoLocalSnapshot(null).resume[0].resume_position_ms,40000);
});
test('restart with Seedpipe unavailable restores the saved Continue shelf',()=>{
    const win={...window,seedpipe_plugin_ready:false,localStorage:window.localStorage};
    const fresh={...context,window:win,requests:[],document:{currentScript:null}};
    vm.runInNewContext(s,fresh);
    let result=null;win.test.kinoBaseSnapshot(x=>result=x);
    assert.equal(fresh.requests.length,2);
    fresh.requests[0].fail({status:0});
    assert(result.offline && result.resume.length===1);
    assert.equal(result.resume[0].resume_position_ms,40000);
    assert.equal(win.test.kinoShelfCards(result.resume,result.torrents,true).length,1);
});
test('older server progress cannot overwrite a newer local rewind; newer server data can',()=>{
    let older={...entry(localHash,now-10000,70000),path:['movie.mkv']};
    t.kinoImportResume([localTorrent],[older]);
    assert.equal(t.kinoLocalSnapshot({torrents:[localTorrent],resume:[older]}).resume[0].resume_position_ms,40000);
    let f={index:0,path:['movie.mkv'],resume_at:now-10000,resume_position_ms:70000,duration_ms:100000,resume_in_progress:true};
    assert.equal(t.kinoLocalOverlay(localHash,[f])[0].resume_position_ms,40000);
    let newer={...older,resume_at:now+10000,resume_position_ms:20000};
    t.kinoImportResume([localTorrent],[newer]);
    assert.equal(t.kinoLocalRead()[0].file.resume_position_ms,20000);
});
test('a real locally completed file stays in offline history, not Continue',()=>{
    t.kinoRecordPosition({target:localTarget,localConfirmed:true,time:100,duration:100,stamp:now+20000},true);
    assert.equal(t.kinoLocalSnapshot(null).resume.length,0);
    assert.equal(t.kinoLocalHistory()[0].movie.title,localTorrent.title);
    t.kinoInvalidateLibrary();
    let rows=null;t.kinoCinemaLoad('history',x=>rows=x);
    assert.equal(requests.length,2);
    requests.shift().fail({status:0});requests.shift().fail({status:0});
    assert(rows && rows.history.length===1 && rows.next.length===0);
});
test('a subsequent actual local rewatch is retained, not hidden by old history',()=>{
    t.kinoRecordPosition({target:localTarget,localConfirmed:true,time:12,duration:100,stamp:now+30000},true);
    assert.equal(t.kinoLocalSnapshot(null).resume[0].resume_position_ms,12000);
    assert.equal(t.kinoLocalHistory().length,0);
});
test('existing server watched history can be imported and read after shutdown',()=>{
    const watched=torrent(localHash2,'999');
    t.kinoImportFiles(watched,[movieFile(0,true)]);
    assert(t.kinoLocalHistory().some(x=>x.hash===localHash2));
});
test('child and another configured Seedpipe origin cannot read cached rows',()=>{
    Lampa.Account.Permit.child=true;
    assert.equal(t.kinoLocalRead().length,0);
    Lampa.Account.Permit.child=false;
    localSettings.kinopult_server=localSettings.kinopult_token_origin='http://other.example:7373';
    assert.equal(t.kinoLocalRead().length,0);
    localSettings.kinopult_server=localSettings.kinopult_token_origin='http://seed.example:7373';
    assert(t.kinoLocalRead().length>0);
});
test('bounded local storage and malformed cache fail safely',()=>{
    const base=t.kinoLocalRead();
    const incoming=Array.from({length:350},(_,i)=>({torrent:localTorrent,file:{index:i,path:['movie.mkv'],resume_at:now+i+40000,resume_position_ms:5000,duration_ms:100000,resume_in_progress:true}}));
    t.kinoLocalMerge(incoming);
    assert.equal(t.kinoLocalRead().length,300);
    assert(memory.get('kinopult_local_library_v1').length<500000);
    memory.set('kinopult_local_library_v1','not-json');
    assert.equal(t.kinoLocalRead().length,0);
});

test('estimated file time rewinds once and modern /play time is already adjusted',()=>{
    let file={resume_position_ms:30000,resume_estimated:true};
    assert.equal(t.kinoResumeStartMs(file),20000);
    assert.equal(t.kinoPlayResumeMs({resume_position_ms:20000},file),20000);
    assert.equal(t.kinoPlayResumeMs({resume_position_ms:30000},file),20000);
    assert.equal(t.kinoPlayResumeMs({}, {resume_position_ms:8000,resume_estimated:true}),0);
    assert.equal(t.kinoResumeStartMs({resume_position_ms:30000,resume_estimated:false}),30000);
});
test('exact local selected start and zero explicit reset include valid byte estimate',()=>{
    let ctx={hash:h,movie:{}},item={file:{bytes:1000000,duration_ms:100000,resume_position_ms:50000,resume_in_progress:true,kinoLocalPosition:true},view:{time:50,percent:50}};
    assert.equal(t.kinoStartAt(ctx,item,null,null).ms,50000);
    assert.equal(t.kinoStartAt(ctx,item,null,null).bytes,500000);
    assert.equal(t.kinoStartAt(ctx,item,null,{next:true}).ms,0);
    assert.equal(t.kinoStartAt(ctx,{...item,file:{...item.file,kinoReset:true}},null,null).ms,0);
});
test('legacy timed POST fallback strips only time and retries exactly once',()=>{
    let result=null,failures=0,body={start_ms:10000,start_bytes:12,seconds:5,new_session:true};
    t.postTimed('/warm',body,x=>result=x,()=>failures++);
    let req=requests.shift();assert.equal(req.body.start_ms,10000);
    req.fail({status:400});req=requests.shift();
    assert.equal(req.body.start_ms,undefined);assert.equal(req.body.start_bytes,12);assert(req.body.new_session);
    assert.equal(body.start_ms,10000);
    req.ok({ready:true});assert(result.ready);assert.equal(failures,0);
    t.postTimed('/warm',body,()=>{},()=>failures++);
    requests.shift().fail({status:400});requests.shift().fail({status:400});
    assert.equal(failures,1);assert.equal(requests.length,0);
});
test('two viewers warm separate sessions; cancel only own exact handle',()=>{
    let ctx={hash:h},item={file:{index:5}},start={ms:15000,bytes:120},a,b;
    t.kinoWarm(ctx,item,start,8,null,(_,handle)=>a=handle,()=>assert.fail());
    t.kinoWarm(ctx,item,start,8,null,(_,handle)=>b=handle,()=>assert.fail());
    let req1=requests.shift(),req2=requests.shift();
    assert(req1.body.new_session&&req2.body.new_session);assert.equal(req1.body.start_ms,15000);
    req1.ok({session_id:'session-a',shared:false});
    req2.ok({session_id:'session-b',shared:false});
    assert(a.path.endsWith('/session-a')&&b.path.endsWith('/session-b'));
    t.cancelWarm(a);assert.equal(requests.shift().path,a.path);
    assert.equal(requests.length,0);
    t.kinoWarm(ctx,item,start,8,b,()=>{},()=>assert.fail());
    let reused=requests.shift();assert.equal(reused.path,b.path);assert(!reused.body.new_session);
    reused.fail({status:404});let reopened=requests.shift();
    assert(reopened.body.new_session&&reopened.path.endsWith('/prebuffer'));
    reopened.ok({session_id:'session-c',shared:false});
});
test('shared warm response is rejected and never cancelled',()=>{
    let error;t.kinoWarm({hash:h},{file:{index:5}},{ms:0,bytes:0},8,null,()=>assert.fail(),x=>error=x);
    requests.shift().ok({session_id:'shared',shared:true});assert.equal(error.status,503);
    assert.equal(requests.length,0);
});
test('new playback requests URL without shared prebuffer then warms precise local time',()=>{
    let ctx={hash:h,movie:{}},item={file:{index:2,bytes:1000,duration_ms:100000,resume_position_ms:40000,resume_in_progress:true,kinoLocalPosition:true},view:{time:40,percent:40}};
    let play;t.kinoAskPlay(ctx,item,null,{index:2},8,()=>false,x=>play=x,()=>assert.fail());
    let req=requests.shift();assert.equal(req.path,'/api/v1/play');assert.equal(req.body.prebuffer_seconds,0);
    assert.equal(req.body.start_ms,40000);req.ok({url:'http://seed.example/s',resume_position_ms:10000,start_bytes:100});
    let warm=requests.shift();assert(warm.body.new_session);assert.equal(warm.body.start_ms,40000);
    warm.ok({session_id:'play-private',shared:false,ready:true});
    assert.equal(play.kinoStartMs,40000);assert(play.kinoWarm.path.endsWith('/play-private'));
});
test('watched_at after cleared resume wins and stale remote progress cannot resurrect reset',()=>{
    memory.clear();const base=t.server(),tor=torrent(h,'702'),file={index:3,path:['movie.mkv'],duration_ms:100000,resume_at:now-9000,resume_position_ms:35000,resume_in_progress:true};
    t.kinoImportFiles(tor,[file]);
    t.kinoImportFiles(tor,[{index:3,path:file.path,watched:true,watched_at:now-2000}]);
    assert(t.kinoLocalRead()[0].file.watched);
    let key=t.kinoCompletionId(null,h,3),target={base,hash:h,file:3,completionKey:key,torrent:tor,path:file.path};
    t.kinoSaveComplete(key,now-1000);
    t.tracked.reset=target;t.pending.reset={target,time:45,duration:100,stamp:now-1000,localConfirmed:true};
    t.sendResume('reset');assert.equal(requests.length,1);const inFlight=requests.shift();
    t.pending.reset={target,time:46,duration:100,stamp:now-500,localConfirmed:true};
    t.kinoManualProgress(target,file,false,()=>{},()=>{});
    assert(!t.pending.reset);assert(!t.kinoCompletionMarks()[key]);assert(t.kinoLocalRead()[0].file.kinoReset);
    assert.equal(requests.length,0);
    inFlight.ok();
    let del=requests.shift();assert.equal(del.method,'DELETE');assert(del.path.endsWith('/resume'));del.fail({status:0});
    assert.equal(requests.length,0);
    t.kinoImportFiles(tor,[file]);assert(t.kinoLocalRead()[0].file.kinoReset);
    let snapshot=t.kinoLocalSnapshot({torrents:[tor],resume:[{info_hash:h,file_index:3,resume_at:now-9000,resume_position_ms:35000,path:file.path}]});
    assert.equal(snapshot.resume.length,0);
    assert.equal(t.kinoLocalSnapshot(null).resume.length,0);assert.equal(t.kinoLocalHistory().length,0);
    let fresh={...file,resume_at:Date.now()+10000,resume_position_ms:12000};
    t.kinoImportFiles(tor,[fresh]);assert.equal(t.kinoLocalRead()[0].file.resume_position_ms,12000);
    assert(!t.kinoLocalRead()[0].file.kinoReset);
});

// Pairing transport is deliberately independent of the authenticated Ajax path.
// The fake fetch rejects redirections without ever invoking a real endpoint.
(async function pairingTests(){
    const saved={kinopult_server:'https://seed.example:7443',kinopult_control_token:'OLD-TEST-TOKEN',kinopult_token_origin:'https://seed.example:7443'};
    let calls=[],reports=[],timers=new Map(),seq=0;
    const origin=saved.kinopult_server;
    function config(){
        t.kinoPairCancel(); calls=[]; reports=[]; timers.clear();
        saved.kinopult_server=origin; saved.kinopult_control_token='OLD-TEST-TOKEN'; saved.kinopult_token_origin=origin;
        Lampa.Account.Permit.child=false;
        Lampa.Storage.get=(k,d)=>Object.hasOwn(saved,k)?saved[k]:d;
        Lampa.Storage.set=(k,v)=>saved[k]=v;
        window.location.protocol='https:';
        window.AbortController=AbortController;
        window.fetch=(url,options)=>new Promise((resolve,reject)=>calls.push({url,options,resolve,reject}));
        context.setTimeout=(f,ms)=>{timers.set(++seq,{f,ms});return seq};
        context.clearTimeout=id=>timers.delete(id);
    }
    function begin(){t.kinoPairStart((state,code)=>reports.push([state,code]));}
    const flush=()=>new Promise(resolve=>setImmediate(resolve));
    async function answer(status,body,overrides={}){
        const r=calls.shift();assert(r);
        r.resolve({status,url:new URL(r.url).href,redirected:false,json:()=>Promise.resolve(body),...overrides});
        await flush();return r;
    }
    function tick(ms){const e=[...timers].find(([,v])=>v.ms===ms);assert(e);timers.delete(e[0]);e[1].f();}
    const asked={secret:'FAKE-PAIR-SECRET',code:'42',expires_in_secs:60};
    const status=()=>reports.at(-1)[0];
    async function pending(){
        begin();
        assert.equal(calls[0].url,origin+'/api/v1/access/ask');
        assert.equal(calls[0].options.headers.Authorization,undefined);
        assert.equal(calls[0].options.redirect,'error');
        assert.equal(calls[0].options.credentials,'omit');
        assert.equal(calls[0].options.referrerPolicy,'no-referrer');
        await answer(201,asked);
        assert.deepStrictEqual(reports.at(-1),['code','42']);
        tick(2000);
        assert.equal(calls[0].url,origin+'/api/v1/access/claim');
        assert.equal(JSON.parse(calls[0].options.body).secret,asked.secret);
        assert.equal(calls[0].options.headers.Authorization,undefined);
    }
    async function run(name,fn){config();await fn();passed++;console.log('PASS',name);}
    await run('pairing only by request; ask/claim without old credential, then validate and bind',async()=>{
        assert.equal(calls.length,0);await pending();
        await answer(200,{status:'pending'});tick(2000);
        await answer(200,{status:'allowed',token:'NEW-TEST-TOKEN'});
        assert.equal(saved.kinopult_control_token,'OLD-TEST-TOKEN');
        assert.equal(calls[0].url,origin+'/api/v1/torrents?limit=1');
        assert.equal(calls[0].options.headers.Authorization,'Bearer NEW-TEST-TOKEN');
        await answer(200,[]);
        assert.equal(status(),'allowed');
        assert.equal(saved.kinopult_control_token,'NEW-TEST-TOKEN');
        assert.equal(saved.kinopult_token_origin,origin);assert.equal(timers.size,0);
    });
    await run('manual credential remains on old server, denied or invalid claim',async()=>{
        begin();await answer(404,{});assert.equal(status(),'unsupported');
        await pending();await answer(200,{status:'denied'});assert.equal(status(),'denied');
        await pending();await answer(200,{status:'allowed',token:'BAD TOKEN'});assert.equal(status(),'failed');
        assert.equal(saved.kinopult_control_token,'OLD-TEST-TOKEN');assert.equal(calls.length,0);
    });
    await run('cancel pending and stale success cannot write a token',async()=>{
        await pending();const r=calls[0];t.kinoPairCancel();assert(r.options.signal.aborted);
        await answer(200,{status:'allowed',token:'NEW-TEST-TOKEN'});
        assert.equal(calls.length,0);assert.equal(timers.size,0);assert.equal(saved.kinopult_control_token,'OLD-TEST-TOKEN');
    });
    await run('origin change during verification cannot bind a token to the wrong server',async()=>{
        await pending();await answer(200,{status:'allowed',token:'NEW-TEST-TOKEN'});
        saved.kinopult_server='https://other.example';t.kinoServerChanged();
        await answer(200,[]);assert.equal(saved.kinopult_control_token,'');assert.equal(saved.kinopult_token_origin,'');
    });
    await run('manual token edit or child-profile change invalidates pending attempt',async()=>{
        await pending();saved.kinopult_control_token='MANUAL-TEST-TOKEN';t.kinoTokenChanged();
        await answer(200,{status:'allowed',token:'NEW-TEST-TOKEN'});
        assert.equal(saved.kinopult_control_token,'MANUAL-TEST-TOKEN');
        await pending();Lampa.Account.Permit.child=true;await answer(200,{status:'allowed',token:'NEW-TEST-TOKEN'});
        assert.equal(calls.length,0);assert.equal(timers.size,0);
    });
    await run('expiry and failed verification preserve old credentials',async()=>{
        await pending();tick(60000);assert.equal(status(),'expired');await answer(200,{status:'allowed',token:'NEW-TEST-TOKEN'});
        await pending();await answer(200,{status:'allowed',token:'NEW-TEST-TOKEN'});
        await answer(401,{});assert.equal(status(),'verify');assert.equal(saved.kinopult_control_token,'OLD-TEST-TOKEN');
    });
    await run('redirect and malformed server answers are rejected',async()=>{
        begin();await answer(201,asked,{url:'https://other.example/api/v1/access/ask',redirected:true});
        assert.equal(status(),'failed');assert.equal(calls.length,0);
        begin();await answer(201,{...asked,code:'<b>42</b>'});assert.equal(status(),'failed');
        await pending();await answer(200,{status:'allowed',token:'NEW-TEST-TOKEN'});
        await answer(200,{});assert.equal(status(),'verify');
        assert.equal(saved.kinopult_control_token,'OLD-TEST-TOKEN');
    });
    await run('HTTPS mixed content, supported loopback, cloud origin and missing fetch',async()=>{
        saved.kinopult_server='http://seed.example:7373';begin();assert.equal(status(),'mixed');assert.equal(calls.length,0);
        saved.kinopult_server='http://127.0.0.1:7373';begin();assert.equal(calls[0].url,saved.kinopult_server+'/api/v1/access/ask');
        t.kinoPairCancel();calls=[];
        saved.kinopult_server='https://andrei-s96s.github.io';begin();assert.equal(status(),'invalid');assert.equal(calls.length,0);
        saved.kinopult_server=origin;delete window.fetch;begin();assert.equal(status(),'unsupported');assert.equal(calls.length,0);
    });
    await run('429 does not automatically repeat and 404 claim is expired',async()=>{
        begin();await answer(429,{});assert.equal(status(),'busy');assert.equal(timers.size,0);
        await pending();await answer(404,{});assert.equal(status(),'expired');assert.equal(timers.size,0);
    });
    await run('new explicit attempt cancels old one and ignores stale callbacks',async()=>{
        begin();const stale=calls.shift();begin();assert(stale.options.signal.aborted);
        stale.resolve({status:201,url:stale.url,redirected:false,json:()=>Promise.resolve(asked)});await flush();
        assert.equal(status(),'asking');await answer(201,{...asked,code:'56'});assert.equal(reports.at(-1)[1],'56');
    });
    // Actual Lampa semantics: close() and closeAll() emit listener events
    // without onBack, and open() emits preshow before swapping the render.
    function mockModal(){
        const handlers={close:[],preshow:[]}, stack=[];
        let active=null,frame=null,opened=false,updates=0;
        const emit=(type,event)=>[...handlers[type]].forEach(fn=>fn(event));
        const oldDollar=context.$;
        const dollar=()=>({value:'',children:[],text(v){this.value=v;this.children=[];return this},append(v){this.children.push(v);return this}});
        dollar.ajax=oldDollar.ajax;context.$=dollar;
        Lampa.Modal={
            listener:{follow:(event,fn)=>handlers[event].push(fn),remove:(event,fn)=>{handlers[event]=handlers[event].filter(f=>f!==fn)}},
            open(params){if(opened)stack.push({active,frame});active=params;emit('preshow',{active});frame={identity:params};opened=true},
            close(){emit('close',{active});opened=false;if(stack.length){({active,frame}=stack.pop());opened=true}},
            closeAll(){while(stack.length)emit('close',{active:stack.pop().active});if(opened)emit('close',{active});opened=false},
            render:()=>frame,opened:()=>opened,update(){updates++;throw Error('cannot update top dialog')}
        };
        return {handlers,active:()=>active,updates:()=>updates,restore:()=>{context.$=oldDollar}};
    }
    await run('programmatic modal close cancels claim without onBack and cleans listeners',async()=>{
        const m=mockModal();try{
            t.kinoPairModal();await answer(201,asked);
            assert.equal(m.active().html.children[0].value,'42');tick(2000);
            const request=calls[0];Lampa.Modal.close();assert(request.options.signal.aborted);
            await answer(200,{status:'allowed',token:'NEW-TEST-TOKEN'});
            assert.equal(saved.kinopult_control_token,'OLD-TEST-TOKEN');assert.equal(calls.length,0);
            assert.equal(m.handlers.close.length,0);assert.equal(m.handlers.preshow.length,0);assert.equal(m.updates(),0);
        }finally{m.restore()}
    });
    await run('modal overlay cancels active verification and never touches replacement dialog',async()=>{
        const m=mockModal();try{
            t.kinoPairModal();await answer(201,asked);const pair=m.active();tick(2000);
            await answer(200,{status:'allowed',token:'NEW-TEST-TOKEN'});
            const request=calls[0],other={html:{value:'unrelated'}};
            Lampa.Modal.open(other);assert(request.options.signal.aborted);
            await answer(200,[]);assert.strictEqual(m.active(),other);assert.equal(other.html.value,'unrelated');
            assert.equal(saved.kinopult_control_token,'OLD-TEST-TOKEN');assert.equal(pair.html.children.length,0);
            assert(pair.html.value.includes('отменено'));assert.equal(m.updates(),0);
            Lampa.Modal.close();assert.strictEqual(m.active(),pair);
            assert.equal(m.handlers.close.length,0);assert.equal(m.handlers.preshow.length,0);
        }finally{m.restore()}
    });
    await run('closeAll and visible cancel button terminate without stale write',async()=>{
        const m=mockModal();try{
            t.kinoPairModal();const first=calls[0];Lampa.Modal.closeAll();assert(first.options.signal.aborted);
            await answer(201,asked);assert.equal(calls.length,0);
            t.kinoPairModal();await answer(201,asked);tick(2000);const claim=calls[0];
            assert.equal(m.active().buttons.length,1);m.active().buttons[0].onSelect();assert(claim.options.signal.aborted);
            await answer(200,{status:'allowed',token:'NEW-TEST-TOKEN'});
            assert.equal(saved.kinopult_control_token,'OLD-TEST-TOKEN');assert.equal(m.handlers.close.length,0);
        }finally{m.restore()}
    });
    t.kinoPairCancel();
    console.log('PASS',passed,'tests; no real network or player actions');
})().catch(e=>{console.error(e);process.exitCode=1});

