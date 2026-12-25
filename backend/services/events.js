const EventEmitter = require('events')

const emitter = new EventEmitter()
emitter.setMaxListeners(100)

/**
 * Broadcasts a real-time event to all connected SSE clients.
 * Event types: 'need.created', 'need.merged', 'need.dispatched',
 * 'need.confirmed', 'need.rejected', 'need.completed'
 */
const emitRealtimeEvent = (type, payload = {}) => {
  emitter.emit('update', {
    type,
    payload,
    timestamp: new Date().toISOString()
  })
}

const subscribeRealtimeEvents = (handler) => {
  emitter.on('update', handler)
  return () => emitter.off('update', handler)
}

module.exports = { emitRealtimeEvent, subscribeRealtimeEvents }

