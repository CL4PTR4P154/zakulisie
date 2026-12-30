import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadSettings, saveSettings, normalizeSettings, validResource, initialTab, diagnosticReport } from '../src/settings.mjs';

test('only HTTPS resources without embedded credentials are accepted',()=>{
  for(const value of ['','https://example.org/player?token=private']) assert.equal(validResource(value),true);
  for(const value of ['javascript:alert(1)','http://example.org','file:///etc/passwd','data:text/html,test','https://user:password@example.org']) assert.equal(validResource(value),false);
});
test('corrupt or unavailable storage safely starts without source links',()=>{
  const unavailable={getItem(){throw Error('blocked');}};
  assert.equal(loadSettings(unavailable).camera1,'');
  assert.equal(loadSettings({getItem:()=>'{bad'}).camera1,'');
  assert.equal(normalizeSettings({camera1:'javascript:alert(1)',theme:'unknown'}).theme,'dark');
});
test('failed writes propagate rather than claiming saved links',()=>{
  assert.throws(()=>saveSettings({setItem(){throw Error('no storage');}},{camera1:'https://example.org'}));
});
test('start choices and last section have defined safe defaults',()=>{
  assert.equal(initialTab({start:'plan'},{}),'plan');
  assert.equal(initialTab({start:'last'},{getItem:()=> 'settings'}),'settings');
  assert.equal(initialTab({start:'last'},{getItem:()=> 'untrusted'}),'cameras');
});
test('reports exclude addresses, tokens, arbitrary text and full user agent',()=>{
  const settings=normalizeSettings({camera1:'https://camera.invalid/?key=SECRET_CAMERA',camera2:'https://camera.invalid/SECRET_TWO',plan:'https://docs.invalid/SECRET_DOC',theme:'light'});
  const report=diagnosticReport(settings,['loaded','SECRET_STATE','error'],{cameras:true,secret:'SECRET_TEXT'},{agent:'iPhone SECRET_AGENT',standalone:true});
  for(const secret of ['SECRET_CAMERA','SECRET_TWO','SECRET_DOC','SECRET_STATE','SECRET_TEXT','SECRET_AGENT','https://']) assert.equal(report.includes(secret),false,secret);
  const data=JSON.parse(report);assert.equal(data.device,'iPhone');assert.equal(data.configured.camera1,true);assert.equal(data.states[1],'unknown');
});

test('data saver is opt-in and persists without changing saved camera links',()=>{
  let saved = JSON.stringify({camera2:'https://example.org/camera2'});
  const storage = {getItem:()=>saved,setItem:(_,value)=>{saved=value}};
  const original=loadSettings(storage);
  assert.equal(original.dataSaver,false);
  assert.equal(normalizeSettings({dataSaver:'true'}).dataSaver,false);
  saveSettings(storage,{...original,dataSaver:true});
  assert.equal(loadSettings(storage).dataSaver,true);
  assert.equal(loadSettings(storage).camera2,original.camera2);
});

test('seasonal snow defaults on and preserves explicit opt-out and saved settings', () => {
  const bag = new Map();
  const storage = { getItem:key=>bag.get(key), setItem:(key,value)=>bag.set(key,value) };
  assert.equal(loadSettings(storage).snow, true);
  assert.equal(normalizeSettings({theme:'light'}).snow,true);
  assert.equal(saveSettings(storage,{ snow:true, theme:'light', camera1:'https://example.test/stream' }).snow,true);
  const saved=loadSettings(storage);
  assert.equal(saved.snow,true);
  assert.equal(saved.theme,'light');
  assert.equal(saved.camera1,'https://example.test/stream');
  assert.equal(saveSettings(storage,{...saved,snow:false}).snow,false);
  assert.equal(loadSettings(storage).snow,false);
  assert.equal(loadSettings(storage).camera1,saved.camera1);
  assert.equal(normalizeSettings({...saved,snow:'false'}).snow,true);
});
