var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// .wrangler/tmp/pages-qBikrk/functionsWorker-0.9949015841186934.mjs
import { Writable } from "node:stream";
import { EventEmitter } from "node:events";
var __defProp2 = Object.defineProperty;
var __name2 = /* @__PURE__ */ __name((target, value) => __defProp2(target, "name", { value, configurable: true }), "__name");
// @__NO_SIDE_EFFECTS__
function createNotImplementedError(name) {
  return new Error(`[unenv] ${name} is not implemented yet!`);
}
__name(createNotImplementedError, "createNotImplementedError");
__name2(createNotImplementedError, "createNotImplementedError");
// @__NO_SIDE_EFFECTS__
function notImplemented(name) {
  const fn = /* @__PURE__ */ __name2(() => {
    throw /* @__PURE__ */ createNotImplementedError(name);
  }, "fn");
  return Object.assign(fn, { __unenv__: true });
}
__name(notImplemented, "notImplemented");
__name2(notImplemented, "notImplemented");
// @__NO_SIDE_EFFECTS__
function notImplementedClass(name) {
  return class {
    __unenv__ = true;
    constructor() {
      throw new Error(`[unenv] ${name} is not implemented yet!`);
    }
  };
}
__name(notImplementedClass, "notImplementedClass");
__name2(notImplementedClass, "notImplementedClass");
var _timeOrigin = globalThis.performance?.timeOrigin ?? Date.now();
var _performanceNow = globalThis.performance?.now ? globalThis.performance.now.bind(globalThis.performance) : () => Date.now() - _timeOrigin;
var nodeTiming = {
  name: "node",
  entryType: "node",
  startTime: 0,
  duration: 0,
  nodeStart: 0,
  v8Start: 0,
  bootstrapComplete: 0,
  environment: 0,
  loopStart: 0,
  loopExit: 0,
  idleTime: 0,
  uvMetricsInfo: {
    loopCount: 0,
    events: 0,
    eventsWaiting: 0
  },
  detail: void 0,
  toJSON() {
    return this;
  }
};
var PerformanceEntry = class {
  static {
    __name(this, "PerformanceEntry");
  }
  static {
    __name2(this, "PerformanceEntry");
  }
  __unenv__ = true;
  detail;
  entryType = "event";
  name;
  startTime;
  constructor(name, options) {
    this.name = name;
    this.startTime = options?.startTime || _performanceNow();
    this.detail = options?.detail;
  }
  get duration() {
    return _performanceNow() - this.startTime;
  }
  toJSON() {
    return {
      name: this.name,
      entryType: this.entryType,
      startTime: this.startTime,
      duration: this.duration,
      detail: this.detail
    };
  }
};
var PerformanceMark = class PerformanceMark2 extends PerformanceEntry {
  static {
    __name(this, "PerformanceMark2");
  }
  static {
    __name2(this, "PerformanceMark");
  }
  entryType = "mark";
  constructor() {
    super(...arguments);
  }
  get duration() {
    return 0;
  }
};
var PerformanceMeasure = class extends PerformanceEntry {
  static {
    __name(this, "PerformanceMeasure");
  }
  static {
    __name2(this, "PerformanceMeasure");
  }
  entryType = "measure";
};
var PerformanceResourceTiming = class extends PerformanceEntry {
  static {
    __name(this, "PerformanceResourceTiming");
  }
  static {
    __name2(this, "PerformanceResourceTiming");
  }
  entryType = "resource";
  serverTiming = [];
  connectEnd = 0;
  connectStart = 0;
  decodedBodySize = 0;
  domainLookupEnd = 0;
  domainLookupStart = 0;
  encodedBodySize = 0;
  fetchStart = 0;
  initiatorType = "";
  name = "";
  nextHopProtocol = "";
  redirectEnd = 0;
  redirectStart = 0;
  requestStart = 0;
  responseEnd = 0;
  responseStart = 0;
  secureConnectionStart = 0;
  startTime = 0;
  transferSize = 0;
  workerStart = 0;
  responseStatus = 0;
};
var PerformanceObserverEntryList = class {
  static {
    __name(this, "PerformanceObserverEntryList");
  }
  static {
    __name2(this, "PerformanceObserverEntryList");
  }
  __unenv__ = true;
  getEntries() {
    return [];
  }
  getEntriesByName(_name, _type) {
    return [];
  }
  getEntriesByType(type) {
    return [];
  }
};
var Performance = class {
  static {
    __name(this, "Performance");
  }
  static {
    __name2(this, "Performance");
  }
  __unenv__ = true;
  timeOrigin = _timeOrigin;
  eventCounts = /* @__PURE__ */ new Map();
  _entries = [];
  _resourceTimingBufferSize = 0;
  navigation = void 0;
  timing = void 0;
  timerify(_fn, _options) {
    throw /* @__PURE__ */ createNotImplementedError("Performance.timerify");
  }
  get nodeTiming() {
    return nodeTiming;
  }
  eventLoopUtilization() {
    return {};
  }
  markResourceTiming() {
    return new PerformanceResourceTiming("");
  }
  onresourcetimingbufferfull = null;
  now() {
    if (this.timeOrigin === _timeOrigin) {
      return _performanceNow();
    }
    return Date.now() - this.timeOrigin;
  }
  clearMarks(markName) {
    this._entries = markName ? this._entries.filter((e) => e.name !== markName) : this._entries.filter((e) => e.entryType !== "mark");
  }
  clearMeasures(measureName) {
    this._entries = measureName ? this._entries.filter((e) => e.name !== measureName) : this._entries.filter((e) => e.entryType !== "measure");
  }
  clearResourceTimings() {
    this._entries = this._entries.filter((e) => e.entryType !== "resource" || e.entryType !== "navigation");
  }
  getEntries() {
    return this._entries;
  }
  getEntriesByName(name, type) {
    return this._entries.filter((e) => e.name === name && (!type || e.entryType === type));
  }
  getEntriesByType(type) {
    return this._entries.filter((e) => e.entryType === type);
  }
  mark(name, options) {
    const entry = new PerformanceMark(name, options);
    this._entries.push(entry);
    return entry;
  }
  measure(measureName, startOrMeasureOptions, endMark) {
    let start;
    let end;
    if (typeof startOrMeasureOptions === "string") {
      start = this.getEntriesByName(startOrMeasureOptions, "mark")[0]?.startTime;
      end = this.getEntriesByName(endMark, "mark")[0]?.startTime;
    } else {
      start = Number.parseFloat(startOrMeasureOptions?.start) || this.now();
      end = Number.parseFloat(startOrMeasureOptions?.end) || this.now();
    }
    const entry = new PerformanceMeasure(measureName, {
      startTime: start,
      detail: {
        start,
        end
      }
    });
    this._entries.push(entry);
    return entry;
  }
  setResourceTimingBufferSize(maxSize) {
    this._resourceTimingBufferSize = maxSize;
  }
  addEventListener(type, listener, options) {
    throw /* @__PURE__ */ createNotImplementedError("Performance.addEventListener");
  }
  removeEventListener(type, listener, options) {
    throw /* @__PURE__ */ createNotImplementedError("Performance.removeEventListener");
  }
  dispatchEvent(event) {
    throw /* @__PURE__ */ createNotImplementedError("Performance.dispatchEvent");
  }
  toJSON() {
    return this;
  }
};
var PerformanceObserver = class {
  static {
    __name(this, "PerformanceObserver");
  }
  static {
    __name2(this, "PerformanceObserver");
  }
  __unenv__ = true;
  static supportedEntryTypes = [];
  _callback = null;
  constructor(callback) {
    this._callback = callback;
  }
  takeRecords() {
    return [];
  }
  disconnect() {
    throw /* @__PURE__ */ createNotImplementedError("PerformanceObserver.disconnect");
  }
  observe(options) {
    throw /* @__PURE__ */ createNotImplementedError("PerformanceObserver.observe");
  }
  bind(fn) {
    return fn;
  }
  runInAsyncScope(fn, thisArg, ...args) {
    return fn.call(thisArg, ...args);
  }
  asyncId() {
    return 0;
  }
  triggerAsyncId() {
    return 0;
  }
  emitDestroy() {
    return this;
  }
};
var performance = globalThis.performance && "addEventListener" in globalThis.performance ? globalThis.performance : new Performance();
if (!("__unenv__" in performance)) {
  const proto = Performance.prototype;
  for (const key of Object.getOwnPropertyNames(proto)) {
    if (key !== "constructor" && !(key in performance)) {
      const desc = Object.getOwnPropertyDescriptor(proto, key);
      if (desc) {
        Object.defineProperty(performance, key, desc);
      }
    }
  }
}
globalThis.performance = performance;
globalThis.Performance = Performance;
globalThis.PerformanceEntry = PerformanceEntry;
globalThis.PerformanceMark = PerformanceMark;
globalThis.PerformanceMeasure = PerformanceMeasure;
globalThis.PerformanceObserver = PerformanceObserver;
globalThis.PerformanceObserverEntryList = PerformanceObserverEntryList;
globalThis.PerformanceResourceTiming = PerformanceResourceTiming;
var noop_default = Object.assign(() => {
}, { __unenv__: true });
var _console = globalThis.console;
var _ignoreErrors = true;
var _stderr = new Writable();
var _stdout = new Writable();
var log = _console?.log ?? noop_default;
var info = _console?.info ?? log;
var trace = _console?.trace ?? info;
var debug = _console?.debug ?? log;
var table = _console?.table ?? log;
var error = _console?.error ?? log;
var warn = _console?.warn ?? error;
var createTask = _console?.createTask ?? /* @__PURE__ */ notImplemented("console.createTask");
var clear = _console?.clear ?? noop_default;
var count = _console?.count ?? noop_default;
var countReset = _console?.countReset ?? noop_default;
var dir = _console?.dir ?? noop_default;
var dirxml = _console?.dirxml ?? noop_default;
var group = _console?.group ?? noop_default;
var groupEnd = _console?.groupEnd ?? noop_default;
var groupCollapsed = _console?.groupCollapsed ?? noop_default;
var profile = _console?.profile ?? noop_default;
var profileEnd = _console?.profileEnd ?? noop_default;
var time = _console?.time ?? noop_default;
var timeEnd = _console?.timeEnd ?? noop_default;
var timeLog = _console?.timeLog ?? noop_default;
var timeStamp = _console?.timeStamp ?? noop_default;
var Console = _console?.Console ?? /* @__PURE__ */ notImplementedClass("console.Console");
var _times = /* @__PURE__ */ new Map();
var _stdoutErrorHandler = noop_default;
var _stderrErrorHandler = noop_default;
var workerdConsole = globalThis["console"];
var {
  assert,
  clear: clear2,
  // @ts-expect-error undocumented public API
  context,
  count: count2,
  countReset: countReset2,
  // @ts-expect-error undocumented public API
  createTask: createTask2,
  debug: debug2,
  dir: dir2,
  dirxml: dirxml2,
  error: error2,
  group: group2,
  groupCollapsed: groupCollapsed2,
  groupEnd: groupEnd2,
  info: info2,
  log: log2,
  profile: profile2,
  profileEnd: profileEnd2,
  table: table2,
  time: time2,
  timeEnd: timeEnd2,
  timeLog: timeLog2,
  timeStamp: timeStamp2,
  trace: trace2,
  warn: warn2
} = workerdConsole;
Object.assign(workerdConsole, {
  Console,
  _ignoreErrors,
  _stderr,
  _stderrErrorHandler,
  _stdout,
  _stdoutErrorHandler,
  _times
});
var console_default = workerdConsole;
globalThis.console = console_default;
var hrtime = /* @__PURE__ */ Object.assign(/* @__PURE__ */ __name2(/* @__PURE__ */ __name(function hrtime2(startTime) {
  const now = Date.now();
  const seconds = Math.trunc(now / 1e3);
  const nanos = now % 1e3 * 1e6;
  if (startTime) {
    let diffSeconds = seconds - startTime[0];
    let diffNanos = nanos - startTime[0];
    if (diffNanos < 0) {
      diffSeconds = diffSeconds - 1;
      diffNanos = 1e9 + diffNanos;
    }
    return [diffSeconds, diffNanos];
  }
  return [seconds, nanos];
}, "hrtime2"), "hrtime"), { bigint: /* @__PURE__ */ __name2(/* @__PURE__ */ __name(function bigint() {
  return BigInt(Date.now() * 1e6);
}, "bigint"), "bigint") });
var ReadStream = class {
  static {
    __name(this, "ReadStream");
  }
  static {
    __name2(this, "ReadStream");
  }
  fd;
  isRaw = false;
  isTTY = false;
  constructor(fd) {
    this.fd = fd;
  }
  setRawMode(mode) {
    this.isRaw = mode;
    return this;
  }
};
var WriteStream = class {
  static {
    __name(this, "WriteStream");
  }
  static {
    __name2(this, "WriteStream");
  }
  fd;
  columns = 80;
  rows = 24;
  isTTY = false;
  constructor(fd) {
    this.fd = fd;
  }
  clearLine(dir3, callback) {
    callback && callback();
    return false;
  }
  clearScreenDown(callback) {
    callback && callback();
    return false;
  }
  cursorTo(x, y, callback) {
    callback && typeof callback === "function" && callback();
    return false;
  }
  moveCursor(dx, dy, callback) {
    callback && callback();
    return false;
  }
  getColorDepth(env2) {
    return 1;
  }
  hasColors(count3, env2) {
    return false;
  }
  getWindowSize() {
    return [this.columns, this.rows];
  }
  write(str, encoding, cb) {
    if (str instanceof Uint8Array) {
      str = new TextDecoder().decode(str);
    }
    try {
      console.log(str);
    } catch {
    }
    cb && typeof cb === "function" && cb();
    return false;
  }
};
var NODE_VERSION = "22.14.0";
var Process = class _Process extends EventEmitter {
  static {
    __name(this, "_Process");
  }
  static {
    __name2(this, "Process");
  }
  env;
  hrtime;
  nextTick;
  constructor(impl) {
    super();
    this.env = impl.env;
    this.hrtime = impl.hrtime;
    this.nextTick = impl.nextTick;
    for (const prop of [...Object.getOwnPropertyNames(_Process.prototype), ...Object.getOwnPropertyNames(EventEmitter.prototype)]) {
      const value = this[prop];
      if (typeof value === "function") {
        this[prop] = value.bind(this);
      }
    }
  }
  // --- event emitter ---
  emitWarning(warning, type, code) {
    console.warn(`${code ? `[${code}] ` : ""}${type ? `${type}: ` : ""}${warning}`);
  }
  emit(...args) {
    return super.emit(...args);
  }
  listeners(eventName) {
    return super.listeners(eventName);
  }
  // --- stdio (lazy initializers) ---
  #stdin;
  #stdout;
  #stderr;
  get stdin() {
    return this.#stdin ??= new ReadStream(0);
  }
  get stdout() {
    return this.#stdout ??= new WriteStream(1);
  }
  get stderr() {
    return this.#stderr ??= new WriteStream(2);
  }
  // --- cwd ---
  #cwd = "/";
  chdir(cwd2) {
    this.#cwd = cwd2;
  }
  cwd() {
    return this.#cwd;
  }
  // --- dummy props and getters ---
  arch = "";
  platform = "";
  argv = [];
  argv0 = "";
  execArgv = [];
  execPath = "";
  title = "";
  pid = 200;
  ppid = 100;
  get version() {
    return `v${NODE_VERSION}`;
  }
  get versions() {
    return { node: NODE_VERSION };
  }
  get allowedNodeEnvironmentFlags() {
    return /* @__PURE__ */ new Set();
  }
  get sourceMapsEnabled() {
    return false;
  }
  get debugPort() {
    return 0;
  }
  get throwDeprecation() {
    return false;
  }
  get traceDeprecation() {
    return false;
  }
  get features() {
    return {};
  }
  get release() {
    return {};
  }
  get connected() {
    return false;
  }
  get config() {
    return {};
  }
  get moduleLoadList() {
    return [];
  }
  constrainedMemory() {
    return 0;
  }
  availableMemory() {
    return 0;
  }
  uptime() {
    return 0;
  }
  resourceUsage() {
    return {};
  }
  // --- noop methods ---
  ref() {
  }
  unref() {
  }
  // --- unimplemented methods ---
  umask() {
    throw /* @__PURE__ */ createNotImplementedError("process.umask");
  }
  getBuiltinModule() {
    return void 0;
  }
  getActiveResourcesInfo() {
    throw /* @__PURE__ */ createNotImplementedError("process.getActiveResourcesInfo");
  }
  exit() {
    throw /* @__PURE__ */ createNotImplementedError("process.exit");
  }
  reallyExit() {
    throw /* @__PURE__ */ createNotImplementedError("process.reallyExit");
  }
  kill() {
    throw /* @__PURE__ */ createNotImplementedError("process.kill");
  }
  abort() {
    throw /* @__PURE__ */ createNotImplementedError("process.abort");
  }
  dlopen() {
    throw /* @__PURE__ */ createNotImplementedError("process.dlopen");
  }
  setSourceMapsEnabled() {
    throw /* @__PURE__ */ createNotImplementedError("process.setSourceMapsEnabled");
  }
  loadEnvFile() {
    throw /* @__PURE__ */ createNotImplementedError("process.loadEnvFile");
  }
  disconnect() {
    throw /* @__PURE__ */ createNotImplementedError("process.disconnect");
  }
  cpuUsage() {
    throw /* @__PURE__ */ createNotImplementedError("process.cpuUsage");
  }
  setUncaughtExceptionCaptureCallback() {
    throw /* @__PURE__ */ createNotImplementedError("process.setUncaughtExceptionCaptureCallback");
  }
  hasUncaughtExceptionCaptureCallback() {
    throw /* @__PURE__ */ createNotImplementedError("process.hasUncaughtExceptionCaptureCallback");
  }
  initgroups() {
    throw /* @__PURE__ */ createNotImplementedError("process.initgroups");
  }
  openStdin() {
    throw /* @__PURE__ */ createNotImplementedError("process.openStdin");
  }
  assert() {
    throw /* @__PURE__ */ createNotImplementedError("process.assert");
  }
  binding() {
    throw /* @__PURE__ */ createNotImplementedError("process.binding");
  }
  // --- attached interfaces ---
  permission = { has: /* @__PURE__ */ notImplemented("process.permission.has") };
  report = {
    directory: "",
    filename: "",
    signal: "SIGUSR2",
    compact: false,
    reportOnFatalError: false,
    reportOnSignal: false,
    reportOnUncaughtException: false,
    getReport: /* @__PURE__ */ notImplemented("process.report.getReport"),
    writeReport: /* @__PURE__ */ notImplemented("process.report.writeReport")
  };
  finalization = {
    register: /* @__PURE__ */ notImplemented("process.finalization.register"),
    unregister: /* @__PURE__ */ notImplemented("process.finalization.unregister"),
    registerBeforeExit: /* @__PURE__ */ notImplemented("process.finalization.registerBeforeExit")
  };
  memoryUsage = Object.assign(() => ({
    arrayBuffers: 0,
    rss: 0,
    external: 0,
    heapTotal: 0,
    heapUsed: 0
  }), { rss: /* @__PURE__ */ __name2(() => 0, "rss") });
  // --- undefined props ---
  mainModule = void 0;
  domain = void 0;
  // optional
  send = void 0;
  exitCode = void 0;
  channel = void 0;
  getegid = void 0;
  geteuid = void 0;
  getgid = void 0;
  getgroups = void 0;
  getuid = void 0;
  setegid = void 0;
  seteuid = void 0;
  setgid = void 0;
  setgroups = void 0;
  setuid = void 0;
  // internals
  _events = void 0;
  _eventsCount = void 0;
  _exiting = void 0;
  _maxListeners = void 0;
  _debugEnd = void 0;
  _debugProcess = void 0;
  _fatalException = void 0;
  _getActiveHandles = void 0;
  _getActiveRequests = void 0;
  _kill = void 0;
  _preload_modules = void 0;
  _rawDebug = void 0;
  _startProfilerIdleNotifier = void 0;
  _stopProfilerIdleNotifier = void 0;
  _tickCallback = void 0;
  _disconnect = void 0;
  _handleQueue = void 0;
  _pendingMessage = void 0;
  _channel = void 0;
  _send = void 0;
  _linkedBinding = void 0;
};
var globalProcess = globalThis["process"];
var getBuiltinModule = globalProcess.getBuiltinModule;
var workerdProcess = getBuiltinModule("node:process");
var unenvProcess = new Process({
  env: globalProcess.env,
  hrtime,
  // `nextTick` is available from workerd process v1
  nextTick: workerdProcess.nextTick
});
var { exit, features, platform } = workerdProcess;
var {
  _channel,
  _debugEnd,
  _debugProcess,
  _disconnect,
  _events,
  _eventsCount,
  _exiting,
  _fatalException,
  _getActiveHandles,
  _getActiveRequests,
  _handleQueue,
  _kill,
  _linkedBinding,
  _maxListeners,
  _pendingMessage,
  _preload_modules,
  _rawDebug,
  _send,
  _startProfilerIdleNotifier,
  _stopProfilerIdleNotifier,
  _tickCallback,
  abort,
  addListener,
  allowedNodeEnvironmentFlags,
  arch,
  argv,
  argv0,
  assert: assert2,
  availableMemory,
  binding,
  channel,
  chdir,
  config,
  connected,
  constrainedMemory,
  cpuUsage,
  cwd,
  debugPort,
  disconnect,
  dlopen,
  domain,
  emit,
  emitWarning,
  env,
  eventNames,
  execArgv,
  execPath,
  exitCode,
  finalization,
  getActiveResourcesInfo,
  getegid,
  geteuid,
  getgid,
  getgroups,
  getMaxListeners,
  getuid,
  hasUncaughtExceptionCaptureCallback,
  hrtime: hrtime3,
  initgroups,
  kill,
  listenerCount,
  listeners,
  loadEnvFile,
  mainModule,
  memoryUsage,
  moduleLoadList,
  nextTick,
  off,
  on,
  once,
  openStdin,
  permission,
  pid,
  ppid,
  prependListener,
  prependOnceListener,
  rawListeners,
  reallyExit,
  ref,
  release,
  removeAllListeners,
  removeListener,
  report,
  resourceUsage,
  send,
  setegid,
  seteuid,
  setgid,
  setgroups,
  setMaxListeners,
  setSourceMapsEnabled,
  setuid,
  setUncaughtExceptionCaptureCallback,
  sourceMapsEnabled,
  stderr,
  stdin,
  stdout,
  throwDeprecation,
  title,
  traceDeprecation,
  umask,
  unref,
  uptime,
  version,
  versions
} = unenvProcess;
var _process = {
  abort,
  addListener,
  allowedNodeEnvironmentFlags,
  hasUncaughtExceptionCaptureCallback,
  setUncaughtExceptionCaptureCallback,
  loadEnvFile,
  sourceMapsEnabled,
  arch,
  argv,
  argv0,
  chdir,
  config,
  connected,
  constrainedMemory,
  availableMemory,
  cpuUsage,
  cwd,
  debugPort,
  dlopen,
  disconnect,
  emit,
  emitWarning,
  env,
  eventNames,
  execArgv,
  execPath,
  exit,
  finalization,
  features,
  getBuiltinModule,
  getActiveResourcesInfo,
  getMaxListeners,
  hrtime: hrtime3,
  kill,
  listeners,
  listenerCount,
  memoryUsage,
  nextTick,
  on,
  off,
  once,
  pid,
  platform,
  ppid,
  prependListener,
  prependOnceListener,
  rawListeners,
  release,
  removeAllListeners,
  removeListener,
  report,
  resourceUsage,
  setMaxListeners,
  setSourceMapsEnabled,
  stderr,
  stdin,
  stdout,
  title,
  throwDeprecation,
  traceDeprecation,
  umask,
  uptime,
  version,
  versions,
  // @ts-expect-error old API
  domain,
  initgroups,
  moduleLoadList,
  reallyExit,
  openStdin,
  assert: assert2,
  binding,
  send,
  exitCode,
  channel,
  getegid,
  geteuid,
  getgid,
  getgroups,
  getuid,
  setegid,
  seteuid,
  setgid,
  setgroups,
  setuid,
  permission,
  mainModule,
  _events,
  _eventsCount,
  _exiting,
  _maxListeners,
  _debugEnd,
  _debugProcess,
  _fatalException,
  _getActiveHandles,
  _getActiveRequests,
  _kill,
  _preload_modules,
  _rawDebug,
  _startProfilerIdleNotifier,
  _stopProfilerIdleNotifier,
  _tickCallback,
  _disconnect,
  _handleQueue,
  _pendingMessage,
  _channel,
  _send,
  _linkedBinding
};
var process_default = _process;
globalThis.process = process_default;
var ITERATIONS = 21e4;
var enc = new TextEncoder();
function toHex(buffer) {
  return [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
__name(toHex, "toHex");
__name2(toHex, "toHex");
function randomHex(bytes = 32) {
  return toHex(crypto.getRandomValues(new Uint8Array(bytes)));
}
__name(randomHex, "randomHex");
__name2(randomHex, "randomHex");
async function pbkdf2(password, salt, iterations) {
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: enc.encode(salt), iterations },
    key,
    256
  );
  return toHex(bits);
}
__name(pbkdf2, "pbkdf2");
__name2(pbkdf2, "pbkdf2");
async function hashPassword(password) {
  const salt = randomHex(16);
  const hash = await pbkdf2(password, salt, ITERATIONS);
  return { salt, hash: `pbkdf2$${ITERATIONS}$${salt}$${hash}` };
}
__name(hashPassword, "hashPassword");
__name2(hashPassword, "hashPassword");
async function verifyPassword(password, stored) {
  const parts = String(stored || "").split("$");
  if (parts.length !== 4 || parts[0] !== "pbkdf2") return false;
  const [, iterations, salt, expected] = parts;
  const actual = await pbkdf2(password, salt, Number(iterations) || ITERATIONS);
  if (actual.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < actual.length; i += 1) diff |= actual.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}
__name(verifyPassword, "verifyPassword");
__name2(verifyPassword, "verifyPassword");
async function sha256(value) {
  const bits = await crypto.subtle.digest("SHA-256", enc.encode(value));
  return toHex(bits);
}
__name(sha256, "sha256");
__name2(sha256, "sha256");
var TOKEN_PREFIX = "op_";
function newToken() {
  return TOKEN_PREFIX + randomHex(24);
}
__name(newToken, "newToken");
__name2(newToken, "newToken");
var ALPHABET = "BCDFGHJKLMNPQRSTVWXYZ23456789";
function newPairCode(length = 6) {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return [...bytes].map((b) => ALPHABET[b % ALPHABET.length]).join("");
}
__name(newPairCode, "newPairCode");
__name2(newPairCode, "newPairCode");
function sessionCookie(value, maxAge = 60 * 60 * 24 * 30) {
  return `op_sess=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
}
__name(sessionCookie, "sessionCookie");
__name2(sessionCookie, "sessionCookie");
function clearSessionCookie() {
  return "op_sess=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0";
}
__name(clearSessionCookie, "clearSessionCookie");
__name2(clearSessionCookie, "clearSessionCookie");
function readCookie(request, name) {
  const header = request.headers.get("Cookie") || "";
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return rest.join("=");
  }
  return "";
}
__name(readCookie, "readCookie");
__name2(readCookie, "readCookie");
var HANDLE_RE = /^[a-z0-9_]{3,20}$/;
var RESERVED = /* @__PURE__ */ new Set([
  "api",
  "join",
  "login",
  "logout",
  "pair",
  "settings",
  "feed",
  "u",
  "r",
  "admin",
  "demo",
  "index",
  "runs",
  "garage",
  "tracks",
  "badges",
  "card",
  "about",
  "styleguide",
  "assets",
  "cards",
  "outpace",
  "new",
  "me"
]);
function json2(data, init = {}) {
  return new Response(JSON.stringify(data), {
    ...init,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...init.headers || {} }
  });
}
__name(json2, "json2");
__name2(json2, "json");
function fail(status, message, extra = {}) {
  return json2({ error: message, ...extra }, { status });
}
__name(fail, "fail");
__name2(fail, "fail");
async function readJson(request, limit = 512 * 1024) {
  const text = await request.text();
  if (text.length > limit) throw new Error("payload too large");
  if (!text) return {};
  return JSON.parse(text);
}
__name(readJson, "readJson");
__name2(readJson, "readJson");
async function userBySession(env2, sessionId) {
  if (!sessionId) return null;
  const row = await env2.DB.prepare(
    `SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.id = ? AND s.expires_at > ?`
  ).bind(sessionId, Date.now()).first();
  return row || null;
}
__name(userBySession, "userBySession");
__name2(userBySession, "userBySession");
async function userByHandle(env2, handle) {
  return await env2.DB.prepare(`SELECT * FROM users WHERE handle = ?`).bind(String(handle).toLowerCase()).first() || null;
}
__name(userByHandle, "userByHandle");
__name2(userByHandle, "userByHandle");
async function userByToken(env2, token) {
  if (!token || !token.startsWith("op_")) return null;
  const hash = await sha256(token);
  const row = await env2.DB.prepare(
    `SELECT u.*, d.id AS device_id FROM devices d JOIN users u ON u.id = d.user_id WHERE d.token_hash = ?`
  ).bind(hash).first();
  if (row) {
    await env2.DB.prepare(`UPDATE devices SET last_seen = ? WHERE id = ?`).bind(Date.now(), row.device_id).run();
  }
  return row || null;
}
__name(userByToken, "userByToken");
__name2(userByToken, "userByToken");
async function bearerUser(request, env2) {
  const header = request.headers.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  return userByToken(env2, token);
}
__name(bearerUser, "bearerUser");
__name2(bearerUser, "bearerUser");
async function rateLimit(env2, key, limit, windowMs) {
  const now = Date.now();
  const row = await env2.DB.prepare(`SELECT count, window_start FROM limits WHERE key = ?`).bind(key).first();
  if (!row || now - row.window_start > windowMs) {
    await env2.DB.prepare(
      `INSERT INTO limits (key, count, window_start) VALUES (?, 1, ?)
       ON CONFLICT(key) DO UPDATE SET count = 1, window_start = excluded.window_start`
    ).bind(key, now).run();
    return true;
  }
  if (row.count >= limit) return false;
  await env2.DB.prepare(`UPDATE limits SET count = count + 1 WHERE key = ?`).bind(key).run();
  return true;
}
__name(rateLimit, "rateLimit");
__name2(rateLimit, "rateLimit");
function clientKey(request, bucket) {
  const ip = request.headers.get("CF-Connecting-IP") || "local";
  return `${bucket}:${ip}`;
}
__name(clientKey, "clientKey");
__name2(clientKey, "clientKey");
function sameOrigin(request) {
  const origin = request.headers.get("Origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === new URL(request.url).host;
  } catch {
    return false;
  }
}
__name(sameOrigin, "sameOrigin");
__name2(sameOrigin, "sameOrigin");
var CAR_RE = /^[a-z0-9_\-]{1,64}$/i;
var TRACK_RE = /^[a-z0-9_\-]{1,64}$/i;
function cleanRun(raw) {
  const ts = Number(raw.ts);
  const peak = Number(raw.peak);
  const dist = Number(raw.dist);
  const time3 = Number(raw.time);
  if (!Number.isFinite(ts) || ts < 15e11) return null;
  if (!Number.isFinite(peak) || peak <= 0 || peak > 5e9) return null;
  if (!Number.isFinite(dist) || dist <= 0 || dist > 5e5) return null;
  if (!Number.isFinite(time3) || time3 <= 0 || time3 > 36e3) return null;
  if (!CAR_RE.test(String(raw.car || "")) || !TRACK_RE.test(String(raw.track || ""))) return null;
  const session = raw.session === "combo" ? "combo" : "clean";
  const curve = Array.isArray(raw.curve) ? raw.curve.slice(0, 600) : [];
  const points = [];
  for (const point of curve) {
    const d = Number(point && point.d);
    const s = Number(point && point.s);
    if (!Number.isFinite(d) || !Number.isFinite(s) || d < 0 || s < 0) continue;
    points.push({ d: Math.round(d), s: Math.round(s) });
  }
  const tags = Array.isArray(raw.tags) ? raw.tags.filter((t) => typeof t === "string" && /^[a-z0-9\-]{1,24}$/.test(t)).slice(0, 6) : [];
  return {
    ts: Math.round(ts),
    car: String(raw.car).slice(0, 64),
    track: String(raw.track).slice(0, 64),
    peak: Math.round(peak),
    dist: Math.round(dist),
    time: Math.round(time3),
    session,
    curve: JSON.stringify(points),
    tags: JSON.stringify(tags),
    note: String(raw.note || "").slice(0, 280)
  };
}
__name(cleanRun, "cleanRun");
__name2(cleanRun, "cleanRun");
async function insertRun(env2, userId, run) {
  const id = crypto.randomUUID().replace(/-/g, "").slice(0, 20);
  const result = await env2.DB.prepare(
    `INSERT INTO runs (id, user_id, ts, car, track, peak, dist, time, session, curve, tags, note, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (user_id, ts, peak) DO NOTHING`
  ).bind(id, userId, run.ts, run.car, run.track, run.peak, run.dist, run.time, run.session, run.curve, run.tags, run.note, Date.now()).run();
  return result.meta.changes > 0 ? id : null;
}
__name(insertRun, "insertRun");
__name2(insertRun, "insertRun");
async function recentRuns(env2, userId, limit = 50) {
  const { results } = await env2.DB.prepare(
    `SELECT id, ts, car, track, peak, dist, time, session, tags, note FROM runs
      WHERE user_id = ? ORDER BY ts DESC LIMIT ?`
  ).bind(userId, limit).all();
  return results || [];
}
__name(recentRuns, "recentRuns");
__name2(recentRuns, "recentRuns");
async function runById(env2, id) {
  return await env2.DB.prepare(`SELECT * FROM runs WHERE id = ?`).bind(id).first() || null;
}
__name(runById, "runById");
__name2(runById, "runById");
async function stats(env2, userId) {
  const row = await env2.DB.prepare(
    `SELECT COUNT(*) AS runs, COALESCE(SUM(dist), 0) AS dist, COALESCE(SUM(time), 0) AS time,
            COALESCE(MAX(peak), 0) AS best, COUNT(DISTINCT car) AS cars, COUNT(DISTINCT track) AS tracks,
            COALESCE(SUM(session = 'clean'), 0) AS clean
       FROM runs WHERE user_id = ?`
  ).bind(userId).first();
  const days = await env2.DB.prepare(
    `SELECT COUNT(DISTINCT date(ts / 1000, 'unixepoch')) AS days FROM runs WHERE user_id = ?`
  ).bind(userId).first();
  return { ...row, days: days ? days.days : 0 };
}
__name(stats, "stats");
__name2(stats, "stats");
async function handleAvailable(env2, handle) {
  if (!HANDLE_RE.test(handle) || RESERVED.has(handle)) return false;
  const taken = await env2.DB.prepare(`SELECT 1 FROM users WHERE handle = ?`).bind(handle).first();
  return !taken;
}
__name(handleAvailable, "handleAvailable");
__name2(handleAvailable, "handleAvailable");
async function onRequestPost({ request, env: env2, data }) {
  if (!sameOrigin(request)) return fail(403, "bad origin");
  if (!data.user) return fail(401, "sign in first");
  if (!await rateLimit(env2, clientKey(request, "pairapprove"), 20, 6e4)) {
    return fail(429, "too many attempts, wait a minute");
  }
  let body2 = {};
  try {
    body2 = await readJson(request, 1024);
  } catch {
    return fail(400, "bad payload");
  }
  const code = String(body2.code || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
  if (code.length !== 6) return fail(400, "codes are six characters");
  const pair = await env2.DB.prepare(`SELECT * FROM pairs WHERE code = ?`).bind(code).first();
  if (!pair) return fail(404, "no code like that");
  if (pair.claimed_at) return fail(409, "that code has already been used");
  if (pair.expires_at < Date.now()) return fail(410, "that code expired, start again in the game");
  if (pair.user_id && pair.user_id !== data.user.id) return fail(409, "that code belongs to someone else");
  await env2.DB.prepare(`UPDATE pairs SET user_id = ? WHERE code = ?`).bind(data.user.id, code).run();
  return json2({ ok: true, device: pair.device || "this PC" });
}
__name(onRequestPost, "onRequestPost");
__name2(onRequestPost, "onRequestPost");
async function onRequestPost2({ request, env: env2 }) {
  let body2 = {};
  try {
    body2 = await readJson(request, 2048);
  } catch {
    return fail(400, "bad payload");
  }
  const poll = String(body2.poll || "");
  if (!poll) return fail(400, "missing poll secret");
  const pair = await env2.DB.prepare(`SELECT * FROM pairs WHERE poll_hash = ?`).bind(await sha256(poll)).first();
  if (!pair) return fail(404, "unknown pairing");
  if (pair.claimed_at) return fail(410, "already claimed", { claimed: true });
  if (pair.expires_at < Date.now()) return fail(410, "code expired", { expired: true });
  if (!pair.user_id) return json2({ pending: true }, { status: 202 });
  const user = await env2.DB.prepare(`SELECT id, handle, name, accent FROM users WHERE id = ?`).bind(pair.user_id).first();
  if (!user) return fail(410, "account gone", { expired: true });
  const token = newToken();
  const deviceId = randomHex(12);
  const now = Date.now();
  await env2.DB.batch([
    env2.DB.prepare(`INSERT INTO devices (id, user_id, name, token_hash, created_at, last_seen) VALUES (?, ?, ?, ?, ?, ?)`).bind(deviceId, user.id, pair.device || "this PC", await sha256(token), now, now),
    env2.DB.prepare(`UPDATE pairs SET claimed_at = ? WHERE code = ?`).bind(now, pair.code)
  ]);
  return json2({ token, user: { handle: user.handle, name: user.name, accent: user.accent } });
}
__name(onRequestPost2, "onRequestPost2");
__name2(onRequestPost2, "onRequestPost");
var TTL_MS = 10 * 60 * 1e3;
async function onRequestPost3({ request, env: env2 }) {
  if (!sameOrigin(request)) return fail(403, "bad origin");
  if (!await rateLimit(env2, clientKey(request, "pairstart"), 12, 6e4)) {
    return fail(429, "too many pairing codes, wait a minute");
  }
  let body2 = {};
  try {
    body2 = await readJson(request, 4096);
  } catch {
    return fail(400, "bad payload");
  }
  const device = String(body2.device || "this PC").slice(0, 48);
  const code = newPairCode(6);
  const poll = randomHex(24);
  const now = Date.now();
  await env2.DB.prepare(
    `INSERT INTO pairs (code, device, poll_hash, created_at, expires_at) VALUES (?, ?, ?, ?, ?)`
  ).bind(code, device, await sha256(poll), now, now + TTL_MS).run();
  await env2.DB.prepare(`DELETE FROM pairs WHERE expires_at < ?`).bind(now).run();
  return json2({ code, poll, expiresIn: Math.floor(TTL_MS / 1e3) });
}
__name(onRequestPost3, "onRequestPost3");
__name2(onRequestPost3, "onRequestPost");
async function onRequestGet({ env: env2, data }) {
  if (!data.user) return fail(401, "sign in first");
  const { results } = await env2.DB.prepare(
    `SELECT id, name, created_at, last_seen FROM devices WHERE user_id = ? ORDER BY created_at DESC`
  ).bind(data.user.id).all();
  return json2({ devices: results || [] });
}
__name(onRequestGet, "onRequestGet");
__name2(onRequestGet, "onRequestGet");
async function onRequestDelete({ request, env: env2, data }) {
  if (!sameOrigin(request)) return fail(403, "bad origin");
  if (!data.user) return fail(401, "sign in first");
  const id = new URL(request.url).searchParams.get("id") || "";
  if (id) {
    await env2.DB.prepare(`DELETE FROM devices WHERE id = ? AND user_id = ?`).bind(id, data.user.id).run();
  }
  return json2({ ok: true });
}
__name(onRequestDelete, "onRequestDelete");
__name2(onRequestDelete, "onRequestDelete");
async function onRequestGet2({ request, env: env2 }) {
  const user = await bearerUser(request, env2);
  if (!user) return fail(401, "bad or missing device token");
  const totals = await stats(env2, user.id);
  return json2({
    handle: user.handle,
    name: user.name,
    accent: user.accent,
    runs: totals.runs,
    profile: `https://outpace.rip/u/${user.handle}`
  });
}
__name(onRequestGet2, "onRequestGet2");
__name2(onRequestGet2, "onRequestGet");
async function onRequestPost4({ request, env: env2 }) {
  const user = await bearerUser(request, env2);
  if (!user) return fail(401, "bad or missing device token");
  let body2 = {};
  try {
    body2 = await readJson(request);
  } catch {
    return fail(400, "bad payload");
  }
  const incoming = Array.isArray(body2.runs) ? body2.runs : [body2];
  if (incoming.length > 50) return fail(413, "send 50 runs at most");
  const stored = [];
  const rejected = [];
  for (const raw of incoming) {
    const run = cleanRun(raw);
    if (!run) {
      rejected.push(raw && raw.ts ? raw.ts : null);
      continue;
    }
    const id = await insertRun(env2, user.id, run);
    if (id) stored.push({ id, ts: run.ts });
  }
  return json2({ stored, skipped: incoming.length - stored.length, rejected, handle: user.handle });
}
__name(onRequestPost4, "onRequestPost4");
__name2(onRequestPost4, "onRequestPost");
var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function esc(value) {
  return String(value == null ? "" : value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
__name(esc, "esc");
__name2(esc, "esc");
function num(value) {
  return Number(value || 0).toLocaleString("en-GB");
}
__name(num, "num");
__name2(num, "num");
function km(metres) {
  return `${(Number(metres || 0) / 1e3).toFixed(2)} km`;
}
__name(km, "km");
__name2(km, "km");
function clock(seconds) {
  const total = Math.max(0, Math.round(Number(seconds || 0)));
  const h = Math.floor(total / 3600);
  const m = Math.floor(total / 60) % 60;
  const s = total % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`;
}
__name(clock, "clock");
__name2(clock, "clock");
function dateLabel(ts) {
  const d = new Date(Number(ts));
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}
__name(dateLabel, "dateLabel");
__name2(dateLabel, "dateLabel");
function timeLabel(ts) {
  const d = new Date(Number(ts));
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}
__name(timeLabel, "timeLabel");
__name2(timeLabel, "timeLabel");
function titleCase(value) {
  return String(value || "").replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}
__name(titleCase, "titleCase");
__name2(titleCase, "titleCase");
var NAV = [
  ["/", "Dashboard"],
  ["/feed", "Feed"]
];
function navHtml(user) {
  const links = [...NAV];
  if (user) links.push(["/pair", "Pair a device"], ["/settings", "Settings"]);
  const items = links.map(([href, label]) => `<a href="${href}">${esc(label)}</a>`).join("");
  const right = user ? `<a href="/u/${esc(user.handle)}" class="topbar__handle">@${esc(user.handle)}</a>` : `<a href="/join" class="btn btn--sm">Create an account</a>`;
  return `<header class="topbar">
  <a class="brand" href="/"><span class="brand__mark" aria-hidden="true"></span>Outpace</a>
  <nav class="nav" aria-label="Main">${items}</nav>
  ${right}
</header>`;
}
__name(navHtml, "navHtml");
__name2(navHtml, "navHtml");
function layout(user, title2, body2, { description = "", accent = 158, wide = false } = {}) {
  const full = title2 ? `${esc(title2)} \xB7 Outpace` : "Outpace";
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${full}</title>
<meta name="description" content="${esc(description || "An Outpace stats scrapbook.")}">
<meta name="color-scheme" content="dark">
<meta name="theme-color" content="hsl(${accent} 40% 7%)">
<meta property="og:site_name" content="Outpace">
<meta property="og:title" content="${full}">
<meta property="og:description" content="${esc(description || "An Outpace stats scrapbook.")}">
<link rel="stylesheet" href="/assets/style.css">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
<script src="/assets/app.js" defer><\/script>
</head>
<body style="--hue:${Number(accent) || 158}">
<a class="skip" href="#main">Skip to content</a>
<div class="progress" aria-hidden="true"><span></span></div>
${navHtml(user)}
<main id="main">${body2}</main>
<footer class="footer">
  <p>Runs come from the Outpace overlay. No trackers, no analytics.</p>
  <p class="footer__meta">outpace.rip</p>
</footer>
</body>
</html>`;
}
__name(layout, "layout");
__name2(layout, "layout");
function runRow(run, { handle }) {
  const tags = (() => {
    try {
      return JSON.parse(run.tags || "[]");
    } catch {
      return [];
    }
  })();
  const tagHtml = tags.map((t) => `<span class="tag">${esc(t)}</span>`).join("");
  return `<li class="runrow">
  <a class="runrow__main" href="/r/${esc(run.id)}">
    <span class="runrow__date">${esc(dateLabel(run.ts))}<span class="runrow__time">${esc(timeLabel(run.ts))}</span></span>
    <span class="runrow__where">
      <span class="runrow__car">${esc(titleCase(run.car))}</span>
      <span class="dot" aria-hidden="true"></span>
      <span class="runrow__track">${esc(titleCase(run.track))}</span>
    </span>
    <span class="runrow__tags">${tagHtml}</span>
  </a>
  <span class="runrow__nums">
    <span class="num runrow__peak">${num(run.peak)}</span>
    <span class="chip chip--mute runrow__session">${esc(run.session)}</span>
    ${handle ? `<span class="muted" style="font-size:11px">@${esc(handle)}</span>` : ""}
  </span>
</li>`;
}
__name(runRow, "runRow");
__name2(runRow, "runRow");
function empty(title2, body2 = "", action = "") {
  return `<div class="empty"><p class="empty__title">${esc(title2)}</p>${body2 ? `<p class="empty__body">${esc(body2)}</p>` : ""}${action}</div>`;
}
__name(empty, "empty");
__name2(empty, "empty");
function errorPage(user, status, title2, message, accent) {
  return new Response(
    layout(
      user,
      title2,
      `<div class="notfound"><p class="notfound__code">${status}</p><h1 class="notfound__title">${esc(
        title2
      )}</h1><p class="prose-lede">${esc(message)}</p>
      <p class="notfound__actions"><a class="btn" href="/">Back to the dashboard</a>
      <a class="btn btn--ghost" href="/feed">Browse the feed</a></p></div>`,
      { accent }
    ),
    { status, headers: { "content-type": "text/html; charset=utf-8" } }
  );
}
__name(errorPage, "errorPage");
__name2(errorPage, "errorPage");
function redirect(location, headers = {}) {
  return new Response(null, { status: 303, headers: { location, ...headers } });
}
__name(redirect, "redirect");
__name2(redirect, "redirect");
function curveSvg(points) {
  if (!points.length) return "";
  const top = Math.max(...points.map((p) => p.d), 1);
  const peak = Math.max(...points.map((p) => p.s), 1);
  const coords = points.map((p) => `${(p.d / top * 100).toFixed(2)},${(40 - p.s / peak * 40).toFixed(2)}`).join(" ");
  const area = `0,40 ${coords} 100,40`;
  return `<div class="curveblock"><h2 class="section__title">The run</h2>
  <svg class="curve" viewBox="0 0 100 40" preserveAspectRatio="none" height="200" role="img"
    aria-label="Score curve peaking at ${num(peak)}"> 
    <polygon class="curve__area" fill="rgba(80,220,160,0.16)" points="${area}"/>
    <polyline class="curve__line" pathLength="4000" points="${coords}"/>
  </svg></div>`;
}
__name(curveSvg, "curveSvg");
__name2(curveSvg, "curveSvg");
async function onRequestGet3({ env: env2, params, data }) {
  const run = await runById(env2, params.id);
  if (!run) return errorPage(data.user, 404, "No such run", "It may have been deleted, or the link is wrong.");
  const owner = await env2.DB.prepare(`SELECT id, handle, name, public, accent FROM users WHERE id = ?`).bind(run.user_id).first();
  if (!owner) return errorPage(data.user, 404, "No such run", "The owner is gone.");
  if (!owner.public && (!data.user || data.user.id !== owner.id)) {
    return errorPage(data.user, 403, "That run is unlisted", "The owner hides their profile.", owner.accent);
  }
  let points = [];
  let tags = [];
  try {
    points = JSON.parse(run.curve || "[]");
  } catch {
    points = [];
  }
  try {
    tags = JSON.parse(run.tags || "[]");
  } catch {
    tags = [];
  }
  const totals = await stats(env2, owner.id);
  return new Response(
    layout(
      data.user,
      `${num(run.peak)} \xB7 ${titleCase(run.car)}`,
      `<article class="runpage">
        <header class="pagehead pagehead--tinted" style="--card-hue:${owner.accent}">
          <p class="crumbs"><a href="/u/${esc(owner.handle)}">@${esc(owner.handle)}</a>
            <span class="dot" aria-hidden="true"></span>
            <time datetime="${new Date(run.ts).toISOString()}">${esc(dateLabel(run.ts))} ${esc(timeLabel(run.ts))}</time></p>
          <h1 class="runpage__peak num">${num(run.peak)}<small>points</small></h1>
          <p class="runpage__where">${esc(titleCase(run.car))} <span class="dot" aria-hidden="true"></span>
            ${esc(titleCase(run.track))} <span class="dot" aria-hidden="true"></span> ${esc(run.session)}</p>
          ${tags.length ? `<p class="runpage__chips">${tags.map((t) => `<span class="tag">${esc(t)}</span>`).join("")}</p>` : ""}
        </header>
        ${curveSvg(points)}
        ${run.note ? `<blockquote class="note">${esc(run.note)}</blockquote>` : ""}
        <dl class="statgrid statgrid--tight">
          <div class="stat"><dt class="stat__label">Distance</dt><dd class="stat__value num">${km(run.dist)}</dd></div>
          <div class="stat"><dt class="stat__label">Time</dt><dd class="stat__value num">${clock(run.time)}</dd></div>
          <div class="stat"><dt class="stat__label">Points per second</dt><dd class="stat__value num">${num(run.time ? run.peak / run.time : 0)}</dd></div>
          <div class="stat"><dt class="stat__label">Driver</dt><dd class="stat__value" style="font-size:15px">
            <a href="/u/${esc(owner.handle)}">@${esc(owner.handle)}</a></dd></div>
        </dl>
        <p class="hint">${num(totals.runs)} runs on that account.</p>
      </article>`,
      { accent: owner.accent, description: `${num(run.peak)} points in ${titleCase(run.car)} on ${titleCase(run.track)}.` }
    ),
    { headers: { "content-type": "text/html; charset=utf-8" } }
  );
}
__name(onRequestGet3, "onRequestGet3");
__name2(onRequestGet3, "onRequestGet");
async function onRequestGet4({ env: env2, params, data }) {
  const user = await userByHandle(env2, params.handle);
  if (!user) return errorPage(data.user, 404, "No driver by that name", "Check the handle, or browse the feed.", data.user && data.user.accent);
  if (!user.public && (!data.user || data.user.id !== user.id)) {
    return errorPage(data.user, 403, "That profile is unlisted", "The owner has hidden it from public view.", user.accent);
  }
  const totals = await stats(env2, user.id);
  const runs = await recentRuns(env2, user.id, 40);
  const tiles = [
    ["Runs", num(totals.runs)],
    ["Distance", km(totals.dist)],
    ["Time", clock(totals.time)],
    ["Best", num(totals.best)],
    ["Cars", num(totals.cars)],
    ["Roads", num(totals.tracks)]
  ].map(([label, value]) => `<div class="stat"><dt class="stat__label">${label}</dt><dd class="stat__value num">${value}</dd></div>`).join("");
  return new Response(
    layout(
      data.user,
      user.name,
      `<header class="hero" data-reveal>
        <div class="hero__id">
          <span class="avatar" style="--size:88px" aria-hidden="true"><span>${esc(
        (user.name || user.handle).slice(0, 2).toUpperCase()
      )}</span></span>
          <div class="hero__names">
            <p class="kicker">${esc(user.callsign || "Driver")}</p>
            <h1 class="hero__name">${esc(user.name)}</h1>
            <p class="hero__call">@${esc(user.handle)}</p>
          </div>
        </div>
        ${user.bio ? `<p class="hero__bio">${esc(user.bio)}</p>` : ""}
        ${totals.runs ? `<p class="hero__since">${num(totals.runs)} runs since ${esc(dateLabel(user.created_at))}</p>` : ""}
      </header>
      <dl class="statgrid">${tiles}</dl>
      <section class="section">
        <div class="section__head"><h2 class="section__title">Runs</h2></div>
        <ul class="runlist">${runs.map((r) => runRow(r, {})).join("")}</ul>
        ${runs.length ? "" : empty("No runs published yet.")}
      </section>`,
      { accent: user.accent, description: `${user.name} (@${user.handle}) on Outpace.` }
    ),
    { headers: { "content-type": "text/html; charset=utf-8" } }
  );
}
__name(onRequestGet4, "onRequestGet4");
__name2(onRequestGet4, "onRequestGet");
async function onRequestPost5({ request, env: env2 }) {
  if (!sameOrigin(request)) return fail(403, "bad origin");
  if (!await rateLimit(env2, clientKey(request, "handlelookup"), 60, 6e4)) return fail(429, "slow down");
  const body2 = await readJson(request, 1024).catch(() => ({}));
  const user = await userByHandle(env2, String(body2.handle || ""));
  if (!user) return fail(404, "unknown handle");
  return json({ exists: true, handle: user.handle });
}
__name(onRequestPost5, "onRequestPost5");
__name2(onRequestPost5, "onRequestPost");
async function onRequestGet5({ env: env2, data }) {
  const url = new URL(data ? data.path || "/feed" : "/feed", "https://x");
  void url;
  const { results } = await env2.DB.prepare(
    `SELECT r.id, r.ts, r.car, r.track, r.peak, r.dist, r.session, r.tags, u.handle, u.accent
       FROM runs r JOIN users u ON u.id = r.user_id
      WHERE u.public = 1 ORDER BY r.ts DESC LIMIT 60`
  ).all();
  const rows = results || [];
  const total = rows.reduce((sum, r) => sum + (r.dist || 0), 0);
  return new Response(
    layout(
      data.user,
      "Feed",
      `<header class="pagehead"><p class="kicker">Live</p><h1>Feed</h1>
        <p class="pagehead__note">Everything people have published, newest first.
        ${rows.length ? `${num(rows.length)} recent runs, ${km(total)}.` : ""}</p></header>
      <ul class="runlist">${rows.map((r) => runRow(r, { handle: r.handle })).join("")}</ul>
      ${rows.length ? "" : empty("The feed is empty.", "Once someone pairs the overlay it fills up.")}`
    ),
    { headers: { "content-type": "text/html; charset=utf-8" } }
  );
}
__name(onRequestGet5, "onRequestGet5");
__name2(onRequestGet5, "onRequestGet");
function form(body2) {
  return `
<form class="filters formstack" method="post" style="max-width:520px">
  <label class="field"><span>Handle</span>
    <input name="handle" id="handle" required minlength="3" maxlength="20" pattern="[a-z0-9_]+"
      value="${esc(body2.handle || "")}" placeholder="slipstream" autocomplete="username"></label>
  <p class="hint" style="margin:-6px 0 0">Lowercase letters, numbers and _. This is your address: /u/handle</p>
  <label class="field"><span>Display name</span>
    <input name="name" required maxlength="40" value="${esc(body2.name || "")}" placeholder="Ash"></label>
  <label class="field"><span>Password</span>
    <input name="password" type="password" required minlength="10" autocomplete="new-password"></label>
  <p class="hint" style="margin:-6px 0 0">Ten characters or more. No reset flow yet, so pick something you keep.</p>
  <div class="filters__foot"><span></span><button class="btn" type="submit">Create account</button></div>
</form>`;
}
__name(form, "form");
__name2(form, "form");
async function onRequestGet6({ data }) {
  return new Response(
    layout(
      data.user,
      "Create an account",
      `<header class="pagehead"><p class="kicker">Join</p><h1>Create an account</h1>
      <p class="pagehead__note">One account per driver. You pair the game to it once, and runs land here on their own.</p></header>
      ${form({})}
      <p class="hint">Already have one? <a href="/login">Sign in</a>.</p>`,
      { description: "Create an Outpace account and start publishing runs." }
    ),
    { headers: { "content-type": "text/html; charset=utf-8" } }
  );
}
__name(onRequestGet6, "onRequestGet6");
__name2(onRequestGet6, "onRequestGet");
async function onRequestPost6({ request, env: env2, data }) {
  if (!sameOrigin(request)) return fail(403, "bad origin");
  if (!await rateLimit(env2, clientKey(request, "join"), 10, 6e4)) {
    return fail(429, "too many signups from here, try again shortly");
  }
  const body2 = Object.fromEntries((await request.formData()).entries());
  const handle = String(body2.handle || "").trim().toLowerCase();
  const name = String(body2.name || "").trim();
  const password = String(body2.password || "");
  const complain = /* @__PURE__ */ __name2((message) => new Response(
    layout(data.user, "Create an account", `<header class="pagehead"><h1>Create an account</h1></header>
      <p class="chip chip--bad">${esc(message)}</p>${form({ handle, name })}`),
    { status: 400, headers: { "content-type": "text/html; charset=utf-8" } }
  ), "complain");
  if (!await handleAvailable(env2, handle)) return complain("That handle is taken or reserved.");
  if (name.length < 1) return complain("Give yourself a display name.");
  if (password.length < 10) return complain("Use at least ten characters for the password.");
  if (await userByHandle(env2, handle)) return complain("That handle went while you were typing.");
  const { salt, hash } = await hashPassword(password);
  const id = crypto.randomUUID().replace(/-/g, "");
  await env2.DB.prepare(
    `INSERT INTO users (id, handle, name, pw_salt, pw_hash, created_at) VALUES (?, ?, ?, ?, ?, ?)`
  ).bind(id, handle, name, salt, hash, Date.now()).run();
  const session = crypto.randomUUID().replace(/-/g, "");
  await env2.DB.prepare(`INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)`).bind(session, id, Date.now() + 30 * 24 * 3600 * 1e3).run();
  return redirect("/settings?welcome=1", { "set-cookie": sessionCookie(session) });
}
__name(onRequestPost6, "onRequestPost6");
__name2(onRequestPost6, "onRequestPost");
function form2(handle = "") {
  return `
<form class="filters formstack" method="post" style="max-width:420px">
  <label class="field"><span>Handle</span>
    <input name="handle" required value="${esc(handle)}" autocomplete="username"></label>
  <label class="field"><span>Password</span>
    <input name="password" type="password" required autocomplete="current-password"></label>
  <div class="filters__foot"><span></span><button class="btn" type="submit">Sign in</button></div>
</form>`;
}
__name(form2, "form2");
__name2(form2, "form");
async function onRequestGet7({ data }) {
  return new Response(
    layout(
      data.user,
      "Sign in",
      `<header class="pagehead"><p class="kicker">Welcome back</p><h1>Sign in</h1></header>${form2()}
      <p class="hint">No account? <a href="/join">Create one</a>.</p>`
    ),
    { headers: { "content-type": "text/html; charset=utf-8" } }
  );
}
__name(onRequestGet7, "onRequestGet7");
__name2(onRequestGet7, "onRequestGet");
async function onRequestPost7({ request, env: env2, data }) {
  if (!sameOrigin(request)) return fail(403, "bad origin");
  if (!await rateLimit(env2, clientKey(request, "login"), 15, 6e4)) {
    return fail(429, "too many attempts, wait a minute");
  }
  const body2 = Object.fromEntries((await request.formData()).entries());
  const handle = String(body2.handle || "").trim().toLowerCase();
  const password = String(body2.password || "");
  const user = await userByHandle(env2, handle);
  const ok = user && await verifyPassword(password, user.pw_hash);
  if (!ok) {
    return new Response(
      layout(data.user, "Sign in", `<header class="pagehead"><h1>Sign in</h1></header>
      <p class="chip chip--bad">Wrong handle or password.</p>${form2(handle)}`),
      { status: 401, headers: { "content-type": "text/html; charset=utf-8" } }
    );
  }
  const session = crypto.randomUUID().replace(/-/g, "");
  await env2.DB.prepare(`INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)`).bind(session, user.id, Date.now() + 30 * 24 * 3600 * 1e3).run();
  return redirect("/", { "set-cookie": sessionCookie(session) });
}
__name(onRequestPost7, "onRequestPost7");
__name2(onRequestPost7, "onRequestPost");
async function onRequestPost8({ request, env: env2 }) {
  const session = readCookie(request, "op_sess");
  if (session) {
    await env2.DB.prepare(`DELETE FROM sessions WHERE id = ?`).bind(session).run();
  }
  return redirect("/", { "set-cookie": clearSessionCookie() });
}
__name(onRequestPost8, "onRequestPost8");
__name2(onRequestPost8, "onRequestPost");
function body(message = "", tone = "") {
  return `
<header class="pagehead"><p class="kicker">Devices</p><h1>Pair the overlay</h1>
  <p class="pagehead__note">In the game, open Outpace, go to the Publish tab and press
  <b>Pair this PC</b>. It shows a six-character code. Type it here and the runs start flowing.</p></header>
${message ? `<p class="chip chip--${tone || "good"}">${esc(message)}</p>` : ""}
<form class="filters formstack" method="post" style="max-width:420px">
  <label class="field"><span>Pairing code</span>
    <input name="code" required minlength="6" maxlength="6" placeholder="BCDF2K"
      style="text-transform:uppercase;letter-spacing:.3em;font-family:var(--mono);font-size:20px" autofocus></label>
  <div class="filters__foot"><span class="hint">Codes last ten minutes.</span>
    <button class="btn" type="submit">Pair device</button></div>
</form>
<section class="section">
  <div class="section__head"><h2 class="section__title">Paired devices</h2></div>
  <ul class="plainlist" id="devices"><li class="hint">Loading\u2026</li></ul>
</section>
<script>
(async () => {
  const list = document.getElementById("devices");
  try {
    const res = await fetch("/api/devices");
    const { devices } = await res.json();
    if (!devices.length) { list.innerHTML = '<li class="hint">No devices yet.</li>'; return; }
    list.innerHTML = devices.map((d) =>
      '<li data-id="' + d.id + '"><b>' + d.name.replace(/[<>&]/g, "") + "</b>" +
      ' <span class="muted">paired ' + new Date(d.created_at).toLocaleDateString("en-GB") + "</span> " +
      '<button class="btn btn--quiet btn--sm" type="button">Remove</button></li>').join("");
    list.querySelectorAll("button").forEach((b) => b.addEventListener("click", async (e) => {
      const li = e.target.closest("li");
      await fetch("/api/devices?id=" + encodeURIComponent(li.dataset.id), { method: "DELETE" });
      li.remove();
    }));
  } catch { list.innerHTML = '<li class="hint">Could not load devices.</li>'; }
})();
<\/script>`;
}
__name(body, "body");
__name2(body, "body");
async function onRequestGet8({ env: env2, data }) {
  if (!data.user) return redirect("/login");
  const url = new URL(data.path || "/", "https://x");
  void url;
  return new Response(layout(data.user, "Pair a device", body(), { accent: data.user.accent }), {
    headers: { "content-type": "text/html; charset=utf-8" }
  });
}
__name(onRequestGet8, "onRequestGet8");
__name2(onRequestGet8, "onRequestGet");
async function onRequestPost9({ request, env: env2, data }) {
  if (!data.user) return redirect("/login");
  const form4 = await request.formData();
  const code = String(form4.get("code") || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  const pair = await env2.DB.prepare(`SELECT * FROM pairs WHERE code = ?`).bind(code).first();
  if (!pair) {
    return new Response(layout(data.user, "Pair a device", body("No code like that \u2014 check the screen in game.", "bad"), { accent: data.user.accent }), {
      status: 400,
      headers: { "content-type": "text/html; charset=utf-8" }
    });
  }
  if (pair.claimed_at) {
    return new Response(layout(data.user, "Pair a device", body("That code is already used. Start again in game.", "bad"), { accent: data.user.accent }), {
      status: 409,
      headers: { "content-type": "text/html; charset=utf-8" }
    });
  }
  if (pair.expires_at < Date.now()) {
    return new Response(layout(data.user, "Pair a device", body("That code expired. Start again in game.", "bad"), { accent: data.user.accent }), {
      status: 410,
      headers: { "content-type": "text/html; charset=utf-8" }
    });
  }
  if (pair.user_id && pair.user_id !== data.user.id) {
    return new Response(layout(data.user, "Pair a device", body("That code belongs to another account.", "bad"), { accent: data.user.accent }), {
      status: 409,
      headers: { "content-type": "text/html; charset=utf-8" }
    });
  }
  await env2.DB.prepare(`UPDATE pairs SET user_id = ? WHERE code = ?`).bind(data.user.id, code).run();
  return new Response(
    layout(data.user, "Paired", body(`Paired \u201C${pair.device || "this PC"}\u201D. The game picks it up within a few seconds.`), {
      accent: data.user.accent
    }),
    { headers: { "content-type": "text/html; charset=utf-8" } }
  );
}
__name(onRequestPost9, "onRequestPost9");
__name2(onRequestPost9, "onRequestPost");
function form3(user, message = "") {
  return `
${message ? `<p class="chip chip--good">${esc(message)}</p>` : ""}
<form class="filters formstack" method="post" style="max-width:560px">
  <label class="field"><span>Display name</span>
    <input name="name" required maxlength="40" value="${esc(user.name)}"></label>
  <label class="field"><span>Callsign</span>
    <input name="callsign" maxlength="24" value="${esc(user.callsign)}" placeholder="SLIPSTREAM"></label>
  <label class="field"><span>Bio</span>
    <input name="bio" maxlength="240" value="${esc(user.bio)}" placeholder="Highway runs, clean lines."></label>
  <label class="field"><span>Accent hue (0\u2013359)</span>
    <input name="accent" type="number" min="0" max="359" value="${Number(user.accent)}"></label>
  <label class="field"><span>Visibility</span>
    <select name="public">
      <option value="1"${user.public ? " selected" : ""}>Listed \u2014 shows on the feed and in search</option>
      <option value="0"${user.public ? "" : " selected"}>Unlisted \u2014 only people with the link</option>
    </select></label>
  <div class="filters__foot">
    <span class="hint">Profile: <a href="/u/${esc(user.handle)}">/u/${esc(user.handle)}</a></span>
    <button class="btn" type="submit">Save</button>
  </div>
</form>`;
}
__name(form3, "form3");
__name2(form3, "form");
async function onRequestGet9({ data, env: env2 }) {
  if (!data.user) return redirect("/login");
  const welcome = new URL(data.path || "/", "https://x");
  const totals = await stats(env2, data.user.id);
  const device = await env2.DB.prepare(`SELECT COUNT(*) AS n FROM devices WHERE user_id = ?`).bind(data.user.id).first();
  const paired = (device && device.n) > 0;
  return new Response(
    layout(
      data.user,
      "Settings",
      `<header class="pagehead"><p class="kicker">Account</p><h1>Settings</h1>
        <p class="pagehead__note">${esc(data.user.handle)} \xB7 ${totals.runs} runs \xB7 ${paired ? "overlay paired" : "overlay not paired"}</p></header>
      ${welcome ? "" : ""}
      ${form3(data.user)}
      <section class="section">
        <div class="section__head"><h2 class="section__title">This browser</h2></div>
        <form method="post" action="/logout"><button class="btn btn--ghost btn--sm" type="submit">Sign out</button></form>
      </section>`,
      { accent: data.user.accent }
    ),
    { headers: { "content-type": "text/html; charset=utf-8" } }
  );
}
__name(onRequestGet9, "onRequestGet9");
__name2(onRequestGet9, "onRequestGet");
async function onRequestPost10({ request, env: env2, data }) {
  if (!data.user) return redirect("/login");
  if (!sameOrigin(request)) return redirect("/settings");
  const body2 = Object.fromEntries((await request.formData()).entries());
  const name = String(body2.name || "").trim().slice(0, 40) || data.user.name;
  const callsign = String(body2.callsign || "").trim().toUpperCase().slice(0, 24);
  const bio = String(body2.bio || "").trim().slice(0, 240);
  const accent = Math.max(0, Math.min(359, Number(body2.accent) || data.user.accent));
  const isPublic = String(body2.public) === "1" ? 1 : 0;
  await env2.DB.prepare(`UPDATE users SET name = ?, callsign = ?, bio = ?, accent = ?, public = ? WHERE id = ?`).bind(name, callsign, bio, accent, isPublic, data.user.id).run();
  const updated = { ...data.user, name, callsign, bio, accent, public: isPublic };
  return new Response(
    layout(data.user, "Settings", `<header class="pagehead"><h1>Settings</h1></header>${form3(updated, "Saved.")}`, {
      accent
    }),
    { headers: { "content-type": "text/html; charset=utf-8" } }
  );
}
__name(onRequestPost10, "onRequestPost10");
__name2(onRequestPost10, "onRequestPost");
async function onRequestGet10({ env: env2, data }) {
  const user = data.user;
  if (!user) {
    const { results } = await env2.DB.prepare(
      `SELECT r.id, r.ts, r.car, r.track, r.peak, r.session, r.tags, u.handle
         FROM runs r JOIN users u ON u.id = r.user_id
        WHERE u.public = 1 ORDER BY r.ts DESC LIMIT 6`
    ).all();
    const latest = (results || []).map((r) => runRow(r, { handle: r.handle })).join("");
    return new Response(
      layout(
        null,
        "",
        `<section class="hero" data-reveal>
          <div class="kicker">Highway runs, kept</div>
          <h1 class="hero__name">Your best, on the record</h1>
          <p class="hero__bio">Outpace scores every run against your own best while you drive. This is where
          they pile up: splits, streaks, badges, the lot. Pair the overlay once and it publishes by itself.</p>
          <div class="hero__links">
            <a class="btn" href="/join">Create an account</a>
            <a class="btn btn--ghost" href="/feed">See what people are running</a>
          </div>
        </section>
        <section class="section">
          <div class="section__head"><h2 class="section__title">Latest runs</h2>
            <div class="section__meta"><a class="section__action" href="/feed">All of it</a></div></div>
          <ul class="runlist">${latest || ""}</ul>
          ${latest ? "" : empty("Nothing published yet.", "Yours could be first.")}
        </section>`,
        { description: "Live No Hesi score against your personal best, kept as a record." }
      ),
      { headers: { "content-type": "text/html; charset=utf-8" } }
    );
  }
  const totals = await stats(env2, user.id);
  const runs = await recentRuns(env2, user.id, 8);
  const device = await env2.DB.prepare(`SELECT COUNT(*) AS n FROM devices WHERE user_id = ?`).bind(user.id).first();
  const paired = (device && device.n) > 0;
  const tiles = [
    ["Runs", num(totals.runs)],
    ["Distance", km(totals.dist)],
    ["Time", clock(totals.time)],
    ["Best", num(totals.best)]
  ].map(
    ([label, value]) => `<div class="stat"><dt class="stat__label">${label}</dt><dd class="stat__value num">${value}</dd></div>`
  ).join("");
  return new Response(
    layout(
      user,
      "Dashboard",
      `<header class="pagehead"><p class="kicker">Signed in as @${esc(user.handle)}</p>
        <h1>${esc(user.name)}</h1>
        <p class="pagehead__note">${paired ? "The overlay is paired. Runs publish themselves when they finish." : "Nothing is publishing yet \u2014 pair the overlay and runs will land here on their own."}</p>
        <p class="notfound__actions">
          <a class="btn" href="/pair">${paired ? "Add another device" : "Pair the overlay"}</a>
          <a class="btn btn--ghost" href="/u/${esc(user.handle)}">View public profile</a>
        </p>
      </header>
      <dl class="statgrid">${tiles}</dl>
      <section class="section">
        <div class="section__head"><h2 class="section__title">Recent runs</h2>
          <div class="section__meta"><a class="section__action" href="/u/${esc(user.handle)}">Everything</a></div></div>
        <ul class="runlist">${runs.map((r) => runRow(r, {})).join("")}</ul>
        ${runs.length ? "" : empty("No runs yet.", "Once the overlay is paired, finish a run and it appears here.")}
      </section>`,
      { accent: user.accent, description: `${user.name} on Outpace.` }
    ),
    { headers: { "content-type": "text/html; charset=utf-8" } }
  );
}
__name(onRequestGet10, "onRequestGet10");
__name2(onRequestGet10, "onRequestGet");
var SKIP = /^\/(assets|cards)\//;
async function onRequest(context2) {
  const path = new URL(context2.request.url).pathname;
  if (SKIP.test(path)) return context2.next();
  const sessionId = readCookie(context2.request, "op_sess");
  context2.data.user = sessionId ? await userBySession(context2.env, sessionId) : null;
  context2.data.path = path;
  return context2.next();
}
__name(onRequest, "onRequest");
__name2(onRequest, "onRequest");
var routes = [
  {
    routePath: "/api/pair/approve",
    mountPath: "/api/pair",
    method: "GET",
    middlewares: [],
    modules: [onRequestPost]
  },
  {
    routePath: "/api/pair/approve",
    mountPath: "/api/pair",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost]
  },
  {
    routePath: "/api/pair/claim",
    mountPath: "/api/pair",
    method: "GET",
    middlewares: [],
    modules: [onRequestPost2]
  },
  {
    routePath: "/api/pair/claim",
    mountPath: "/api/pair",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost2]
  },
  {
    routePath: "/api/pair/start",
    mountPath: "/api/pair",
    method: "GET",
    middlewares: [],
    modules: [onRequestPost3]
  },
  {
    routePath: "/api/pair/start",
    mountPath: "/api/pair",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost3]
  },
  {
    routePath: "/api/devices",
    mountPath: "/api",
    method: "DELETE",
    middlewares: [],
    modules: [onRequestDelete]
  },
  {
    routePath: "/api/devices",
    mountPath: "/api",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet]
  },
  {
    routePath: "/api/me",
    mountPath: "/api",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet2]
  },
  {
    routePath: "/api/runs",
    mountPath: "/api",
    method: "GET",
    middlewares: [],
    modules: [onRequestPost4]
  },
  {
    routePath: "/api/runs",
    mountPath: "/api",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost4]
  },
  {
    routePath: "/r/:id",
    mountPath: "/r",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet3]
  },
  {
    routePath: "/u/:handle",
    mountPath: "/u",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet4]
  },
  {
    routePath: "/u/:handle",
    mountPath: "/u",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost5]
  },
  {
    routePath: "/feed",
    mountPath: "/",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet5]
  },
  {
    routePath: "/join",
    mountPath: "/",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet6]
  },
  {
    routePath: "/join",
    mountPath: "/",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost6]
  },
  {
    routePath: "/login",
    mountPath: "/",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet7]
  },
  {
    routePath: "/login",
    mountPath: "/",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost7]
  },
  {
    routePath: "/logout",
    mountPath: "/",
    method: "GET",
    middlewares: [],
    modules: [onRequestPost8]
  },
  {
    routePath: "/logout",
    mountPath: "/",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost8]
  },
  {
    routePath: "/pair",
    mountPath: "/",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet8]
  },
  {
    routePath: "/pair",
    mountPath: "/",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost9]
  },
  {
    routePath: "/settings",
    mountPath: "/",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet9]
  },
  {
    routePath: "/settings",
    mountPath: "/",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost10]
  },
  {
    routePath: "/",
    mountPath: "/",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet10]
  },
  {
    routePath: "/",
    mountPath: "/",
    method: "",
    middlewares: [onRequest],
    modules: []
  }
];
function lexer(str) {
  var tokens = [];
  var i = 0;
  while (i < str.length) {
    var char = str[i];
    if (char === "*" || char === "+" || char === "?") {
      tokens.push({ type: "MODIFIER", index: i, value: str[i++] });
      continue;
    }
    if (char === "\\") {
      tokens.push({ type: "ESCAPED_CHAR", index: i++, value: str[i++] });
      continue;
    }
    if (char === "{") {
      tokens.push({ type: "OPEN", index: i, value: str[i++] });
      continue;
    }
    if (char === "}") {
      tokens.push({ type: "CLOSE", index: i, value: str[i++] });
      continue;
    }
    if (char === ":") {
      var name = "";
      var j = i + 1;
      while (j < str.length) {
        var code = str.charCodeAt(j);
        if (
          // `0-9`
          code >= 48 && code <= 57 || // `A-Z`
          code >= 65 && code <= 90 || // `a-z`
          code >= 97 && code <= 122 || // `_`
          code === 95
        ) {
          name += str[j++];
          continue;
        }
        break;
      }
      if (!name)
        throw new TypeError("Missing parameter name at ".concat(i));
      tokens.push({ type: "NAME", index: i, value: name });
      i = j;
      continue;
    }
    if (char === "(") {
      var count3 = 1;
      var pattern = "";
      var j = i + 1;
      if (str[j] === "?") {
        throw new TypeError('Pattern cannot start with "?" at '.concat(j));
      }
      while (j < str.length) {
        if (str[j] === "\\") {
          pattern += str[j++] + str[j++];
          continue;
        }
        if (str[j] === ")") {
          count3--;
          if (count3 === 0) {
            j++;
            break;
          }
        } else if (str[j] === "(") {
          count3++;
          if (str[j + 1] !== "?") {
            throw new TypeError("Capturing groups are not allowed at ".concat(j));
          }
        }
        pattern += str[j++];
      }
      if (count3)
        throw new TypeError("Unbalanced pattern at ".concat(i));
      if (!pattern)
        throw new TypeError("Missing pattern at ".concat(i));
      tokens.push({ type: "PATTERN", index: i, value: pattern });
      i = j;
      continue;
    }
    tokens.push({ type: "CHAR", index: i, value: str[i++] });
  }
  tokens.push({ type: "END", index: i, value: "" });
  return tokens;
}
__name(lexer, "lexer");
__name2(lexer, "lexer");
function parse(str, options) {
  if (options === void 0) {
    options = {};
  }
  var tokens = lexer(str);
  var _a = options.prefixes, prefixes = _a === void 0 ? "./" : _a, _b = options.delimiter, delimiter = _b === void 0 ? "/#?" : _b;
  var result = [];
  var key = 0;
  var i = 0;
  var path = "";
  var tryConsume = /* @__PURE__ */ __name2(function(type) {
    if (i < tokens.length && tokens[i].type === type)
      return tokens[i++].value;
  }, "tryConsume");
  var mustConsume = /* @__PURE__ */ __name2(function(type) {
    var value2 = tryConsume(type);
    if (value2 !== void 0)
      return value2;
    var _a2 = tokens[i], nextType = _a2.type, index = _a2.index;
    throw new TypeError("Unexpected ".concat(nextType, " at ").concat(index, ", expected ").concat(type));
  }, "mustConsume");
  var consumeText = /* @__PURE__ */ __name2(function() {
    var result2 = "";
    var value2;
    while (value2 = tryConsume("CHAR") || tryConsume("ESCAPED_CHAR")) {
      result2 += value2;
    }
    return result2;
  }, "consumeText");
  var isSafe = /* @__PURE__ */ __name2(function(value2) {
    for (var _i = 0, delimiter_1 = delimiter; _i < delimiter_1.length; _i++) {
      var char2 = delimiter_1[_i];
      if (value2.indexOf(char2) > -1)
        return true;
    }
    return false;
  }, "isSafe");
  var safePattern = /* @__PURE__ */ __name2(function(prefix2) {
    var prev = result[result.length - 1];
    var prevText = prefix2 || (prev && typeof prev === "string" ? prev : "");
    if (prev && !prevText) {
      throw new TypeError('Must have text between two parameters, missing text after "'.concat(prev.name, '"'));
    }
    if (!prevText || isSafe(prevText))
      return "[^".concat(escapeString(delimiter), "]+?");
    return "(?:(?!".concat(escapeString(prevText), ")[^").concat(escapeString(delimiter), "])+?");
  }, "safePattern");
  while (i < tokens.length) {
    var char = tryConsume("CHAR");
    var name = tryConsume("NAME");
    var pattern = tryConsume("PATTERN");
    if (name || pattern) {
      var prefix = char || "";
      if (prefixes.indexOf(prefix) === -1) {
        path += prefix;
        prefix = "";
      }
      if (path) {
        result.push(path);
        path = "";
      }
      result.push({
        name: name || key++,
        prefix,
        suffix: "",
        pattern: pattern || safePattern(prefix),
        modifier: tryConsume("MODIFIER") || ""
      });
      continue;
    }
    var value = char || tryConsume("ESCAPED_CHAR");
    if (value) {
      path += value;
      continue;
    }
    if (path) {
      result.push(path);
      path = "";
    }
    var open = tryConsume("OPEN");
    if (open) {
      var prefix = consumeText();
      var name_1 = tryConsume("NAME") || "";
      var pattern_1 = tryConsume("PATTERN") || "";
      var suffix = consumeText();
      mustConsume("CLOSE");
      result.push({
        name: name_1 || (pattern_1 ? key++ : ""),
        pattern: name_1 && !pattern_1 ? safePattern(prefix) : pattern_1,
        prefix,
        suffix,
        modifier: tryConsume("MODIFIER") || ""
      });
      continue;
    }
    mustConsume("END");
  }
  return result;
}
__name(parse, "parse");
__name2(parse, "parse");
function match(str, options) {
  var keys = [];
  var re = pathToRegexp(str, keys, options);
  return regexpToFunction(re, keys, options);
}
__name(match, "match");
__name2(match, "match");
function regexpToFunction(re, keys, options) {
  if (options === void 0) {
    options = {};
  }
  var _a = options.decode, decode = _a === void 0 ? function(x) {
    return x;
  } : _a;
  return function(pathname) {
    var m = re.exec(pathname);
    if (!m)
      return false;
    var path = m[0], index = m.index;
    var params = /* @__PURE__ */ Object.create(null);
    var _loop_1 = /* @__PURE__ */ __name2(function(i2) {
      if (m[i2] === void 0)
        return "continue";
      var key = keys[i2 - 1];
      if (key.modifier === "*" || key.modifier === "+") {
        params[key.name] = m[i2].split(key.prefix + key.suffix).map(function(value) {
          return decode(value, key);
        });
      } else {
        params[key.name] = decode(m[i2], key);
      }
    }, "_loop_1");
    for (var i = 1; i < m.length; i++) {
      _loop_1(i);
    }
    return { path, index, params };
  };
}
__name(regexpToFunction, "regexpToFunction");
__name2(regexpToFunction, "regexpToFunction");
function escapeString(str) {
  return str.replace(/([.+*?=^!:${}()[\]|/\\])/g, "\\$1");
}
__name(escapeString, "escapeString");
__name2(escapeString, "escapeString");
function flags(options) {
  return options && options.sensitive ? "" : "i";
}
__name(flags, "flags");
__name2(flags, "flags");
function regexpToRegexp(path, keys) {
  if (!keys)
    return path;
  var groupsRegex = /\((?:\?<(.*?)>)?(?!\?)/g;
  var index = 0;
  var execResult = groupsRegex.exec(path.source);
  while (execResult) {
    keys.push({
      // Use parenthesized substring match if available, index otherwise
      name: execResult[1] || index++,
      prefix: "",
      suffix: "",
      modifier: "",
      pattern: ""
    });
    execResult = groupsRegex.exec(path.source);
  }
  return path;
}
__name(regexpToRegexp, "regexpToRegexp");
__name2(regexpToRegexp, "regexpToRegexp");
function arrayToRegexp(paths, keys, options) {
  var parts = paths.map(function(path) {
    return pathToRegexp(path, keys, options).source;
  });
  return new RegExp("(?:".concat(parts.join("|"), ")"), flags(options));
}
__name(arrayToRegexp, "arrayToRegexp");
__name2(arrayToRegexp, "arrayToRegexp");
function stringToRegexp(path, keys, options) {
  return tokensToRegexp(parse(path, options), keys, options);
}
__name(stringToRegexp, "stringToRegexp");
__name2(stringToRegexp, "stringToRegexp");
function tokensToRegexp(tokens, keys, options) {
  if (options === void 0) {
    options = {};
  }
  var _a = options.strict, strict = _a === void 0 ? false : _a, _b = options.start, start = _b === void 0 ? true : _b, _c = options.end, end = _c === void 0 ? true : _c, _d = options.encode, encode = _d === void 0 ? function(x) {
    return x;
  } : _d, _e = options.delimiter, delimiter = _e === void 0 ? "/#?" : _e, _f = options.endsWith, endsWith = _f === void 0 ? "" : _f;
  var endsWithRe = "[".concat(escapeString(endsWith), "]|$");
  var delimiterRe = "[".concat(escapeString(delimiter), "]");
  var route = start ? "^" : "";
  for (var _i = 0, tokens_1 = tokens; _i < tokens_1.length; _i++) {
    var token = tokens_1[_i];
    if (typeof token === "string") {
      route += escapeString(encode(token));
    } else {
      var prefix = escapeString(encode(token.prefix));
      var suffix = escapeString(encode(token.suffix));
      if (token.pattern) {
        if (keys)
          keys.push(token);
        if (prefix || suffix) {
          if (token.modifier === "+" || token.modifier === "*") {
            var mod = token.modifier === "*" ? "?" : "";
            route += "(?:".concat(prefix, "((?:").concat(token.pattern, ")(?:").concat(suffix).concat(prefix, "(?:").concat(token.pattern, "))*)").concat(suffix, ")").concat(mod);
          } else {
            route += "(?:".concat(prefix, "(").concat(token.pattern, ")").concat(suffix, ")").concat(token.modifier);
          }
        } else {
          if (token.modifier === "+" || token.modifier === "*") {
            throw new TypeError('Can not repeat "'.concat(token.name, '" without a prefix and suffix'));
          }
          route += "(".concat(token.pattern, ")").concat(token.modifier);
        }
      } else {
        route += "(?:".concat(prefix).concat(suffix, ")").concat(token.modifier);
      }
    }
  }
  if (end) {
    if (!strict)
      route += "".concat(delimiterRe, "?");
    route += !options.endsWith ? "$" : "(?=".concat(endsWithRe, ")");
  } else {
    var endToken = tokens[tokens.length - 1];
    var isEndDelimited = typeof endToken === "string" ? delimiterRe.indexOf(endToken[endToken.length - 1]) > -1 : endToken === void 0;
    if (!strict) {
      route += "(?:".concat(delimiterRe, "(?=").concat(endsWithRe, "))?");
    }
    if (!isEndDelimited) {
      route += "(?=".concat(delimiterRe, "|").concat(endsWithRe, ")");
    }
  }
  return new RegExp(route, flags(options));
}
__name(tokensToRegexp, "tokensToRegexp");
__name2(tokensToRegexp, "tokensToRegexp");
function pathToRegexp(path, keys, options) {
  if (path instanceof RegExp)
    return regexpToRegexp(path, keys);
  if (Array.isArray(path))
    return arrayToRegexp(path, keys, options);
  return stringToRegexp(path, keys, options);
}
__name(pathToRegexp, "pathToRegexp");
__name2(pathToRegexp, "pathToRegexp");
var escapeRegex = /[.+?^${}()|[\]\\]/g;
function getOriginalPathPrefix(requestPath, normalizedPrefix) {
  let end = 0;
  for (let index = 0; index < normalizedPrefix.length; index++) {
    end++;
    if (normalizedPrefix[index] === "/") {
      while (requestPath[end] === "/") {
        end++;
      }
    }
  }
  return requestPath.slice(0, end);
}
__name(getOriginalPathPrefix, "getOriginalPathPrefix");
__name2(getOriginalPathPrefix, "getOriginalPathPrefix");
function* executeRequest(request) {
  const requestPath = new URL(request.url).pathname;
  const normalizedRequestPath = requestPath.replace(/\/+/g, "/");
  for (const route of [...routes].reverse()) {
    if (route.method && route.method !== request.method) {
      continue;
    }
    const routeMatcher = match(route.routePath.replace(escapeRegex, "\\$&"), {
      end: false
    });
    const mountMatcher = match(route.mountPath.replace(escapeRegex, "\\$&"), {
      end: false
    });
    const matchResult = routeMatcher(requestPath) || routeMatcher(normalizedRequestPath);
    const originalMountMatch = mountMatcher(requestPath);
    const mountMatchResult = originalMountMatch || mountMatcher(normalizedRequestPath);
    if (matchResult && mountMatchResult) {
      const path = originalMountMatch ? originalMountMatch.path : getOriginalPathPrefix(requestPath, mountMatchResult.path);
      for (const handler of route.middlewares.flat()) {
        yield {
          handler,
          params: matchResult.params,
          path
        };
      }
    }
  }
  for (const route of routes) {
    if (route.method && route.method !== request.method) {
      continue;
    }
    const routeMatcher = match(route.routePath.replace(escapeRegex, "\\$&"), {
      end: true
    });
    const mountMatcher = match(route.mountPath.replace(escapeRegex, "\\$&"), {
      end: false
    });
    const matchResult = routeMatcher(requestPath);
    const mountMatchResult = mountMatcher(requestPath);
    if (matchResult && mountMatchResult && route.modules.length) {
      for (const handler of route.modules.flat()) {
        yield {
          handler,
          params: matchResult.params,
          path: matchResult.path
        };
      }
      break;
    }
  }
}
__name(executeRequest, "executeRequest");
__name2(executeRequest, "executeRequest");
var pages_template_worker_default = {
  async fetch(originalRequest, env2, workerContext) {
    let request = originalRequest;
    const handlerIterator = executeRequest(request);
    let data = {};
    let isFailOpen = false;
    const next = /* @__PURE__ */ __name2(async (input, init) => {
      if (input !== void 0) {
        let url = input;
        if (typeof input === "string") {
          url = new URL(input, request.url).toString();
        }
        request = new Request(url, init);
      }
      const result = handlerIterator.next();
      if (result.done === false) {
        const { handler, params, path } = result.value;
        const context2 = {
          request: new Request(request.clone()),
          functionPath: path,
          next,
          params,
          get data() {
            return data;
          },
          set data(value) {
            if (typeof value !== "object" || value === null) {
              throw new Error("context.data must be an object");
            }
            data = value;
          },
          env: env2,
          waitUntil: workerContext.waitUntil.bind(workerContext),
          passThroughOnException: /* @__PURE__ */ __name2(() => {
            isFailOpen = true;
          }, "passThroughOnException")
        };
        const response = await handler(context2);
        if (!(response instanceof Response)) {
          throw new Error("Your Pages function should return a Response");
        }
        return cloneResponse(response);
      } else if ("ASSETS") {
        const response = await env2["ASSETS"].fetch(request);
        return cloneResponse(response);
      } else {
        const response = await fetch(request);
        return cloneResponse(response);
      }
    }, "next");
    try {
      return await next();
    } catch (error3) {
      if (isFailOpen) {
        const response = await env2["ASSETS"].fetch(request);
        return cloneResponse(response);
      }
      throw error3;
    }
  }
};
var cloneResponse = /* @__PURE__ */ __name2((response) => (
  // https://fetch.spec.whatwg.org/#null-body-status
  new Response(
    [101, 204, 205, 304].includes(response.status) ? null : response.body,
    response
  )
), "cloneResponse");
var drainBody = /* @__PURE__ */ __name2(async (request, env2, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env2);
  } finally {
    try {
      if (request.body !== null && !request.bodyUsed) {
        const reader = request.body.getReader();
        while (!(await reader.read()).done) {
        }
      }
    } catch (e) {
      console.error("Failed to drain the unused request body.", e);
    }
  }
}, "drainBody");
var middleware_ensure_req_body_drained_default = drainBody;
function reduceError(e) {
  return {
    name: e?.name,
    message: e?.message ?? String(e),
    stack: e?.stack,
    cause: e?.cause === void 0 ? void 0 : reduceError(e.cause)
  };
}
__name(reduceError, "reduceError");
__name2(reduceError, "reduceError");
var jsonError = /* @__PURE__ */ __name2(async (request, env2, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env2);
  } catch (e) {
    const error3 = reduceError(e);
    const body2 = JSON.stringify(error3);
    const headers = {
      "Content-Type": "application/json",
      "MF-Experimental-Error-Stack": "true"
    };
    const encoded = encodeURIComponent(body2);
    if (encoded.length <= 8192) {
      headers["MF-Experimental-Error-Stack-Payload"] = encoded;
    }
    return new Response(body2, { status: 500, headers });
  }
}, "jsonError");
var middleware_miniflare3_json_error_default = jsonError;
var __INTERNAL_WRANGLER_MIDDLEWARE__ = [
  middleware_ensure_req_body_drained_default,
  middleware_miniflare3_json_error_default
];
var middleware_insertion_facade_default = pages_template_worker_default;
var __facade_middleware__ = [];
function __facade_register__(...args) {
  __facade_middleware__.push(...args.flat());
}
__name(__facade_register__, "__facade_register__");
__name2(__facade_register__, "__facade_register__");
function __facade_invokeChain__(request, env2, ctx, dispatch, middlewareChain) {
  const [head, ...tail] = middlewareChain;
  const middlewareCtx = {
    dispatch,
    next(newRequest, newEnv) {
      return __facade_invokeChain__(newRequest, newEnv, ctx, dispatch, tail);
    }
  };
  return head(request, env2, ctx, middlewareCtx);
}
__name(__facade_invokeChain__, "__facade_invokeChain__");
__name2(__facade_invokeChain__, "__facade_invokeChain__");
function __facade_invoke__(request, env2, ctx, dispatch, finalMiddleware) {
  return __facade_invokeChain__(request, env2, ctx, dispatch, [
    ...__facade_middleware__,
    finalMiddleware
  ]);
}
__name(__facade_invoke__, "__facade_invoke__");
__name2(__facade_invoke__, "__facade_invoke__");
var __Facade_ScheduledController__ = class ___Facade_ScheduledController__ {
  static {
    __name(this, "___Facade_ScheduledController__");
  }
  constructor(scheduledTime, cron, noRetry) {
    this.scheduledTime = scheduledTime;
    this.cron = cron;
    this.#noRetry = noRetry;
  }
  scheduledTime;
  cron;
  static {
    __name2(this, "__Facade_ScheduledController__");
  }
  #noRetry;
  noRetry() {
    if (!(this instanceof ___Facade_ScheduledController__)) {
      throw new TypeError("Illegal invocation");
    }
    this.#noRetry();
  }
};
function wrapExportedHandler(worker) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return worker;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  const fetchDispatcher = /* @__PURE__ */ __name2(function(request, env2, ctx) {
    if (worker.fetch === void 0) {
      throw new Error("Handler does not export a fetch() function.");
    }
    return worker.fetch(request, env2, ctx);
  }, "fetchDispatcher");
  return {
    ...worker,
    fetch(request, env2, ctx) {
      const dispatcher = /* @__PURE__ */ __name2(function(type, init) {
        if (type === "scheduled" && worker.scheduled !== void 0) {
          const controller = new __Facade_ScheduledController__(
            Date.now(),
            init.cron ?? "",
            () => {
            }
          );
          return worker.scheduled(controller, env2, ctx);
        }
      }, "dispatcher");
      return __facade_invoke__(request, env2, ctx, dispatcher, fetchDispatcher);
    }
  };
}
__name(wrapExportedHandler, "wrapExportedHandler");
__name2(wrapExportedHandler, "wrapExportedHandler");
function wrapWorkerEntrypoint(klass) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return klass;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  return class extends klass {
    #fetchDispatcher = /* @__PURE__ */ __name2((request, env2, ctx) => {
      this.env = env2;
      this.ctx = ctx;
      if (super.fetch === void 0) {
        throw new Error("Entrypoint class does not define a fetch() function.");
      }
      return super.fetch(request);
    }, "#fetchDispatcher");
    #dispatcher = /* @__PURE__ */ __name2((type, init) => {
      if (type === "scheduled" && super.scheduled !== void 0) {
        const controller = new __Facade_ScheduledController__(
          Date.now(),
          init.cron ?? "",
          () => {
          }
        );
        return super.scheduled(controller);
      }
    }, "#dispatcher");
    fetch(request) {
      return __facade_invoke__(
        request,
        this.env,
        this.ctx,
        this.#dispatcher,
        this.#fetchDispatcher
      );
    }
  };
}
__name(wrapWorkerEntrypoint, "wrapWorkerEntrypoint");
__name2(wrapWorkerEntrypoint, "wrapWorkerEntrypoint");
var WRAPPED_ENTRY;
if (typeof middleware_insertion_facade_default === "object") {
  WRAPPED_ENTRY = wrapExportedHandler(middleware_insertion_facade_default);
} else if (typeof middleware_insertion_facade_default === "function") {
  WRAPPED_ENTRY = wrapWorkerEntrypoint(middleware_insertion_facade_default);
}
var middleware_loader_entry_default = WRAPPED_ENTRY;

// ../../../AppData/Roaming/npm/node_modules/wrangler/templates/middleware/middleware-ensure-req-body-drained.ts
var drainBody2 = /* @__PURE__ */ __name(async (request, env2, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env2);
  } finally {
    try {
      if (request.body !== null && !request.bodyUsed) {
        const reader = request.body.getReader();
        while (!(await reader.read()).done) {
        }
      }
    } catch (e) {
      console.error("Failed to drain the unused request body.", e);
    }
  }
}, "drainBody");
var middleware_ensure_req_body_drained_default2 = drainBody2;

// ../../../AppData/Roaming/npm/node_modules/wrangler/templates/middleware/middleware-miniflare3-json-error.ts
function reduceError2(e) {
  return {
    name: e?.name,
    message: e?.message ?? String(e),
    stack: e?.stack,
    cause: e?.cause === void 0 ? void 0 : reduceError2(e.cause)
  };
}
__name(reduceError2, "reduceError");
var jsonError2 = /* @__PURE__ */ __name(async (request, env2, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env2);
  } catch (e) {
    const error3 = reduceError2(e);
    const body2 = JSON.stringify(error3);
    const headers = {
      "Content-Type": "application/json",
      "MF-Experimental-Error-Stack": "true"
    };
    const encoded = encodeURIComponent(body2);
    if (encoded.length <= 8192) {
      headers["MF-Experimental-Error-Stack-Payload"] = encoded;
    }
    return new Response(body2, { status: 500, headers });
  }
}, "jsonError");
var middleware_miniflare3_json_error_default2 = jsonError2;

// .wrangler/tmp/bundle-pcVFVd/middleware-insertion-facade.js
var __INTERNAL_WRANGLER_MIDDLEWARE__2 = [
  middleware_ensure_req_body_drained_default2,
  middleware_miniflare3_json_error_default2
];
var middleware_insertion_facade_default2 = middleware_loader_entry_default;

// ../../../AppData/Roaming/npm/node_modules/wrangler/templates/middleware/common.ts
var __facade_middleware__2 = [];
function __facade_register__2(...args) {
  __facade_middleware__2.push(...args.flat());
}
__name(__facade_register__2, "__facade_register__");
function __facade_invokeChain__2(request, env2, ctx, dispatch, middlewareChain) {
  const [head, ...tail] = middlewareChain;
  const middlewareCtx = {
    dispatch,
    next(newRequest, newEnv) {
      return __facade_invokeChain__2(newRequest, newEnv, ctx, dispatch, tail);
    }
  };
  return head(request, env2, ctx, middlewareCtx);
}
__name(__facade_invokeChain__2, "__facade_invokeChain__");
function __facade_invoke__2(request, env2, ctx, dispatch, finalMiddleware) {
  return __facade_invokeChain__2(request, env2, ctx, dispatch, [
    ...__facade_middleware__2,
    finalMiddleware
  ]);
}
__name(__facade_invoke__2, "__facade_invoke__");

// .wrangler/tmp/bundle-pcVFVd/middleware-loader.entry.ts
var __Facade_ScheduledController__2 = class ___Facade_ScheduledController__2 {
  constructor(scheduledTime, cron, noRetry) {
    this.scheduledTime = scheduledTime;
    this.cron = cron;
    this.#noRetry = noRetry;
  }
  scheduledTime;
  cron;
  static {
    __name(this, "__Facade_ScheduledController__");
  }
  #noRetry;
  noRetry() {
    if (!(this instanceof ___Facade_ScheduledController__2)) {
      throw new TypeError("Illegal invocation");
    }
    this.#noRetry();
  }
};
function wrapExportedHandler2(worker) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__2 === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__2.length === 0) {
    return worker;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__2) {
    __facade_register__2(middleware);
  }
  const fetchDispatcher = /* @__PURE__ */ __name(function(request, env2, ctx) {
    if (worker.fetch === void 0) {
      throw new Error("Handler does not export a fetch() function.");
    }
    return worker.fetch(request, env2, ctx);
  }, "fetchDispatcher");
  return {
    ...worker,
    fetch(request, env2, ctx) {
      const dispatcher = /* @__PURE__ */ __name(function(type, init) {
        if (type === "scheduled" && worker.scheduled !== void 0) {
          const controller = new __Facade_ScheduledController__2(
            Date.now(),
            init.cron ?? "",
            () => {
            }
          );
          return worker.scheduled(controller, env2, ctx);
        }
      }, "dispatcher");
      return __facade_invoke__2(request, env2, ctx, dispatcher, fetchDispatcher);
    }
  };
}
__name(wrapExportedHandler2, "wrapExportedHandler");
function wrapWorkerEntrypoint2(klass) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__2 === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__2.length === 0) {
    return klass;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__2) {
    __facade_register__2(middleware);
  }
  return class extends klass {
    #fetchDispatcher = /* @__PURE__ */ __name((request, env2, ctx) => {
      this.env = env2;
      this.ctx = ctx;
      if (super.fetch === void 0) {
        throw new Error("Entrypoint class does not define a fetch() function.");
      }
      return super.fetch(request);
    }, "#fetchDispatcher");
    #dispatcher = /* @__PURE__ */ __name((type, init) => {
      if (type === "scheduled" && super.scheduled !== void 0) {
        const controller = new __Facade_ScheduledController__2(
          Date.now(),
          init.cron ?? "",
          () => {
          }
        );
        return super.scheduled(controller);
      }
    }, "#dispatcher");
    fetch(request) {
      return __facade_invoke__2(
        request,
        this.env,
        this.ctx,
        this.#dispatcher,
        this.#fetchDispatcher
      );
    }
  };
}
__name(wrapWorkerEntrypoint2, "wrapWorkerEntrypoint");
var WRAPPED_ENTRY2;
if (typeof middleware_insertion_facade_default2 === "object") {
  WRAPPED_ENTRY2 = wrapExportedHandler2(middleware_insertion_facade_default2);
} else if (typeof middleware_insertion_facade_default2 === "function") {
  WRAPPED_ENTRY2 = wrapWorkerEntrypoint2(middleware_insertion_facade_default2);
}
var middleware_loader_entry_default2 = WRAPPED_ENTRY2;
export {
  __INTERNAL_WRANGLER_MIDDLEWARE__2 as __INTERNAL_WRANGLER_MIDDLEWARE__,
  middleware_loader_entry_default2 as default
};
//# sourceMappingURL=functionsWorker-0.9949015841186934.js.map
