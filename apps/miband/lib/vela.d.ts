// The parts of the Xiaomi Vela JS modules the band's code uses (iot.mi.com/vela/quickapp), typed
// for the TypeScript in lib/. The toolkit links the real modules when it builds the pages.

declare module '@system.fetch' {
  const fetch: {
    fetch(options: {
      url: string;
      method?: string;
      header?: Record<string, string>;
      responseType?: 'text' | 'json' | 'arraybuffer';
      success?: (res: { code: number; data: unknown; headers?: Record<string, string> }) => void;
      fail?: (data: unknown, code: number) => void;
    }): void;
  };
  export default fetch;
}

declare module '@system.geolocation' {
  interface Location {
    latitude: number;
    longitude: number;
    accuracy?: number;
    time?: number;
  }
  const geolocation: {
    subscribe(options: { callback: (data: Location) => void; fail?: (data: unknown, code: number) => void }): void;
    unsubscribe(): void;
  };
  export default geolocation;
}

declare module '@system.vibrator' {
  const vibrator: { vibrate(options: { mode: 'long' | 'short' }): void };
  export default vibrator;
}

declare module '@system.storage' {
  const storage: {
    get(options: { key: string; default?: string; success?: (data: string) => void; fail?: (data: unknown, code: number) => void }): void;
    set(options: { key: string; value: string; success?: () => void; fail?: (data: unknown, code: number) => void }): void;
  };
  export default storage;
}

declare module '@system.interconnect' {
  interface Connection {
    onmessage: ((message: { data: string }) => void) | null;
    onopen?: (() => void) | null;
    onclose?: (() => void) | null;
    onerror?: ((error: unknown) => void) | null;
    send(options: { data: unknown; success?: () => void; fail?: (data: unknown) => void }): void;
  }
  const interconnect: { instance(): Connection };
  export default interconnect;
}

declare module '@system.configuration' {
  const configuration: { getLocale(): { language: string; countryOrRegion?: string } };
  export default configuration;
}

// timers: the band's JS has them as the web does
declare function setTimeout(fn: () => void, ms?: number): number;
declare function clearTimeout(id: number): void;
