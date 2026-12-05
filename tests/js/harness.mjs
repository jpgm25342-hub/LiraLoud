import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const REPO_ROOT = path.resolve(__dirname, '..', '..');

class MockClassList {
    constructor(el) {
        this._el = el;
        this._set = new Set();
    }
    _syncFromString(str) {
        this._set = new Set(String(str || '').split(/\s+/).filter(Boolean));
    }
    _syncToString() {
        this._el._className = Array.from(this._set).join(' ');
    }
    add(...cls) {
        cls.forEach(c => c && this._set.add(c));
        this._syncToString();
    }
    remove(...cls) {
        cls.forEach(c => this._set.delete(c));
        this._syncToString();
    }
    contains(c) {
        return this._set.has(c);
    }
    toggle(c, force) {
        const shouldAdd = typeof force === 'boolean' ? force : !this._set.has(c);
        if (shouldAdd) this._set.add(c);
        else this._set.delete(c);
        this._syncToString();
        return shouldAdd;
    }
}

export class MockElement {
    constructor(tagName = 'div', doc = null) {
        this.tagName = String(tagName || 'div').toUpperCase();
        this._doc = doc;
        this._id = '';
        this._className = '';
        this.classList = new MockClassList(this);
        this.style = { setProperty(k, v) { this[k] = v; }, removeProperty(k) { delete this[k]; } };
        this.dataset = {};
        this.attributes = {};
        this.children = [];
        this.options = [];
        this.parentNode = null;
        this.value = '';
        this.checked = false;
        this.disabled = false;
        this.innerText = '';
        this.textContent = '';
        this._innerHTML = '';
        this.offsetLeft = 0;
        this.offsetTop = 0;
        this.offsetHeight = 120;
        this.offsetWidth = 300;
        this.clientWidth = 800;
        this.clientHeight = 1000;
        this.width = 800;
        this.height = 1000;
        this.listeners = new Map();
        this._focused = false;
    }
    get id() { return this._id; }
    set id(val) {
        if (this._doc && this._id) this._doc._byId.delete(this._id);
        this._id = String(val || '');
        if (this._doc && this._id) this._doc._byId.set(this._id, this);
    }
    get className() { return this._className; }
    set className(val) {
        this._className = String(val || '');
        this.classList._syncFromString(this._className);
    }
    get innerHTML() { return this._innerHTML; }
    set innerHTML(val) {
        this._innerHTML = String(val || '');
        if (this._innerHTML === '') {
            this.children.forEach(ch => { ch.parentNode = null; });
            this.children = [];
        }
    }
    focus() { this._focused = true; }
    blur() { this._focused = false; }
    click() { if (typeof this.onclick === 'function') this.onclick({ stopPropagation() {}, preventDefault() {} }); }
    setAttribute(name, val) {
        this.attributes[name] = String(val);
        if (name === 'id') this.id = val;
        if (name === 'class') this.className = val;
    }
    getAttribute(name) {
        return name in this.attributes ? this.attributes[name] : null;
    }
    appendChild(child) {
        if (child.parentNode) child.remove();
        child.parentNode = this;
        this.children.push(child);
        if (this._doc && child.id) this._doc._byId.set(child.id, child);
        return child;
    }
    prepend(child) {
        if (child.parentNode) child.remove();
        child.parentNode = this;
        this.children.unshift(child);
        if (this._doc && child.id) this._doc._byId.set(child.id, child);
        return child;
    }
    remove() {
        if (this.parentNode) {
            const idx = this.parentNode.children.indexOf(this);
            if (idx !== -1) this.parentNode.children.splice(idx, 1);
            this.parentNode = null;
        }
        if (this._doc && this._id && this._doc._byId.get(this._id) === this) {
            this._doc._byId.delete(this._id);
        }
    }
    addEventListener(type, fn) {
        if (!this.listeners.has(type)) this.listeners.set(type, new Set());
        this.listeners.get(type).add(fn);
    }
    removeEventListener(type, fn) {
        this.listeners.get(type)?.delete(fn);
    }
    getBoundingClientRect() {
        return {
            left: this.offsetLeft,
            top: this.offsetTop,
            right: this.offsetLeft + this.clientWidth,
            bottom: this.offsetTop + this.clientHeight,
            width: this.clientWidth,
            height: this.clientHeight,
        };
    }
    querySelectorAll(selector) {
        return _buscarPorSelector(this.children, selector);
    }
    querySelector(selector) {
        return this.querySelectorAll(selector)[0] || null;
    }
}

function _coincideSelector(el, selector) {
    const s = String(selector || '').trim();
    if (!s) return false;
    if (s.startsWith('.')) return el.classList.contains(s.slice(1));
    if (s.startsWith('#')) return el.id === s.slice(1);
    const attrChecked = s.match(/^([a-z]+)\[name="([^"]+)"\]:checked$/i);
    if (attrChecked) {
        return el.tagName === attrChecked[1].toUpperCase()
            && el.getAttribute('name') === attrChecked[2]
            && Boolean(el.checked);
    }
    const attrOnly = s.match(/^\[([a-zA-Z0-9_-]+)\]$/);
    if (attrOnly) return el.getAttribute(attrOnly[1]) !== null;
    return el.tagName === s.toUpperCase();
}

function _buscarPorSelector(raices, selector) {
    const out = [];
    const stack = [...raices];
    while (stack.length > 0) {
        const cur = stack.shift();
        if (_coincideSelector(cur, selector)) out.push(cur);
        if (cur.children && cur.children.length > 0) {
            stack.unshift(...cur.children);
        }
    }
    return out;
}

export function crearDocumentoMock() {
    const doc = {
        _byId: new Map(),
        _listeners: new Map(),
        readyState: 'complete',
        body: null,
        createElement(tag) { return new MockElement(tag, doc); },
        getElementById(id) { return doc._byId.get(String(id)) || null; },
        querySelectorAll(selector) { return _buscarPorSelector(doc.body ? [doc.body] : [], selector); },
        querySelector(selector) { return doc.querySelectorAll(selector)[0] || null; },
        addEventListener(type, fn) {
            if (!doc._listeners.has(type)) doc._listeners.set(type, new Set());
            doc._listeners.get(type).add(fn);
        },
        removeEventListener(type, fn) { doc._listeners.get(type)?.delete(fn); },
        registrarElemento(tag, id, props = {}) {
            const el = doc.createElement(tag);
            if (id) el.id = id;
            Object.entries(props).forEach(([k, v]) => {
                if (k === 'className') el.className = v;
                else if (k === 'attrs') Object.entries(v).forEach(([ak, av]) => el.setAttribute(ak, av));
                else el[k] = v;
            });
            doc.body.appendChild(el);
            return el;
        },
    };
    doc.body = new MockElement('body', doc);
    return doc;
}

export function crearLocalStorageMock() {
    const store = new Map();
    return {
        getItem(k) { return store.has(String(k)) ? store.get(String(k)) : null; },
        setItem(k, v) { store.set(String(k), String(v)); },
        removeItem(k) { store.delete(String(k)); },
        clear() { store.clear(); },
    };
}

export function crearRelojFalso() {
    let ahora = 0;
    let nextId = 1;
    const timers = new Map();
    const rafs = new Map();

    return {
        get ahora() { return ahora; },
        setTimeout(fn, delay = 0, ...args) {
            const id = nextId++;
            timers.set(id, { id, fn, args, due: ahora + Math.max(0, Number(delay) || 0), interval: null });
            return id;
        },
        clearTimeout(id) { timers.delete(id); },
        setInterval(fn, delay = 16, ...args) {
            const id = nextId++;
            const step = Math.max(1, Number(delay) || 16);
            timers.set(id, { id, fn, args, due: ahora + step, interval: step });
            return id;
        },
        clearInterval(id) { timers.delete(id); },
        requestAnimationFrame(fn) {
            const id = nextId++;
            rafs.set(id, fn);
            return id;
        },
        cancelAnimationFrame(id) { rafs.delete(id); },
        avanzar(ms) {
            const target = ahora + Math.max(0, Number(ms) || 0);
            while (true) {
                let elegido = null;
                for (const t of timers.values()) {
                    if (t.due <= target && (!elegido || t.due < elegido.due)) elegido = t;
                }
                if (!elegido) break;
                ahora = elegido.due;
                if (elegido.interval !== null) {
                    elegido.due = ahora + elegido.interval;
                } else {
                    timers.delete(elegido.id);
                }
                elegido.fn(...elegido.args);
            }
            ahora = target;
        },
        ejecutarFrame(deltaMs = 16) {
            ahora += deltaMs;
            const cola = Array.from(rafs.entries());
            rafs.clear();
            for (const [, fn] of cola) fn(ahora);
        },
        pendientes() { return timers.size + rafs.size; },
    };
}

class MockAudioParam {
    constructor(val = 0) {
        this.value = val;
        this.history = [];
    }
    setValueAtTime(v, t) { this.value = v; this.history.push({ op: 'setValueAtTime', v, t }); }
    setTargetAtTime(v, t, tc) { this.value = v; this.history.push({ op: 'setTargetAtTime', v, t, tc }); }
}

class MockAudioNode {
    constructor(tipo) {
        this._tipo = tipo;
        this.connectedTo = [];
    }
    connect(dest) { this.connectedTo.push(dest); return dest; }
    disconnect() { this.connectedTo = []; }
}

export class MockAudioContext {
    constructor() {
        this.state = 'running';
        this.currentTime = 0;
        this.sampleRate = 24000;
        this.destination = new MockAudioNode('destination');
        this.createdSources = [];
        this.createdFilters = [];
        this.createdGains = [];
        this.createdCompressors = [];
    }
    createGain() {
        const g = new MockAudioNode('gain');
        g.gain = new MockAudioParam(1.0);
        this.createdGains.push(g);
        return g;
    }
    createBiquadFilter() {
        const f = new MockAudioNode('biquad');
        f.type = 'peaking';
        f.frequency = new MockAudioParam(1000);
        f.Q = new MockAudioParam(1.0);
        f.gain = new MockAudioParam(0);
        this.createdFilters.push(f);
        return f;
    }
    createDynamicsCompressor() {
        const c = new MockAudioNode('compressor');
        c.threshold = new MockAudioParam(-24);
        c.knee = new MockAudioParam(30);
        c.ratio = new MockAudioParam(12);
        c.attack = new MockAudioParam(0.003);
        c.release = new MockAudioParam(0.25);
        this.createdCompressors.push(c);
        return c;
    }
    createBuffer(channels, length, sampleRate) {
        const data = new Float32Array(length);
        return {
            numberOfChannels: channels,
            length,
            sampleRate,
            duration: length / sampleRate,
            getChannelData: () => data,
        };
    }
    createBufferSource() {
        const s = new MockAudioNode('source');
        s.buffer = null;
        s.playbackRate = new MockAudioParam(1.0);
        s.startedAt = null;
        s.stopped = false;
        s.onended = null;
        s.start = (when = 0) => { s.startedAt = when; };
        s.stop = () => { s.stopped = true; };
        this.createdSources.push(s);
        return s;
    }
    resume() { this.state = 'running'; return Promise.resolve(); }
    suspend() { this.state = 'suspended'; return Promise.resolve(); }
    close() { this.state = 'closed'; return Promise.resolve(); }
}

class MockMediaRecorder {
    constructor(stream) {
        this.stream = stream;
        this.state = 'inactive';
        this.ondataavailable = null;
        this.onstop = null;
    }
    start() { this.state = 'recording'; }
    stop() {
        this.state = 'inactive';
        if (typeof this.ondataavailable === 'function') this.ondataavailable({ data: new Uint8Array([1, 2, 3]) });
        if (typeof this.onstop === 'function') this.onstop();
    }
}

class MockFileReader {
    constructor() { this.result = null; this.onloadend = null; this.onload = null; }
    readAsDataURL(blob) {
        this.result = 'data:audio/wav;base64,UklGRg==';
        if (typeof this.onload === 'function') this.onload({ target: this });
        if (typeof this.onloadend === 'function') this.onloadend({ target: this });
    }
}

export function crearEntornoJS({
    api = null,
    globals = {},
    silenciarLog = true,
    usarFakeTimers = false,
} = {}) {
    const document = crearDocumentoMock();
    const localStorage = crearLocalStorageMock();
    const winListeners = new Map();
    const reloj = usarFakeTimers ? crearRelojFalso() : null;

    const consoleMock = silenciarLog
        ? { log() {}, warn() {}, error() {}, info() {}, debug() {} }
        : console;

    const speechSynthesisMock = {
        speaking: false,
        cancelled: 0,
        utterances: [],
        cancel() { this.speaking = false; this.cancelled += 1; },
        speak(u) { this.speaking = true; this.utterances.push(u); },
        getVoices() { return []; },
    };

    const sandbox = {
        console: consoleMock,
        document,
        localStorage,
        innerWidth: 1280,
        innerHeight: 800,
        location: { href: 'http://localhost/', _reloaded: 0, reload() { this._reloaded += 1; } },
        performance: { now: () => (reloj ? reloj.ahora : Date.now()) },
        AudioContext: MockAudioContext,
        webkitAudioContext: MockAudioContext,
        MediaRecorder: MockMediaRecorder,
        FileReader: MockFileReader,
        speechSynthesis: speechSynthesisMock,
        SpeechSynthesisUtterance: class { constructor(t) { this.text = t; } },
        CustomEvent: class { constructor(type, opts = {}) { this.type = type; this.detail = opts.detail; } },
        atob: (b64) => Buffer.from(String(b64), 'base64').toString('binary'),
        btoa: (str) => Buffer.from(String(str), 'binary').toString('base64'),
        setTimeout: reloj ? (...a) => reloj.setTimeout(...a) : setTimeout,
        clearTimeout: reloj ? (...a) => reloj.clearTimeout(...a) : clearTimeout,
        setInterval: reloj ? (...a) => reloj.setInterval(...a) : setInterval,
        clearInterval: reloj ? (...a) => reloj.clearInterval(...a) : clearInterval,
        requestAnimationFrame: reloj ? (...a) => reloj.requestAnimationFrame(...a) : () => 1,
        cancelAnimationFrame: reloj ? (...a) => reloj.cancelAnimationFrame(...a) : () => {},
        queueMicrotask,
        Promise,
        Proxy,
        Reflect,
        WeakSet,
        Map,
        Set,
        JSON,
        Math,
        Date,
        RegExp,
        Array,
        Object,
        Number,
        String,
        Boolean,
        Error,
        Float32Array,
        Int16Array,
        Uint8Array,
        DataView,
        ArrayBuffer,
        parseInt,
        parseFloat,
        isNaN,
        addEventListener(type, fn) {
            if (!winListeners.has(type)) winListeners.set(type, new Set());
            winListeners.get(type).add(fn);
        },
        removeEventListener(type, fn) {
            winListeners.get(type)?.delete(fn);
        },
        dispatchEvent(evt) {
            const type = typeof evt === 'string' ? evt : evt?.type;
            const fns = winListeners.get(type);
            if (fns) fns.forEach(fn => fn(evt));
        },
        _winListeners: winListeners,
        ...globals,
    };

    if (api !== null) {
        sandbox.pywebview = { api, _returnValuesCallbacks: {} };
    }

    sandbox.window = sandbox;
    sandbox.self = sandbox;
    sandbox.globalThis = sandbox;

    const context = vm.createContext(sandbox);
    return { context, window: sandbox, document, localStorage, reloj };
}

export function cargarScript(context, rutaRelativa) {
    const fullPath = path.join(REPO_ROOT, rutaRelativa);
    const code = fs.readFileSync(fullPath, 'utf-8');
    vm.runInContext(code, context, { filename: fullPath });
}
