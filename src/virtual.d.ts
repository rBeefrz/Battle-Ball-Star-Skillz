declare module 'virtual:art' {
  const files: Record<string, string>;
  export default files;
}

declare module 'virtual:motion' {
  import type { Clip, ClipName } from './scene/motion.ts';
  const recorded: Partial<Record<ClipName, Clip>>;
  export default recorded;
}

declare module '*.woff2' {
  const dataUrl: string;
  export default dataUrl;
}
