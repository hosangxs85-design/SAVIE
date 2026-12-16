import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export interface WebGLProfile {
  isSoftwareGl: boolean;
  rendererName: string;
  pixelRatio: number;
  antialias: boolean;
  shadows: boolean;
}

export function detectWebGLProfile(): WebGLProfile {
  let rendererName = '';
  let isSoftwareGl = false;

  try {
    const probe = document.createElement('canvas');
    const gl = (probe.getContext('webgl2') ||
      probe.getContext('webgl') ||
      probe.getContext('experimental-webgl')) as WebGLRenderingContext | null;
    if (gl) {
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      rendererName = dbg
        ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '')
        : String(gl.getParameter(gl.RENDERER) || '');
      isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererName);
    }
  } catch {
    isSoftwareGl = false;
  }

  return {
    isSoftwareGl,
    rendererName,
    pixelRatio: isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    antialias: !isSoftwareGl,
    shadows: !isSoftwareGl,
  };
}

export function attachRoomEnvironment(renderer: THREE.WebGLRenderer, scene: THREE.Scene): () => void {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envTarget = pmrem.fromScene(roomEnv, 0.04);
  scene.environment = envTarget.texture;
  scene.environmentIntensity = 0.72;
  roomEnv.dispose();

  return () => {
    scene.environment = null;
    envTarget.dispose();
    pmrem.dispose();
  };
}

/**
 * Software WebGL frame-pacing helper: waits for fenceSync before queuing next frame
 * to prevent CPU/GPU stalls on headless or software-rendered browsers.
 */
export function scheduleNextThreeFrame(
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
  onTick: () => void
): { cancel: () => void } {
  let rafId = 0;
  let timerId = 0;
  let disposed = false;

  const schedule = () => {
    if (disposed) return;
    if (!isSoftwareGl) {
      rafId = window.requestAnimationFrame(() => {
        if (!disposed) onTick();
      });
      return;
    }

    const gl = renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync !== 'function') {
      rafId = window.requestAnimationFrame(() => {
        if (!disposed) onTick();
      });
      return;
    }

    const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (disposed) return;
      if (fence && gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED) {
        timerId = window.setTimeout(poll, 4);
      } else {
        if (fence) gl.deleteSync(fence);
        rafId = window.requestAnimationFrame(() => {
          if (!disposed) onTick();
        });
      }
    };
    timerId = window.setTimeout(poll, 0);
  };

  schedule();

  return {
    cancel: () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
    },
  };
}
