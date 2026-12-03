use cpal::traits::{DeviceTrait, HostTrait};
use fundsp::hacker::*;
use rodio::buffer::SamplesBuffer;
use rodio::{OutputStream, Sink, Source};
use serde::Serialize;
use std::sync::mpsc::{self, Sender};
use std::sync::Mutex;
use std::thread;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AudioDeviceReport {
    pub initialized: bool,
    pub device_name: String,
    pub sample_rate: u32,
    pub backend: String,
}

enum AudioCmd {
    PlaySfx {
        kind: String,
        volume: f32,
        pan: f32,
    },
    SetAmbience {
        active: bool,
        master_vol: f32,
        ambient_vol: f32,
        doctor_proximity: f32,
    },
    StopAll,
}

pub struct AudioDspHandle {
    tx: Mutex<Option<Sender<AudioCmd>>>,
    report: Mutex<AudioDeviceReport>,
}

impl AudioDspHandle {
    pub fn new() -> Self {
        let host = cpal::default_host();
        let mut device_name = "Default Audio Device".to_string();
        let mut sample_rate = 44_100u32;

        if let Some(dev) = host.default_output_device() {
            if let Ok(name) = dev.name() {
                device_name = name;
            }
            if let Ok(cfg) = dev.default_output_config() {
                sample_rate = cfg.sample_rate().0.clamp(22_050, 96_000);
            }
        }

        let (tx, rx) = mpsc::channel::<AudioCmd>();
        let (init_tx, init_rx) = mpsc::channel::<bool>();

        thread::Builder::new()
            .name("asylum-audio-dsp".to_string())
            .spawn(move || {
                let Ok((_stream, stream_handle)) = OutputStream::try_default() else {
                    let _ = init_tx.send(false);
                    return;
                };
                let _ = init_tx.send(true);

                let ambient_sink = Sink::try_new(&stream_handle).ok();
                let saw_sink = Sink::try_new(&stream_handle).ok();

                if let Some(ref s) = ambient_sink {
                    s.set_volume(0.0);
                    let samples = synthesize_asylum_drone(sample_rate, 6.0);
                    let buf = SamplesBuffer::new(1, sample_rate, samples).repeat_infinite();
                    s.append(buf);
                }
                if let Some(ref s) = saw_sink {
                    s.set_volume(0.0);
                    let samples = synthesize_doctor_saw(sample_rate, 2.0);
                    let buf = SamplesBuffer::new(1, sample_rate, samples).repeat_infinite();
                    s.append(buf);
                }

                while let Ok(cmd) = rx.recv() {
                    match cmd {
                        AudioCmd::PlaySfx { kind, volume, pan } => {
                            if volume <= 0.005 {
                                continue;
                            }
                            if let Ok(sink) = Sink::try_new(&stream_handle) {
                                sink.set_volume(volume.clamp(0.0, 1.5));
                                let mono = synthesize_sfx_by_kind(&kind, sample_rate);
                                let stereo = pan_mono_to_stereo(&mono, pan);
                                sink.append(SamplesBuffer::new(2, sample_rate, stereo));
                                sink.detach();
                            }
                        }
                        AudioCmd::SetAmbience {
                            active,
                            master_vol,
                            ambient_vol,
                            doctor_proximity,
                        } => {
                            let master = master_vol.clamp(0.0, 1.0);
                            if let Some(ref s) = ambient_sink {
                                let vol = if active {
                                    master * ambient_vol.clamp(0.0, 1.0) * 0.35
                                } else {
                                    0.0
                                };
                                s.set_volume(vol);
                            }
                            if let Some(ref s) = saw_sink {
                                let prox = doctor_proximity.clamp(0.0, 1.0);
                                let vol = if active { master * prox * prox * 0.25 } else { 0.0 };
                                s.set_volume(vol);
                            }
                        }
                        AudioCmd::StopAll => {
                            if let Some(ref s) = ambient_sink {
                                s.set_volume(0.0);
                            }
                            if let Some(ref s) = saw_sink {
                                s.set_volume(0.0);
                            }
                        }
                    }
                }
            })
            .ok();

        let initialized = init_rx.recv().unwrap_or(false);
        Self {
            tx: Mutex::new(if initialized { Some(tx) } else { None }),
            report: Mutex::new(AudioDeviceReport {
                initialized,
                device_name,
                sample_rate,
                backend: "FunDSP 0.20 + CPAL 0.15 + Rodio 0.20".to_string(),
            }),
        }
    }

    pub fn get_report(&self) -> AudioDeviceReport {
        let guard = self.report.lock().unwrap_or_else(|e| e.into_inner());
        AudioDeviceReport {
            initialized: guard.initialized,
            device_name: guard.device_name.clone(),
            sample_rate: guard.sample_rate,
            backend: guard.backend.clone(),
        }
    }

    fn send(&self, cmd: AudioCmd) -> bool {
        let guard = self.tx.lock().unwrap_or_else(|e| e.into_inner());
        if let Some(ref sender) = *guard {
            return sender.send(cmd).is_ok();
        }
        false
    }
}

fn pan_mono_to_stereo(mono: &[f32], pan: f32) -> Vec<f32> {
    let clamped = pan.clamp(-1.0, 1.0);
    let angle = (clamped + 1.0) * std::f32::consts::FRAC_PI_4;
    let gain_l = angle.cos();
    let gain_r = angle.sin();
    let mut stereo = Vec::with_capacity(mono.len() * 2);
    for &s in mono {
        stereo.push((s * gain_l).clamp(-1.0, 1.0));
        stereo.push((s * gain_r).clamp(-1.0, 1.0));
    }
    stereo
}

fn render_unit_mono(unit: &mut dyn AudioUnit, sample_rate: u32, duration_sec: f32) -> Vec<f32> {
    let total = ((sample_rate as f32) * duration_sec).max(64.0) as usize;
    unit.set_sample_rate(sample_rate as f64);
    let mut out = Vec::with_capacity(total);
    for i in 0..total {
        let t = (i as f32) / (sample_rate as f32);
        let fade_in = (t / 0.015).min(1.0);
        let fade_out = ((duration_sec - t) / 0.04).clamp(0.0, 1.0);
        let sample = unit.get_mono() * fade_in * fade_out;
        out.push(sample.clamp(-1.0, 1.0));
    }
    out
}

fn synthesize_asylum_drone(sample_rate: u32, duration_sec: f32) -> Vec<f32> {
    let mut graph = ((sine_hz(55.0) * 0.4 + sine_hz(57.2) * 0.35 + pink() * 0.18)
        >> lowpass_hz(210.0, 0.8))
        * 0.55;
    let total = ((sample_rate as f32) * duration_sec).max(256.0) as usize;
    graph.set_sample_rate(sample_rate as f64);
    let mut out = Vec::with_capacity(total);
    for i in 0..total {
        let phase = (i as f32) / (total as f32);
        let loop_crossfade = (phase * std::f32::consts::PI).sin().powf(0.15);
        out.push((graph.get_mono() * loop_crossfade).clamp(-1.0, 1.0));
    }
    out
}

fn synthesize_doctor_saw(sample_rate: u32, duration_sec: f32) -> Vec<f32> {
    let mut graph = ((saw_hz(92.0) * 0.45 + saw_hz(96.5) * 0.45 + noise() * 0.25)
        >> bandpass_hz(340.0, 1.4))
        * 0.5;
    render_unit_mono(&mut graph, sample_rate, duration_sec)
}

fn synthesize_sfx_by_kind(kind: &str, sample_rate: u32) -> Vec<f32> {
    match kind {
        "heartbeat" => {
            let mut unit = (sine_hz(48.0) >> lowpass_hz(140.0, 1.0)) * 0.85;
            let mut buf = render_unit_mono(&mut unit, sample_rate, 0.24);
            for (i, s) in buf.iter_mut().enumerate() {
                let t = i as f32 / sample_rate as f32;
                *s *= (-t * 14.0).exp();
            }
            buf
        }
        "footstep" | "player_step" => {
            let mut unit = (pink() >> lowpass_hz(420.0, 0.9)) * 0.7;
            let mut buf = render_unit_mono(&mut unit, sample_rate, 0.13);
            for (i, s) in buf.iter_mut().enumerate() {
                let t = i as f32 / sample_rate as f32;
                *s *= (-t * 22.0).exp();
            }
            buf
        }
        "door_creak" => {
            let mut unit = ((saw_hz(215.0) + sine_hz(328.0) * 0.4) >> bandpass_hz(680.0, 2.2)) * 0.35;
            render_unit_mono(&mut unit, sample_rate, 0.42)
        }
        "cabinet_latch" => {
            let mut unit = (noise() >> bandpass_hz(1450.0, 2.5)) * 0.6;
            let mut buf = render_unit_mono(&mut unit, sample_rate, 0.09);
            for (i, s) in buf.iter_mut().enumerate() {
                let t = i as f32 / sample_rate as f32;
                *s *= (-t * 32.0).exp();
            }
            buf
        }
        "spark" | "electrocution" => {
            let mut unit = (noise() >> highpass_hz(1800.0, 1.2)) * 0.65;
            render_unit_mono(&mut unit, sample_rate, 0.32)
        }
        _ => {
            // Crisp pickup / UI click transient
            let mut unit = ((sine_hz(740.0) * 0.5 + triangle_hz(1110.0) * 0.3)
                >> lowpass_hz(2400.0, 0.8))
                * 0.45;
            let mut buf = render_unit_mono(&mut unit, sample_rate, 0.14);
            for (i, s) in buf.iter_mut().enumerate() {
                let t = i as f32 / sample_rate as f32;
                *s *= (-t * 18.0).exp();
            }
            buf
        }
    }
}

#[tauri::command]
pub fn rust_audio_init(state: tauri::State<'_, AudioDspHandle>) -> AudioDeviceReport {
    state.get_report()
}

#[tauri::command]
pub fn rust_audio_play_sfx(
    state: tauri::State<'_, AudioDspHandle>,
    kind: String,
    volume: f32,
    pan: f32,
) -> bool {
    state.send(AudioCmd::PlaySfx { kind, volume, pan })
}

#[tauri::command]
pub fn rust_audio_set_ambience(
    state: tauri::State<'_, AudioDspHandle>,
    active: bool,
    master_vol: f32,
    ambient_vol: f32,
    doctor_proximity: f32,
) -> bool {
    state.send(AudioCmd::SetAmbience {
        active,
        master_vol,
        ambient_vol,
        doctor_proximity,
    })
}

#[tauri::command]
pub fn rust_audio_stop_all(state: tauri::State<'_, AudioDspHandle>) -> bool {
    state.send(AudioCmd::StopAll)
}
