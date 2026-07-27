// Sistema de Audio Web - Soporte para Instrumentos Personalizados
class AudioEngine {
    constructor() {
        this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
        this.baseFrequency = 262;
        this.instrumentSamples = {};
        this.useCustomInstrument = false;
        this.instrumentName = 'Síntesis Predeterminada';
    }

    // ===== SISTEMA DE SAMPLES =====
    async loadSample(note, file) {
        try {
            const arrayBuffer = await file.arrayBuffer();
            const audioBuffer = await this.audioContext.decodeAudioData(arrayBuffer);
            this.instrumentSamples[note] = audioBuffer;
            return true;
        } catch (error) {
            console.error(`Error cargando sample de ${note}:`, error);
            return false;
        }
    }

    playSample(note, duration = null) {
        if (!this.instrumentSamples[note]) {
            console.warn(`No sample disponible para ${note}, usando síntesis`);
            this.playNote(note, duration || 0.5);
            return;
        }

        const audioBuffer = this.instrumentSamples[note];
        const source = this.audioContext.createBufferSource();
        const gain = this.audioContext.createGain();

        source.buffer = audioBuffer;
        
        const now = this.audioContext.currentTime;
        if (duration) {
            gain.gain.setValueAtTime(1, now);
            gain.gain.exponentialRampToValueAtTime(0.01, now + duration);
        }

        source.connect(gain);
        gain.connect(this.audioContext.destination);
        source.start(0);
        
        if (duration) {
            source.stop(this.audioContext.currentTime + duration);
        }
    }

    clearSamples() {
        this.instrumentSamples = {};
        this.useCustomInstrument = false;
    }

    // ===== SÍNTESIS DE AUDIO =====

    getNoteFrequency(noteName) {
        const notes = {
            'C': 262, 'C#': 277, 'D': 294, 'D#': 311, 'E': 330, 'F': 349,
            'F#': 370, 'G': 392, 'G#': 415, 'A': 440, 'A#': 466, 'B': 494,
            'C2': 524, 'C#2': 554, 'D2': 588, 'D#2': 622, 'E2': 660, 'F2': 698,
            'F#2': 740, 'G2': 784, 'G#2': 831, 'A2': 880, 'A#2': 932, 'B2': 988
        };
        return notes[noteName] || 440;
    }

    createOscillator(frequency, duration, type = 'sine', time = null) {
        const now = time || this.audioContext.currentTime;
        const osc = this.audioContext.createOscillator();
        const gain = this.audioContext.createGain();

        osc.type = type;
        osc.frequency.value = frequency;
        
        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(0.3, now + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.2, now + 0.1);
        gain.gain.setValueAtTime(0.2, now + duration - 0.1);
        gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

        osc.connect(gain);
        gain.connect(this.audioContext.destination);

        return { osc, gain, startTime: now, duration };
    }

    playNote(noteName, duration = 0.5) {
        if (this.useCustomInstrument && this.instrumentSamples[noteName]) {
            this.playSample(noteName, duration);
        } else {
            const frequency = this.getNoteFrequency(noteName);
            const { osc } = this.createOscillator(frequency, duration);
            osc.start(this.audioContext.currentTime);
            osc.stop(this.audioContext.currentTime + duration);
        }
    }

    playChord(noteNames, duration = 1) {
        if (this.useCustomInstrument) {
            const delayBetween = 0.05;
            let currentTime = this.audioContext.currentTime;
            
            noteNames.forEach((noteName) => {
                if (this.instrumentSamples[noteName]) {
                    const source = this.audioContext.createBufferSource();
                    const gain = this.audioContext.createGain();
                    
                    source.buffer = this.instrumentSamples[noteName];
                    gain.gain.setValueAtTime(1, currentTime);
                    gain.gain.exponentialRampToValueAtTime(0.01, currentTime + duration);
                    
                    source.connect(gain);
                    gain.connect(this.audioContext.destination);
                    source.start(currentTime);
                    source.stop(currentTime + duration);
                    
                    currentTime += delayBetween;
                } else {
                    const frequency = this.getNoteFrequency(noteName);
                    const { osc } = this.createOscillator(frequency, duration, 'sine', currentTime);
                    osc.start(currentTime);
                    osc.stop(currentTime + duration);
                    currentTime += delayBetween;
                }
            });
        } else {
            const now = this.audioContext.currentTime;
            noteNames.forEach(noteName => {
                const frequency = this.getNoteFrequency(noteName);
                const { osc } = this.createOscillator(frequency, duration, 'sine', now);
                osc.start(now);
                osc.stop(now + duration);
            });
        }
    }

    playMelodicInterval(note1, note2, noteDuration = 0.5, delay = 0.1) {
        this.playNote(note1, noteDuration);
        setTimeout(() => {
            this.playNote(note2, noteDuration);
        }, (noteDuration + delay) * 1000);
    }

    playHarmonicInterval(note1, note2, duration = 1) {
        this.playChord([note1, note2], duration);
    }

    playNoteAtTime(noteName, duration, startTime) {
        if (this.useCustomInstrument && this.instrumentSamples[noteName]) {
            const source = this.audioContext.createBufferSource();
            const gain = this.audioContext.createGain();
            
            source.buffer = this.instrumentSamples[noteName];
            gain.gain.setValueAtTime(1, startTime);
            gain.gain.exponentialRampToValueAtTime(0.01, startTime + duration);
            
            source.connect(gain);
            gain.connect(this.audioContext.destination);
            source.start(startTime);
            source.stop(startTime + duration);
        } else {
            const frequency = this.getNoteFrequency(noteName);
            const { osc } = this.createOscillator(frequency, duration, 'sine', startTime);
            osc.start(startTime);
            osc.stop(startTime + duration);
        }
    }

    async playScaleSequential(rootNote, mode = 'major', octaves = 1) {
        const intervals = {
            'major': [0, 2, 4, 5, 7, 9, 11, 12],
            'minor': [0, 2, 3, 5, 7, 8, 10, 12]
        };

        const noteNames = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
        const rootIndex = noteNames.indexOf(rootNote);
        const pattern = intervals[mode];
        const duration = 0.3;
        const delay = 0.05;

        return new Promise(resolve => {
            let currentTime = this.audioContext.currentTime;

            for (let i = 0; i < pattern.length; i++) {
                const noteIndex = (rootIndex + pattern[i]) % 12;
                let noteName = noteNames[noteIndex];
                
                if (pattern[i] >= 12) {
                    noteName += '2';
                }

                this.playNoteAtTime(noteName, duration, currentTime);
                currentTime += duration + delay;
            }

            setTimeout(resolve, (duration + delay) * pattern.length + 200);
        });
    }

    getChordNotes(root, chordType) {
        const intervals = {
            'major': [0, 4, 7],
            'minor': [0, 3, 7],
            'dominant': [0, 4, 7, 10],
            'maj7': [0, 4, 7, 11],
            'min7': [0, 3, 7, 10],
            'min7b5': [0, 3, 6, 10],
            'dim': [0, 3, 6],
            'aug': [0, 4, 8]
        };

        const noteNames = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
        const rootIndex = noteNames.indexOf(root);
        const pattern = intervals[chordType] || intervals['major'];

        return pattern.map(interval => {
            const noteIndex = (rootIndex + interval) % 12;
            return noteNames[noteIndex];
        });
    }

    playChordAtTime(noteNames, duration, startTime) {
        if (this.useCustomInstrument) {
            noteNames.forEach((noteName, index) => {
                this.playNoteAtTime(noteName, duration, startTime + index * 0.05);
            });
        } else {
            noteNames.forEach(noteName => {
                const frequency = this.getNoteFrequency(noteName);
                const { osc } = this.createOscillator(frequency, duration, 'sine', startTime);
                osc.start(startTime);
                osc.stop(startTime + duration);
            });
        }
    }

    playChordWithDuration(noteNames, duration) {
        return new Promise(resolve => {
            this.playChordAtTime(noteNames, duration, this.audioContext.currentTime);
            setTimeout(resolve, (duration * 1000) + 100);
        });
    }

    playProgression(progression, duration = 0.8, delayBetween = 0.2) {
        let currentTime = this.audioContext.currentTime;

        progression.forEach(({ root, type }) => {
            const notes = this.getChordNotes(root, type);
            this.playChordAtTime(notes, duration, currentTime);
            currentTime += duration + delayBetween;
        });
    }

    async playNoteOverChord(chordRoot, chordType, noteNumber, duration = 1.5) {
        const notes = this.getChordNotes(chordRoot, chordType);
        const now = this.audioContext.currentTime;
        const melodicDuration = 0.8;

        this.playChordAtTime(notes, duration, now);
        
        await new Promise(resolve => {
            setTimeout(() => {
                const noteToPlay = notes[noteNumber % notes.length];
                this.playNoteAtTime(noteToPlay, melodicDuration, this.audioContext.currentTime);
                setTimeout(resolve, melodicDuration * 1000);
            }, 1500);
        });
    }
}

const audioEngine = new AudioEngine();
