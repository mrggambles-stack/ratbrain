import { test } from 'node:test'
import { EventEmitter } from 'node:events'
import { WebSocket } from 'ws'
import assert from 'node:assert/strict'
import { watchReader } from '../operator/feed.mjs'

test('the reader reconnects a silent feed, even with no viewers',t=>{
  t.mock.timers.enable({apis:['setInterval']})
  const socket=new EventEmitter()
  const messages=[]
  socket.readyState=WebSocket.OPEN
  socket.send=packet=>messages.push(JSON.parse(packet))
  socket.terminate=()=>{socket.readyState=WebSocket.CLOSED;socket.emit('close')}
  watchReader(socket)
  t.mock.timers.tick(25000)
  assert.deepEqual(messages,[{check:true}])
  socket.emit('message',Buffer.from('ok'))
  t.mock.timers.tick(25000)
  assert.equal(messages.length,2)
  assert.equal(socket.readyState,WebSocket.OPEN)
  socket.emit('message','idle')
  t.mock.timers.tick(25000)
  assert.equal(socket.readyState,WebSocket.CLOSED)
  t.mock.timers.tick(50000)
  assert.equal(messages.length,2)
})
