import AVFoundation
import Capacitor
import UIKit

/// Registers the plugins that live inside the app target.
class TunerViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(MicPlugin())
    }
}

/// Streams raw microphone audio. The `.measurement` mode turns off the gain
/// control and the filters that iOS applies to voice.
@objc(MicPlugin)
class MicPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "MicPlugin"
    let jsName = "Mic"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "start", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stop", returnType: CAPPluginReturnPromise)
    ]

    private var engine: AVAudioEngine?
    private let queue = DispatchQueue(label: "mic")

    override func load() {
        let center = NotificationCenter.default
        // Headphones plugged in, sample rate changed...
        center.addObserver(self, selector: #selector(restart), name: .AVAudioEngineConfigurationChange, object: nil)
        center.addObserver(self, selector: #selector(interrupted), name: AVAudioSession.interruptionNotification, object: nil)
    }

    @objc func start(_ call: CAPPluginCall) {
        AVAudioSession.sharedInstance().requestRecordPermission { granted in
            DispatchQueue.main.async {
                guard granted else {
                    call.reject("Microphone permission denied")
                    return
                }
                do {
                    try self.open()
                    call.resolve()
                } catch {
                    call.reject("Cannot open the microphone", nil, error)
                }
            }
        }
    }

    @objc func stop(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.close()
            try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
            call.resolve()
        }
    }

    @objc private func restart() {
        DispatchQueue.main.async {
            if self.engine != nil { try? self.open() }
        }
    }

    @objc private func interrupted(_ notification: Notification) {
        let type = notification.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt
        if type == AVAudioSession.InterruptionType.ended.rawValue { restart() }
    }

    private func open() throws {
        close()
        let session = AVAudioSession.sharedInstance()
        try session.setCategory(.record, mode: .measurement)
        try? session.setPreferredSampleRate(48000)
        try? session.setPreferredIOBufferDuration(1024.0 / 48000.0)
        try session.setActive(true)

        let engine = AVAudioEngine()
        let format = engine.inputNode.outputFormat(forBus: 0)
        guard format.sampleRate > 0, format.channelCount > 0 else {
            throw NSError(domain: "Mic", code: 1)
        }
        // A sink node follows the hardware buffer, a tap would batch about 100 ms.
        let sink = AVAudioSinkNode { [weak self] _, frames, list in
            guard let data = list.pointee.mBuffers.mData else { return noErr }
            let samples = Array(UnsafeBufferPointer(start: data.assumingMemoryBound(to: Float.self), count: Int(frames)))
            self?.queue.async { self?.send(samples, rate: format.sampleRate) }
            return noErr
        }
        engine.attach(sink)
        engine.connect(engine.inputNode, to: sink, format: format)
        try engine.start()
        self.engine = engine
        UIApplication.shared.isIdleTimerDisabled = true
    }

    private func close() {
        engine?.stop()
        engine = nil
        UIApplication.shared.isIdleTimerDisabled = false
    }

    private func send(_ samples: [Float], rate: Double) {
        let pcm = samples.map { Int16(max(-1, min(1, $0)) * 32767).littleEndian }
        let data = pcm.withUnsafeBytes { Data($0) }.base64EncodedString()
        notifyListeners("audio", data: ["data": data, "sampleRate": rate])
    }
}
