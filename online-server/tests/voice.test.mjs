import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const source=await fs.readFile(new URL('../worker.js',import.meta.url),'utf8');
const {Room}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
function make(){
 const messages=[[],[]];const sockets=[0,1].map(i=>({deserializeAttachment:()=>({seat:i,token:'token'+i}),send:s=>messages[i].push(JSON.parse(s)),close(){}}));
 const storage={get:async()=>null,put:async()=>{}};
 const ctx={storage,blockConcurrencyWhile:fn=>fn(),getWebSockets:()=>sockets};
 const room=new Room(ctx,{});return {room,sockets,messages,init:async()=>{await Promise.resolve();room.room={started:true,tokens:['token0','token1'],teams:['CATM','CRMA'],ready:[true,true]};}};
}
test('relays voice consent and SDP only to the other seat, without altering game traffic',async()=>{
 const {room,sockets,messages,init}=make();await init();
 await room.webSocketMessage(sockets[0],JSON.stringify({type:'voice',kind:'ready',enabled:true}));
 assert.deepEqual(messages[1].at(-1),{type:'voice',kind:'ready',enabled:true});
 assert.equal(messages[0].length,0);
 await room.webSocketMessage(sockets[1],JSON.stringify({type:'voice',kind:'ready',enabled:true}));
 await room.webSocketMessage(sockets[0],JSON.stringify({type:'voice',kind:'offer',sdp:'v=0\r\n'}));
 assert.equal(messages[1].at(-1).kind,'offer');
 await room.webSocketMessage(sockets[1],JSON.stringify({type:'input',input:{}}));
 assert.equal(messages[0].at(-1).type,'input');
});
test('rejects unauthorized and malformed voice messages',async()=>{
 const {room,sockets,messages,init}=make();await init();
 await room.webSocketMessage(sockets[0],JSON.stringify({type:'voice',kind:'offer',sdp:'v=0'}));
 assert.equal(messages[1].length,0);
 await room.webSocketMessage(sockets[0],JSON.stringify({type:'voice',kind:'ready',enabled:'yes'}));
 assert.equal(messages[1].length,0);
});
