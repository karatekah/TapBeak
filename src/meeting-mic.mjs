export async function startMeetingMic(microphoneId, onFailure) {
  let stream
  let context
  let node
  let closed = false
  let finish
  let timer

  function cancel() {
    if (closed) return
    closed = true
    clearTimeout(timer)
    if (node) {
      node.port.close()
      node.disconnect()
    }
    for (const track of stream?.getTracks() || []) {
      track.onended = null
      track.stop()
    }
    context?.close().catch(() => {})
    finish?.()
  }

  function fail() {
    if (!closed) {
      cancel()
      onFailure('microphone')
    }
  }

  try {
    const audio = { channelCount: 1 }
    if (microphoneId) audio.deviceId = { exact: microphoneId }
    context = new AudioContext({ sampleRate: 16000 })
    await context.audioWorklet.addModule(new URL('./meeting-audio.js', import.meta.url))
    node = new AudioWorkletNode(context, 'meeting-audio', { channelCountMode: 'explicit', channelCount: 1 })
    node.port.onmessage = ({ data }) => {
      if (closed) return
      if (data === null) return cancel()
      window.dictation.meetingAudio(data)
    }
    node.onprocessorerror = fail
    // Finish loading the processor before the device starts producing samples.
    stream = await navigator.mediaDevices.getUserMedia({ audio })
    context.createMediaStreamSource(stream).connect(node)
    // The processor writes no output. Keep the capture graph active without monitoring the mic.
    node.connect(context.destination)
    await context.resume()
    const [track] = stream.getAudioTracks()
    if (track.readyState !== 'live' || closed) throw new Error()
    track.onended = fail
  } catch (error) {
    cancel()
    const missing = microphoneId && ['NotFoundError', 'OverconstrainedError'].includes(error.name)
    throw Object.assign(new Error('Could not open input'), { code: missing ? 'missingInput' : 'microphone' })
  }

  return {
    cancel,
    stop() {
      if (closed) return
      return new Promise(resolve => {
        finish = resolve
        timer = setTimeout(fail, 5000)
        node.port.postMessage('finish')
      })
    }
  }
}
